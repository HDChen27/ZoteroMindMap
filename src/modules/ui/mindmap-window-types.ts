import type { MindMapTree } from "../domain/types";

export const DEFAULT_WINDOW_WIDTH = 1280;
export const DEFAULT_WINDOW_HEIGHT = 820;
export const DEFAULT_MIN_WIDTH = 1100;
export const DEFAULT_MIN_HEIGHT = 720;

export interface MindMapLoadingState {
  title: string;
  stage: string;
  message: string;
  progress: number;
  logs: string[];
  showDebug: boolean;
  errorMessage?: string;
}

export interface MindMapWindowState {
  mode: "loading" | "tree";
  tree: MindMapTree | null;
  loading: MindMapLoadingState;
}

export interface MindMapWindowController {
  log(message: string): void;
  showLoading(update: {
    stage: string;
    message: string;
    progress: number;
    errorMessage?: string;
  }): void;
  showTree(tree: MindMapTree): void;
  showError(message: string): void;
}

export function createInitialMindMapWindowState(options: {
  title: string;
  showDebug: boolean;
}): MindMapWindowState {
  return {
    mode: "loading",
    tree: null,
    loading: {
      title: options.title,
      stage: "初始化",
      message: "正在准备思维导图窗口",
      progress: 0.02,
      logs: [],
      showDebug: options.showDebug,
    },
  };
}
