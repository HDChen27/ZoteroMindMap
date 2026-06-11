import type { MindMapTree } from "../domain/types";
import { fitViewportToVisibleFrame } from "./canvas/canvas-controls";
import { getCanvasFrameBounds } from "./canvas/canvas-overlay";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import {
  isNodeDetailOpen,
  isPaperDrawerOpen,
  setCanvasStageSize,
  setMindMapViewport,
} from "./view-state";

export const DEFAULT_WINDOW_WIDTH = 1280;
export const DEFAULT_WINDOW_HEIGHT = 820;
export const DEFAULT_MIN_WIDTH = 1100;
export const DEFAULT_MIN_HEIGHT = 720;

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
  const layout = treeToCanvasLayout(tree);
  const stage = getMindMapStageSize(root);
  setCanvasStageSize(stage);
  const frame = getCanvasFrameBounds({
    stageWidth: stage.width,
    stageHeight: stage.height,
    paperDrawerOpen: isPaperDrawerOpen(),
    nodeDetailOpen: isNodeDetailOpen(),
  });

  setMindMapViewport(fitViewportToVisibleFrame(layout.bounds, frame));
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
