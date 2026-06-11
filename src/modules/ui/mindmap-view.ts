import type { MindMapTree } from "../domain/types";
import { panViewportBy, zoomViewportAt, zoomViewportBy } from "./canvas/canvas-controls";
import { renderMindMapLoadingShell } from "./mindmap-loading-render";
import { renderMindMapShell } from "./mindmap-render";
import { captureScrollPositions, restoreScrollPositions } from "./mindmap-scroll";
import {
  closestElementWithAttribute,
  DEFAULT_MIN_HEIGHT,
  DEFAULT_MIN_WIDTH,
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  fitTreeViewport,
  timestamp,
} from "./mindmap-view-helpers";
import {
  findMindMapNode,
  isNodeDetailOpen,
  isPaperDrawerOpen,
  selectMindMapNode,
  setNodeDetailOpen,
  setMindMapToolMode,
  setMindMapViewport,
  setPaperDrawerOpen,
  shouldOpenNodeDetail,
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
  let dragState: { startX: number; startY: number } | null = null;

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
  const setViewportForTree = (tree: MindMapTree) => fitTreeViewport(root, tree);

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
      setPaperDrawerOpen(true);
      setNodeDetailOpen(false);
      setMindMapToolMode("select");
      setViewportForTree(tree);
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

    const node = findMindMapNode(state.tree.root, nodeId);
    if (!node) {
      return;
    }

    selectMindMapNode(nodeId);
    const nextNodeDetailOpen = shouldOpenNodeDetail(node);
    const detailStateChanged = nextNodeDetailOpen !== isNodeDetailOpen();
    setNodeDetailOpen(nextNodeDetailOpen);
    if (detailStateChanged) {
      setViewportForTree(state.tree);
    }
    if (state.loading.showDebug) {
      appendLog(`选中节点：${nodeId}`);
    }
    render();
  };

  const closeNodeDetail = () => {
    if (!state.tree) {
      return;
    }
    setNodeDetailOpen(false);
    setViewportForTree(state.tree);
    render();
  };

  const setPaperDrawerVisibility = (open: boolean) => {
    if (!state.tree) {
      return;
    }
    setPaperDrawerOpen(open);
    setViewportForTree(state.tree);
    render();
  };

  const rerenderTree = () => {
    if (state.mode !== "tree" || !state.tree) {
      return;
    }
    render();
  };

  const fitCurrentTree = () => {
    if (state.mode !== "tree" || !state.tree || !root) {
      return;
    }
    setViewportForTree(state.tree);
    rerenderTree();
  };

  const bindRootEvents = () => {
    if (!root || root.dataset.mindmapBound === "true") {
      return;
    }

    root.dataset.mindmapBound = "true";
    root.addEventListener("click", (event: MouseEvent) => {
      const actionElement = closestElementWithAttribute(
        root,
        event.target,
        "data-action",
      );
      const action = actionElement?.getAttribute("data-action");
      if (action === "fit") {
        event.preventDefault();
        fitCurrentTree();
        return;
      }
      if (action === "open-paper-drawer") {
        event.preventDefault();
        setPaperDrawerVisibility(true);
        return;
      }
      if (action === "close-paper-drawer") {
        event.preventDefault();
        setPaperDrawerVisibility(false);
        return;
      }
      if (action === "close-node-detail") {
        event.preventDefault();
        closeNodeDetail();
        return;
      }
      if (action === "select") {
        event.preventDefault();
        setMindMapToolMode("select");
        rerenderTree();
        return;
      }

      const nodeElement = closestElementWithAttribute(
        root,
        event.target,
        "data-node-id",
      );
      const nodeId = nodeElement?.getAttribute("data-node-id");
      if (!nodeId) {
        const shell = (event.target as Element | null)?.closest(".zmm-canvas-shell");
        if (shell) {
          selectMindMapNode(null);
          if (isNodeDetailOpen()) {
            setNodeDetailOpen(false);
            setViewportForTree(state.tree!);
          }
          render();
        }
        return;
      }

      handleNodeSelection(nodeId);
    });
    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }

      const nodeElement = closestElementWithAttribute(
        root,
        event.target,
        "data-node-id",
      );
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
      const stage = root?.querySelector(".zmm-canvas-stage") as HTMLElement | null;
      const rect = stage?.getBoundingClientRect();
      const mouseX = rect ? event.clientX - rect.left : 0;
      const mouseY = rect ? event.clientY - rect.top : 0;
      const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
      const next = zoomViewportAt(viewState.viewport, factor, mouseX, mouseY);
      setMindMapViewport(next);
      rerenderTree();
    });
    root.addEventListener("pointerdown", (event: PointerEvent) => {
      if (state.mode !== "tree" || !state.tree) {
        return;
      }
      const shell = (event.target as Element | null)?.closest(".zmm-canvas-shell");
      const node = (event.target as Element | null)?.closest("[data-node-id]");
      if (!shell || node) {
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
        fitCurrentTree();
        return;
      }
      if (event.key.toLowerCase() === "f" && root) {
        fitCurrentTree();
      }
      if (event.key === "Escape" && isNodeDetailOpen()) {
        closeNodeDetail();
      }
    });
  };

  const dialogData = {
    loadCallback: () => {
      root = dialog.window?.document.getElementById("mindmap-root") || null;
      bindRootEvents();
      if (state.mode === "tree" && state.tree) {
        setViewportForTree(state.tree);
      }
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
        height: "100%",
        minWidth: `${DEFAULT_MIN_WIDTH}px`,
        minHeight: `${DEFAULT_MIN_HEIGHT}px`,
        overflow: "hidden",
      },
    })
    .setDialogData(dialogData);

  dialog.open("ZoteroMindMap", {
    centerscreen: true,
    resizable: true,
    fitContent: false,
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    minWidth: DEFAULT_MIN_WIDTH,
    minHeight: DEFAULT_MIN_HEIGHT,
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
