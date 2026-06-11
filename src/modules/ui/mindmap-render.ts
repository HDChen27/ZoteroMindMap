import type { MindMapNode, MindMapTree } from "../domain/types";
import {
  renderCanvas,
  renderCanvasStyles,
} from "./canvas/canvas-render";
import {
  renderCanvasDetail,
  type CanvasDetailData,
} from "./canvas/canvas-detail";
import {
  CANVAS_BOTTOM_PADDING,
  COLLAPSED_DRAWER_WIDTH,
  LEFT_DRAWER_WIDTH,
  OVERLAY_SIDE_MARGIN,
  SIDE_PANEL_TOP,
  getCanvasFrameBounds,
} from "./canvas/canvas-overlay";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import { renderDebugLogPanel } from "./mindmap-debug-render";
import {
  getCanvasStageSize,
  getMindMapToolMode,
  getMindMapViewport,
  getSelectedMindMapNode,
  isNodeDetailOpen,
  isPaperDrawerOpen,
} from "./view-state";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderChip(
  text: string,
  tone: "blue" | "teal" | "green" | "gray" = "gray",
): string {
  const palette = {
    blue: { bg: "#eff6ff", fg: "#1d4ed8" },
    teal: { bg: "#ecfeff", fg: "#155e75" },
    green: { bg: "#ecfdf5", fg: "#047857" },
    gray: { bg: "#f3f4f6", fg: "#475569" },
  }[tone];
  return `<span style="display:inline-flex;align-items:center;padding:4px 9px;border-radius:999px;background:${palette.bg};color:${palette.fg};font-size:12px;line-height:1.2;">${escapeHtml(text)}</span>`;
}

function renderMetadataRow(label: string, value?: string): string {
  if (!value) {
    return "";
  }
  return `
    <div style="display:grid;grid-template-columns:82px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid #eef2f7;">
      <div style="color:#64748b;font-size:12px;">${escapeHtml(label)}</div>
      <div style="color:#0f172a;font-weight:600;line-height:1.55;word-break:break-word;">${escapeHtml(value)}</div>
    </div>
  `;
}

function getSourceLabel(generatedBy?: "rule" | "llm" | "hybrid") {
  if (generatedBy === "llm") return "LLM";
  if (generatedBy === "hybrid") return "Hybrid";
  return "规则版";
}

function getNodeTypeLabel(type: MindMapNode["type"]): string {
  if (type === "section") return "分类节点";
  if (type === "insight") return "要点节点";
  if (type === "paper") return "论文根节点";
  return "节点";
}

function getNodeLevelLabel(type: MindMapNode["type"]): string {
  if (type === "paper") return "一级节点";
  if (type === "section") return "二级节点";
  if (type === "insight") return "三级节点";
  return "节点";
}

function buildNodePath(tree: MindMapTree, nodeId: string): string[] {
  const path: string[] = [];

  function walk(node: MindMapNode): boolean {
    path.push(node.title);
    if (node.id === nodeId) {
      return true;
    }
    for (const child of node.children) {
      if (walk(child)) {
        return true;
      }
    }
    path.pop();
    return false;
  }

  walk(tree.root);
  return path;
}

function findFallbackDetailNode(node: MindMapNode): MindMapNode {
  for (const child of node.children) {
    if (child.children.length > 0) {
      return child.children[0];
    }
  }
  if (node.children.length > 0) {
    return node.children[0];
  }
  return node;
}

