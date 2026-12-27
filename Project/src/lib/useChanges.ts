import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { call } from "./ipc";
import { reconcile } from "./changes";
import { queryKeys } from "./queries";
import { useWorkspace, showReport, type Outcome } from "@/store/workspace";
import { useSkillStore } from "@/store/skillStore";
import type { LinkChange, LinkResult, ScanReport } from "@/types/ipc";

export function useChanges() {
  const client = useQueryClient();
  const busy = useWorkspace((s) => s.running);
  async function run(
    root: string,
    changes: LinkChange[],
    previous: Outcome[] = [],
  ) {
    if (!changes.length || useWorkspace.getState().running) return;
    useWorkspace.setState({ running: true });
    const snapshot = changes.map((c) => ({ ...c }));
    try {
      let results: LinkResult[] = [];
      let reason: string | undefined;
      try {
        results = await call<LinkResult[]>("link_apply_changes", {
          libraryPath: root,
          changes: snapshot,
        });
      } catch (error) {
        reason = error instanceof Error ? error.message : "无法执行操作。";
      }
      const rows = reconcile(snapshot, results, previous, reason);
      useWorkspace.setState({ report: { root, rows } });
      const done = new Set(snapshot.map((c) => c.skillDirName));
      for (const { change, result } of rows) {
        if (["failed", "skipped", "notRun"].includes(result.action))
          done.delete(change.skillDirName);
      }
      const scan = client.getQueryData<ScanReport>(queryKeys.scan(root));
      const completed = new Set(
        scan?.skills.filter((s) => done.has(s.dirName)).map((s) => s.id),
      );
      const store = useSkillStore.getState();
      store.setSelectedIds(
        store.selectedIds.filter((id) => !completed.has(id)),
      );
      if (snapshot.length === 1 && !previous.length && done.size) {
        toast.success(
          snapshot[0]?.enabled ? "已启用，校验通过" : "已停用，校验通过",
        );
      } else showReport();
      await client.invalidateQueries({ queryKey: ["scan"] });
      await client.invalidateQueries({ queryKey: queryKeys.matrix });
    } finally {
      useWorkspace.setState({ running: false });
    }
  }
  return { run, busy };
}
