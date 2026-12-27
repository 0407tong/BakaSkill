import { useEffect, useSyncExternalStore } from "react";
import { useViewStore } from "@/store/viewStore";

const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
function watchSystemTheme(onChange: () => void) {
  systemTheme.addEventListener("change", onChange);
  return () => systemTheme.removeEventListener("change", onChange);
}

/** 主题切换和系统偏好变更时，应用与编辑器使用同一个结果。 */
export function useIsDark(): boolean {
  const mode = useViewStore((s) => s.themeMode);
  const systemDark = useSyncExternalStore(
    watchSystemTheme,
    () => systemTheme.matches,
  );
  return mode === "system" ? systemDark : mode === "dark";
}

/**
 * 把主题模式同步到 <html class="dark">。
 *
 * 必须在应用根部挂载一次。首屏防闪烁由 index.html 的内联脚本负责，
 * 此 hook 负责运行期的切换与系统偏好监听。
 */
export function useThemeEffect(): void {
  const dark = useIsDark();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
}
