import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { actions, failedChanges } from "@/lib/changes";
import { useChanges } from "@/lib/useChanges";
import { useConfig, useLinkMatrix } from "@/lib/queries";
import { showSkill, useWorkspace } from "@/store/workspace";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { LinkAction } from "@/types/ipc";

export function ChangeReport() {
  const report = useWorkspace((s) => s.report);
  const config = useConfig();
  const matrix = useLinkMatrix().data;
  const { run, busy } = useChanges();
  if (!report || config.data?.centralLibraryPath !== report.root)
    return <p>当前中央库暂无任务记录。</p>;
  const { root, rows } = report;
  const retry = failedChanges(rows);
  const counts = rows.reduce(
    (map, { result: r }) => map.set(r.action, (map.get(r.action) ?? 0) + 1),
    new Map<LinkAction, number>(),
  );
  const skillIds = new Map(matrix?.rows.map((r) => [r.dirName, r.skillId]));
  const agents = new Map(matrix?.agents.map((a) => [a.id, a.displayName]));
  const ids = new Set(rows.map((r) => r.change.agentId));
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">共 {rows.length} 项链接操作</h2>
      <p className="text-sm text-fg-muted">
        {[...ids].map((id) => agents.get(id) ?? id).join("、")}
      </p>
      <div className="flex flex-wrap gap-2">
        {[...counts].map(([key, n]) => (
          <span
            key={key}
            className={cn(
              "rounded-sm px-2 py-1 text-xs font-semibold",
              key === "failed"
                ? "bg-danger-subtle text-danger"
                : key === "skipped" || key === "notRun"
                  ? "bg-warning-subtle text-warning"
                  : "bg-success-subtle text-success",
            )}
          >
            {n} 项{actions[key]}
          </span>
        ))}
      </div>
      {retry.length > 0 && (
        <Button disabled={busy} onClick={() => void run(root, retry, rows)}>
          重试 {retry.length} 项失败操作
        </Button>
      )}
      <div className="divide-y divide-border rounded-md border border-border bg-[var(--sh-panel)]">
        {rows.map(({ change, result: r }) => {
          const failed = r.action === "failed";
          const skipped = r.action === "skipped" || r.action === "notRun";
          const Icon = failed
            ? XCircle
            : skipped
              ? AlertTriangle
              : CheckCircle2;
          const skill = skillIds.get(change.skillDirName);
          return (
            <div
              key={JSON.stringify([change.skillDirName, change.agentId])}
              className="flex items-start gap-2 p-3 text-[13px]"
            >
              <Icon
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  failed
                    ? "text-danger"
                    : skipped
                      ? "text-warning"
                      : "text-success",
                )}
              />
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <strong>{change.skillDirName}</strong>
                <p className="text-xs text-fg-muted">
                  {agents.get(change.agentId) ?? change.agentId} ·{" "}
                  {change.enabled ? "启用" : "停用"} · {actions[r.action]}
                </p>
                <p className="mt-1 text-xs text-fg-subtle">
                  {r.message ||
                    (failed
                      ? "执行失败，请检查目录权限。"
                      : skipped
                        ? "未更改，请核对入口。"
                        : "链接状态已校验")}
                </p>
                {skipped && skill && (
                  <button
                    className="mt-1 text-xs font-medium text-accent"
                    onClick={() =>
                      showSkill(
                        skill,
                        change.agentId,
                        matrix?.rows
                          .find((row) => row.skillId === skill)
                          ?.cells.find((c) => c.agentId === change.agentId)
                          ?.state === "conflict"
                          ? "review"
                          : "assign",
                      )
                    }
                  >
                    核对入口 →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
