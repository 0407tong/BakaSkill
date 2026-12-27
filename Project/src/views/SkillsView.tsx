import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Boxes,
  Download,
  FolderCog,
  FolderPlus,
  ArrowDownWideNarrow,
  Loader2,
  Search,
  WifiOff,
} from "lucide-react";

import illustration from "@/assets/default-background.png";
import { EmptyState } from "@/components/EmptyState";
import { BulkActionBar } from "@/components/skill/BulkActionBar";
import { SkillGrid } from "@/components/skill/SkillGrid";
import { SkillList } from "@/components/skill/SkillList";
import { ImportDialog } from "@/components/transfer/ImportDialog";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import {
  useConfig,
  useCreateAgentSkillDir,
  useImportPreviewPaths,
  useLinkMatrix,
  usePing,
  useSkillSearch,
  useSkillsScan,
} from "@/lib/queries";
import {
  useWorkspace,
  showReport,
  showSkill,
  navigate,
} from "@/store/workspace";
import { applyFilters, parseQuery } from "@/lib/skillFilter";
import { useFileDrop } from "@/lib/useFileDrop";
import {
  useSkillStore,
  type SourceFilter,
  type SortKey,
} from "@/store/skillStore";
import { useViewStore } from "@/store/viewStore";
import type { AgentDetection, ImportPreview, LinkState } from "@/types/ipc";

/** 输入停顿多久才去问后端。太短会把每个字符都变成一次 IPC，太长则显得迟钝。 */
const SEARCH_DEBOUNCE_MS = 180;

function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return settled;
}

