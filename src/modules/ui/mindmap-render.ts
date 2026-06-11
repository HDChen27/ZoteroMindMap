import type { MindMapTree } from "../domain/types";
import {
  renderCanvas,
  renderCanvasStyles,
} from "./canvas/canvas-render";
import {
  renderCanvasDetail,
} from "./canvas/canvas-detail";
import {
  CANVAS_BOTTOM_PADDING,
  LEFT_DRAWER_WIDTH,
  SIDE_PANEL_TOP,
} from "./canvas/canvas-overlay";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import { renderDebugLogPanel } from "./mindmap-debug-render";
import {
  buildPanelDetail,
  renderPaperDrawer,
} from "./mindmap-shell-panels";
import {
  getCanvasStageSize,
  getMindMapToolMode,
  getMindMapViewport,
  isMinimapMenuOpen,
  getSelectedMindMapNode,
  isNodeDetailOpen,
  isPaperDrawerOpen,
} from "./view-state";

function renderStyles(): string {
  return `
    <style>
      #mindmap-root {
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
      }

      .zmm-app-shell {
        position: relative;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        box-sizing: border-box;
        font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #0f172a;
        overflow: hidden;
        background: #f6f8fc;
      }

      .zmm-canvas-viewport {
        position: relative;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        background:
          linear-gradient(180deg, #f8fafc 0%, #eef3fb 100%),
          radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.28) 1.4px, transparent 0);
        background-size: auto, 24px 24px;
      }

      .zmm-left-paper-drawer {
        position: absolute;
        left: 24px;
        top: ${SIDE_PANEL_TOP}px;
        z-index: 5;
        width: ${LEFT_DRAWER_WIDTH}px;
        max-height: calc(100% - ${SIDE_PANEL_TOP + CANVAS_BOTTOM_PADDING}px);
        display: grid;
        align-content: start;
        gap: 14px;
        box-sizing: border-box;
        min-width: 0;
        min-height: 0;
        padding: 22px 20px;
        border: 1px solid #e2e8f0;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.98);
        box-shadow: 0 14px 30px rgba(15, 23, 42, 0.06);
        overflow: auto;
        opacity: 0;
        transform: translateX(calc(-100% - 24px));
        pointer-events: none;
        transition: opacity 220ms ease-out, transform 220ms ease-out;
      }

      .zmm-left-paper-drawer[data-open="true"] {
        opacity: 1;
        transform: translateX(0);
        pointer-events: auto;
      }

      .zmm-left-drawer-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }

      .zmm-left-drawer-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid rgba(203, 213, 225, 0.9);
        border-radius: 999px;
        background: #f8fafc;
        color: #64748b;
        cursor: pointer;
        user-select: none;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
      }

      .zmm-left-drawer-close:hover,
      .zmm-paper-drawer-open-zotero:hover {
        background: #eef2f7;
        border-color: #cbd5e1;
        color: #475569;
      }

      .zmm-left-drawer-close {
        width: 28px;
        height: 28px;
        flex: 0 0 auto;
        font-size: 15px;
        font-weight: 700;
        line-height: 1;
      }

      .zmm-block {
        min-width: 0;
        word-break: break-word;
      }

      .zmm-paper-drawer-open-zotero {
        display:flex;
        align-items:center;
        justify-content:center;
        min-height:50px;
        border:1px solid #dbe3ee;
        border-radius:14px;
        background:#fff;
        color:#334155;
        font-size:13px;
        font-weight:600;
        cursor:pointer;
        user-select:none;
      }

      .zmm-debug-overlay {
        position: absolute;
        left: 24px;
        right: 24px;
        bottom: 8px;
        z-index: 7;
      }

      ${renderCanvasStyles()}

      @media (max-width: 900px) {
        .zmm-left-paper-drawer {
          width: min(${LEFT_DRAWER_WIDTH}px, calc(100% - 48px));
        }

        .zmm-node-detail-panel {
          display: none;
        }
      }
    </style>
  `;
}

export function renderMindMapShell(
  tree: MindMapTree,
  options: {
    debugLogs?: string[];
    showDebug?: boolean;
  } = {},
): string {
  const selectedNode = getSelectedMindMapNode();
  const canvasLayout = treeToCanvasLayout(tree);
  const viewport = getMindMapViewport();
  const toolMode = getMindMapToolMode();
  const paperMeta = tree.source.paperMeta;
  const paperDrawerOpen = isPaperDrawerOpen();
  const nodeDetailOpen = isNodeDetailOpen();
  const minimapMenuOpen = isMinimapMenuOpen();
  const stageSize = getCanvasStageSize();
  const panelDetail = buildPanelDetail(nodeDetailOpen ? selectedNode : null);

  return `
    ${renderStyles()}
    <div class="zmm-app-shell" data-scroll-id="shell">
      <div class="zmm-canvas-viewport" data-scroll-id="main">
        ${renderPaperDrawer(tree, paperDrawerOpen)}

        <div id="mindmap-tree">
          ${renderCanvas(
            canvasLayout,
            viewport,
            { x: 0, y: 0, width: stageSize.width, height: stageSize.height },
            paperDrawerOpen,
            selectedNode?.id ?? "",
            minimapMenuOpen,
            toolMode,
          )}
        </div>
        ${renderCanvasDetail(panelDetail)}
      </div>
      ${options.showDebug ? `<div class="zmm-debug-overlay">${renderDebugLogPanel(options.debugLogs || [])}</div>` : ""}
    </div>
  `;
}
