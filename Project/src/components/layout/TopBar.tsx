import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutGrid,
  List,
  Monitor,
  Moon,
  PanelLeft,
  PanelRightOpen,
  RefreshCw,
  Search,
  Sun,
  X,
} from "lucide-react";

import appIcon from "@/assets/app-icon.png";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Tooltip } from "@/components/ui/Tooltip";
import { useConfig, useSkillsScan } from "@/lib/queries";
import { useSkillStore, type SortKey } from "@/store/skillStore";
import { useViewStore, type ThemeMode, type ViewMode } from "@/store/viewStore";

const VIEW_TITLE: Record<string, string> = {
  skills: "我的 Skills",
  tags: "标签",
  mapping: "映射矩阵",
  settings: "设置",
};

const THEME_CYCLE: ThemeMode[] = ["system", "light", "dark"];
const THEME_META: Record<
  ThemeMode,
  { icon: React.ElementType; label: string }
> = {
  system: { icon: Monitor, label: "主题：跟随系统" },
  light: { icon: Sun, label: "主题：亮色" },
  dark: { icon: Moon, label: "主题：暗色" },
};
const VIEW_MODE_META: Record<
  ViewMode,
  { icon: React.ElementType; label: string }
> = {
  grid: { icon: LayoutGrid, label: "网格视图" },
  list: { icon: List, label: "列表视图" },
};

const SORT_LABEL: Record<SortKey, string> = {
  name: "按名称",
  updated: "按更新时间",
  managed: "按启用数",
};

