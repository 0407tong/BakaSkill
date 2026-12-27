import {
  Boxes,
  HardDrive,
  Loader2,
  Network,
  Settings,
  Tags,
  WifiOff,
} from "lucide-react";

import assistant from "@/assets/skill-assistant.svg";
import { cn } from "@/lib/cn";
import { Tooltip } from "@/components/ui/Tooltip";
import { useConfig, usePing, useSkillsScan } from "@/lib/queries";
import { useViewStore, type AppView } from "@/store/viewStore";

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ElementType;
  hint?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "skills", label: "我的 Skills", icon: Boxes },
  { id: "tags", label: "标签", icon: Tags },
  {
    id: "mapping",
    label: "映射矩阵",
    icon: Network,
    hint: "查看每个 Skill 在各 Agent 中的链接状态",
  },
  {
    id: "settings",
    label: "设置",
    icon: Settings,
    hint: "中央库路径 / Agent / 同步",
  },
];

export function Sidebar() {
  const collapsed = useViewStore((s) => s.sidebarCollapsed);
  const activeView = useViewStore((s) => s.activeView);
  const setActiveView = useViewStore((s) => s.setActiveView);

  return (
    <aside
      id="sidebar"
      className={cn(
        "sh-frost flex shrink-0 flex-col rounded-xl border border-border bg-surface shadow-sm",
        "motion-safe:transition-[width] duration-150 ease-out",
        collapsed ? "w-16" : "w-52",
      )}
    >
      <nav
        aria-label="主导航"
        className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const button = (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 w-full shrink-0 items-center gap-3 rounded-md text-sm transition-colors",
                collapsed ? "justify-center px-0" : "px-2.5",
                active
                  ? "bg-accent-subtle font-bold text-accent"
                  : "text-fg-muted hover:bg-surface-hover hover:text-fg",
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full",
                  active
                    ? "bg-accent text-accent-fg"
                    : "border border-border bg-bg-subtle",
                )}
              >
                <Icon className="size-4" />
              </span>
              {!collapsed ? (
                <span className="truncate">{item.label}</span>
              ) : null}
            </button>
          );

          if (!collapsed) return button;
          return (
            <Tooltip
              key={item.id}
              label={item.hint ? `${item.label} — ${item.hint}` : item.label}
              side="right"
            >
              {button}
            </Tooltip>
          );
        })}

        {!collapsed && <LibrarySummary />}
      </nav>
      {!collapsed && (
        <img src={assistant} alt="" className="mx-auto mb-3 w-[90%] shrink-0" />
      )}

      <BackendStatus collapsed={collapsed} />
    </aside>
  );
}

function LibrarySummary() {
  const { data: config } = useConfig();
  const path = config?.centralLibraryPath;
  const scan = useSkillsScan(path ?? null);
  if (!path || !scan.data) return null;

  const agents = scan.data.agents.filter(
    (a) => a.enabled && a.status !== "notInstalled",
  );
  const ready = agents.filter((a) => a.status === "detected").length;
  return (
    <section className="mx-2 mt-3 space-y-4 border-t border-border pt-5">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <HardDrive className="size-4 text-accent" />
          中央库
        </h2>
        <div
          title={path}
          className="mt-2 truncate rounded-sm bg-bg-subtle px-2 py-1.5 font-mono text-xs text-fg-muted"
        >
          {path}
        </div>
      </div>
      {agents.length > 0 && (
        <div>
          <div className="flex items-center justify-between text-xs text-fg-muted">
            <span>已就绪的 Agent</span>
            <span className="font-mono">
              <strong className="text-sm text-accent">{ready}</strong> /{" "}
              {agents.length}
            </span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg-subtle"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(ready / agents.length) * 100}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * 后端连通性指示。它是「React -> Tauri invoke -> Rust 命令」
 * 整条链路可用的可见证明。
 */
function BackendStatus({ collapsed }: { collapsed: boolean }) {
  const { data, isPending, isError, error, refetch, isFetching } = usePing();

  let icon = <Loader2 className="size-3.5 shrink-0 animate-spin" />;
  let text = "连接中…";
  let tone = "text-fg-subtle";

  if (isError) {
    icon = <WifiOff className="size-3.5 shrink-0" />;
    text = "后端未响应";
    tone = "text-danger";
  } else if (data) {
    icon = (
      <span className="size-2 shrink-0 rounded-full bg-success ring-3 ring-success-subtle" />
    );
    text = `已连接 · v${data.appVersion}`;
    tone = "text-fg-subtle";
  }

  const detail =
    isError && error instanceof Error
      ? error.message
      : data
        ? `pong · ${data.platform} · ${new Date(data.timestampMs).toLocaleTimeString("zh-CN")}`
        : "正在探测后端命令通道";

  const chip = (
    <button
      type="button"
      onClick={() => void refetch()}
      aria-label={text}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-surface-hover",
        collapsed && "justify-center px-0",
        tone,
      )}
    >
      {icon}
      {!collapsed ? (
        <span className="truncate">
          {isFetching && !isPending ? "检查中…" : text}
        </span>
      ) : null}
    </button>
  );

  return (
    <div className="shrink-0 border-t border-border p-3">
      <Tooltip label={collapsed ? text : detail} side="right">
        {chip}
      </Tooltip>
    </div>
  );
}
