import type { MindMapTree } from "../domain/types";
import {
  fitViewportToBounds,
  panViewportBy,
  resetViewport,
  zoomViewportBy,
} from "./canvas/canvas-controls";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import { renderMindMapLoadingShell } from "./mindmap-loading-render";
import { renderMindMapShell } from "./mindmap-render";
import {
  captureScrollPositions,
  restoreScrollPositions,
} from "./mindmap-scroll";
import {
  selectMindMapNode,
  setMindMapToolMode,
  setMindMapViewport,
  viewState,
} from "./view-state";

const MAX_DEBUG_LOGS = 120;

type MindMapWindowMode = "loading" | "tree";

interface MindMapWindowState {
  mode: MindMapWindowMode;
  tree: MindMapTree | null;
  loading: {
    title: string;
    stage: string;
    message: string;
    progress: number;
    logs: string[];
    showDebug: boolean;
    errorMessage?: string;
  };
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

function timestamp() {
  return new Date().toLocaleTimeString("zh-CN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function createMindMapWindowController(options: {
  title: string;
  showDebug: boolean;
}): MindMapWindowController {
  const state: MindMapWindowState = {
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

  let dialog: any;
  let root: HTMLElement | null = null;
  let dragState:
    | {
        startX: number;
        startY: number;
      }
    | null = null;

  const render = () => {
    if (!root) {
      return;
    }

    if (state.mode === "tree" && state.tree) {
      const scrollPositions = captureScrollPositions(root);
      root.innerHTML = renderMindMapShell(state.tree, {
        debugLogs: state.loading.logs,
        showDebug: state.loading.showDebug,
      });
      restoreScrollPositions(root, scrollPositions);
      return;
    }

    root.innerHTML = renderMindMapLoadingShell(state.loading);
  };

  const appendLog = (message: string) => {
    state.loading.logs = [
      ...state.loading.logs.slice(-(MAX_DEBUG_LOGS - 1)),
      `[${timestamp()}] ${message}`,
    ];
    ztoolkit.log("ZoteroMindMap", message);
  };

  const controller: MindMapWindowController = {
    log(message: string) {
      appendLog(message);
      render();
    },

    showLoading(update) {
      state.mode = "loading";
      state.loading = {
        ...state.loading,
        ...update,
      };
      render();
    },

    showTree(tree: MindMapTree) {
      state.tree = tree;
      state.mode = "tree";
      state.loading = {
        ...state.loading,
        stage: "完成",
        message: "思维导图已生成",
        progress: 1,
        errorMessage: undefined,
        title: tree.root.title || state.loading.title,
      };
      viewState.tree = tree;
      selectMindMapNode(tree.root.id);
      setMindMapToolMode("select");
      setMindMapViewport(resetViewport());
      render();
    },

    showError(message: string) {
      state.mode = "loading";
      state.loading = {
        ...state.loading,
        stage: "错误",
        message: "思维导图打开失败",
        progress: 1,
        errorMessage: message,
      };
      render();
    },
  };

  const handleNodeSelection = (nodeId: string) => {
    if (state.mode !== "tree" || !state.tree) {
      return;
    }

    selectMindMapNode(nodeId);
    if (state.loading.showDebug) {
      appendLog(`选中节点：${nodeId}`);
    }
    render();
  };

  const rerenderTree = () => {
    if (state.mode !== "tree" || !state.tree) {
      return;
    }
    render();
  };

  const closestNodeElement = (start: EventTarget | null) => {
    let element = start as Element | null;
    while (element && element !== root) {
      if (element.getAttribute("data-node-id")) {
        return element;
      }
      element = element.parentElement;
    }
    return null;
  };

  const closestActionElement = (start: EventTarget | null) => {
    let element = start as Element | null;
    while (element && element !== root) {
      if (element.getAttribute("data-action")) {
        return element;
      }
      element = element.parentElement;
    }
    return null;
  };

  const fitCurrentTree = () => {
    if (state.mode !== "tree" || !state.tree || !root) {
      return;
    }

    const stage = root.querySelector(".zmm-canvas-stage") as HTMLElement | null;
    if (!stage) {
      return;
    }
    const layout = treeToCanvasLayout(state.tree);
    setMindMapViewport(
      fitViewportToBounds(layout.bounds, {
        width: stage.clientWidth || 1200,
        height: stage.clientHeight || 720,
      }),
    );
    rerenderTree();
  };

  const bindRootEvents = () => {
    if (!root || root.dataset.mindmapBound === "true") {
      return;
    }

    root.dataset.mindmapBound = "true";
    root.addEventListener("click", (event: MouseEvent) => {
      const actionElement = closestActionElement(event.target);
      const action = actionElement?.getAttribute("data-action");
      if (action === "fit") {
        event.preventDefault();
        fitCurrentTree();
        return;
      }
      if (action === "select" || action === "move") {
        event.preventDefault();
        setMindMapToolMode(action);
        rerenderTree();
        return;
      }

      const nodeElement = closestNodeElement(event.target);
      const nodeId = nodeElement?.getAttribute("data-node-id");
      if (!nodeId) {
        return;
      }
      if (viewState.toolMode !== "select") {
        return;
      }

      handleNodeSelection(nodeId);
    });
    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }

      const nodeElement = closestNodeElement(event.target);
      const nodeId = nodeElement?.getAttribute("data-node-id");
      if (!nodeId) {
        return;
      }

      event.preventDefault();
      handleNodeSelection(nodeId);
    });
    root.addEventListener("wheel", (event: WheelEvent) => {
      if (state.mode !== "tree" || !state.tree) {
        return;
      }
      const shell = (event.target as Element | null)?.closest(".zmm-canvas-shell");
      if (!shell) {
        return;
      }

      event.preventDefault();
      const next =
        event.deltaY < 0
          ? zoomViewportBy(viewState.viewport, 0.08)
          : zoomViewportBy(viewState.viewport, -0.08);
      setMindMapViewport(next);
      rerenderTree();
    });
    root.addEventListener("pointerdown", (event: PointerEvent) => {
      if (state.mode !== "tree" || !state.tree) {
        return;
      }
      const shell = (event.target as Element | null)?.closest(".zmm-canvas-shell");
      const node = (event.target as Element | null)?.closest("[data-node-id]");
      if (!shell || node || viewState.toolMode !== "move") {
        return;
      }

      dragState = {
        startX: event.clientX,
        startY: event.clientY,
      };
    });
    root.addEventListener("pointermove", (event: PointerEvent) => {
      if (!dragState || state.mode !== "tree" || !state.tree) {
        return;
      }

      const deltaX = event.clientX - dragState.startX;
      const deltaY = event.clientY - dragState.startY;
      dragState = {
        startX: event.clientX,
        startY: event.clientY,
      };
      setMindMapViewport(panViewportBy(viewState.viewport, deltaX, deltaY));
      rerenderTree();
    });
    root.addEventListener("pointerup", () => {
      dragState = null;
    });
    root.addEventListener("pointerleave", () => {
      dragState = null;
    });
    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (state.mode !== "tree" || !state.tree) {
        return;
      }

