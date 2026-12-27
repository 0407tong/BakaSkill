import type { AgentDetection, LinkCell, SkillSummary } from "@/types/ipc";
import { cn } from "@/lib/cn";
import { SkillMark } from "./SkillMark";
import { SkillToggle } from "./SkillToggle";
import { Highlight } from "./Highlight";

export interface SkillListItemProps {
  skill: SkillSummary;
  cells: LinkCell[];
  selected: boolean;
  checked: boolean;
  onSelect: (id: string) => void;
  onToggleChecked: (id: string) => void;
  snippet?: string;
  keywords?: string;
  activeAgentId?: string | null;
  readyAgents?: readonly AgentDetection[];
}
export function SkillListItem({
  skill,
  selected,
  checked,
  onSelect,
  onToggleChecked,
  snippet,
  keywords,
  cells,
  activeAgentId,
  readyAgents,
}: SkillListItemProps) {
  return (
    <div
      className={cn(
        "mx-2 grid min-h-[68px] grid-cols-[16px_minmax(0,1fr)_104px_90px] items-center gap-3 border-b border-border px-1 py-2",
        selected
          ? "mx-0 rounded-md border-transparent bg-accent-subtle px-3 text-accent shadow-[inset_3px_0_var(--sh-accent)]"
          : checked
            ? "bg-accent-subtle/50"
            : "hover:bg-surface-hover",
      )}
    >
      <input
        type="checkbox"
        className="size-4"
        aria-label={`选择 ${skill.name} 以进行批量操作`}
        checked={checked}
        onChange={() => onToggleChecked(skill.id)}
      />
      <button
        onClick={() => onSelect(skill.id)}
        className="flex min-w-0 items-center gap-3 self-stretch text-left"
        title={skill.name}
      >
        <SkillMark compact skill={skill} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">
            <Highlight text={skill.name} keywords={keywords ?? ""} />
          </span>
          <span className="mt-1 block truncate text-xs text-fg-subtle">
            {snippet ? (
              <Highlight text={snippet} keywords={keywords ?? ""} />
            ) : (
              skill.description || "暂无描述"
            )}
          </span>
        </span>
      </button>
      <SkillToggle
        skill={skill}
        cells={cells}
        activeAgentId={activeAgentId}
        readyAgents={readyAgents}
      />
    </div>
  );
}
