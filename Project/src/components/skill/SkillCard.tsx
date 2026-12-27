import { SkillMark } from "@/components/skill/SkillMark";
import { AlertTriangle } from "lucide-react";

import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { SkillBadges } from "@/components/skill/SkillBadges";
import { SkillToggle } from "@/components/skill/SkillToggle";
import { Highlight } from "@/components/skill/Highlight";
import { formatTimestamp } from "@/lib/format";
import type { AgentDetection, LinkState, SkillSummary } from "@/types/ipc";

export interface SkillCardProps {
  skill: SkillSummary;
  selected: boolean;
  /** 是否被勾选参与批量操作（与 `selected` 是两件事） */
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

/**
 * 网格视图中的单个 Skill 卡片。
 *
 * 卡片上并排放三样各司其职的信息：来源徽章（在哪）、启停开关（状态）、
 * 更新时间的次要信息。**必须显示来源**——只显示名称的话，用户无法区分
 * 中央库中的 Skill 与 Agent 目录里的外部副本，这正是链接透明化要解决的问题。
 */
export function SkillCard({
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
}: SkillCardProps) {
  const path = skill.centralPath ?? skill.instances[0]?.path;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        // Agent 选择弹窗由 Portal 渲染，弹窗内的点击不能顺带打开卡片。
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
        // **不设固定高度**：卡片高度由内容决定，虚拟化通过 measureElement
        // 实测行高。写成固定高度会让"选中后多出的徽章换行"把内容挤出去，
        // 而绝对定位的行不会给溢出让位，结果是盖住下一行。
        //
        // min-w-0：网格项默认 min-width:auto，内容（如长路径）能把单元撑宽。
        "group flex min-w-0 cursor-pointer flex-col gap-2.5 overflow-hidden rounded-xl border bg-surface p-4 shadow-sm",
        "transition-[border-color,box-shadow,background-color] outline-none",
        "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
        selected
          ? "border-accent bg-accent-subtle ring-1 ring-inset ring-accent"
          : "border-border hover:border-accent/50 hover:shadow-md",
        checked &&
          !selected &&
          "border-accent/70 ring-1 ring-inset ring-accent/20",
      )}
    >
      <div className="flex items-center gap-2.5">
        <SkillMark skill={skill} />
        <div className="min-w-0 flex-1">
          <div
            className="truncate text-[15px] font-bold text-fg"
            title={skill.name}
          >
            <Highlight text={skill.name} keywords={keywords ?? ""} />
          </div>
          {skill.id !== skill.name && (
            <div
              title={skill.id}
              className="truncate font-mono text-[11px] text-fg-subtle"
            >
              {skill.id}
            </div>
          )}
        </div>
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
            "opacity-0 transition-opacity group-hover:opacity-100",
            checked && "opacity-100",
            "focus-visible:opacity-100",
          )}
        />
        <SkillToggle
          skill={skill}
          activeAgentId={activeAgentId}
          activeAgentState={activeAgentState}
          readyAgents={readyAgents}
        />
      </div>

      {/* 搜索时显示正文片段（那才是"为什么命中"），平时显示描述 */}
      <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-fg-muted [overflow-wrap:anywhere]">
        {snippet ? (
          <Highlight text={snippet} keywords={keywords ?? ""} />
        ) : (
          (skill.description ?? (
            <span className="text-fg-subtle">暂无描述</span>
          ))
        )}
      </p>

      {skill.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {skill.tags.slice(0, 4).map((tag) => (
            <Badge key={tag} variant="default" title={tag}>
              {tag}
            </Badge>
          ))}
          {skill.tags.length > 4 ? (
            <Badge variant="outline">+{skill.tags.length - 4}</Badge>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2.5">
        <SkillBadges skill={skill} />
        {skill.updatedAt ? (
          <span className="shrink-0 text-[11px] text-fg-subtle">
            {formatTimestamp(skill.updatedAt)}
          </span>
        ) : null}
      </div>

      {skill.instances.some((i) => i.parseError) ? (
        <div className="flex items-start gap-1 text-[11px] text-warning">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" />
          <span className="line-clamp-2">
            SKILL.md 解析异常，元数据可能不完整
          </span>
        </div>
      ) : null}

      {path && (
        <div
          title={path}
          className="truncate font-mono text-[11px] text-fg-subtle"
        >
          {path}
        </div>
      )}
    </div>
  );
}