/** 「我的 Skills」主视图：集成独立 Agent 切换行 + 清晰状态分类 + 批量管理 */
export function SkillsView() {
  const setActiveView = navigate;
  const viewMode = useViewStore((s) => s.viewMode);
  const showSystemSkills = useViewStore((s) => s.showSystemSkills);
  const selectedAgentId = useViewStore((s) => s.selectedAgentId);
  const setSelectedAgentId = useViewStore((s) => s.setSelectedAgentId);

  const search = useSkillStore((s) => s.search);
  const sourceFilter = useSkillStore((s) => s.sourceFilter);
  const setSourceFilter = useSkillStore((s) => s.setSourceFilter);
  const sort = useSkillStore((s) => s.sort);
  const selectedId = useSkillStore((s) => s.selectedId);
  const selectedIds = useSkillStore((s) => s.selectedIds);
  const setSelectedIds = useSkillStore((s) => s.setSelectedIds);
  const setSort = useSkillStore((s) => s.setSort);
  const lastReport = useWorkspace((s) => s.report);
  const clearSelection = useSkillStore((s) => s.clearSelection);

  const importOpen = useWorkspace((s) => s.importing);
  const setImportOpen = (importing: boolean) =>
    useWorkspace.setState({ importing });
  const [presetPreview, setPresetPreview] = useState<ImportPreview | null>(
    null,
  );

  const ping = usePing();
  const { data: config, isPending: configLoading } = useConfig();
  const libraryPath = config?.centralLibraryPath ?? null;
  const scan = useSkillsScan(libraryPath);
  const matrix = useLinkMatrix();
  const createDir = useCreateAgentSkillDir();
  const previewPaths = useImportPreviewPaths();

  const dragging = useFileDrop((paths) => {
    if (!libraryPath) {
      toast.error("还没有设置中央库位置", {
        description: "先在设置页选一个文件夹，拖进来的 Skill 才有地方放。",
      });
      return;
    }
    previewPaths.mutate(
      { paths, path: libraryPath },
      {
        onSuccess: (preview) => {
          setPresetPreview(preview);
          setImportOpen(true);
        },
      },
    );
  });

  // 所有已启用且已安装的 Agent（用于顶部独立模型切换栏）
  const installedAgents: AgentDetection[] = useMemo(
    () =>
      (scan.data?.agents ?? []).filter(
        (a) => a.enabled && a.status !== "notInstalled",
      ),
    [scan.data],
  );

  const readyAgents = useMemo(
    () => installedAgents.filter((a) => a.status === "detected"),
    [installedAgents],
  );

  // 当前选中的 Agent；若已被移除则自动回退到「全部」
  const activeAgent = useMemo(
    () =>
      selectedAgentId
        ? (installedAgents.find((a) => a.id === selectedAgentId) ?? null)
        : null,
    [installedAgents, selectedAgentId],
  );
  const activeAgentId = activeAgent?.id ?? null;

  const cells = useMemo(
    () => new Map(matrix.data?.rows.map((row) => [row.skillId, row.cells])),
    [matrix.data],
  );
  // 选中具体 Agent 时，构建 skillId -> LinkState 映射
  const agentStates = useMemo(() => {
    if (!activeAgentId) return null;
    const map = new Map<string, LinkState>();
    for (const row of matrix.data?.rows ?? []) {
      const cell = row.cells.find((c) => c.agentId === activeAgentId);
      if (cell) map.set(row.skillId, cell.state);
    }
    return map;
  }, [activeAgentId, matrix.data]);

  const parsed = useMemo(() => parseQuery(search), [search]);
  const debouncedKeywords = useDebounced(parsed.keywords, SEARCH_DEBOUNCE_MS);
  const fullTextQuery = useSkillSearch(debouncedKeywords, libraryPath);

  const fullText = useMemo(() => {
    const hits = fullTextQuery.data;
    if (!hits || debouncedKeywords !== parsed.keywords) return null;
    return new Map(hits.map((hit) => [hit.skillId, hit.snippet]));
  }, [fullTextQuery.data, debouncedKeywords, parsed.keywords]);

  const {
    skills: visible,
    snippets,
    categoryCounts,
  } = useMemo(
    () =>
      applyFilters(scan.data?.skills ?? [], {
        search,
        sourceFilter,
        sort,
        showSystemSkills,
        agentId: activeAgentId,
        cells,
        agentStates,
        fullText,
      }),
    [
      scan.data,
      search,
      sourceFilter,
      sort,
      showSystemSkills,
      activeAgentId,
      cells,
      agentStates,
      fullText,
    ],
  );

  const selectAgent = (id: string | null) => {
    setSelectedAgentId(id);
    clearSelection();
  };

  const handleSelect = (id: string) => showSkill(id, activeAgentId);
  const selected = useMemo(() => {
    const ids = new Set(selectedIds);
    return visible.filter((s) => ids.has(s.id));
  }, [selectedIds, visible]);
  const searching =
    debouncedKeywords !== parsed.keywords || fullTextQuery.isFetching;
  useEffect(() => {
    if (searching || !scan.data || selected.length === selectedIds.length)
      return;
    setSelectedIds(selected.map((s) => s.id));
    toast.info(
      `已取消勾选 ${selectedIds.length - selected.length} 个不可见的 Skill`,
    );
  }, [scan.data, searching, selected, selectedIds, setSelectedIds]);

  if (ping.isPending || configLoading) {
    return (
      <EmptyState
        icon={<Loader2 className="animate-spin" />}
        title="正在连接后端…"
        description="正在读取配置并扫描 Agent 技能目录。"
      />
    );
  }

  if (ping.isError) {
    return (
      <EmptyState
        icon={<WifiOff />}
        title="后端未响应"
        description={
          <pre className="mx-auto max-w-lg overflow-auto rounded-md border border-border bg-bg-subtle p-2 text-left font-mono text-xs">
            {ping.error instanceof Error
              ? ping.error.message
              : String(ping.error)}
          </pre>
        }
      />
    );
  }

  if (!libraryPath) {
    return (
      <EmptyState
        icon={<Boxes />}
        title="还没有配置中央库"
        description={
          <div className="space-y-2">
            <p>
              中央库是 Skill 的统一存放位置。指定一个盘符与文件夹后，BakaSkill
              会把 Skill 集中存放在那里，再映射到各个 Agent。
            </p>
            <p className="text-xs text-fg-subtle">
              选好位置后即可从本机 Agent 纳入已有 Skill，或从文件导入。
            </p>
          </div>
        }
        action={
          <Button onClick={() => setActiveView("settings")}>
            <FolderCog className="size-4" />
            前往设置中央库
          </Button>
        }
      />
    );
  }

  if (scan.isPending) {
    return (
      <EmptyState
        icon={<Loader2 className="animate-spin" />}
        title="正在扫描…"
        description="正在读取各 Agent 的技能目录并与中央库比对。"
      />
    );
  }

  if (scan.isError) {
    return (
      <EmptyState
        icon={<WifiOff />}
        title="扫描失败"
        description={
          scan.error instanceof Error ? scan.error.message : "无法完成扫描"
        }
      />
    );
  }

  const report = scan.data;
  if (!report) return null;

  const categoryTabs: { id: SourceFilter; label: string; count: number }[] = [
    { id: "all", label: "全部", count: categoryCounts.all },
    { id: "enabled", label: "已启用", count: categoryCounts.enabled },
    { id: "disabled", label: "未启用", count: categoryCounts.disabled },
    { id: "unmanaged", label: "待纳入", count: categoryCounts.unmanaged },
    { id: "abnormal", label: "待处理", count: categoryCounts.abnormal },
  ];

  return (
    <div className="@container relative flex min-h-0 flex-1 flex-col bg-surface">
      {/* 拖拽导入蒙层 */}
      {dragging || previewPaths.isPending ? (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-accent-subtle/80 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-accent bg-surface px-6 py-5 text-center shadow-lg">
            {previewPaths.isPending ? (
              <Loader2 className="size-5 animate-spin text-accent" />
            ) : (
              <Download className="size-5 text-accent" />
            )}
            <div className="text-sm font-medium text-fg">
              {previewPaths.isPending ? "正在读取…" : "松手即可导入到中央库"}
            </div>
            <div className="text-xs text-fg-muted">
              支持文件夹、ZIP / 7z / TAR.GZ / .skill 与 SKILL.md
            </div>
          </div>
        </div>
      ) : null}

      <section className="mx-4 flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 border-b border-border text-[13px]">
        {selected.length > 0 ? (
          <BulkActionBar
            selected={selected}
            searching={searching}
            activeAgent={activeAgent}
            readyAgents={readyAgents}
          />
        ) : (
          <>
            <select
              aria-label="按 Agent 筛选"
              value={activeAgentId ?? ""}
              onChange={(e) => selectAgent(e.target.value || null)}
              className="h-8 max-w-36 rounded-sm border border-border bg-surface px-2 text-xs font-medium"
            >
              <option value="">全部 Agent</option>
              {installedAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName}
                  {a.status === "detected" ? "" : " · 待配置"}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-3 @3xl:gap-5">
              {categoryTabs.map(({ id, label, count }) => (
                <button
                  key={id}
                  aria-pressed={sourceFilter === id}
                  onClick={() => setSourceFilter(id)}
                  title={
                    id === "abnormal"
                      ? "按 Skill 计数，可能同时在其他 Agent 已启用"
                      : undefined
                  }
                  className={cn(
                    "flex h-14 items-center gap-1 border-b-2 text-xs @3xl:text-[13px]",
                    sourceFilter === id
                      ? "border-accent font-semibold text-accent"
                      : "border-transparent text-fg-muted hover:text-accent",
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "tabular-nums",
                      id === "abnormal" &&
                        count > 0 &&
                        "rounded-xs bg-warning-subtle px-1.5 text-warning",
                    )}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>
            <label
              title="排序方式"
              className="relative ml-auto flex h-8 w-8 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle focus-within:ring-2 focus-within:ring-accent"
            >
              <ArrowDownWideNarrow className="size-4" />
              <select
                aria-label="排序方式"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="absolute inset-0 w-full opacity-0"
              >
                <option value="name">按名称</option>
                <option value="updated">按更新时间</option>
                <option value="managed">按启用数</option>
              </select>
            </label>
          </>
        )}
      </section>
      {activeAgent?.status === "installedNoSkillDir" && (
        <div className="flex items-center gap-2 bg-warning-subtle px-4 py-2 text-xs text-warning">
          <AlertTriangle className="size-4" />
          {activeAgent.displayName} 尚未创建技能目录
          <Button
            className="ml-auto"
            size="sm"
            disabled={createDir.isPending}
            onClick={() =>
              activeAgent.skillDir
                ? createDir.mutate(activeAgent.id)
                : navigate("agents")
            }
          >
            <FolderPlus className="size-4" />
            {activeAgent.skillDir ? "创建目录" : "指定目录"}
          </Button>
        </div>
      )}
      {matrix.isError && (
        <p
          role="alert"
          className="bg-warning-subtle px-4 py-2 text-xs text-warning"
        >
          无法读取链接状态，请重新扫描。
        </p>
      )}
      {!!parsed.malformed.length && (
        <p className="truncate px-4 py-1 text-xs text-warning">
          筛选语法不完整 · {parsed.malformed.join("、")}
        </p>
      )}
      <div className="mx-4 grid h-10 shrink-0 grid-cols-[16px_minmax(0,1fr)_104px_90px] items-center gap-3 px-1 text-xs text-fg-subtle">
        <input
          type="checkbox"
          className="size-4"
          ref={(e) => {
            if (e)
              e.indeterminate =
                selected.length > 0 && selected.length < visible.length;
          }}
          disabled={searching || !visible.length}
          aria-label="全选当前结果"
          checked={visible.length > 0 && selected.length === visible.length}
          onChange={(e) =>
            setSelectedIds(e.target.checked ? visible.map((s) => s.id) : [])
          }
        />
        <span>名称与用途</span>
        <span className="text-center">当前状态</span>
        <span className="text-right">{activeAgentId ? "启停" : "已启用"}</span>
      </div>

      {fullTextQuery.data?.length === 200 && (
        <p className="px-5 py-1 text-xs text-warning">
          中央库最多显示前 200 条搜索命中，请缩小搜索范围。
        </p>
      )}
      {fullTextQuery.isError && (
        <p role="alert" className="px-5 py-1 text-xs text-warning">
          全文索引暂不可用，当前只匹配名称、标签和描述。
        </p>
      )}
      <ImportDialog
        open={importOpen}
        onOpenChange={(next) => {
          setImportOpen(next);
          if (!next) setPresetPreview(null);
        }}
        libraryPath={libraryPath}
        presetPreview={presetPreview}
      />

      {report.skills.length === 0 ? (
        <EmptyState
          icon={<Boxes />}
          title="还没有发现任何 Skill"
          action={
            <>
              <Button onClick={() => setImportOpen(true)}>从文件导入</Button>
              <Button variant="secondary" onClick={() => navigate("agents")}>
                检查本机 Agent
              </Button>
            </>
          }
          description={
            <div className="space-y-1">
              <img
                src={illustration}
                alt=""
                className="mx-auto my-3 h-28 w-52 rounded-lg object-cover object-right dark:brightness-75"
              />
              <p>中央库与已检测到的 Agent 技能目录中都没有 SKILL.md。</p>
              <p className="text-xs text-fg-subtle">
                把 Skill 文件夹或压缩包拖进此页面即可导入。
              </p>
            </div>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="没有匹配的 Skill"
          description="试试切换上方分类标签或更换搜索关键词。"
        />
      ) : viewMode === "grid" ? (
        <SkillGrid
          skills={visible}
          selectedId={selectedId}
          onSelect={handleSelect}
          snippets={snippets}
          keywords={parsed.keywords}
          activeAgentId={activeAgentId}
          cells={cells}
          readyAgents={readyAgents}
        />
      ) : (
        <SkillList
          skills={visible}
          selectedId={selectedId}
          onSelect={handleSelect}
          snippets={snippets}
          keywords={parsed.keywords}
          activeAgentId={activeAgentId}
          cells={cells}
          readyAgents={readyAgents}
        />
      )}
      <footer className="flex h-11 shrink-0 items-center gap-3 border-t border-border px-5 text-xs text-fg-subtle">
        <span>
          共 {visible.length} 个 Skill · {readyAgents.length} 个 Agent 就绪
        </span>
        {report.skipped.length > 0 && (
          <span title={report.skipped.join("\n")} className="text-warning">
            跳过 {report.skipped.length} 项
          </span>
        )}
        {lastReport?.root === libraryPath && (
          <button onClick={showReport} className="text-accent">
            最近批次 · {lastReport.rows.length} 项
          </button>
        )}
        <span className="ml-auto">
          {searching
            ? "正在搜索…"
            : matrix.isFetching
              ? "正在校验…"
              : matrix.data
                ? `校验于 ${new Date(matrix.data.generatedAt ?? matrix.dataUpdatedAt).toLocaleTimeString("zh-CN")}`
                : "待校验"}
        </span>
      </footer>
    </div>
  );
}
