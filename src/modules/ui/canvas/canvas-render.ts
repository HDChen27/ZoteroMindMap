import type {
  CanvasLayout,
  CanvasNode,
  CanvasTone,
  CanvasViewport,
  CanvasViewportFrame,
} from "./canvas-types";
import { renderCanvasStyles } from "./canvas-styles";
import { renderCanvasMinimap } from "./canvas-minimap";
import { renderCanvasStatusBar } from "./canvas-statusbar";
import {
  renderCanvasContextMenu,
  type CanvasContextMenuState,
} from "./canvas-zoom-menu";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderViewportGridStyle(viewport: CanvasViewport): string {
  const gridSize = Math.max(8, Number((22 * viewport.scale).toFixed(2)));
  const dotSize = Math.max(0.7, Number((1.15 * viewport.scale).toFixed(2)));
  const dotOffset = Math.max(0.6, Number((viewport.scale).toFixed(2)));

  return [
    `--zmm-grid-offset-x:${viewport.x}px`,
    `--zmm-grid-offset-y:${viewport.y}px`,
    `--zmm-grid-size:${gridSize}px`,
    `--zmm-grid-dot-size:${dotSize}px`,
    `--zmm-grid-dot-offset:${dotOffset}px`,
  ].join(";");
}

function tonePalette(tone: CanvasTone) {
  switch (tone) {
    case "green":
      return { border: "#9dd9b0", glow: "rgba(34,197,94,0.18)" };
    case "amber":
      return { border: "#f5ca7a", glow: "rgba(245,158,11,0.2)" };
    case "violet":
      return { border: "#d3bcff", glow: "rgba(139,92,246,0.18)" };
    case "slate":
      return { border: "#cbd5e1", glow: "rgba(100,116,139,0.16)" };
    default:
      return { border: "#a9c5ff", glow: "rgba(59,130,246,0.18)" };
  }
}

function nodePath(from: CanvasNode, to: CanvasNode): string {
  const startX = from.x + from.width;
  const startY = from.y + from.height / 2;
  const endX = to.x;
  const endY = to.y + to.height / 2;
  const horizontalDistance = endX - startX;
  const handle = Math.max(80, horizontalDistance * 0.45);

  return `M ${startX} ${startY} C ${startX + handle} ${startY}, ${endX - handle} ${endY}, ${endX} ${endY}`;
}

function renderEdge(
  layout: CanvasLayout,
  edgeId: string,
  fromId: string,
  toId: string,
  tone: CanvasTone,
): string {
  const from = layout.nodes.find((node) => node.id === fromId);
  const to = layout.nodes.find((node) => node.id === toId);
  if (!from || !to) {
    return "";
  }

  return `<path class="zmm-canvas-path zmm-canvas-tone-${tone}" data-edge-id="${escapeHtml(edgeId)}" d="${nodePath(from, to)}"></path>`;
}

function renderNode(node: CanvasNode, selectedNodeId: string): string {
  const palette = tonePalette(node.tone);
  const selected = node.id === selectedNodeId;
  const titleClass =
    node.type === "root"
      ? "zmm-canvas-node-title zmm-canvas-root-title"
      : node.type === "point"
        ? "zmm-canvas-point-title"
        : "zmm-canvas-node-title";

  return `
    <div
      role="button"
      tabindex="0"
      class="zmm-canvas-node zmm-canvas-node-${node.type} zmm-canvas-tone-${node.tone}"
      data-node-id="${escapeHtml(node.id)}"
      data-selected="${selected ? "true" : "false"}"
      aria-label="${escapeHtml(node.title)}"
      style="
        left:${node.x}px;
        top:${node.y}px;
        width:${node.width}px;
        min-height:${node.height}px;
        border-color:${palette.border};
        box-shadow:${selected ? `0 0 0 3px ${palette.glow}` : "0 10px 24px rgba(15,23,42,0.06)"};
      "
    >
      <span class="${titleClass}">${escapeHtml(node.label)}</span>
    </div>
  `;
}

export function renderCanvas(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  frame: CanvasViewportFrame,
  paperDrawerOpen: boolean,
  selectedNodeId: string,
  minimapMenuOpen = false,
  contextMenu: CanvasContextMenuState = { open: false, x: 0, y: 0 },
  minimapStyle = "",
): string {
  const width = Math.max(layout.bounds.width + 520, 1680);
  const height = Math.max(layout.bounds.height + 420, 1080);

  return `
    <div class="zmm-canvas-shell">
      <div class="zmm-canvas-stage zmm-canvas-viewport-shell">
        <div class="zmm-canvas-viewport" style="${renderViewportGridStyle(viewport)}">
          <div class="zmm-canvas-world" style="width:${width}px;height:${height}px;transform: translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale});">
            <svg class="zmm-svg-edges-layer zmm-canvas-edges" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet">
              ${layout.edges
                .map((edge) =>
                  renderEdge(
                    layout,
                    edge.id,
                    edge.fromNodeId,
                    edge.toNodeId,
                    edge.tone,
                  ),
                )
                .join("")}
            </svg>
            <div class="zmm-html-nodes-layer zmm-canvas-nodes">
              ${layout.nodes
                .map((node) => renderNode(node, selectedNodeId))
                .join("")}
            </div>
          </div>
        </div>
      </div>
      ${renderCanvasMinimap(layout, viewport, frame, paperDrawerOpen, minimapMenuOpen, minimapStyle)}
      ${renderCanvasContextMenu(contextMenu)}
      ${renderCanvasStatusBar("select")}
    </div>
  `;
}

export { renderCanvasStyles };
