import type { CanvasLayout, CanvasNode, CanvasViewport } from "./canvas-types";

const MINI_WIDTH = 156;
const MINI_HEIGHT = 116;
const MINI_PADDING = 10;
const VIEWPORT_WORLD_WIDTH = 720;
const VIEWPORT_WORLD_HEIGHT = 420;

function getMiniScale(layout: CanvasLayout): number {
  const usableWidth = MINI_WIDTH - MINI_PADDING * 2;
  const usableHeight = MINI_HEIGHT - MINI_PADDING * 2;
  return Math.min(usableWidth / layout.bounds.width, usableHeight / layout.bounds.height);
}

function projectNode(node: CanvasNode, layout: CanvasLayout, scale: number) {
  const x = MINI_PADDING + (node.x - layout.bounds.x) * scale;
  const y = MINI_PADDING + (node.y - layout.bounds.y) * scale;
  const width = Math.max(6, node.width * scale);
  const height = Math.max(4, node.height * scale);

  return { x, y, width, height };
}

function viewportRect(layout: CanvasLayout, viewport: CanvasViewport, scale: number) {
  const worldWidth = VIEWPORT_WORLD_WIDTH / viewport.scale;
  const worldHeight = VIEWPORT_WORLD_HEIGHT / viewport.scale;
  const left = layout.bounds.x - viewport.x / viewport.scale;
  const top = layout.bounds.y - viewport.y / viewport.scale;

  return {
    x: MINI_PADDING + (left - layout.bounds.x) * scale,
    y: MINI_PADDING + (top - layout.bounds.y) * scale,
    width: Math.max(20, worldWidth * scale),
    height: Math.max(16, worldHeight * scale),
  };
}

export function renderCanvasMinimap(layout: CanvasLayout, viewport: CanvasViewport): string {
  if (layout.nodes.length === 0) {
    return "";
  }

  const scale = getMiniScale(layout);
  const rect = viewportRect(layout, viewport, scale);
  const zoomLabel = `${Math.round(viewport.scale * 100)}%`;

  return `
    <div class="zmm-canvas-minimap">
      <svg class="zmm-canvas-minimap-map" viewBox="0 0 ${MINI_WIDTH} ${MINI_HEIGHT}" aria-label="画布缩略图">
        <rect class="zmm-canvas-minimap-bg" x="0" y="0" width="${MINI_WIDTH}" height="${MINI_HEIGHT}" rx="14"></rect>
        ${layout.nodes
          .map((node) => {
            const box = projectNode(node, layout, scale);
            return `<rect class="zmm-canvas-minimap-node zmm-canvas-tone-${node.tone}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="4"></rect>`;
          })
          .join("")}
        <rect class="zmm-canvas-minimap-viewport" x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" rx="8"></rect>
      </svg>
      <div class="zmm-canvas-minimap-footer">
        <span class="zmm-canvas-minimap-zoom">${zoomLabel}</span>
        <button type="button" class="zmm-canvas-minimap-fit" data-action="fit">适配</button>
      </div>
    </div>
  `;
}
