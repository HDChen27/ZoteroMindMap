import type { MindMapTree } from "../domain/types";
import {
  setDetailSourceLanguageMode,
  type DetailSourceLanguageMode,
} from "../prefs";
import { panViewportBy, zoomViewportAt } from "./canvas/canvas-controls";
import { syncMinimapLeft } from "./canvas/canvas-minimap-position";
import {
  progressToDashOffset,
  renderMindMapLoadingShell,
} from "./mindmap-loading-render";
import { renderMindMapShell } from "./mindmap-render";
import {
  captureScrollPositions,
  restoreScrollPositions,
} from "./mindmap-scroll";
import { bindMindMapRootEvents } from "./mindmap-view-bindings";
import {
  DEFAULT_MIN_HEIGHT,
  DEFAULT_MIN_WIDTH,
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  createInitialMindMapWindowState,
} from "./mindmap-window-types";
import type { MindMapWindowController, MindMapWindowState } from "./mindmap-window-types";
import {
  animateViewportTo,
  fitTreeViewport,
  getFittedTreeViewport,
  getRightDetailSafeViewport,
  getViewportFrame,
  timestamp,
} from "./mindmap-view-helpers";
import { openAttachmentOrSelectItem } from "./zotero-open";
import {
  closeCanvasContextMenu,
  findMindMapNode,
  getCanvasContextMenu,
  getDetailPanDeltaX,
  getSelectedMindMapNode,
  isMinimapMenuOpen,
  isNodeDetailOpen,
  isPaperDrawerOpen,
  selectMindMapNode,
  setCanvasContextMenu,
  setDetailPanDeltaX,
  setMinimapMenuOpen,
  setNodeDetailOpen,
  setMindMapToolMode,
  setMindMapViewport,
  setPaperDrawerOpen,
  shouldOpenNodeDetail,
  viewState,
} from "./view-state";

