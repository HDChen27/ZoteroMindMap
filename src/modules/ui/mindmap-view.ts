import type { MindMapTree } from "../domain/types";
import { setDetailSourceLanguageMode, type DetailSourceLanguageMode } from "../prefs";
import { panViewportBy, zoomViewportAt } from "./canvas/canvas-controls";
import { renderMindMapLoadingShell } from "./mindmap-loading-render";
import { renderMindMapShell } from "./mindmap-render";
import { captureScrollPositions, restoreScrollPositions } from "./mindmap-scroll";
import { bindMindMapRootEvents } from "./mindmap-view-bindings";
import {
  animateViewportTo,
  DEFAULT_MIN_HEIGHT,
  DEFAULT_MIN_WIDTH,
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  fitTreeViewport,
  getFittedTreeViewport,
  getViewportFrame,
  timestamp,
} from "./mindmap-view-helpers";
import { openAttachmentOrSelectItem } from "./zotero-open";
import {
  findMindMapNode,
  getSelectedMindMapNode,
  isMinimapMenuOpen,
  isNodeDetailOpen,
  isPaperDrawerOpen,
  selectMindMapNode,
  setMinimapMenuOpen,
  setNodeDetailOpen,
  setMindMapToolMode,
  setMindMapViewport,
  setPaperDrawerOpen,
  shouldOpenNodeDetail,
  viewState,
} from "./view-state";

const MAX_DEBUG_LOGS = 120;
interface MindMapWindowState {
  mode: "loading" | "tree";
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
  showLoading(update: { stage: string; message: string; progress: number; errorMessage?: string }): void;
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
  let cancelViewportAnimation: (() => void) | null = null;

  const render = () => {
    if (!root) return;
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
    state.loading.logs = [...state.loading.logs.slice(-(MAX_DEBUG_LOGS - 1)), `[${timestamp()}] ${message}`];
    ztoolkit.log("ZoteroMindMap", message);
  };
  const setViewportForTree = (tree: MindMapTree) => fitTreeViewport(root, tree);
  const animateViewport = (target: typeof viewState.viewport) => {
    cancelViewportAnimation?.();
    cancelViewportAnimation = animateViewportTo({
      root,
      from: viewState.viewport,
      to: target,
      onUpdate: (viewport) => {
        setMindMapViewport(viewport);
        render();
      },
    });
  };

  const controller: MindMapWindowController = {
    log(message) { appendLog(message); render(); },
    showLoading(update) {
      state.mode = "loading";
      state.loading = { ...state.loading, ...update };
      render();
    },
    showTree(tree) {
      state.tree = tree;
      state.mode = "tree";
      state.loading = { ...state.loading, stage: "完成", message: "思维导图已生成", progress: 1, errorMessage: undefined, title: tree.root.title || state.loading.title };
      viewState.tree = tree;
      selectMindMapNode(tree.root.id);
      setPaperDrawerOpen(true);
      setNodeDetailOpen(false);
      setMinimapMenuOpen(false);
      setMindMapToolMode("select");
      const layoutStartedAt = Date.now();
      setViewportForTree(tree);
      const layoutMs = Math.max(0, Date.now() - layoutStartedAt);
      const renderStartedAt = Date.now();
      render();
      const renderMs = Math.max(0, Date.now() - renderStartedAt);
      appendLog(`渲染视图：layoutMs=${layoutMs} renderMs=${renderMs}`);
      if (state.loading.showDebug) {
        render();
      }
    },
    showError(message) {
      state.mode = "loading";
      state.loading = { ...state.loading, stage: "错误", message: "思维导图打开失败", progress: 1, errorMessage: message };
      render();
    },
  };

  const handleNodeSelection = (nodeId: string) => {
    if (state.mode !== "tree" || !state.tree) return;
    const node = findMindMapNode(state.tree.root, nodeId);
    if (!node) return;
    selectMindMapNode(nodeId);
    setMinimapMenuOpen(false);
    const nextNodeDetailOpen = shouldOpenNodeDetail(node);
    const detailStateChanged = nextNodeDetailOpen !== isNodeDetailOpen();
    setNodeDetailOpen(nextNodeDetailOpen);
    if (detailStateChanged) {
      animateViewport(getFittedTreeViewport(root, state.tree));
    }
    if (state.loading.showDebug) {
      appendLog(`选中节点：${nodeId}`);
      if (nextNodeDetailOpen) {
        appendLog("节点详情已打开");
      }
    }
    render();
  };

  const closeNodeDetail = () => {
    if (!state.tree) return;
    setNodeDetailOpen(false);
    setMinimapMenuOpen(false);
    animateViewport(getFittedTreeViewport(root, state.tree));
    render();
  };

  const setPaperDrawerVisibility = (open: boolean) => {
    if (!state.tree) return;
    setPaperDrawerOpen(open);
    setMinimapMenuOpen(false);
    animateViewport(getFittedTreeViewport(root, state.tree));
    render();
  };

