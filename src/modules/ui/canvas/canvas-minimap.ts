import type {
  CanvasEdge,
  CanvasLayout,
  CanvasNode,
  CanvasViewport,
  CanvasViewportFrame,
} from "./canvas-types";

const MINI_WIDTH = 148;
const MINI_HEIGHT = 92;
const MINI_PADDING = 8;
function getMiniScale(layout: CanvasLayout): number {
  const usableWidth = MINI_WIDTH - MINI_PADDING * 2;
  const usableHeight = MINI_HEIGHT - MINI_PADDING * 2;
  return Math.min(usableWidth / layout.bounds.width, usableHeight / layout.bounds.height);
}

function projectNode(node: CanvasNode, layout: CanvasLayout, scale: number) {
  const x = MINI_PADDING + (node.x - layout.bounds.x) * scale;
  const y = MINI_PADDING + (node.y - layout.bounds.y) * scale;
  const width = Math.max(5, node.width * scale);
  const height = Math.max(4, node.height * scale);

  return { x, y, width, height };
}

function projectPath(edge: CanvasEdge, layout: CanvasLayout, scale: number) {
  const from = layout.nodes.find((node) => node.id === edge.fromNodeId);
  const to = layout.nodes.find((node) => node.id === edge.toNodeId);
  if (!from || !to) {
    return "";
  }

  const startX = MINI_PADDING + (from.x + from.width - layout.bounds.x) * scale;
  const startY =
    MINI_PADDING + (from.y + from.height / 2 - layout.bounds.y) * scale;
  const endX = MINI_PADDING + (to.x - layout.bounds.x) * scale;
  const endY = MINI_PADDING + (to.y + to.height / 2 - layout.bounds.y) * scale;
  const handle = Math.max(12, (endX - startX) / 2);

  return `M ${startX} ${startY} C ${startX + handle} ${startY}, ${endX - handle} ${endY}, ${endX} ${endY}`;
}

function viewportRect(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
  scale: number,
) {
  const left = (frame.x - viewport.x) / viewport.scale;
  const top = (frame.y - viewport.y) / viewport.scale;
  const worldWidth = frame.width / viewport.scale;
  const worldHeight = frame.height / viewport.scale;

  return {
    x: MINI_PADDING + (left - layout.bounds.x) * scale,
    y: MINI_PADDING + (top - layout.bounds.y) * scale,
    width: Math.min(MINI_WIDTH - MINI_PADDING * 2, Math.max(18, worldWidth * scale)),
    height: Math.min(MINI_HEIGHT - MINI_PADDING * 2, Math.max(14, worldHeight * scale)),
  };
}

export function renderCanvasMinimap(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
  paperDrawerOpen: boolean,
): string {
  if (layout.nodes.length === 0) {
    return "";
  }

  const scale = getMiniScale(layout);
  const rect = viewportRect(layout, viewport, frame, scale);
  const zoomLabel = `${Math.round(viewport.scale * 100)}%`;

  return `
    <div class="zmm-canvas-minimap" data-paper-drawer-open="${paperDrawerOpen ? "true" : "false"}">
      <svg class="zmm-canvas-minimap-map" viewBox="0 0 ${MINI_WIDTH} ${MINI_HEIGHT}" aria-label="画布缩略图">
        <rect class="zmm-canvas-minimap-bg" x="0" y="0" width="${MINI_WIDTH}" height="${MINI_HEIGHT}" rx="14"></rect>
        ${layout.edges
          .map((edge) => {
            const path = projectPath(edge, layout, scale);
            return path
              ? `<path class="zmm-canvas-minimap-edge zmm-canvas-tone-${edge.tone}" d="${path}"></path>`
              : "";
          })
          .join("")}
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
        <div
          role="button"
          tabindex="0"
          class="zmm-canvas-minimap-fit"
          data-action="fit"
          aria-label="适配画布"
        >
          适配
        </div>
      </div>
    </div>
  `;
}
