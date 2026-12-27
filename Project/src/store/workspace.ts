import { create } from "zustand";
import { useSkillStore } from "./skillStore";
import { useViewStore, type AppView } from "./viewStore";
import type { LinkChange, LinkResult } from "@/types/ipc";

type Mode = "assign" | "content" | "review" | "results";
export interface Outcome {
  change: LinkChange;
  result: LinkResult;
}
interface Workspace {
  mode: Mode;
  focusAgent: string | null;
  pending: (() => void) | null;
  draft: { dirPath: string; content: string } | null;
  importing: boolean;
  running: boolean;
  report: { root: string; rows: Outcome[] } | null;
}
export const useWorkspace = create<Workspace>(() => ({
  mode: "assign",
  focusAgent: null,
  pending: null,
  draft: null,
  importing: false,
  running: false,
  report: null,
}));

/** 所有会离开编辑器的动作都通过同一个草稿确认框。 */
export function requestLeave(next: () => void) {
  if (useWorkspace.getState().draft) useWorkspace.setState({ pending: next });
  else next();
}
function hide() {
  useSkillStore.getState().select(null);
  useViewStore.getState().closeDetail();
}
export function closePanel() {
  requestLeave(hide);
}
export function navigate(view: AppView) {
  requestLeave(() => {
    hide();
    useViewStore.getState().setActiveView(view);
  });
}
export function showSkill(
  id: string,
  agent: string | null = null,
  mode: Mode = "assign",
) {
  requestLeave(() => {
    useWorkspace.setState({ focusAgent: agent, mode });
    useSkillStore.getState().select(id);
    useViewStore.getState().openDetail();
  });
}
export function showReport() {
  requestLeave(() => {
    useWorkspace.setState({ mode: "results" });
    useSkillStore.getState().select(null);
    useViewStore.getState().openDetail();
  });
}
