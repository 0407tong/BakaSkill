import { SkillMark } from "@/components/skill/SkillMark";
import { AlertTriangle } from "lucide-react";

import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { SkillBadges } from "@/components/skill/SkillBadges";
import { SkillToggle } from "@/components/skill/SkillToggle";
import { Highlight } from "@/components/skill/Highlight";
import { formatTimestamp } from "@/lib/format";
import type { AgentDetection, LinkState, SkillSummary } from "@/types/ipc";

export interface SkillListItemProps {
  skill: SkillSummary;
  selected: boolean;
  checked: boolean;
  onSelect: (id: string) => void;
  onToggleChecked: (id: string) => void;
  /** 全文搜索命中时的正文片段；有则**替代**描述显示 */
  snippet?: string;
  /** 用于高亮的关键词 */
  keywords?: string;
  activeAgentId?: string | null;
  activeAgentState?: LinkState;
  readyAgents?: readonly AgentDetection[];
}

/** 列表视图中的单行。信息密度高于卡片，用于快速扫读大量 Skill。 */
export function SkillListItem({
  skill,
  selected,
  checked,
  onSelect,
  onToggleChecked,
  snippet,
  keywords,
  activeAgentId,
  activeAgentState,
  readyAgents,
}: SkillListItemProps) {
  const hasParseError = skill.instances.some((i) => i.parseError);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        if (e.currentTarget.contains(e.target as Node)) onSelect(skill.id);
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(skill.id);
        }
      }}
      className={cn(
        "group/row flex cursor-pointer items-center gap-2 overflow-hidden border-b border-border px-3 py-3 @2xl/list:gap-3",
        "transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
        // sh-row：铺了背景图时给行加上与网格卡片同款的半透明底（见 globals.css）。
        // 行本来只有一条下边框、不带背景，图模式下会完全透出插画而看不清；
        // 选中态另用 sh-row-selected，因为它在图模式下要盖过那层底。
        "sh-row",
        selected
          ? "sh-row-selected bg-accent-subtle"
          : "hover:bg-surface-hover",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          e.stopPropagation();
          onToggleChecked(skill.id);
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label={`选择 ${skill.name} 以进行批量操作`}
        className={cn(
          "size-4 shrink-0 cursor-pointer accent-[var(--sh-accent)]",
          "opacity-0 transition-opacity group-hover/row:opacity-100",
          checked && "opacity-100",
          "focus-visible:opacity-100",
        )}
      />

      <SkillMark skill={skill} compact />
      <div className="min-w-0 flex-[2]">
        <div
          className="truncate text-sm font-semibold text-fg"
          title={skill.name}
        >
          <Highlight text={skill.name} keywords={keywords ?? ""} />
        </div>
        {skill.id !== skill.name && (
          <div
            className="truncate font-mono text-[11px] text-fg-subtle"
            title={skill.id}
          >
            {skill.id}
          </div>
        )}
      </div>

      {/* 搜索时显示正文片段（那才是"为什么命中"），平时显示描述 */}
      <div className="hidden min-w-0 flex-[3] truncate text-[13px] text-fg-muted @xl/list:block">
        {snippet ? (
          <Highlight text={snippet} keywords={keywords ?? ""} />
        ) : (
          (skill.description ?? (
            <span className="text-fg-subtle">暂无描述</span>
          ))
        )}
      </div>

      <div className="hidden max-w-36 flex-wrap items-center gap-1 @4xl/list:flex">
        {skill.tags.slice(0, 2).map((tag) => (
          <Badge key={tag} variant="default" title={tag}>
            {tag}
          </Badge>
        ))}
      </div>

      <div className="flex w-20 shrink-0 @md/list:w-40 items-center gap-1">
        <SkillBadges skill={skill} />
      </div>

      <span className="hidden w-28 shrink-0 text-right text-[11px] text-fg-subtle @3xl/list:block">
        {skill.updatedAt ? formatTimestamp(skill.updatedAt) : "—"}
      </span>

      <SkillToggle
        skill={skill}
        activeAgentId={activeAgentId}
        activeAgentState={activeAgentState}
        readyAgents={readyAgents}
      />

      {hasParseError ? (
        <AlertTriangle
          className="size-3.5 shrink-0 text-warning"
          aria-label="SKILL.md 解析异常"
        />
      ) : null}
    </div>
  );
}
