import {
  CodeXml,
  FileText,
  PenLine,
  Database,
  Sparkles,
  FileBox,
} from "lucide-react";
import type { SkillSummary } from "@/types/ipc";
import { cn } from "@/lib/cn";
const marks = [
  [/code|review|git|代码/i, CodeXml, "bg-accent-subtle text-accent"],
  [/pdf|doc|文件|文档/i, FileText, "bg-warning-subtle text-warning"],
  [
    /writ|mark|写|翻译/i,
    PenLine,
    "bg-[#f1eaff] text-[#704aba] dark:bg-[#49336d] dark:text-[#d1b6ff]",
  ],
  [/data|excel|表格|数据/i, Database, "bg-success-subtle text-success"],
  [/ui|design|image|设计|图/i, Sparkles, "bg-info-subtle text-info"],
  [/.*/, FileBox, "bg-accent-subtle text-accent"],
] as const;
export function SkillMark({
  skill,
  compact = false,
}: {
  skill: SkillSummary;
  compact?: boolean;
}) {
  const [, Icon, color] =
    marks.find(([pattern]) => pattern.test(skill.name)) ?? marks[5];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-md",
        compact ? "size-[34px]" : "size-10",
        color,
      )}
    >
      <Icon className="size-[18px]" />
    </span>
  );
}
