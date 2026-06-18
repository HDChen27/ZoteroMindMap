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
  renderPaperDrawerTrigger,
} from "./mindmap-shell-panels";
import type { CanvasDetailData } from "./canvas/canvas-detail";
import {
  getCanvasStageSize,
  getCanvasContextMenu,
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
        background: #ffffff;
      }

      .zmm-canvas-viewport {
        position: relative;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        background-color: #ffffff;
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

      .zmm-paper-drawer-open-zotero:hover {
        background: #eef2f7;
        border-color: #cbd5e1;
        color: #475569;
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
    minimapStyle?: string;
    nodeDetailStyle?: string;
    panelDetailOverride?: CanvasDetailData;
    paperDrawerStyle?: string;
    showDebug?: boolean;
  } = {},
): string {
  const selectedNode = getSelectedMindMapNode();
  const canvasLayout = treeToCanvasLayout(tree);
  const viewport = getMindMapViewport();
  const paperDrawerOpen = isPaperDrawerOpen();
  const nodeDetailOpen = isNodeDetailOpen();
  const minimapMenuOpen = isMinimapMenuOpen();
  const contextMenu = getCanvasContextMenu();
  const stageSize = getCanvasStageSize();
  const panelDetail =
    options.panelDetailOverride ||
    buildPanelDetail(nodeDetailOpen ? selectedNode : null);

  return `
    ${renderStyles()}
    <div class="zmm-app-shell" data-scroll-id="shell">
      <div class="zmm-canvas-viewport" data-scroll-id="main">
        ${renderPaperDrawer(tree, paperDrawerOpen, options.paperDrawerStyle)}
        ${renderPaperDrawerTrigger(paperDrawerOpen)}

        <div id="mindmap-tree">
          ${renderCanvas(
            canvasLayout,
            viewport,
            { x: 0, y: 0, width: stageSize.width, height: stageSize.height },
            paperDrawerOpen,
            selectedNode?.id ?? "",
            minimapMenuOpen,
            contextMenu,
            options.minimapStyle,
          )}
        </div>
        ${renderCanvasDetail(panelDetail, options.nodeDetailStyle)}
      </div>
      ${options.showDebug ? `<div class="zmm-debug-overlay">${renderDebugLogPanel(options.debugLogs || [])}</div>` : ""}
    </div>
  `;
}
