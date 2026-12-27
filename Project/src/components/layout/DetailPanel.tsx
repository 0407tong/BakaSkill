import { lazy, Suspense, useState } from "react";
import { AlertTriangle, Bot, ChevronDown, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { UninstallDialog } from "@/components/skill/UninstallDialog";
import { CalloutPath } from "@/components/skill/PathLine";
import { ChangeReport } from "@/components/skill/ChangeReport";
import { ConflictReview } from "@/components/skill/ConflictReview";
import { cn } from "@/lib/cn";
import { changesFor } from "@/lib/changes";
import { needsReview, stateLabel } from "@/lib/skillFilter";
import { useChanges } from "@/lib/useChanges";
import {
  useConfig,
  useSkillsScan,
  useLinkMatrix,
  useAdoptSkill,
} from "@/lib/queries";
import { useSkillStore } from "@/store/skillStore";
import {
  closePanel,
  navigate,
  showSkill,
  useWorkspace,
} from "@/store/workspace";
import type { SkillSummary, AgentDetection, LinkCell } from "@/types/ipc";

const SkillEditor = lazy(() =>
  import("@/components/skill/SkillEditor").then((m) => ({
    default: m.SkillEditor,
  })),
);

export function DetailPanel() {
  const id = useSkillStore((s) => s.selectedId);
  const { mode, focusAgent } = useWorkspace();
  const root = useConfig().data?.centralLibraryPath ?? null;
  const scan = useSkillsScan(root).data;
  const matrix = useLinkMatrix();
  const skill = scan?.skills.find((s) => s.id === id);
  const agents =
    scan?.agents.filter((a) => a.enabled && a.status !== "notInstalled") ?? [];
  const cells =
    matrix.data?.rows.find((row) => row.skillId === id)?.cells ?? [];
  const conflict = mode === "review";
  const [uninstall, setUninstall] = useState(false);
  const dir =
    skill?.centralPath ??
    skill?.instances.find((i) => i.kind === "external")?.path;
  const results = mode === "results";
  return (
    <section
      aria-label="Skill 详情"
      className="flex h-full min-w-0 flex-col bg-[var(--detail)] text-[13px]"
    >
      <header className="flex shrink-0 items-center gap-3 px-5 pt-4 pb-3 text-xs font-semibold text-fg-subtle">
        {results ? (
          "批量操作结果"
        ) : conflict ? (
          "核对冲突"
        ) : (
          <>
            <button
              aria-pressed={mode !== "content"}
              className={mode !== "content" ? "text-accent" : ""}
              onClick={() => id && showSkill(id, focusAgent)}
            >
              调整分配
            </button>
            {dir && (
              <button
                aria-pressed={mode === "content"}
                className={mode === "content" ? "text-accent" : ""}
                onClick={() =>
                  id && mode !== "content" && showSkill(id, null, "content")
                }
              >
                内容
              </button>
            )}
          </>
        )}
        <Button
          className="ml-auto"
          size="icon-sm"
          variant="ghost"
          aria-label="关闭详情面板"
          onClick={closePanel}
        >
          <X className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-5 pb-5">
        {results ? (
          <ChangeReport />
        ) : skill && root ? (
          <>
            <h2 className="mb-2 text-[19px] font-bold [overflow-wrap:anywhere]">
              {skill.name}
            </h2>
            {mode === "content" && dir ? (
              <>
                <CalloutPath label="文件目录" path={dir} />
                <Suspense fallback={<p>正在加载编辑器…</p>}>
                  <SkillEditor
                    dirPath={dir}
                    key={dir}
                    className="mt-3 min-h-64"
                  />
                </Suspense>
              </>
            ) : conflict && focusAgent ? (
              <ConflictReview
                key={JSON.stringify([root, focusAgent, skill.dirName])}
                root={root}
                agentId={focusAgent}
                agentName={
                  agents.find((a) => a.id === focusAgent)?.displayName ??
                  focusAgent
                }
                dirName={skill.dirName}
              />
            ) : (
              <Allocation
                key={JSON.stringify([root, id, focusAgent])}
                skill={skill}
                agents={agents}
                cells={cells}
                focus={focusAgent}
                root={root}
                onRemove={() => setUninstall(true)}
              />
            )}
            <UninstallDialog
              open={uninstall}
              onOpenChange={setUninstall}
              skills={[skill]}
              libraryPath={root}
            />
          </>
        ) : (
          <p>该 Skill 已不在当前扫描结果中，请重新选择。</p>
        )}
      </div>
    </section>
  );
}

function Allocation({
  skill,
  agents,
  cells,
  focus,
  root,
  onRemove,
}: {
  skill: SkillSummary;
  agents: AgentDetection[];
  cells: LinkCell[];
  focus: string | null;
  root: string;
  onRemove: () => void;
}) {
  const [desired, setDesired] = useState<Record<string, boolean>>({});
  const [adopting, setAdopting] = useState<string | null>(null);
  const adopt = useAdoptSkill();
  const { busy, run } = useChanges();
  const ready = agents.filter((a) => a.status === "detected");
  const available = cells.filter((c) => ready.some((a) => a.id === c.agentId));
  const changes = changesFor(skill.dirName, available, desired);
  const count = available.filter(
    (c) => desired[c.agentId] ?? c.state === "valid",
  ).length;
  const local = !skill.inCentralLibrary;
  const nameOf = (id: string) =>
    agents.find((a) => a.id === id)?.displayName ?? id;
  const sequence = [...agents].sort(
    (a, b) => Number(b.id === focus) - Number(a.id === focus),
  );
  const apply = async () => {
    await run(root, changes);
    setDesired({});
  };
  return (
    <>
      <p className="leading-relaxed text-fg-muted">
        {local
          ? "查看本机已有的副本。纳入中央库后可分配给其他 Agent。"
          : "中央库保留一份文件。勾选需要使用它的 Agent。"}
      </p>
      <div className="mt-5 mb-2 flex items-center justify-between">
        <strong>目标 Agent</strong>
        {!local && (
          <span className="text-xs text-fg-subtle">
            调整后启用 {count} / {ready.length}
          </span>
        )}
      </div>
      <div className="divide-y divide-border rounded-md border border-border bg-[var(--sh-panel)]">
        {sequence.map((agent) => {
          const cell = available.find((c) => c.agentId === agent.id);
          const state = cell?.state;
          const current = state === "valid";
          const next = desired[agent.id] ?? current;
          const problem = state && needsReview(state);
          const instance = skill.instances.find((i) => i.agentId === agent.id);
          const canAdopt =
            local &&
            instance?.kind === "external" &&
            !instance.group &&
            !instance.isSystemGroup &&
            !instance.parseError &&
            state === "external";
          const pending = agent.status !== "detected";
          const canEdit = !local && (state === "valid" || state === "absent");
          const review = () => showSkill(skill.id, agent.id, "review");
          const changed = canEdit && next !== current;
          return (
            <div key={agent.id} className="p-3">
              <div className="flex items-center gap-2">
                <Bot className="size-4 shrink-0 text-fg-muted" />
                <strong
                  className="min-w-0 flex-1 truncate"
                  title={agent.displayName}
                >
                  {agent.displayName}
                </strong>
                <span
                  className={cn(
                    "text-xs",
                    problem
                      ? "text-warning"
                      : changed
                        ? "text-accent"
                        : "text-fg-subtle",
                  )}
                >
                  {pending
                    ? "未就绪"
                    : !state
                      ? "待校验"
                      : changed
                        ? next
                          ? "将启用"
                          : "将停用"
                        : canEdit && changes.length
                          ? "不变"
                          : stateLabel[state]}
                </span>
                {canEdit ? (
                  <Switch
                    aria-label={`分配给 ${agent.displayName}`}
                    checked={next}
                    disabled={busy}
                    onCheckedChange={(v) =>
                      setDesired((old) => ({ ...old, [agent.id]: v }))
                    }
                  />
                ) : state === "conflict" ? (
                  <button
                    className="font-semibold text-accent"
                    onClick={review}
                  >
                    核对
                  </button>
                ) : pending ? (
                  <button
                    className="text-accent"
                    onClick={() => navigate("agents")}
                  >
                    配置
                  </button>
                ) : null}
              </div>
              {(cell || instance) && (
                <details
                  open={focus === agent.id || !!problem || canAdopt}
                  className="mt-2 text-xs text-fg-muted"
                >
                  <summary className="cursor-pointer text-fg-subtle">
                    路径与来源
                  </summary>
                  {problem && (
                    <p className="my-2 flex gap-1 leading-relaxed text-warning">
                      <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                      {state === "conflict"
                        ? "同名目录独立保存，请先核对文件。"
                        : state === "dangling"
                          ? "链接目标已失效，请确认中央库和磁盘是否可用。"
                          : "此入口只供查看。请检查实际指向和访问权限。"}
                    </p>
                  )}
                  {instance?.parseError && (
                    <p className="break-all text-warning">
                      {instance.parseError}
                    </p>
                  )}
                  <CalloutPath
                    label={instance?.group ? "分组副本" : "Agent 入口"}
                    path={instance?.path ?? cell?.linkPath ?? ""}
                  />
                  {cell?.targetPath && (
                    <CalloutPath label="实际指向" path={cell.targetPath} />
                  )}
                  {cell?.expectedTargetPath && (
                    <CalloutPath
                      label="预期指向"
                      path={cell.expectedTargetPath}
                    />
                  )}
                  {canAdopt &&
                    instance &&
                    (adopting === agent.id ? (
                      <div className="mt-2 space-y-2 rounded-sm bg-warning-subtle p-2 text-warning">
                        <p>将移动这个目录到中央库，并在原位置建立链接。</p>
                        <Button
                          size="sm"
                          disabled={adopt.isPending}
                          onClick={() =>
                            adopt.mutate(
                              { agentId: agent.id, dirName: instance.dirName },
                              { onSuccess: () => setAdopting(null) },
                            )
                          }
                        >
                          确认纳入
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setAdopting(null)}
                        >
                          取消
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2"
                        onClick={() => setAdopting(agent.id)}
                      >
                        纳入中央库
                      </Button>
                    ))}
                </details>
              )}
            </div>
          );
        })}
      </div>
      {!ready.length && (
        <Button className="mt-3" onClick={() => navigate("agents")}>
          配置 Agent
        </Button>
      )}
      {changes.length > 0 && (
        <div className="mt-4 space-y-1 rounded-md bg-accent-subtle p-3 leading-relaxed text-accent">
          <strong>将变更 {changes.length} 个链接</strong>
          {[true, false].map((enable) => {
            const names = changes
              .filter((c) => c.enabled === enable)
              .map((c) => nameOf(c.agentId));
            return (
              names.length > 0 && (
                <p key={String(enable)}>
                  {enable ? "新增" : "停用"} {names.join("、")}
                </p>
              )
            );
          })}
          <p className="text-xs">其余入口不变，中央库原文件保留。</p>
        </div>
      )}
      {skill.centralPath && (
        <details className="my-4 text-xs text-fg-muted">
          <summary className="flex cursor-pointer list-none items-center gap-1">
            <ChevronDown className="size-3.5" />
            中央库位置与信息
          </summary>
          <CalloutPath label="中央库" path={skill.centralPath} />
          {skill.id !== skill.name && <code>{skill.id}</code>}
          <p className="my-2 [overflow-wrap:anywhere]">{skill.description}</p>
          <p>{skill.tags.join(" · ")}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 text-danger"
            onClick={onRemove}
          >
            <Trash2 className="size-3.5" />
            卸载
          </Button>
        </details>
      )}
      {!local && ready.length > 0 && (
        <div className="mt-auto flex justify-end gap-2 pt-4">
          <Button variant="ghost" disabled={busy} onClick={closePanel}>
            取消
          </Button>
          <Button
            onClick={() => void apply()}
            disabled={busy || !changes.length}
          >
            {busy
              ? "正在校验…"
              : changes.length
                ? `应用 ${changes.length} 项变更`
                : "暂无变更"}
          </Button>
        </div>
      )}
    </>
  );
}