  const rerenderTree = () => {
    if (state.mode === "tree" && state.tree) render();
  };

  const fitCurrentTree = () => {
    if (state.mode !== "tree" || !state.tree || !root) return;
    setMinimapMenuOpen(false);
    animateViewport(getFittedTreeViewport(root, state.tree));
  };

  const zoomAroundFrameCenter = (factor: number) => {
    if (!root) return;
    const frame = getViewportFrame(root);
    const next = zoomViewportAt(viewState.viewport, factor, frame.x + frame.width / 2, frame.y + frame.height / 2);
    setMindMapViewport(next);
    render();
  };

  const bindRootEvents = () => {
    if (!root) return;
    bindMindMapRootEvents({
      root,
      onAction: async (action, element) => {
        if (action === "fit") {
          fitCurrentTree();
          return;
        }
        if (action === "toggle-paper-drawer") {
          setPaperDrawerVisibility(!isPaperDrawerOpen());
          return;
        }
        if (action === "toggle-minimap-menu") {
          setMinimapMenuOpen(!isMinimapMenuOpen());
          rerenderTree();
          return;
        }
        if (action === "zoom-in") {
          setMinimapMenuOpen(false);
          zoomAroundFrameCenter(1.12);
          return;
        }
        if (action === "zoom-out") {
          setMinimapMenuOpen(false);
          zoomAroundFrameCenter(1 / 1.12);
          return;
        }
        if (action === "zoom-reset") {
          setMinimapMenuOpen(false);
          zoomAroundFrameCenter(1 / viewState.viewport.scale);
          return;
        }
        if (action === "open-zotero-item" && state.tree) {
          setMinimapMenuOpen(false);
          await openAttachmentOrSelectItem({
            zoteroItemID: state.tree.source.zoteroItemID,
            attachmentItemID: state.tree.source.attachmentItemID,
          });
          return;
        }
        if (action === "toggle-source-language") {
          const nextMode = element?.getAttribute("data-source-language-mode");
          if (nextMode === "original" || nextMode === "zh") {
            setDetailSourceLanguageMode(nextMode as DetailSourceLanguageMode);
            rerenderTree();
          }
          return;
        }
        if (action === "open-node-source") {
          const selectedNode = getSelectedMindMapNode();
          const anchor = selectedNode?.anchor;
          if (anchor) {
            await openAttachmentOrSelectItem({
              zoteroItemID: anchor.zoteroItemID,
              attachmentItemID: anchor.attachmentItemID,
              page: anchor.pageStart,
            });
          }
          return;
        }
        if (action === "select") {
          setMindMapToolMode("select");
          rerenderTree();
          return;
        }
      },
      onNodeSelect: (nodeId) => {
        handleNodeSelection(nodeId);
      },
      onBlankCanvasClick: () => {
        if (state.mode !== "tree" || !state.tree) return;
        selectMindMapNode(null);
        setMinimapMenuOpen(false);
        if (isNodeDetailOpen()) {
          setNodeDetailOpen(false);
          animateViewport(getFittedTreeViewport(root, state.tree!));
        }
        render();
      },
      onWheelZoom: (mouseX, mouseY, zoomIn) => {
        if (state.mode !== "tree" || !state.tree) {
          return;
        }
        setMinimapMenuOpen(false);
        const next = zoomViewportAt(
          viewState.viewport,
          zoomIn ? 1.08 : 1 / 1.08,
          mouseX,
          mouseY,
        );
        setMindMapViewport(next);
        rerenderTree();
      },
      onPan: (deltaX, deltaY) => {
        if (state.mode !== "tree" || !state.tree) {
          return;
        }
        cancelViewportAnimation?.();
        setMinimapMenuOpen(false);
        setMindMapViewport(panViewportBy(viewState.viewport, deltaX, deltaY));
        rerenderTree();
      },
      onEscape: () => {
        if (isMinimapMenuOpen()) {
          setMinimapMenuOpen(false);
          rerenderTree();
          return;
        }
        if (isNodeDetailOpen()) {
          closeNodeDetail();
        }
      },
    });

    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (state.mode !== "tree" || !state.tree) return;
      if (event.key === "+" || event.key === "=") {
        setMinimapMenuOpen(false);
        zoomAroundFrameCenter(1.12);
        return;
      }
      if (event.key === "-") {
        setMinimapMenuOpen(false);
        zoomAroundFrameCenter(1 / 1.12);
        return;
      }
      if (event.key === "0") {
        fitCurrentTree();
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
      if (state.mode === "tree" && state.tree) {
        setViewportForTree(state.tree);
      }
      render();
      appendLog("窗口已打开");
      render();
    },
    unloadCallback: () => {
      cancelViewportAnimation?.();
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
  const controller = createMindMapWindowController({ title: tree.root.title, showDebug: false });
  controller.showTree(tree);
}
