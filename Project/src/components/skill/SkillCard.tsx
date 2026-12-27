import { cn } from "@/lib/cn";
import { SkillMark } from "./SkillMark";
import { SkillToggle } from "./SkillToggle";
import { Highlight } from "./Highlight";
import type { SkillListItemProps } from "./SkillListItem";
export function SkillCard({
  skill,
  cells,
  selected,
  checked,
  onSelect,
  onToggleChecked,
  snippet,
  keywords,
  activeAgentId,
  readyAgents,
}: SkillListItemProps) {
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-lg border bg-[var(--sh-panel)] p-4",
        selected || checked
          ? "border-accent ring-1 ring-accent/40"
          : "border-border hover:border-accent/50",
      )}
    >
      <div className="flex gap-2">
        <button
          onClick={() => onSelect(skill.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <SkillMark skill={skill} />
          <span className="min-w-0">
            <span
              title={skill.name}
              className="block truncate text-sm font-semibold"
            >
              <Highlight text={skill.name} keywords={keywords ?? ""} />
            </span>
            {skill.id !== skill.name && (
              <code className="block truncate text-[11px] text-fg-subtle">
                {skill.id}
              </code>
            )}
          </span>
        </button>
        <input
          type="checkbox"
          className="size-4"
          aria-label={`选择 ${skill.name} 以进行批量操作`}
          checked={checked}
          onChange={() => onToggleChecked(skill.id)}
        />
      </div>
      <button
        onClick={() => onSelect(skill.id)}
        className="line-clamp-2 min-h-10 text-left text-[13px] leading-5 text-fg-muted [overflow-wrap:anywhere]"
      >
        {snippet ? (
          <Highlight text={snippet} keywords={keywords ?? ""} />
        ) : (
          skill.description || "暂无描述"
        )}
      </button>
      <div className="mt-auto flex items-center justify-between border-t border-border pt-2">
        <SkillToggle
          skill={skill}
          cells={cells}
          activeAgentId={activeAgentId}
          readyAgents={readyAgents}
        />
      </div>
    </article>
  );
}
