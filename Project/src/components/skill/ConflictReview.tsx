import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalloutPath } from "./PathLine";
import { Button } from "@/components/ui/Button";
import { call } from "@/lib/ipc";
import { refreshLibrary } from "@/lib/queries";
import { formatTimestamp } from "@/lib/format";
import { closePanel } from "@/store/workspace";
import type { ConflictPreview } from "@/types/ipc";

export function ConflictReview({
  agentId,
  agentName,
  dirName,
  root,
}: {
  agentId: string;
  agentName: string;
  dirName: string;
  root: string;
}) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState<string | null>(null);
  const args = { agentId, skillDirName: dirName };
  const preview = useQuery({
    queryKey: ["conflict", root, agentId, dirName],
    queryFn: () => call<ConflictPreview>("link_conflict_preview", args),
    staleTime: 0,
    retry: false,
    refetchOnReconnect: false,
  });
  const apply = useMutation({
    mutationFn: (revision: string) =>
      call<string>("link_conflict_apply", { ...args, revision }),
    onSuccess: (path) =>
      toast.success("已建立链接，原副本已备份", {
        description: path,
        duration: 10000,
      }),
    onError: (err) => toast.error(err.message, { duration: 12000 }),
    onSettled: () => {
      void refreshLibrary(client);
    },
  });
  const data = preview.data;
  if (apply.isSuccess)
    return (
      <div className="space-y-4">
        <p className="text-success">链接已建立，原副本可从下方位置找回。</p>
        <CalloutPath label="备份位置" path={apply.data} />
        <Button onClick={closePanel}>完成</Button>
      </div>
    );
  if (preview.isError)
    return (
      <div
        role="alert"
        className="space-y-3 text-danger [overflow-wrap:anywhere]"
      >
        {preview.error.message}
        <Button onClick={() => void preview.refetch()}>重新核对</Button>
      </div>
    );
  if (!data || preview.isFetching) return <p>正在读取两侧文件…</p>;
  const same = data.central.manifest === data.local.manifest;
  const confirmed = confirm === data.revision;
  return (
    <div className="space-y-4 text-[13px]">
      <p className="leading-relaxed text-fg-muted">
        {agentName} 中有独立的同名目录。保留现状时，两份文件各自更新。
      </p>
      <div className="divide-y divide-border rounded-md border border-border bg-[var(--sh-panel)]">
        {(
          [
            ["中央库", data.central],
            [agentName + " 副本", data.local],
          ] as const
        ).map(([label, side]) => (
          <div key={label} className="space-y-1 p-3">
            <CalloutPath label={label} path={side.path} />
            <span className="text-xs text-fg-subtle">
              {side.files} 个文件 · {formatTimestamp(side.modified)}
            </span>
          </div>
        ))}
      </div>
      <details className="rounded-md border border-border bg-[var(--sh-panel)] p-3">
        <summary className="cursor-pointer font-medium text-accent">
          查看文件差异 · {data.localOnly.length} 项新增，{data.changed.length}{" "}
          项不同
        </summary>
        {(
          [
            ["仅副本", data.localOnly],
            ["仅中央库", data.centralOnly],
            ["内容不同", data.changed],
          ] as const
        ).map(
          ([title, files]) =>
            files.length > 0 && (
              <div className="mt-3" key={title}>
                <strong>
                  {title} · {files.length}
                </strong>
                {files.map((file) => (
                  <div
                    className="font-mono text-xs [overflow-wrap:anywhere]"
                    key={file}
                  >
                    {file}
                  </div>
                ))}
              </div>
            ),
        )}
        <p className="mt-3 font-semibold">
          SKILL.md · {same ? "内容相同" : "内容不同"}
        </p>
        {!same &&
          [data.central, data.local].map((side, i) => (
            <div key={side.path} className="mt-2">
              <span>{i ? "Agent 副本" : "中央库"}</span>
              <pre className="mt-1 max-h-52 overflow-auto rounded-sm bg-bg-subtle p-2 text-xs break-all whitespace-pre-wrap select-text">
                {side.manifest ?? "缺少 SKILL.md"}
              </pre>
            </div>
          ))}
      </details>
      <div className="space-y-2 rounded-md bg-warning-subtle p-3 leading-relaxed text-warning">
        <strong>{confirmed ? "确认备份并建立链接" : "原目录仍保留"}</strong>
        <p>
          即使 SKILL.md 相同，也请检查脚本和模板。接入后，{agentName}{" "}
          将使用中央库的内容，当前副本移到扫描目录之外。
        </p>
        {confirmed && <CalloutPath label="将备份到" path={data.backupPath} />}
      </div>
      {apply.error && (
        <p role="alert" className="text-danger [overflow-wrap:anywhere]">
          {apply.error.message}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={apply.isPending} variant="ghost" onClick={closePanel}>
          保留现状
        </Button>
        {apply.isError ? (
          <Button
            onClick={() => {
              apply.reset();
              setConfirm(null);
              void preview.refetch();
            }}
          >
            重新核对
          </Button>
        ) : (
          <Button
            disabled={apply.isPending}
            onClick={() =>
              confirmed
                ? apply.mutate(data.revision)
                : setConfirm(data.revision)
            }
          >
            {apply.isPending
              ? "正在备份…"
              : confirmed
                ? "确认备份并接入"
                : "预览备份与接入"}
          </Button>
        )}
      </div>
    </div>
  );
}
