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

export function zoomViewportAt(
  viewport: CanvasViewport,
  factor: number,
  anchorX: number,
  anchorY: number,
): CanvasViewport {
  const nextScale = clampScale(viewport.scale * factor);
  const worldX = (anchorX - viewport.x) / viewport.scale;
  const worldY = (anchorY - viewport.y) / viewport.scale;

  return {
    x: anchorX - worldX * nextScale,
    y: anchorY - worldY * nextScale,
    scale: nextScale,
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

export function fitViewportToVisibleFrame(
  bounds: CanvasBounds,
  frame: { x: number; y: number; width: number; height: number },
): CanvasViewport {
  const availableWidth = Math.max(1, frame.width);
  const availableHeight = Math.max(1, frame.height);
  const scale = clampScale(
    Math.min(availableWidth / bounds.width, availableHeight / bounds.height),
  );

  const scaledWidth = bounds.width * scale;
  const scaledHeight = bounds.height * scale;

  return {
    x: Math.round(frame.x + (frame.width - scaledWidth) / 2 - bounds.x * scale),
    y: Math.round(
      frame.y + (frame.height - scaledHeight) / 2 - bounds.y * scale,
    ),
    scale,
  };
}

export function shiftViewportLeftToFitFrameRight(
  bounds: CanvasBounds,
  viewport: CanvasViewport,
  frame: { x: number; y: number; width: number; height: number },
): CanvasViewport {
  const contentRight = (bounds.x + bounds.width) * viewport.scale + viewport.x;
  const frameRight = frame.x + frame.width;
  if (contentRight <= frameRight) {
    return viewport;
  }

  return {
    ...viewport,
    x: viewport.x - (contentRight - frameRight),
  };
}