      if (event.key === "+" || event.key === "=") {
        setMindMapViewport(zoomViewportBy(viewState.viewport, 0.1));
        rerenderTree();
        return;
      }
      if (event.key === "-") {
        setMindMapViewport(zoomViewportBy(viewState.viewport, -0.1));
        rerenderTree();
        return;
      }
      if (event.key === "0") {
        setMindMapViewport(resetViewport());
        rerenderTree();
        return;
      }
      if (event.key.toLowerCase() === "f" && root) {
        fitCurrentTree();
      }
    });
  };

  const dialogData = {
    loadCallback: () => {
      root = dialog.window?.document.getElementById("mindmap-root") || null;
      bindRootEvents();
      render();
      appendLog("窗口已打开");
      render();
    },
    unloadCallback: () => {
      ztoolkit.log("Mind map view closed");
    },
  };

  dialog = new ztoolkit.Dialog(1, 1)
    .addCell(0, 0, {
      tag: "div",
      namespace: "html",
      attributes: {
        id: "mindmap-root",
        "data-scroll-id": "root",
      },
      properties: {
        innerHTML: "",
      },
      styles: {
        width: "100%",
        maxWidth: "calc(100vw - 32px)",
        height: "100%",
        maxHeight: "calc(100vh - 32px)",
        minWidth: "320px",
        minHeight: "320px",
        overflow: "hidden",
      },
    })
    .setDialogData(dialogData);

  dialog.open("ZoteroMindMap", {
    centerscreen: true,
    resizable: true,
    fitContent: false,
    width: 1280,
    height: 840,
    noDialogMode: true,
  });

  return controller;
}

export async function openMindMapView(tree: MindMapTree) {
  const controller = createMindMapWindowController({
    title: tree.root.title,
    showDebug: false,
  });
  controller.showTree(tree);
}
