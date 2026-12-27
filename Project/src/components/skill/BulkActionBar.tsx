import { useState } from "react";
import { Download, Ellipsis, Power, PowerOff, Trash2, X } from "lucide-react";
import { AgentTargetDialog } from "./AgentTargetDialog";
import { UninstallDialog } from "./UninstallDialog";
import { ExportDialog } from "@/components/transfer/ExportDialog";
import { Button } from "@/components/ui/Button";
import { useConfig } from "@/lib/queries";
import { useChanges } from "@/lib/useChanges";
import { batchChanges } from "@/lib/changes";
import { useSkillStore } from "@/store/skillStore";
import { requestLeave, navigate } from "@/store/workspace";
import type { AgentDetection, SkillSummary } from "@/types/ipc";

export function BulkActionBar({
  selected,
  activeAgent,
  readyAgents,
  searching,
}: {
  selected: SkillSummary[];
  activeAgent: AgentDetection | null;
  readyAgents: AgentDetection[];
  searching: boolean;
}) {
  const root = useConfig().data?.centralLibraryPath;
  const clear = useSkillStore((s) => s.clearSelection);
  const { run, busy } = useChanges();
  const [task, setTask] = useState<{
    kind: "enable" | "disable" | "export" | "remove";
    items: SkillSummary[];
  } | null>(null);
  if (!root) return null;
  const targets = activeAgent
    ? readyAgents.filter((a) => a.id === activeAgent.id)
    : readyAgents;
  const dirs = selected.filter((s) => s.inCentralLibrary).map((s) => s.dirName);
  const disabled = searching || busy || !dirs.length;
  function launch(kind: "enable" | "disable" | "export" | "remove") {
    if (disabled || !root) return;
    requestLeave(() => {
      if ((kind === "enable" || kind === "disable") && targets.length === 1) {
        void run(
          root,
          batchChanges(
            dirs,
            targets.map((a) => a.id),
            kind === "enable",
          ),
        );
      } else setTask({ kind, items: selected });
    });
  }
  const frozen =
    task?.items.filter((s) => s.inCentralLibrary).map((s) => s.dirName) ?? [];
  const close = (open: boolean) => {
    if (!open) setTask(null);
  };
  return (
    <div className="flex w-full flex-wrap items-center gap-2 py-2 text-xs">
      <span className="font-semibold text-accent">
        已选 {selected.length} 个
      </span>
      <span className="text-fg-muted">
        {activeAgent?.displayName ??
          (targets.length === 1
            ? targets[0]?.displayName
            : `${targets.length} 个可选 Agent`)}
      </span>
      {selected.length > dirs.length && (
        <span className="text-warning">
          跳过 {selected.length - dirs.length} 个库外项
        </span>
      )}
      <div className="ml-auto flex items-center gap-1">
        {targets.length ? (
          <>
            <Button
              size="sm"
              disabled={disabled}
              onClick={() => launch("enable")}
            >
              <Power className="size-3.5" />
              启用
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => launch("disable")}
            >
              <PowerOff className="size-3.5" />
              停用
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={() => navigate("agents")}>
            配置 Agent
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={() => launch("export")}
        >
          <Download className="size-3.5" />
          导出
        </Button>
        <details className="relative">
          <summary
            aria-label="更多批量操作"
            className="grid size-7 cursor-pointer list-none place-items-center"
          >
            <Ellipsis className="size-4" />
          </summary>
          <div className="absolute top-full right-0 z-10 rounded-md border border-border bg-[var(--sh-panel)] p-1 shadow-lg">
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              className="text-danger"
              onClick={(e) => {
                e.currentTarget.closest("details")?.removeAttribute("open");
                launch("remove");
              }}
            >
              <Trash2 className="size-4" />
              卸载
            </Button>
          </div>
        </details>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="清除选择"
          onClick={clear}
        >
          <X className="size-4" />
        </Button>
      </div>
      {task && (task.kind === "enable" || task.kind === "disable") && (
        <AgentTargetDialog
          open
          onOpenChange={close}
          agents={targets}
          busy={busy}
          title={`批量${task.kind === "enable" ? "启用" : "停用"} ${frozen.length} 个 Skill`}
          description="只处理勾选的目标。遇到冲突会保留原文件并列入结果。"
          confirmLabel={task.kind === "enable" ? "确认启用" : "确认停用"}
          onConfirm={(ids) => {
            void run(root, batchChanges(frozen, ids, task.kind === "enable"));
            setTask(null);
          }}
        />
      )}
      {task?.kind === "export" && (
        <ExportDialog
          open
          onOpenChange={close}
          libraryPath={root}
          dirNames={frozen}
        />
      )}
      {task?.kind === "remove" && (
        <UninstallDialog
          open
          onOpenChange={close}
          skills={task.items}
          libraryPath={root}
        />
      )}
    </div>
  );
}
