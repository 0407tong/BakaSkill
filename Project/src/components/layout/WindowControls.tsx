import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { toast } from "sonner";

const button =
  "grid h-full w-11 place-items-center text-fg-muted transition-colors focus-visible:-outline-offset-4";

export function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  // 双击、Win+方向键和拖到屏幕边缘都能在按钮之外改变窗口状态。
  useEffect(() => {
    const app = getCurrentWindow();
    let version = 0;
    const sync = async () => {
      const request = ++version;
      const current = await app.isMaximized().catch(() => null);
      if (request === version && current !== null) setMaximized(current);
    };
    void sync();
    window.addEventListener("resize", sync);
    return () => {
      ++version;
      window.removeEventListener("resize", sync);
    };
  }, []);

  const run = (action: "close" | "toggleMaximize" | "minimize") => {
    const app = getCurrentWindow();
    void app[action]().catch(() => toast.error("窗口操作失败，请重试"));
  };
  const label = maximized ? "还原窗口" : "最大化";

  return (
    <div
      data-tauri-drag-region="false"
      role="group"
      aria-label="窗口控制"
      className="flex h-full shrink-0 items-center"
    >
      <span className="mr-1 h-5 w-px bg-border" />
      <button
        type="button"
        className={button + " hover:bg-bg-subtle"}
        aria-label="最小化"
        title="最小化"
        onClick={() => run("minimize")}
      >
        <Minus className="size-4" />
      </button>
      <button
        type="button"
        className={button + " hover:bg-bg-subtle"}
        aria-label={label}
        title={label}
        onClick={() => run("toggleMaximize")}
      >
        {maximized ? (
          <Copy className="size-3.5 -scale-x-100" />
        ) : (
          <Square className="size-3.5" />
        )}
      </button>
      <button
        type="button"
        className={button + " hover:bg-[#c42b1c] hover:text-white"}
        aria-label="关闭窗口"
        title="关闭窗口"
        onClick={() => run("close")}
      >
        <X className="size-4.5" />
      </button>
    </div>
  );
}
