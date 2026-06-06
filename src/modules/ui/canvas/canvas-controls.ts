import type { CanvasBounds, CanvasViewport } from "./canvas-types";

const MIN_SCALE = 0.35;
const MAX_SCALE = 2.5;
const FIT_PADDING = 64;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function zoomViewportBy(
  viewport: CanvasViewport,
  delta: number,
): CanvasViewport {
  return {
    ...viewport,
    scale: clampScale(viewport.scale + delta),
  };
}

export function panViewportBy(
  viewport: CanvasViewport,
  deltaX: number,
  deltaY: number,
): CanvasViewport {
  return {
    ...viewport,
    x: viewport.x + deltaX,
    y: viewport.y + deltaY,
  };
}

export function resetViewport(): CanvasViewport {
  return { x: 0, y: 0, scale: 1 };
}

export function fitViewportToBounds(
  bounds: CanvasBounds,
  stage: { width: number; height: number },
): CanvasViewport {
  const availableWidth = Math.max(1, stage.width - FIT_PADDING * 2);
  const availableHeight = Math.max(1, stage.height - FIT_PADDING * 2);
  const scale = clampScale(
    Math.min(availableWidth / bounds.width, availableHeight / bounds.height),
  );

  const scaledWidth = bounds.width * scale;
  const scaledHeight = bounds.height * scale;

  return {
    x: Math.round((stage.width - scaledWidth) / 2 - bounds.x * scale),
    y: Math.round((stage.height - scaledHeight) / 2 - bounds.y * scale),
    scale,
  };
}
