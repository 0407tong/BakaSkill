import { useState } from "react";
import {
  ListChecks,
  Download,
  Loader2,
  Power,
  PowerOff,
  Trash2,
  X,
} from "lucide-react";

import { AgentTargetDialog } from "@/components/skill/AgentTargetDialog";
import { UninstallDialog } from "@/components/skill/UninstallDialog";
import { ExportDialog } from "@/components/transfer/ExportDialog";
import { Button } from "@/components/ui/Button";
import { useConfig, useSetLinkEnabled } from "@/lib/queries";
import { useSkillStore } from "@/store/skillStore";
import type { AgentDetection, SkillSummary } from "@/types/ipc";

export interface BulkActionBarProps {
  /** 当前可见（已过滤）的 Skill，用于「全选」的语义 */
  visible: readonly SkillSummary[];
  /** 当前选中的单个 Agent（null 表示总览「全部」视角） */
  activeAgent?: AgentDetection | null;
  /** 所有已就绪 Agent（总览视角下供批量操作选择目标） */
  readyAgents?: readonly AgentDetection[];
}

/**
 * 批量操作栏：多选后一次性启用、禁用、导出或卸载。
 *
 * 在指定 Agent 视角下直接作用于该 Agent；在「全部」视角且存在多个
 * 已就绪 Agent 时，弹出目标选择器让用户指定要操作的 Agent。
 */
export function BulkActionBar({
  visible,
  activeAgent = null,
  readyAgents = [],
}: BulkActionBarProps) {
  const selectedIds = useSkillStore((s) => s.selectedIds);
  const clearSelection = useSkillStore((s) => s.clearSelection);
  const setSelectedIds = useSkillStore((s) => s.setSelectedIds);
  const setEnabled = useSetLinkEnabled();
  const { data: config } = useConfig();
  const libraryPath = config?.centralLibraryPath ?? null;

  const [exportOpen, setExportOpen] = useState(false);
  const [uninstallOpen, setUninstallOpen] = useState(false);
  const [targetPicker, setTargetPicker] = useState<"enable" | "disable" | null>(
    null,
  );
  // 即使扫描结果在用户勾选后发生了变化，也只处理当前可见的条目。
  const selectedSet = new Set(selectedIds);
  const selected = visible.filter((s) => selectedSet.has(s.id));
  const actionable = selected.filter((s) => s.inCentralLibrary);
  const notInLibrary = selected.length - actionable.length;
  const hasSelection = selected.length > 0;
  const busy = setEnabled.isPending;
  const agentDisabled = activeAgent
    ? activeAgent.status !== "detected"
    : !readyAgents.length;
  const exportable = actionable.map((s) => s.dirName);

  const runForAgents = (enabled: boolean, agentIds: string[]) => {
    if (
      !libraryPath ||
      agentDisabled ||
      !agentIds.length ||
      !exportable.length ||
      busy
    )
      return;
    setEnabled.mutate(
      { skillDirNames: exportable, libraryPath, agentIds, enabled },
      {
        onSuccess: (results) => {
          setTargetPicker(null);
          // 只移除本批中每一个目标都成功的条目，保留失败项和请求期间的新勾选。
          const done = new Map<string, number>();
          for (const r of results) {
            if (r.action !== "failed" && r.action !== "skipped")
              done.set(r.skillId, (done.get(r.skillId) ?? 0) + 1);
          }
          const completed = new Set(
            actionable
              .filter((s) => done.get(s.dirName) === agentIds.length)
              .map((s) => s.id),
          );
          setSelectedIds(
            useSkillStore
              .getState()
              .selectedIds.filter((id) => !completed.has(id)),
          );
        },
      },
    );
  };

  const triggerEnable = (enabled: boolean) => {
    if (activeAgent) {
      runForAgents(enabled, [activeAgent.id]);
      return;
    }
    if (readyAgents.length > 1) {
      setTargetPicker(enabled ? "enable" : "disable");
      return;
    }
    runForAgents(
      enabled,
      readyAgents.map((a) => a.id),
    );
  };

  const allVisibleSelected = hasSelection && visible.length === selected.length;

  return (
    <div
      className={
        hasSelection
          ? "flex w-full flex-wrap items-center gap-2 rounded-md bg-accent-subtle p-2"
          : "flex items-center"
      }
    >
      {hasSelection ? (
        <span className="text-xs font-medium text-accent">
          已选 {selected.length} 个 Skill
        </span>
      ) : null}

      {notInLibrary > 0 ? (
        <span className="text-[11px] text-warning">
          {notInLibrary} 个未纳管将被忽略
        </span>
      ) : null}

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant={hasSelection ? "secondary" : "ghost"}
          title="勾选卡片或列表中的复选框，可以批量管理 Skill"
          disabled={!visible.length || busy}
          onClick={() =>
            setSelectedIds(allVisibleSelected ? [] : visible.map((s) => s.id))
          }
        >
          <ListChecks className="size-4" />
          {allVisibleSelected ? "取消全选" : `全选 ${visible.length} 项`}
        </Button>

        {hasSelection && (
          <>
            <Button
              size="sm"
              disabled={actionable.length === 0 || busy || agentDisabled}
              onClick={() => triggerEnable(true)}
            >
              {busy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Power className="size-3.5" />
              )}
              启用
            </Button>

            <Button
              size="sm"
              variant="secondary"
              disabled={actionable.length === 0 || busy || agentDisabled}
              onClick={() => triggerEnable(false)}
            >
              <PowerOff className="size-3.5" />
              禁用
            </Button>

            <Button
              size="sm"
              variant="secondary"
              disabled={!exportable.length || busy}
              onClick={() => setExportOpen(true)}
            >
              <Download className="size-3.5" />
              导出
            </Button>

            <Button
              size="sm"
              variant="danger"
              disabled={!actionable.length || busy}
              onClick={() => setUninstallOpen(true)}
            >
              <Trash2 className="size-3.5" />
              卸载
            </Button>

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={clearSelection}
              aria-label="清除选择"
            >
              <X className="size-3.5" />
            </Button>
          </>
        )}
      </div>

      {targetPicker ? (
        <AgentTargetDialog
          open={Boolean(targetPicker)}
          onOpenChange={(open) => {
            if (!open) setTargetPicker(null);
          }}
          title={
            targetPicker === "enable"
              ? `批量启用 ${actionable.length} 个 Skill`
              : `批量禁用 ${actionable.length} 个 Skill`
          }
          description={
            targetPicker === "enable"
              ? "选择要启用到的目标 Agent。"
              : "选择要从中禁用的目标 Agent，中央库原文件不受影响。"
          }
          confirmLabel={targetPicker === "enable" ? "确认启用" : "确认禁用"}
          agents={readyAgents}
          busy={busy}
          onConfirm={(agentIds) =>
            runForAgents(targetPicker === "enable", agentIds)
          }
        />
      ) : null}

      {libraryPath ? (
        <>
          <ExportDialog
            open={exportOpen}
            onOpenChange={setExportOpen}
            libraryPath={libraryPath}
            dirNames={exportable}
          />
          <UninstallDialog
            open={uninstallOpen}
            onOpenChange={setUninstallOpen}
            skills={selected}
            libraryPath={libraryPath}
          />
        </>
      ) : null}
    </div>
  );
}
