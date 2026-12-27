import {
  LayoutGrid,
  Table2,
  Tags,
  Bot,
  BookMarked,
  Settings,
  HardDrive,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { navigate } from "@/store/workspace";
import { useViewStore, type AppView } from "@/store/viewStore";
import { useConfig, useLibraryStats, useLinkMatrix } from "@/lib/queries";
import { DEFAULT_BACKGROUND } from "@/lib/background";
import { needsReview } from "@/lib/skillFilter";

const items: { id: AppView; label: string; icon: typeof Tags }[] = [
  { id: "skills", label: "我的 Skills", icon: LayoutGrid },
  { id: "mapping", label: "映射矩阵", icon: Table2 },
  { id: "tags", label: "标签", icon: Tags },
  { id: "agents", label: "Agent 管理", icon: Bot },
  { id: "backup", label: "GitHub 备份", icon: BookMarked },
  { id: "settings", label: "设置", icon: Settings },
];

export function Sidebar() {
  const {
    sidebarCollapsed: collapsed,
    activeView,
    backgroundMode,
  } = useViewStore();
  const path = useConfig().data?.centralLibraryPath ?? null;
  const stats = useLibraryStats(path);
  const issues =
    useLinkMatrix().data?.rows.filter((r) =>
      r.cells.some((c) => needsReview(c.state)),
    ).length ?? 0;
  const status = !path
    ? "设置中央库"
    : stats.isPending
      ? "正在校验…"
      : stats.isError
        ? "中央库不可用"
        : stats.data.initialized
          ? "中央库可用"
          : "尚未初始化";
  return (
    <aside
      id="sidebar"
      className={cn(
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-[var(--rail)]",
        collapsed ? "w-16" : "w-52",
      )}
    >
      <nav
        aria-label="主导航"
        className="min-h-0 shrink-0 space-y-1 overflow-auto p-3"
      >
        {items.map(({ id, label, icon: Icon }) => (
          <div key={id}>
            {id === "agents" && (
              <div
                className={cn(
                  "mx-3 mt-5 mb-2 text-[11px] font-semibold tracking-wider text-fg-subtle",
                  collapsed && "border-t border-border",
                )}
              >
                {!collapsed && "管理"}
              </div>
            )}
            <button
              aria-label={label}
              title={collapsed ? label : undefined}
              aria-current={activeView === id ? "page" : undefined}
              onClick={() => navigate(id)}
              className={cn(
                "flex h-10 w-full items-center gap-3 rounded-sm text-[13px]",
                collapsed ? "justify-center" : "px-3",
                activeView === id
                  ? "bg-accent-subtle font-semibold text-accent"
                  : "text-fg-muted hover:bg-surface-hover",
              )}
            >
              <Icon className="size-[17px]" />
              {!collapsed && label}
              {id === "mapping" && issues > 0 && !collapsed && (
                <span
                  className="ml-auto rounded-xs bg-warning-subtle px-1.5 text-xs text-warning"
                  title="待处理的 Skill 数量"
                >
                  {issues}
                </span>
              )}
            </button>
          </div>
        ))}
      </nav>
      <div className="flex-1" />
      {!collapsed && backgroundMode === "none" && (
        <img
          src={DEFAULT_BACKGROUND}
          alt=""
          className="h-[30%] max-h-60 min-h-0 w-full shrink object-cover object-[82%_center] [mask-image:linear-gradient(transparent,black_43%)] dark:brightness-65"
        />
      )}
      <button
        title={path ?? status}
        onClick={() => navigate("settings")}
        className="flex shrink-0 flex-col gap-1.5 border-t border-border px-5 py-4 text-left hover:bg-surface-hover"
      >
        {collapsed ? (
          <HardDrive className="size-5" />
        ) : (
          <>
            <span
              className={cn(
                "flex items-center gap-2 text-xs font-semibold",
                stats.data?.initialized && !stats.isError
                  ? "text-success"
                  : "text-warning",
              )}
            >
              <span className="size-2 rounded-full bg-current" />
              {status}
            </span>
            {path && (
              <code className="w-full truncate text-[11px] text-fg-subtle">
                {path}
              </code>
            )}
          </>
        )}
      </button>
    </aside>
  );
}
