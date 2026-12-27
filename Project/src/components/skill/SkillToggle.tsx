import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  CircleMinus,
  GitBranch,
  FolderInput,
} from "lucide-react";
import { Switch } from "@/components/ui/Switch";
import { useConfig, useSetLinkEnabled } from "@/lib/queries";
import { coverage, stateLabel, needsReview } from "@/lib/skillFilter";
import { navigate, showSkill, useWorkspace } from "@/store/workspace";
import { cn } from "@/lib/cn";
import type { SkillSummary, LinkCell, AgentDetection } from "@/types/ipc";

export function SkillToggle({
  skill,
  cells,
  readyAgents = [],
  activeAgentId,
}: {
  skill: SkillSummary;
  cells: LinkCell[];
  readyAgents?: readonly AgentDetection[];
  activeAgentId?: string | null;
}) {
  const { count, total, issue } = coverage(
    cells,
    readyAgents.map((a) => a.id),
  );
  const active = activeAgentId
    ? cells.find((c) => c.agentId === activeAgentId)
    : null;
  const problem = activeAgentId
    ? active && needsReview(active.state)
      ? active
      : null
    : issue;
  const malformed = skill.instances.some(
    (i) => i.parseError && (!activeAgentId || i.agentId === activeAgentId),
  );
  const local = !skill.inCentralLibrary;
  const single = !!activeAgentId;
  const on = single ? active?.state === "valid" : count > 0;
  const partial = !single && on && count < total;
  const unknown = single ? !active : total > 0 && cells.length < total;
  const status = problem
    ? stateLabel[problem.state]
    : malformed
      ? "解析异常"
      : local
        ? "待纳入"
        : unknown
          ? "待校验"
          : partial
            ? "部分启用"
            : on
              ? "已启用"
              : "未启用";
  const Icon =
    problem || malformed
      ? AlertTriangle
      : local
        ? FolderInput
        : partial
          ? GitBranch
          : on
            ? CheckCircle2
            : CircleMinus;
  const toggle = useSetLinkEnabled();
  const busy = useWorkspace((s) => s.running);
  const root = useConfig().data?.centralLibraryPath;
  const open = () =>
    showSkill(
      skill.id,
      problem?.agentId ?? activeAgentId ?? null,
      problem?.state === "conflict" ? "review" : "assign",
    );
  return (
    <>
      <button
        className={cn(
          "inline-flex items-center justify-center gap-1 text-xs hover:underline",
          problem || malformed
            ? "text-warning"
            : local || partial
              ? "text-accent"
              : on
                ? "text-success"
                : "text-fg-subtle",
        )}
        onClick={open}
      >
        <Icon className="size-3.5" />
        {status}
      </button>
      <div className="flex items-center justify-end">
        {!total ||
        (single && !readyAgents.some((a) => a.id === activeAgentId)) ? (
          <button
            className="text-xs text-accent"
            onClick={() => navigate("agents")}
          >
            配置 Agent
          </button>
        ) : local ? (
          <button className="text-xs text-accent" onClick={open}>
            {problem ? "查看" : "核对副本"}
          </button>
        ) : single && active && ["valid", "absent"].includes(active.state) ? (
          <Switch
            size="sm"
            aria-label={`${on ? "停用" : "启用"} ${skill.name}`}
            checked={on}
            disabled={busy || toggle.isPending || !root}
            onCheckedChange={(enabled) =>
              toggle.mutate({
                skillDirName: skill.dirName,
                agentIds: [active.agentId],
                enabled,
              })
            }
          />
        ) : (
          <button
            className="inline-flex items-center gap-1 rounded-sm px-1 py-1.5 text-[13px] font-semibold tabular-nums hover:bg-accent-subtle hover:text-accent"
            aria-label={
              unknown
                ? `${skill.name} · 等待校验`
                : `${skill.name} · 已启用 ${count}/${total}，调整分配`
            }
            onClick={() => showSkill(skill.id, activeAgentId ?? null)}
          >
            {single ? "查看" : unknown ? "待校验" : `${count} / ${total}`}
            <ChevronRight className="size-3.5 text-fg-subtle" />
          </button>
        )}
      </div>
    </>
  );
}