function buildPanelDetail(
  tree: MindMapTree,
  selectedNode: MindMapNode,
): CanvasDetailData {
  const detailNode = selectedNode.type === "paper" ? findFallbackDetailNode(tree.root) : selectedNode;

  return {
    title: detailNode.title,
    type: getNodeTypeLabel(detailNode.type),
    summary:
      "第一阶段先展示静态详情样式；后续阶段再与真实节点选中状态完全联动。",
    keywords:
      detailNode.keywords && detailNode.keywords.length > 0
        ? detailNode.keywords
        : ["结构化摘要", "自由画布", "节点详情"],
    path: buildNodePath(tree, detailNode.id),
    levelLabel: getNodeLevelLabel(detailNode.type),
    relatedPaperCount: 1,
    imageCount: 0,
  };
}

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
          radial-gradient(circle at 1px 1px, rgba(191, 203, 221, 0.52) 1.2px, transparent 0);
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
      }

      .zmm-left-drawer-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }

      .zmm-left-drawer-close,
      .zmm-left-drawer-toggle {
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
      .zmm-left-drawer-toggle:hover,
      .zmm-canvas-detail-close:hover {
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

      .zmm-left-drawer-toggle {
        position: absolute;
        left: ${OVERLAY_SIDE_MARGIN}px;
        top: ${SIDE_PANEL_TOP}px;
        z-index: 5;
        min-width: ${COLLAPSED_DRAWER_WIDTH}px;
        min-height: 40px;
        padding: 0 14px;
        box-shadow: 0 10px 20px rgba(15, 23, 42, 0.08);
        font-size: 13px;
        font-weight: 700;
      }

      .zmm-block {
        min-width: 0;
        word-break: break-word;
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
  const stageSize = getCanvasStageSize();
  const canvasFrame = getCanvasFrameBounds({
    stageWidth: stageSize.width,
    stageHeight: stageSize.height,
    paperDrawerOpen,
    nodeDetailOpen,
  });
  const keywords = paperMeta?.keywords?.length
    ? paperMeta.keywords
    : tree.root.keywords || [];
  const tags = paperMeta?.tags?.length ? paperMeta.tags : [];
  const sourceLabel = getSourceLabel(tree.root.meta?.generatedBy);
  const panelDetail = selectedNode ? buildPanelDetail(tree, selectedNode) : null;

  return `
    ${renderStyles()}
    <div class="zmm-app-shell" data-scroll-id="shell">
      <div class="zmm-canvas-viewport" data-scroll-id="main">
        ${
          paperDrawerOpen
            ? `
        <aside class="zmm-left-paper-drawer" data-scroll-id="sidebar">
          <div>
            <div class="zmm-left-drawer-header">
              <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.04em;">基本信息</div>
              <div
                role="button"
                tabindex="0"
                class="zmm-left-drawer-close"
                data-action="close-paper-drawer"
                aria-label="收起文献详情"
                title="收起"
              >
                <span aria-hidden="true">×</span>
              </div>
            </div>
            <div class="zmm-block" style="margin-top:10px;font-size:17px;font-weight:800;line-height:1.26;color:#0f172a;">
              ${escapeHtml(paperMeta?.title || tree.root.title)}
            </div>
            <div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div style="color:#64748b;">Zotero Item ${tree.source.zoteroItemID}</div>
              ${renderChip(sourceLabel, "green")}
            </div>
          </div>

          <div>
            ${renderMetadataRow("Journal", paperMeta?.publicationTitle)}
            ${renderMetadataRow("Year", paperMeta?.year)}
            ${renderMetadataRow("Author", paperMeta?.authors?.join(", "))}
            ${renderMetadataRow("Keywords", keywords.join(" · ") || undefined)}
          </div>

          ${
            tags.length
              ? `<div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${tags.slice(0, 8).map((tag) => renderChip(tag, "teal")).join("")}
              </div>`
              : ""
          }

          <div style="margin-top:auto;">
            <div style="display:flex;align-items:center;justify-content:center;min-height:50px;border:1px solid #dbe3ee;border-radius:14px;background:#fff;color:#334155;font-size:13px;font-weight:600;">
              在 Zotero 中查看
            </div>
          </div>
        </aside>
        `
            : `
        <div
          role="button"
          tabindex="0"
          class="zmm-left-drawer-toggle"
          data-action="open-paper-drawer"
          aria-label="展开文献详情"
        >
          文献
        </div>
        `
        }

        <div id="mindmap-tree">
          ${renderCanvas(
            canvasLayout,
            viewport,
            canvasFrame,
            paperDrawerOpen,
            selectedNode?.id ?? "",
            undefined,
            toolMode,
          )}
        </div>
        ${nodeDetailOpen && panelDetail ? renderCanvasDetail(panelDetail) : ""}
      </div>
      ${options.showDebug ? `<div class="zmm-debug-overlay">${renderDebugLogPanel(options.debugLogs || [])}</div>` : ""}
    </div>
  `;
}
