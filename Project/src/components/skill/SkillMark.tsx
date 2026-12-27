import { FileBox, FileSymlink, Link2, TriangleAlert } from "lucide-react";
import type { SkillSummary } from "@/types/ipc";
import { cn } from "@/lib/cn";

/** 同一套图标标示来源与异常，列表收窄时也能辨认。 */
export function SkillMark({
  skill,
  compact = false,
}: {
  skill: SkillSummary;
  compact?: boolean;
}) {
  const issue = skill.instances.some(
    (i) =>
      i.parseError || i.kind === "dangling" || i.kind === "externalDuplicate",
  );
  const [Icon, tone] = issue
    ? ([TriangleAlert, "bg-warning-subtle text-warning"] as const)
    : !skill.inCentralLibrary
      ? ([FileSymlink, "bg-info-subtle text-info"] as const)
      : skill.managedCount
        ? ([Link2, "bg-success-subtle text-success"] as const)
        : ([FileBox, "bg-accent-subtle text-accent"] as const);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center",
        compact ? "size-8 rounded-sm" : "size-10 rounded-md",
        tone,
      )}
    >
      <Icon className={compact ? "size-4" : "size-5"} />
    </span>
  );
}
