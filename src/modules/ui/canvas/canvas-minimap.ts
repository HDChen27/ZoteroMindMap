import type {
  CanvasBounds,
  CanvasEdge,
  CanvasLayout,
  CanvasNode,
  CanvasViewport,
  CanvasViewportFrame,
} from "./canvas-types";

const CARD_WIDTH = 180;
const CARD_HEIGHT = 135;
const PREVIEW_X = 8;
const PREVIEW_Y = 8;
const PREVIEW_WIDTH = 164;
const PREVIEW_HEIGHT = 86;
const FOOTER_HEIGHT = 33;

function unionBounds(left: CanvasBounds, right: CanvasBounds): CanvasBounds {
  const minX = Math.min(left.x, right.x);
  const minY = Math.min(left.y, right.y);
  const maxX = Math.max(left.x + left.width, right.x + right.width);
  const maxY = Math.max(left.y + left.height, right.y + right.height);

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

function expandBounds(bounds: CanvasBounds) {
  const padding = Math.max(80, Math.max(bounds.width, bounds.height) * 0.08);
  return {
    x: bounds.x - padding,
    y: bounds.y - padding,
    width: bounds.width + padding * 2,
    height: bounds.height + padding * 2,
  };
}

function getVisibleWorldRect(
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
): CanvasBounds {
  return {
    x: -viewport.x / viewport.scale,
    y: -viewport.y / viewport.scale,
    width: frame.width / viewport.scale,
    height: frame.height / viewport.scale,
  };
}

function getContentBounds(layout: CanvasLayout): CanvasBounds {
  return layout.bounds;
}

function buildNodePath(from: CanvasNode, to: CanvasNode) {
  const startX = from.x + from.width;
  const startY = from.y + from.height / 2;
  const endX = to.x;
  const endY = to.y + to.height / 2;
  const handle = Math.max(80, (endX - startX) * 0.45);

  return {
    startX,
    startY,
    endX,
    endY,
    handle,
  };
}

export function buildMinimapModel(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
) {
  const contentBounds = getContentBounds(layout);
  const visibleWorldRect = getVisibleWorldRect(viewport, frame);
  const minimapBounds = expandBounds(unionBounds(contentBounds, visibleWorldRect));
  const scaleX = PREVIEW_WIDTH / minimapBounds.width;
  const scaleY = PREVIEW_HEIGHT / minimapBounds.height;
  const scale = Math.min(scaleX, scaleY);
  const offsetX =
    PREVIEW_X + (PREVIEW_WIDTH - minimapBounds.width * scale) / 2;
  const offsetY =
    PREVIEW_Y + (PREVIEW_HEIGHT - minimapBounds.height * scale) / 2;

  const mapWorldToMinimap = (x: number, y: number) => ({
    x: offsetX + (x - minimapBounds.x) * scale,
    y: offsetY + (y - minimapBounds.y) * scale,
  });

  const viewportTopLeft = mapWorldToMinimap(visibleWorldRect.x, visibleWorldRect.y);

  return {
    card: {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    },
    preview: {
      x: PREVIEW_X,
      y: PREVIEW_Y,
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
    },
    contentBounds,
    visibleWorldRect,
    minimapBounds,
    scale,
    mapWorldToMinimap,
    viewport: {
      x: viewportTopLeft.x,
      y: viewportTopLeft.y,
      width: visibleWorldRect.width * scale,
      height: visibleWorldRect.height * scale,
    },
  };
}

function renderNode(node: CanvasNode, mapWorldToMinimap: (x: number, y: number) => { x: number; y: number }) {
  const topLeft = mapWorldToMinimap(node.x, node.y);
  const bottomRight = mapWorldToMinimap(node.x + node.width, node.y + node.height);
  return `<rect class="zmm-canvas-minimap-node zmm-canvas-tone-${node.tone}" x="${topLeft.x}" y="${topLeft.y}" width="${Math.max(4, bottomRight.x - topLeft.x)}" height="${Math.max(3, bottomRight.y - topLeft.y)}" rx="4"></rect>`;
}

function renderEdge(
  edge: CanvasEdge,
  layout: CanvasLayout,
  mapWorldToMinimap: (x: number, y: number) => { x: number; y: number },
) {
  const from = layout.nodes.find((node) => node.id === edge.fromNodeId);
  const to = layout.nodes.find((node) => node.id === edge.toNodeId);
  if (!from || !to) {
    return "";
  }
  const path = buildNodePath(from, to);
  const start = mapWorldToMinimap(path.startX, path.startY);
  const end = mapWorldToMinimap(path.endX, path.endY);
  const c1 = mapWorldToMinimap(path.startX + path.handle, path.startY);
  const c2 = mapWorldToMinimap(path.endX - path.handle, path.endY);
  return `<path class="zmm-canvas-minimap-edge zmm-canvas-tone-${edge.tone}" d="M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}"></path>`;
}

export function renderCanvasMinimap(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
  paperDrawerOpen: boolean,
  menuOpen = false,
): string {
  if (!layout.nodes.length) {
    return "";
  }

  const model = buildMinimapModel(layout, viewport, frame);
  const zoomLabel = `${Math.round(viewport.scale * 100)}%`;

  return `
    <div class="zmm-canvas-minimap" data-paper-drawer-open="${paperDrawerOpen ? "true" : "false"}" data-menu-open="${menuOpen ? "true" : "false"}">
      <svg class="zmm-canvas-minimap-map" viewBox="0 0 ${CARD_WIDTH} ${PREVIEW_Y + PREVIEW_HEIGHT}" aria-label="画布缩略图">
        <rect class="zmm-canvas-minimap-bg" x="${model.preview.x}" y="${model.preview.y}" width="${model.preview.width}" height="${model.preview.height}" rx="14"></rect>
        ${layout.edges.map((edge) => renderEdge(edge, layout, model.mapWorldToMinimap)).join("")}
        ${layout.nodes.map((node) => renderNode(node, model.mapWorldToMinimap)).join("")}
        <rect class="zmm-canvas-minimap-viewport" x="${model.viewport.x}" y="${model.viewport.y}" width="${model.viewport.width}" height="${model.viewport.height}" rx="10"></rect>
      </svg>
      <div class="zmm-canvas-minimap-footer">
        <span class="zmm-canvas-minimap-zoom">${zoomLabel}</span>
        <div
          role="button"
          tabindex="0"
          class="zmm-canvas-minimap-menu-trigger"
          data-action="toggle-minimap-menu"
          aria-label="缩放菜单"
        >
          ⋯
        </div>
      </div>
      <div class="zmm-canvas-minimap-menu" data-open="${menuOpen ? "true" : "false"}">
        <div role="button" tabindex="0" class="zmm-canvas-minimap-menu-item" data-action="zoom-in">放大</div>
        <div role="button" tabindex="0" class="zmm-canvas-minimap-menu-item" data-action="zoom-out">缩小</div>
        <div role="button" tabindex="0" class="zmm-canvas-minimap-menu-item" data-action="fit">缩放以适合内容</div>
        <div role="button" tabindex="0" class="zmm-canvas-minimap-menu-item" data-action="zoom-reset">缩放至 100%</div>
      </div>
    </div>
  `;
}