const MAX_DEBUG_LOGS = 120;
export function createMindMapWindowController(options: {
  title: string;
  showDebug: boolean;
}): MindMapWindowController {
  const state: MindMapWindowState = createInitialMindMapWindowState(options);

  let dialog: any;
  let root: HTMLElement | null = null;
  let cancelViewportAnimation: (() => void) | null = null;
  let resizeListener: (() => void) | null = null;
  // 追踪 loading DOM 是否已挂载，以及上次是否为错误态，用于决定
  // 是全量重写 innerHTML 还是只局部更新进度环（保留元素身份让
  // stroke-dashoffset 的 transition 生效，实现首帧从 0 入场 + 后续平滑递增）。
  let loadingDomReady = false;
  let lastLoadingHadError = false;

  const applyLoadingProgress = (animateFromZero: boolean) => {
    if (!root) return;
    const ring = root.querySelector(
      "[data-zmm-progress-ring]",
    ) as (SVGElement & { style: CSSStyleDeclaration }) | null;
    if (!ring) return;
    const targetOffset = progressToDashOffset(state.loading.progress);
    if (animateFromZero) {
      // 首帧：先设为空环，下一帧再设目标值，触发 transition 从 0 入场。
      ring.style.strokeDashoffset = String(
        progressToDashOffset(0).toFixed(2),
      );
      const frameWindow =
        root.ownerDocument?.defaultView as Window | null;
      const requestFrame =
        frameWindow?.requestAnimationFrame?.bind(frameWindow) ||
        ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16));
      requestFrame(() => {
        ring.style.strokeDashoffset = targetOffset.toFixed(2);
      });
    } else {
      ring.style.strokeDashoffset = targetOffset.toFixed(2);
    }
  };

  const render = () => {
    if (!root) return;
    if (state.mode === "tree" && state.tree) {
      loadingDomReady = false;
      lastLoadingHadError = false;
      const scrollPositions = captureScrollPositions(root);
      root.innerHTML = renderMindMapShell(state.tree, {
        debugLogs: state.loading.logs,
        showDebug: state.loading.showDebug,
      });
      restoreScrollPositions(root, scrollPositions);
      syncMinimapLeft(root);
      return;
    }
    const hasError = Boolean(state.loading.errorMessage);
    const structureChanged = !loadingDomReady || hasError !== lastLoadingHadError;
    if (structureChanged) {
      // 首次进入 loading、或错误态切换：全量注入，进度环初始为空环，
      // 随后从 0 平滑入场到当前进度。
      root.innerHTML = renderMindMapLoadingShell(state.loading);
      loadingDomReady = true;
      lastLoadingHadError = hasError;
      if (!hasError) {
        applyLoadingProgress(true);
      }
      return;
    }
    // 结构未变，仅 progress 变化：局部更新进度环，transition 接管平滑递增。
    applyLoadingProgress(false);
  };
  const appendLog = (message: string) => {
    state.loading.logs = [
      ...state.loading.logs.slice(-(MAX_DEBUG_LOGS - 1)),
      `[${timestamp()}] ${message}`,
    ];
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
    log(message) {
      appendLog(message);
      render();
    },
    showLoading(update) {
      state.mode = "loading";
      state.loading = { ...state.loading, ...update };
      render();
    },
    showTree(tree) {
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
      setDetailPanDeltaX(null);
      setMinimapMenuOpen(false);
      closeCanvasContextMenu();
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

  const closeNodeDetail = () => {
    if (!state.tree) return;
    setNodeDetailOpen(false);
    setMinimapMenuOpen(false);
    closeCanvasContextMenu();
    // 关闭右侧详情卡片时，反向施加打开时记录的向左避让位移，
    // 让画布向右回平移；保持当前比例与 y 不变，不触发缩放。
    const deltaX = getDetailPanDeltaX();
    if (deltaX !== null && deltaX !== 0) {
      const current = viewState.viewport;
      animateViewport({
        x: current.x - deltaX,
        y: current.y,
        scale: current.scale,
      });
    }
    setDetailPanDeltaX(null);
    render();
  };

  const handleNodeSelection = (nodeId: string) => {
    if (state.mode !== "tree" || !state.tree) return;
    const node = findMindMapNode(state.tree.root, nodeId);
    if (!node) return;
    selectMindMapNode(nodeId);
    setMinimapMenuOpen(false);
    closeCanvasContextMenu();
    const nextNodeDetailOpen = shouldOpenNodeDetail(node);
    const detailStateChanged = nextNodeDetailOpen !== isNodeDetailOpen();
    setNodeDetailOpen(nextNodeDetailOpen);
    if (detailStateChanged) {
      if (nextNodeDetailOpen) {
        // 打开：保持当前比例，仅向左平移避让；记录实际位移供关闭时回退。
        const fromViewport = viewState.viewport;
        const target = getRightDetailSafeViewport(root, state.tree);
        setDetailPanDeltaX(target.x - fromViewport.x);
        animateViewport(target);
      } else {
        // 从打开切到关闭（如选中根节点/分类节点）：向右回平移。
        closeNodeDetail();
        return;
      }
    }
    if (state.loading.showDebug) {
      appendLog(`选中节点：${nodeId}`);
      if (nextNodeDetailOpen) {
        appendLog("节点详情已打开");
      }
    }
    render();
  };

  const setPaperDrawerVisibility = (open: boolean) => {
    if (!state.tree) return;
    setPaperDrawerOpen(open);
    setMinimapMenuOpen(false);
    closeCanvasContextMenu();
    animateViewport(getFittedTreeViewport(root, state.tree));
    render();
  };

  const rerenderTree = () => {
    if (state.mode === "tree" && state.tree) render();
  };

  const fitCurrentTree = () => {
    if (state.mode !== "tree" || !state.tree || !root) return;
    setMinimapMenuOpen(false);
    closeCanvasContextMenu();
    animateViewport(getFittedTreeViewport(root, state.tree));
  };

  const zoomAroundFrameCenter = (factor: number) => {
    if (!root) return;
    const frame = getViewportFrame(root);
    const next = zoomViewportAt(
      viewState.viewport,
      factor,
      frame.x + frame.width / 2,
      frame.y + frame.height / 2,
    );
    animateViewport(next);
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
          closeCanvasContextMenu();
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
        closeCanvasContextMenu();
        const detailOpen = isNodeDetailOpen();
        const drawerOpen = isPaperDrawerOpen();
        if (detailOpen && drawerOpen) {
          // 左右卡片同时开时，一次性全部收起，并 fit 到双卡关闭后的完整可视区。
          setNodeDetailOpen(false);
          setDetailPanDeltaX(null);
          setPaperDrawerOpen(false);
          animateViewport(getFittedTreeViewport(root, state.tree));
          render();
          return;
        }
        if (detailOpen) {
          // 仅右卡开：复用统一关闭逻辑，向右回平移避让量，内部已 render。
          closeNodeDetail();
          return;
        }
        if (drawerOpen) {
          // 仅左卡开：重新 fit 到关闭后的完整可视区（与工具栏按钮关闭行为一致）。
          setPaperDrawerOpen(false);
          animateViewport(getFittedTreeViewport(root, state.tree));
          render();
          return;
        }
        render();
      },
      onBlankCanvasContextMenu: (x, y) => {
        if (state.mode !== "tree" || !state.tree) {
          return;
        }
        setMinimapMenuOpen(false);
        setCanvasContextMenu({
          open: true,
          x,
          y,
        });
        render();
      },
      onWheelZoom: (mouseX, mouseY, zoomIn) => {
        if (state.mode !== "tree" || !state.tree) {
          return;
        }
        setMinimapMenuOpen(false);
        closeCanvasContextMenu();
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
        closeCanvasContextMenu();
        setMindMapViewport(panViewportBy(viewState.viewport, deltaX, deltaY));
        rerenderTree();
      },
      onEscape: () => {
        if (getCanvasContextMenu().open) {
          closeCanvasContextMenu();
          rerenderTree();
          return;
        }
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
      resizeListener = () => {
        render();
      };
      dialog.window?.addEventListener?.("resize", resizeListener);
      if (state.mode === "tree" && state.tree) {
        setViewportForTree(state.tree);
      }
      render();
      appendLog("窗口已打开");
      render();
    },
    unloadCallback: () => {
      cancelViewportAnimation?.();
      if (resizeListener) {
        dialog.window?.removeEventListener?.("resize", resizeListener);
        resizeListener = null;
      }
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
