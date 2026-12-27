import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Ellipsis,
  LayoutGrid,
  List,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import appIcon from "@/assets/app-icon.png";
import { WindowControls } from "./WindowControls";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useSkillStore } from "@/store/skillStore";
import { useViewStore, type AppView, type ThemeMode } from "@/store/viewStore";
import { useWorkspace, navigate, requestLeave } from "@/store/workspace";
import { refreshLibrary, useConfig, useSkillsScan } from "@/lib/queries";
import { cn } from "@/lib/cn";
const titles: Record<AppView, string> = {
  skills: "我的 Skills",
  mapping: "映射矩阵",
  tags: "标签",
  settings: "设置",
  agents: "Agent 管理",
  backup: "GitHub 备份",
};
export function TopBar() {
  const {
    activeView,
    sidebarCollapsed: collapsed,
    toggleSidebar,
    viewMode,
    setViewMode,
    themeMode,
    setThemeMode,
    showSystemSkills,
    setShowSystemSkills,
  } = useViewStore();
  const search = useSkillStore((s) => s.search);
  const setSearch = useSkillStore((s) => s.setSearch);
  const path = useConfig().data?.centralLibraryPath ?? null;
  const scan = useSkillsScan(path);
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const skills = activeView === "skills";
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["agents"] });
    void refreshLibrary(client);
  };
  useEffect(() => {
    const close = () => {
      if (menu.current) menu.current.open = false;
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (
        skills &&
        e.ctrlKey &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("[role=dialog]") &&
        !(e.target as HTMLElement)?.closest?.(".monaco-editor")
      ) {
        e.preventDefault();
        close();
        input.current?.focus();
        input.current?.select();
      }
    };
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key);
    };
  }, [skills]);
  return (
    <header
      data-tauri-drag-region="deep"
      className="relative z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface pr-0 select-none"
    >
      <div
        className={cn(
          "flex h-full shrink-0 items-center gap-2.5 border-r border-border bg-[var(--rail)]",
          collapsed ? "w-16 justify-center" : "w-52 px-4",
        )}
      >
        {!collapsed && (
          <>
            <img
              src={appIcon}
              draggable={false}
              className="size-8 rounded-md shadow-sm"
              alt=""
            />
            <span className="text-[19px] font-bold tracking-tight">
              BakaSkill
            </span>
          </>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={collapsed ? "展开侧边栏" : "折叠侧边栏"}
          aria-controls="sidebar"
          aria-expanded={!collapsed}
          className={collapsed ? "" : "ml-auto"}
          onClick={toggleSidebar}
        >
          <PanelLeft className="size-4" />
        </Button>
      </div>
      <h1 className="mr-auto ml-2 shrink-0 text-[19px] font-bold tracking-tight">
        {titles[activeView]}
      </h1>
      {skills && (
        <>
          <div
            data-tauri-drag-region="false"
            className="w-[30%] min-w-0 max-w-96"
          >
            <Input
              ref={input}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="搜索 Skill"
              placeholder="搜索名称、标签或正文"
              title={
                '可组合使用 tag:"code review"、agent:codex、is:enabled、is:external、is:dangling'
              }
              leading={<Search />}
              className="h-9 rounded-md bg-bg-subtle pl-9 pr-14 text-[13px]"
              trailing={
                search ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="清除搜索"
                    onClick={() => setSearch("")}
                  >
                    <X className="size-4" />
                  </Button>
                ) : (
                  <kbd className="rounded-xs border border-border bg-surface px-1.5 text-[11px] text-fg-subtle">
                    Ctrl K
                  </kbd>
                )
              }
            />
          </div>
          <Button
            onClick={() =>
              path
                ? requestLeave(() => useWorkspace.setState({ importing: true }))
                : navigate("settings")
            }
          >
            <Plus className="size-4" />
            导入 Skill
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="max-[1160px]:hidden"
            aria-label="重新扫描"
            title="重新扫描"
            disabled={scan.isFetching}
            onClick={refresh}
          >
            <RefreshCw
              className={cn("size-4", scan.isFetching && "animate-spin")}
            />
          </Button>
        </>
      )}
      <details ref={menu} data-tauri-drag-region="false" className="relative">
        <summary
          aria-label="视图设置"
          title="视图设置"
          className="grid size-8 cursor-pointer list-none place-items-center rounded-sm text-fg-muted hover:bg-bg-subtle"
        >
          <Ellipsis className="size-5" />
        </summary>
        <div className="absolute top-full right-0 mt-2 w-56 space-y-3 rounded-lg border border-border bg-[var(--sh-panel)] p-3 text-[13px] shadow-lg">
          {skills && (
            <>
              <div className="flex gap-1">
                {(["list", "grid"] as const).map((m) => (
                  <Button
                    key={m}
                    className="flex-1"
                    variant={viewMode === m ? "primary" : "ghost"}
                    size="sm"
                    aria-pressed={viewMode === m}
                    aria-label={m === "grid" ? "网格视图" : "列表视图"}
                    onClick={() => setViewMode(m)}
                  >
                    {m === "grid" ? (
                      <LayoutGrid className="size-4" />
                    ) : (
                      <List className="size-4" />
                    )}
                    {m === "grid" ? "网格" : "列表"}
                  </Button>
                ))}
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showSystemSkills}
                  onChange={(e) => setShowSystemSkills(e.target.checked)}
                />
                显示系统 Skill
              </label>
              <button
                className="flex items-center gap-2"
                onClick={refresh}
                disabled={scan.isFetching}
              >
                <RefreshCw className="size-4" />
                重新扫描
              </button>
            </>
          )}
          <label className="flex items-center justify-between gap-2 border-t border-border pt-3">
            主题
            <select
              value={themeMode}
              className="rounded-sm border border-border bg-bg-subtle p-1.5"
              onChange={(e) => setThemeMode(e.target.value as ThemeMode)}
            >
              <option value="system">跟随系统</option>
              <option value="light">亮色</option>
              <option value="dark">暗色</option>
            </select>
          </label>
        </div>
      </details>
      <WindowControls />
    </header>
  );
}
