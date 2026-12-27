import { useViewStore } from "@/store/viewStore";
import { usePing } from "@/lib/queries";
import { AgentDirSettings } from "@/components/settings/AgentDirSettings";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { CentralPathPicker } from "@/components/settings/CentralPathPicker";
import { GitHubSyncPanel } from "@/components/settings/GitHubSyncPanel";

/**
 * 设置页。
 *
 * 承载四块配置：外观（背景图）、中央库位置、Agent 技能目录，
 * 以及 GitHub 登录与仓库选择。
 *
 * 这里不放"尚未落地"的说明卡片：要么指向一个已存在的入口，
 * 要么就不写——占位文案一旦没人维护，就会变成一句与事实相反的话。
 */
export function SettingsView() {
  const view = useViewStore((s) => s.activeView);
  const ping = usePing();
  return (
    <div className="@container/settings min-h-0 flex-1 overflow-y-auto px-1">
      <div className="mx-auto max-w-4xl space-y-4">
        {view === "agents" ? (
          <AgentDirSettings />
        ) : view === "backup" ? (
          <GitHubSyncPanel />
        ) : (
          <>
            <AppearanceSettings />
            <CentralPathPicker />
            <details className="rounded-lg border border-border bg-surface p-4 text-sm">
              <summary className="cursor-pointer font-semibold">
                诊断信息
              </summary>
              <p className="mt-3 text-fg-muted">
                {ping.data
                  ? `后端已连接 · v${ping.data.appVersion} · ${ping.data.platform}`
                  : ping.isPending
                    ? "正在连接…"
                    : "后端未响应"}
              </p>
              <button
                className="mt-2 text-accent"
                onClick={() => void ping.refetch()}
              >
                重新检查
              </button>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
