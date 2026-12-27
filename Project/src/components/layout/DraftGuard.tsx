import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { useWorkspace, requestLeave } from "@/store/workspace";
import { useSaveSkillFile } from "@/lib/queries";

export function DraftGuard() {
  const pending = useWorkspace((s) => s.pending);
  const save = useSaveSkillFile();
  useEffect(() => {
    const app = getCurrentWindow();
    const unlisten = app.onCloseRequested((event) => {
      if (useWorkspace.getState().draft) {
        event.preventDefault();
        requestLeave(() => void app.destroy());
      }
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);
  const stay = () => {
    if (!save.isPending) useWorkspace.setState({ pending: null });
  };
  const proceed = () => {
    useWorkspace.setState({ draft: null, pending: null });
    pending?.();
  };
  const commit = () => {
    const draft = useWorkspace.getState().draft;
    if (!draft) return proceed();
    save.mutate(draft, {
      onSuccess: proceed,
      onError: () => useWorkspace.setState({ pending: null }),
    });
  };
  return (
    <Dialog
      open={!!pending}
      onOpenChange={(open) => {
        if (!open) stay();
      }}
    >
      <DialogContent showClose={!save.isPending}>
        <DialogTitle>保存对 SKILL.md 的修改？</DialogTitle>
        <DialogDescription className="mt-2">
          放弃后，本次编辑的内容将丢失。保存失败时会保留草稿。
        </DialogDescription>
        <DialogFooter>
          <Button disabled={save.isPending} onClick={commit}>
            保存并继续
          </Button>
          <Button disabled={save.isPending} variant="secondary" onClick={stay}>
            留在此处
          </Button>
          <Button
            disabled={save.isPending}
            variant="ghost"
            className="mr-auto text-danger"
            onClick={proceed}
          >
            放弃
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
