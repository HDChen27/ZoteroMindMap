import type { CanvasLayout, CanvasNode, CanvasTone, CanvasViewport } from "./canvas-types";
import { renderCanvasDetail, type CanvasDetailData } from "./canvas-detail";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function tonePalette(tone: CanvasTone) {
  switch (tone) {
    case "green":
      return { border: "#9dd9b0", edge: "#7ac08f", glow: "rgba(34,197,94,0.18)" };
    case "amber":
      return { border: "#f5ca7a", edge: "#e8b04b", glow: "rgba(245,158,11,0.2)" };
    case "violet":
      return { border: "#d3bcff", edge: "#a78bfa", glow: "rgba(139,92,246,0.18)" };
    case "slate":
      return { border: "#cbd5e1", edge: "#94a3b8", glow: "rgba(100,116,139,0.16)" };
    default:
      return { border: "#a9c5ff", edge: "#7da8ff", glow: "rgba(59,130,246,0.18)" };
  }
}

function nodePath(from: CanvasNode, to: CanvasNode): string {
  const startX = from.x + from.width;
  const startY = from.y + from.height / 2;
  const endX = to.x;
  const endY = to.y + to.height / 2;
  const handle = Math.max(80, (endX - startX) / 2);

  return `M ${startX} ${startY} C ${startX + handle} ${startY}, ${endX - handle} ${endY}, ${endX} ${endY}`;
}

function renderEdge(layout: CanvasLayout, edgeId: string, fromId: string, toId: string, tone: CanvasTone): string {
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
  const titleClass = node.type === "point" ? "zmm-canvas-point-title" : "zmm-canvas-node-title";

  return `
    <button
      type="button"
      class="zmm-canvas-node zmm-canvas-node-${node.type} zmm-canvas-tone-${node.tone}"
      data-node-id="${escapeHtml(node.id)}"
      data-selected="${selected ? "true" : "false"}"
      style="
        left:${node.x}px;
        top:${node.y}px;
        width:${node.width}px;
        min-height:${node.height}px;
        border-color:${palette.border};
        box-shadow:${selected ? `0 0 0 3px ${palette.glow}` : "0 10px 24px rgba(15,23,42,0.06)"};
      "
    >
      <span class="${titleClass}">${escapeHtml(node.title)}</span>
    </button>
  `;
}

export function renderCanvas(
  layout: CanvasLayout,
  viewport: CanvasViewport,
  selectedNodeId: string,
  detail?: CanvasDetailData,
): string {
  const width = Math.max(layout.bounds.width + 320, 1280);
  const height = Math.max(layout.bounds.height + 320, 720);

  return `
    <div class="zmm-canvas-shell">
      <div class="zmm-canvas-stage">
        <div class="zmm-canvas-viewport" style="transform: translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale});">
          <svg class="zmm-canvas-edges" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet">
            ${layout.edges.map((edge) => renderEdge(layout, edge.id, edge.fromNodeId, edge.toNodeId, edge.tone)).join("")}
          </svg>
          <div class="zmm-canvas-nodes">
            ${layout.nodes.map((node) => renderNode(node, selectedNodeId)).join("")}
          </div>
        </div>
      </div>
      ${detail ? renderCanvasDetail(detail) : ""}
    </div>
  `;
}

export function renderCanvasStyles(): string {
  return `
    .zmm-canvas-shell {
      position: relative;
      min-height: 720px;
      border: 1px solid #dbe3ee;
      border-radius: 22px;
      background:
        radial-gradient(circle at top left, rgba(37, 99, 235, 0.05), transparent 28%),
        radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.18) 1px, transparent 0);
      background-size: auto, 18px 18px;
      overflow: hidden;
    }

    .zmm-canvas-stage {
      position: relative;
      min-height: 720px;
      overflow: auto;
      margin-right: 0;
    }

    .zmm-canvas-viewport {
      position: relative;
      width: 1280px;
      min-height: 720px;
      transform-origin: top left;
    }

    .zmm-canvas-edges,
    .zmm-canvas-nodes {
      position: absolute;
      inset: 0;
    }

    .zmm-canvas-edges {
      width: 100%;
      height: 100%;
      overflow: visible;
      pointer-events: none;
    }

    .zmm-canvas-path {
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      opacity: 0.92;
    }

    .zmm-canvas-tone-blue.zmm-canvas-path { stroke: #7da8ff; }
    .zmm-canvas-tone-green.zmm-canvas-path { stroke: #7ac08f; }
    .zmm-canvas-tone-amber.zmm-canvas-path { stroke: #e8b04b; }
    .zmm-canvas-tone-violet.zmm-canvas-path { stroke: #a78bfa; }
    .zmm-canvas-tone-slate.zmm-canvas-path { stroke: #94a3b8; }

    .zmm-canvas-node {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px 16px;
      border: 1px solid;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.96);
      color: #0f172a;
      text-align: center;
      cursor: pointer;
    }

    .zmm-canvas-node-title {
      font-size: 15px;
      line-height: 1.55;
      font-weight: 700;
      word-break: break-word;
    }

    .zmm-canvas-point-title {
      font-size: 14px;
      line-height: 1.5;
      font-weight: 700;
      word-break: break-word;
      text-align: left;
      width: 100%;
    }

    .zmm-canvas-node-root {
      border-radius: 24px;
      background: rgba(255, 255, 255, 0.98);
    }

    .zmm-canvas-node-category {
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.98);
    }

    .zmm-canvas-node-point {
      justify-content: flex-start;
      text-align: left;
      border-radius: 16px;
    }

    .zmm-canvas-detail {
      position: absolute;
      top: 20px;
      right: 20px;
      width: 280px;
      max-height: calc(100% - 40px);
      overflow: auto;
      border: 1px solid #dbe3ee;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
      padding: 18px;
      backdrop-filter: blur(10px);
    }

    .zmm-canvas-detail-header {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: flex-start;
    }

    .zmm-canvas-detail-title {
      font-size: 18px;
      font-weight: 800;
      line-height: 1.4;
      color: #0f172a;
      word-break: break-word;
    }

    .zmm-canvas-detail-chip {
      flex: 0 0 auto;
      padding: 4px 10px;
      border-radius: 999px;
      background: #eff6ff;
      color: #1d4ed8;
      font-size: 12px;
      line-height: 1.2;
    }

    .zmm-canvas-detail-path {
      margin-top: 10px;
      color: #64748b;
      font-size: 12px;
      line-height: 1.6;
    }

    .zmm-canvas-detail-block {
      margin-top: 18px;
    }

    .zmm-canvas-detail-label {
      margin-bottom: 8px;
      color: #334155;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .zmm-canvas-detail-text,
    .zmm-canvas-detail-list {
      color: #0f172a;
      font-size: 13px;
      line-height: 1.75;
    }

    .zmm-canvas-detail-list {
      margin: 0;
      padding-left: 18px;
    }
  `;
}