export function TopBar() {
  const collapsed = useViewStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useViewStore((s) => s.toggleSidebar);
  const activeView = useViewStore((s) => s.activeView);
  const viewMode = useViewStore((s) => s.viewMode);
  const setViewMode = useViewStore((s) => s.setViewMode);
  const themeMode = useViewStore((s) => s.themeMode);
  const setThemeMode = useViewStore((s) => s.setThemeMode);
  const detailPanelOpen = useViewStore((s) => s.detailPanelOpen);
  const closeDetail = useViewStore((s) => s.closeDetail);
  const showSystemSkills = useViewStore((s) => s.showSystemSkills);
  const setShowSystemSkills = useViewStore((s) => s.setShowSystemSkills);

  const search = useSkillStore((s) => s.search);
  const setSearch = useSkillStore((s) => s.setSearch);
  const sort = useSkillStore((s) => s.sort);
  const setSort = useSkillStore((s) => s.setSort);

  const queryClient = useQueryClient();
  const { data: config } = useConfig();
  const scan = useSkillsScan(config?.centralLibraryPath ?? null);

  const ThemeIcon = THEME_META[themeMode].icon;
  const showSkillControls = activeView === "skills";

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(themeMode);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    if (next) setThemeMode(next);
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["scan"] });
    void queryClient.invalidateQueries({ queryKey: ["agents"] });
    void queryClient.invalidateQueries({ queryKey: ["index"] });
    void queryClient.invalidateQueries({ queryKey: ["links"] });
  };

  const toggleLabel = collapsed ? "展开侧边栏" : "折叠侧边栏";
  return (
    <header className="sh-frost flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface px-5">
      <div className="flex w-49 shrink-0 items-center gap-2.5">
        <img
          src={appIcon}
          alt=""
          className="size-9 rounded-md ring-1 ring-border"
        />
        <span className="text-xl font-bold tracking-tight">
          Baka<span className="text-accent">Skill</span>
        </span>
        <Tooltip label={toggleLabel}>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            onClick={toggleSidebar}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls="sidebar"
          >
            <PanelLeft className="size-4.5" />
          </Button>
        </Tooltip>
      </div>

      {showSkillControls ? (
        <>
          <div className="mr-auto ml-1 w-full min-w-0 max-w-lg">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索名称或正文，支持 tag: / agent: / is: 筛选"
              className="h-9 pl-9"
              aria-label="搜索 Skill"
              title={
                "搜索 SKILL.md 正文、名称与描述。\n" +
                "语法糖（可组合）：\n" +
                "  tag:xxx         按标签过滤\n" +
                "  agent:claude-code  按所在 Agent 过滤\n" +
                "  is:enabled      已在某个 Agent 上启用\n" +
                "  is:external     只在 Agent 目录里，尚未纳入中央库\n" +
                "  is:dangling     链接已断\n" +
                '带空格的值用引号：tag:"code review"'
              }
              leading={<Search />}
              trailing={
                search ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSearch("")}
                    aria-label="清除搜索"
                  >
                    <X className="size-3.5" />
                  </Button>
                ) : null
              }
            />
          </div>

          {/* 与 Windows 的「显示隐藏文件」同位同义：默认藏起来保持干净，
              但开关就在旁边，随时能找回来。 */}
          <Tooltip label="显示 Agent 自带的系统 Skill（默认隐藏）">
            <button
              type="button"
              role="switch"
              aria-checked={showSystemSkills}
              onClick={() => setShowSystemSkills(!showSystemSkills)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                showSystemSkills
                  ? "border-accent bg-accent-subtle font-medium text-accent"
                  : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full transition-colors",
                  showSystemSkills ? "bg-accent" : "bg-fg-subtle/60",
                )}
              />
              系统 Skill
            </button>
          </Tooltip>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="排序方式"
            className={cn(
              "h-9 shrink-0 rounded-md border border-border bg-surface px-2.5 text-xs text-fg transition-colors",
              "outline-none hover:border-border-strong focus-visible:border-accent",
            )}
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABEL[key]}
              </option>
            ))}
          </select>
        </>
      ) : (
        <h1 className="mr-auto ml-1 text-xl font-bold tracking-tight">
          {VIEW_TITLE[activeView]}
        </h1>
      )}

      <div className="flex shrink-0 items-center gap-1.5">
        {showSkillControls ? (
          <ToggleGroup.Root
            type="single"
            value={viewMode}
            onValueChange={(value) => {
              if (value) setViewMode(value as ViewMode);
            }}
            className="flex items-center gap-0.5 rounded-md border border-border bg-surface p-0.5"
            aria-label="视图切换"
          >
            {(["grid", "list"] as const).map((mode) => {
              const Icon = VIEW_MODE_META[mode].icon;
              return (
                <Tooltip key={mode} label={VIEW_MODE_META[mode].label}>
                  <ToggleGroup.Item
                    value={mode}
                    aria-label={VIEW_MODE_META[mode].label}
                    className={cn(
                      "flex size-7.5 items-center justify-center rounded-sm transition-colors",
                      "text-fg-subtle hover:text-fg",
                      viewMode === mode && "bg-accent-subtle text-accent",
                    )}
                  >
                    <Icon className="size-3.5" />
                  </ToggleGroup.Item>
                </Tooltip>
              );
            })}
          </ToggleGroup.Root>
        ) : null}

        {showSkillControls ? (
          <Tooltip
            label={
              scan.data
                ? `重新扫描（上次 ${scan.data.durationMs}ms，${scan.data.scannedDirs} 个目录）`
                : "重新扫描"
            }
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={refresh}
              disabled={scan.isFetching}
              aria-label="重新扫描"
            >
              <RefreshCw
                className={cn("size-4", scan.isFetching && "animate-spin")}
              />
            </Button>
          </Tooltip>
        ) : null}

        <Tooltip label={THEME_META[themeMode].label}>
          <Button
            variant="ghost"
            size="icon"
            onClick={cycleTheme}
            aria-label={THEME_META[themeMode].label}
          >
            <ThemeIcon className="size-4" />
          </Button>
        </Tooltip>

        {detailPanelOpen ? (
          <Tooltip label="关闭详情面板">
            <Button
              variant="ghost"
              size="icon"
              onClick={closeDetail}
              aria-label="关闭详情面板"
            >
              <PanelRightOpen className="size-4" />
            </Button>
          </Tooltip>
        ) : null}
      </div>
    </header>
  );
}
