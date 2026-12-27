import type { LinkAction, LinkCell, LinkChange, LinkResult } from "@/types/ipc";
import type { Outcome } from "@/store/workspace";

export const actions: Record<LinkAction, string> = {
  enabled: "启用成功",
  disabled: "停用成功",
  alreadyInState: "无需更改",
  failed: "失败",
  skipped: "跳过",
  notRun: "未执行",
};
export function changesFor(
  dir: string,
  cells: readonly LinkCell[],
  desired: Record<string, boolean>,
): LinkChange[] {
  return cells.flatMap((c) => {
    const enabled = desired[c.agentId];
    if (
      enabled === undefined ||
      !["valid", "absent"].includes(c.state) ||
      enabled === (c.state === "valid")
    )
      return [];
    return [{ skillDirName: dir, agentId: c.agentId, enabled }];
  });
}
export function batchChanges(
  dirs: readonly string[],
  ids: readonly string[],
  enabled: boolean,
): LinkChange[] {
  return [...new Set(dirs)].flatMap((skillDirName) =>
    [...new Set(ids)].map((agentId) => ({ skillDirName, agentId, enabled })),
  );
}
export function failedChanges(outcomes: readonly Outcome[]) {
  return outcomes
    .filter((r) => r.result.action === "failed")
    .map((r) => r.change);
}
function key(dir: string, id: string) {
  return JSON.stringify([dir, id]);
}
export function reconcile(
  changes: LinkChange[],
  results: LinkResult[],
  previous: Outcome[] = [],
  error = "未收到执行结果，请重新核对。",
): Outcome[] {
  const map = new Map(results.map((r) => [key(r.skillId, r.agentId), r]));
  const next = new Map(
    previous.map((row) => [
      key(row.change.skillDirName, row.change.agentId),
      row,
    ]),
  );
  for (const change of changes) {
    const id = key(change.skillDirName, change.agentId);
    const result: LinkResult = map.get(id) ?? {
      skillId: change.skillDirName,
      agentId: change.agentId,
      linkPath: "",
      targetPath: "",
      action: "notRun",
      message: error,
      errorKind: null,
    };
    next.set(id, { change, result });
  }
  return [...next.values()];
}
