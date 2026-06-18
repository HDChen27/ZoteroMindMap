import type { MindMapTree } from "../domain/types";
import {
  fitViewportToVisibleFrame,
  shiftViewportLeftToFitFrameRight,
} from "./canvas/canvas-controls";
import type { CanvasViewport } from "./canvas/canvas-types";
import { getCanvasFrameBounds } from "./canvas/canvas-overlay";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import {
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
} from "./mindmap-window-types";
import {
  isNodeDetailOpen,
  isPaperDrawerOpen,
  setCanvasStageSize,
  setMindMapViewport,
  viewState,
} from "./view-state";

export function timestamp() {
  return new Date().toLocaleTimeString("zh-CN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function getMindMapStageSize(root: HTMLElement | null) {
  const stage = root?.querySelector(".zmm-canvas-stage") as HTMLElement | null;

  return {
    width: stage?.clientWidth || DEFAULT_WINDOW_WIDTH,
    height: stage?.clientHeight || DEFAULT_WINDOW_HEIGHT,
  };
}

export function fitTreeViewport(root: HTMLElement | null, tree: MindMapTree) {
  setMindMapViewport(getFittedTreeViewport(root, tree));
}

export function getFittedTreeViewport(
  root: HTMLElement | null,
  tree: MindMapTree,
) {
  const layout = treeToCanvasLayout(tree);
  const stage = getMindMapStageSize(root);
  setCanvasStageSize(stage);
  const frame = getCanvasFrameBounds({
    stageWidth: stage.width,
    stageHeight: stage.height,
    paperDrawerOpen: isPaperDrawerOpen(),
    nodeDetailOpen: isNodeDetailOpen(),
  });

  return fitViewportToVisibleFrame(layout.bounds, frame);
}

export function getViewportFrame(root: HTMLElement | null) {
  const stage = getMindMapStageSize(root);
  setCanvasStageSize(stage);
  return getCanvasFrameBounds({
    stageWidth: stage.width,
    stageHeight: stage.height,
    paperDrawerOpen: isPaperDrawerOpen(),
    nodeDetailOpen: isNodeDetailOpen(),
  });
}

export function getRightDetailSafeViewport(
  root: HTMLElement | null,
  tree: MindMapTree,
) {
  const layout = treeToCanvasLayout(tree);
  return shiftViewportLeftToFitFrameRight(
    layout.bounds,
    viewState.viewport,
    getViewportFrame(root),
  );
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

export function animateViewportTo(options: {
  durationMs?: number;
  from: CanvasViewport;
  onUpdate: (viewport: CanvasViewport) => void;
  root: HTMLElement | null;
  to: CanvasViewport;
}) {
  const frameWindow = options.root?.ownerDocument?.defaultView as Window | null;
  const requestFrame =
    frameWindow?.requestAnimationFrame?.bind(frameWindow) ||
    ((callback: FrameRequestCallback) =>
      setTimeout(() => callback(Date.now()), 16));
  const cancelFrame =
    frameWindow?.cancelAnimationFrame?.bind(frameWindow) ||
    ((handle: number) => clearTimeout(handle));
  const durationMs = options.durationMs ?? 260;
  const startTime = Date.now();
  let frameHandle = 0 as number;

  const tick = () => {
    const progress = Math.min(1, (Date.now() - startTime) / durationMs);
    const eased = easeOutCubic(progress);
    options.onUpdate({
      x: options.from.x + (options.to.x - options.from.x) * eased,
      y: options.from.y + (options.to.y - options.from.y) * eased,
      scale:
        options.from.scale + (options.to.scale - options.from.scale) * eased,
    });
    if (progress < 1) {
      frameHandle = requestFrame(
        tick as FrameRequestCallback,
      ) as unknown as number;
    }
  };

  frameHandle = requestFrame(tick as FrameRequestCallback) as unknown as number;
  return () => cancelFrame(frameHandle as unknown as number);
}

export function closestElementWithAttribute(
  root: HTMLElement | null,
  start: EventTarget | null,
  attribute: string,
) {
  let element = start as Element | null;
  while (element && element !== root) {
    if (element.getAttribute(attribute)) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}
