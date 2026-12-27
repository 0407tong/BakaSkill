import { open } from "@tauri-apps/plugin-dialog";
import { Image as ImageIcon, Loader2, RotateCcw, Upload } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { DEFAULT_BACKGROUND } from "@/lib/background";
import {
  useBackground,
  useClearBackground,
  useSetBackground,
} from "@/lib/queries";
import { useViewStore, type BackgroundMode } from "@/store/viewStore";

/**
 * 「外观」设置卡：背景图。
 *
 * 三个选项对应三种状态，而不是一个"开关"：
 * 默认背景 / 自己的图 / 不要背景。三态比布尔更贴合实际——
 * 用户既可能想换图，也可能想彻底关掉。
 *
 * 滑杆调的是**背景的明显程度**，同时会带动面板的透明程度
 * （见 `lib/background.ts` 的 `panelAlpha`）。只调图不调面板的话，
 * 拉小滑杆会让界面发灰而说不清原因。
 */
export function AppearanceSettings() {
  const mode = useViewStore((s) => s.backgroundMode);
  const setMode = useViewStore((s) => s.setBackgroundMode);
  const opacity = useViewStore((s) => s.backgroundOpacity);
  const setOpacity = useViewStore((s) => s.setBackgroundOpacity);

  const background = useBackground();
  const setBackground = useSetBackground();
  const clearBackground = useClearBackground();

  const hasCustom = Boolean(background.data?.path);

  const pickImage = async () => {
    const picked = await open({
      multiple: false,
      title: "选择背景图片",
      filters: [
        {
          name: "图片",
          extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"],
        },
      ],
    });
    if (typeof picked !== "string") return;

    try {
      await setBackground.mutateAsync(picked);
      setMode("custom");
    } catch {
      // 错误提示由 mutation 的 onError 统一给出
    }
  };

  const removeCustom = () => {
    // 删除保存的自定义图时，保留用户当前选用的纯色或内置背景。
    clearBackground.mutate(undefined, {
      onSuccess: () => {
        if (mode === "custom") setMode("none");
      },
    });
  };

  const busy = setBackground.isPending || clearBackground.isPending;

  const options: { id: BackgroundMode; label: string; hint: string }[] = [
    { id: "none", label: "纯色背景", hint: "跟随主题配色" },
    { id: "default", label: "内置插画", hint: "使用 BakaSkill 插画" },
    {
      id: "custom",
      label: "自定义背景",
      hint: hasCustom ? "已选好一张" : "尚未选择",
    },
  ];

  return (
    <section
      className="sh-plate rounded-xl border border-border bg-surface shadow-sm"
      aria-labelledby="appearance-heading"
    >
      <header className="flex flex-wrap items-center gap-2.5 border-b border-border px-4 py-3.5">
        <ImageIcon className="size-9 rounded-md bg-accent-subtle p-2 text-accent" />
        <h2
          id="appearance-heading"
          className="text-base font-bold tracking-tight text-fg"
        >
          外观
        </h2>
      </header>

      <div className="space-y-4 p-4">
        <p className="text-sm leading-relaxed text-fg-muted">
          选择窗口背景。点击右上角的主题按钮，可切换亮色、暗色或跟随系统。
        </p>

        {/* 三态选择 */}
        <ul className="grid gap-2 @md/settings:grid-cols-3">
          {options.map((option) => {
            const selected = mode === option.id;
            const unavailable = option.id === "custom" && !hasCustom;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={busy || unavailable}
                  onClick={() => setMode(option.id)}
                  className={cn(
                    "w-full rounded-md border p-2.5 text-left transition-colors",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                    selected
                      ? "border-accent bg-accent-subtle"
                      : "border-border bg-bg-subtle hover:bg-surface-hover",
                  )}
                >
                  <div className="text-xs font-medium text-fg">
                    {option.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-fg-subtle">
                    {unavailable ? "先选一张图" : option.hint}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        {/* 预览 + 操作 */}
        <div className="flex flex-wrap items-center gap-3">
          {mode === "default" && (
            <div className="h-16 w-28 shrink-0 overflow-hidden rounded-md border border-border bg-bg-subtle">
              <img
                src={DEFAULT_BACKGROUND}
                alt="内置插画预览"
                className="size-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void pickImage()}
            >
              {setBackground.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              {hasCustom ? "换一张图片…" : "选择图片…"}
            </Button>

            {hasCustom ? (
              <Button variant="ghost" disabled={busy} onClick={removeCustom}>
                <RotateCcw className="size-4" />
                清除自定义图
              </Button>
            ) : null}
          </div>
        </div>

        {/* 不透明度 */}
        {mode !== "none" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="background-opacity"
                className="text-xs font-medium text-fg-subtle"
              >
                背景明显程度
              </label>
              <span className="flex items-center gap-2">
                <span className="tabular-nums text-xs text-fg-muted">
                  {opacity}%
                </span>
              </span>
            </div>
            <input
              id="background-opacity"
              type="range"
              min={0}
              max={100}
              step={5}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-[var(--color-accent)] disabled:opacity-50"
            />
            <p className="text-[11px] leading-relaxed text-fg-subtle">
              数值越大，插画越清晰，面板越透明。
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
