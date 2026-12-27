//! 同名实体目录的只读预览与确认接入。所有路径均由后端重新解析。
use crate::{
    error::{AppError, AppResult},
    library,
    platform::link::{self, LinkKind},
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    fs,
    io::Read,
    path::{Path, PathBuf},
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Side {
    path: String,
    files: usize,
    modified: u128,
    manifest: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    central: Side,
    local: Side,
    changed: Vec<String>,
    local_only: Vec<String>,
    central_only: Vec<String>,
    pub backup_path: String,
    pub revision: String,
}

type Files = BTreeMap<String, [u8; 32]>;

fn read_error(err: std::io::Error) -> AppError {
    AppError::from_io("无法完整读取冲突目录，未替换任何文件", err)
}

fn visit(
    root: &Path,
    dir: &Path,
    files: &mut Files,
    side: &mut Side,
    stamp: &mut Sha256,
) -> AppResult<()> {
    if link::classify(dir)? != LinkKind::NotALink || !dir.is_dir() {
        return Err(AppError::Conflict(format!(
            "{} 不是普通目录，已停止比较。",
            dir.display()
        )));
    }
    let mut entries = fs::read_dir(dir)
        .map_err(read_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(read_error)?;
    entries.sort_by_key(|e| e.file_name());
    for entry in entries {
        let path = entry.path();
        if link::classify(&path)? != LinkKind::NotALink {
            return Err(AppError::Conflict(format!(
                "{} 包含链接或无法读取，请手动核对。",
                path.display()
            )));
        }
        let relative = path
            .strip_prefix(root)
            .ok()
            .and_then(Path::to_str)
            .ok_or_else(|| AppError::Config("无法识别文件名。".into()))?;
        let meta = entry.metadata().map_err(read_error)?;
        let modified = meta
            .modified()
            .map_err(read_error)?
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default();
        side.modified = side.modified.max(modified.as_millis());
        stamp.update(relative.as_bytes());
        stamp.update([0, u8::from(meta.is_dir())]);
        stamp.update(modified.as_nanos().to_le_bytes());
        if meta.is_dir() {
            visit(root, &path, files, side, stamp)?;
            continue;
        }
        let mut input = fs::File::open(&path).map_err(read_error)?;
        let mut hash = Sha256::new();
        if relative.eq_ignore_ascii_case("SKILL.md") {
            if meta.len() > 4 * 1024 * 1024 {
                return Err(AppError::Config("SKILL.md 超过 4 MB，请手动核对。".into()));
            }
            let mut content = String::new();
            input.read_to_string(&mut content).map_err(read_error)?;
            hash.update(content.as_bytes());
            side.manifest = Some(content);
        } else {
            std::io::copy(&mut input, &mut hash).map_err(read_error)?;
        }
        let digest: [u8; 32] = hash.finalize().into();
        stamp.update(digest);
        files.insert(relative.to_owned(), digest);
    }
    Ok(())
}

fn snapshot(dir: &Path, stamp: &mut Sha256) -> AppResult<(Files, Side)> {
    let mut files = Files::new();
    let mut side = Side {
        path: dir.display().to_string(),
        files: 0,
        modified: 0,
        manifest: None,
    };
    stamp.update(side.path.as_bytes());
    stamp.update([0]);
    visit(dir, dir, &mut files, &mut side, stamp)?;
    side.files = files.len();
    Ok((files, side))
}

pub fn preview(root: &Path, agent: &Path, name: &str) -> AppResult<Preview> {
    library::validate_skill_dir_name(name)?;
    let source = agent.join(name);
    let target = library::skills_dir(root).join(name);
    let local_root = dunce::canonicalize(agent).map_err(read_error)?;
    let parent = local_root
        .parent()
        .ok_or_else(|| AppError::Config("无法在 Agent 扫描范围外备份，请手动处理。".into()))?;
    let backup = parent.join(".bakaskill-backups");
    if !matches!(
        link::classify(&backup)?,
        LinkKind::Missing | LinkKind::NotALink
    ) || link::paths_equal(
        &dunce::canonicalize(&source).map_err(read_error)?,
        &dunce::canonicalize(&target).map_err(read_error)?,
    ) {
        return Err(AppError::Conflict(
            "两侧目录相同或备份目录为链接，拒绝替换。".into(),
        ));
    }
    let mut stamp = Sha256::new();
    let (a, central) = snapshot(&target, &mut stamp)?;
    let (b, local) = snapshot(&source, &mut stamp)?;
    if central.manifest.is_none() {
        return Err(AppError::Config("中央库缺少 SKILL.md，已停止比较。".into()));
    }
    let revision = format!("{:x}", stamp.finalize());
    let backup = backup.join(format!("{}-{}", name, &revision[..16]));
    Ok(Preview {
        changed: a
            .iter()
            .filter(|(p, d)| b.get(*p).is_some_and(|v| v != *d))
            .map(|(p, _)| p.clone())
            .collect(),
        local_only: b.keys().filter(|p| !a.contains_key(*p)).cloned().collect(),
        central_only: a.keys().filter(|p| !b.contains_key(*p)).cloned().collect(),
        central,
        local,
        revision,
        backup_path: backup.display().to_string(),
    })
}

pub fn apply(
    root: &Path,
    agent: &Path,
    name: &str,
    revision: &str,
    protected: &[PathBuf],
) -> AppResult<String> {
    let current = preview(root, agent, name)?;
    if current.revision != revision {
        return Err(AppError::Conflict("预览后文件已改变，请重新核对。".into()));
    }
    let backup = PathBuf::from(&current.backup_path);
    for dir in protected {
        let dir = dunce::canonicalize(dir).map_err(read_error)?;
        if backup.ancestors().any(|a| link::paths_equal(a, &dir)) {
            return Err(AppError::Conflict(
                "备份位置仍在技能扫描范围内，请手动处理。".into(),
            ));
        }
    }
    move_and_link(
        Path::new(&current.local.path),
        Path::new(&current.central.path),
        &backup,
        link::create_junction,
    )?;
    Ok(current.backup_path)
}

fn move_and_link(
    source: &Path,
    target: &Path,
    backup: &Path,
    create: impl FnOnce(&Path, &Path) -> AppResult<()>,
) -> AppResult<()> {
    let parent = backup
        .parent()
        .ok_or_else(|| AppError::Config("无效备份路径".into()))?;
    fs::create_dir_all(parent).map_err(|e| AppError::from_io("无法创建备份目录", e))?;
    if link::classify(parent)? != LinkKind::NotALink
        || link::classify(backup)? != LinkKind::Missing
        || link::classify(source)? != LinkKind::NotALink
    {
        return Err(AppError::Conflict(format!(
            "原目录已变化或备份位置已占用：{}",
            backup.display()
        )));
    }
    fs::rename(source, backup).map_err(|e| AppError::from_io("无法备份原目录，未执行接入", e))?;
    if let Err(err) = create(target, source) {
        if matches!(link::classify(source), Ok(LinkKind::Missing))
            && fs::rename(backup, source).is_ok()
        {
            return Err(AppError::Io(format!("建立链接失败，原目录已还原。{err}")));
        }
        return Err(AppError::Io(format!(
            "建立链接失败，无法自动还原。原文件保留在 {}。{err}",
            backup.display()
        )));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preview_rechecks_both_trees_and_keeps_backup_outside_agent() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path().join("library");
        let agent = tmp.path().join("codex").join("skills");
        let a = root.join("skills").join("sample");
        let b = agent.join("sample");
        for p in [&a, &b] {
            fs::create_dir_all(p).unwrap();
            fs::write(p.join("SKILL.md"), "central").unwrap();
        }
        fs::write(b.join("SKILL.md"), "local").unwrap();
        let first = preview(&root, &agent, "sample").unwrap();
        assert_eq!(first.changed, ["SKILL.md"]);
        fs::write(b.join("rules.txt"), "v1").unwrap();
        assert!(apply(&root, &agent, "sample", &first.revision, &[]).is_err());
        let second = preview(&root, &agent, "sample").unwrap();
        fs::write(a.join("SKILL.md"), "changed").unwrap();
        assert!(apply(&root, &agent, "sample", &second.revision, &[]).is_err());
        let last = preview(&root, &agent, "sample").unwrap();
        assert_eq!(last.local_only, ["rules.txt"]);
        let backup = apply(
            &root,
            &agent,
            "sample",
            &last.revision,
            std::slice::from_ref(&agent),
        )
        .unwrap();
        assert!(!Path::new(&backup).starts_with(&agent));
        assert_eq!(
            fs::read_to_string(Path::new(&backup).join("SKILL.md")).unwrap(),
            "local"
        );
        assert!(link::is_junction(&b));
        assert_eq!(fs::read_dir(&agent).unwrap().count(), 1);
    }
    #[test]
    fn failed_link_restores_or_reports_the_backup() {
        let tmp = tempfile::tempdir().unwrap();
        let original = tmp.path().join("local");
        let backup = tmp.path().join("backups").join("one");
        fs::create_dir(&original).unwrap();
        fs::write(original.join("file"), "original").unwrap();
        assert!(
            move_and_link(&original, tmp.path(), &backup, |_, _| Err(AppError::Io(
                "failure".into()
            )))
            .is_err()
        );
        assert!(original.join("file").is_file());
        let err = move_and_link(&original, tmp.path(), &backup, |_, p| {
            fs::create_dir(p).unwrap();
            Err(AppError::Io("failure".into()))
        })
        .unwrap_err();
        assert!(err.to_string().contains(&backup.display().to_string()));
        assert!(backup.join("file").is_file());
    }
}
