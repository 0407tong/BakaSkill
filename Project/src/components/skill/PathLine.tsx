import { Copy } from "lucide-react";
import { toast } from "sonner";
export function CalloutPath({ label, path }: { label: string; path: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold">{label}</span>
        <button
          title="复制路径"
          aria-label={`复制${label}路径`}
          className="rounded p-1 text-fg-subtle hover:text-accent"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(path);
              toast.success("路径已复制");
            } catch {
              toast.warning("请选中路径手动复制");
            }
          }}
        >
          <Copy className="size-3.5" />
        </button>
      </div>
      <code className="block font-mono text-xs leading-relaxed text-fg-muted select-text [overflow-wrap:anywhere]">
        {path}
      </code>
    </div>
  );
}
