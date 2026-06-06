import type { MindMapNode, MindMapTree } from "../domain/types";
import { renderCanvas, renderCanvasStyles } from "./canvas/canvas-render";
import { treeToCanvasLayout } from "./canvas/tree-to-canvas";
import { renderDebugLogPanel } from "./mindmap-debug-render";
import { getMindMapToolMode, getMindMapViewport, getSelectedMindMapNode } from "./view-state";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function truncateText(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit).replace(/[\s,，。；;、:.!?]+$/u, "")}…`;
}

function renderChip(text: string, tone: "blue" | "teal" | "green" | "gray" = "gray"): string {
  const palette = {
    blue: { bg: "#eff6ff", fg: "#1d4ed8" },
    teal: { bg: "#ecfeff", fg: "#155e75" },
    green: { bg: "#ecfdf5", fg: "#047857" },
    gray: { bg: "#f3f4f6", fg: "#475569" },
  }[tone];
  return `<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;background:${palette.bg};color:${palette.fg};font-size:12px;line-height:1.2;">${escapeHtml(text)}</span>`;
}

function renderMetadataRow(label: string, value?: string): string {
  if (!value) {
    return "";
  }
  return `
    <div style="display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid #eef2f7;">
      <div style="color:#64748b;font-size:12px;">${escapeHtml(label)}</div>
      <div style="color:#0f172a;font-weight:600;line-height:1.6;word-break:break-word;">${escapeHtml(value)}</div>
    </div>
  `;
}

function getSourceLabel(generatedBy?: "rule" | "llm" | "hybrid") {
  if (generatedBy === "llm") {
    return "LLM";
  }
  if (generatedBy === "hybrid") {
    return "Hybrid";
  }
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

function renderTreeHeader(tree: MindMapTree): string {
  const root = tree.root;
  const sourceLabel = getSourceLabel(root.meta?.generatedBy);
  return `
    <header
      role="button"
      tabindex="0"
      data-node-id="${escapeHtml(root.id)}"
      style="
        border:1px solid #c7d2fe;
        border-radius:22px;
        background:linear-gradient(180deg,#eef4ff 0%,#ffffff 100%);
        padding:20px 22px;
        box-shadow:0 12px 28px rgba(37,99,235,0.08);
        cursor:pointer;
      "
    >
      <div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;">
        <div style="min-width:0;">
          <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Paper Summary</div>
          <div style="margin-top:8px;font-size:28px;font-weight:800;line-height:1.25;color:#0f172a;word-break:break-word;">
            ${escapeHtml(root.title)}
          </div>
        </div>
        <div style="flex:0 0 auto;">${renderChip(sourceLabel, "green")}</div>
      </div>
    </header>
  `;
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

      .zmm-shell {
        display: grid;
        grid-template-columns:minmax(280px, 320px) minmax(0, 1fr);
        gap: 16px;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        box-sizing: border-box;
        padding: 16px;
        font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: radial-gradient(circle at top left, #f1f5ff 0%, #f8fafc 32%, #ffffff 100%);
        color: #0f172a;
        overflow: hidden;
        align-items: stretch;
      }

      .zmm-panel {
        box-sizing: border-box;
        min-width: 0;
        min-height: 0;
        border: 1px solid #dbe3ee;
        border-radius: 20px;
        padding: 16px;
        background: rgba(255, 255, 255, 0.94);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.05);
        overflow: auto;
        backdrop-filter: blur(6px);
        align-self: stretch;
      }

      .zmm-sidebar,
      .zmm-main {
        display: grid;
        gap: 16px;
        align-content: start;
      }

      .zmm-block {
        min-width: 0;
        word-break: break-word;
      }

      ${renderCanvasStyles()}

      @media (max-width: 1080px) {
        .zmm-shell {
          grid-template-columns: minmax(240px, 280px) minmax(0, 1fr);
        }
      }

      @media (max-width: 960px) {
        .zmm-shell {
          grid-template-columns: minmax(0, 1fr);
          padding: 12px;
        }
      }

      @media (max-width: 840px) {
        .zmm-main section > div:last-child {
          grid-template-columns: minmax(0, 1fr) !important;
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
  const selectedNode = getSelectedMindMapNode() || tree.root;
  const canvasLayout = treeToCanvasLayout(tree);
  const viewport = getMindMapViewport();
  const toolMode = getMindMapToolMode();
  const paperMeta = tree.source.paperMeta;
  const keywords = paperMeta?.keywords?.length ? paperMeta.keywords : tree.root.keywords || [];
  const tags = paperMeta?.tags?.length ? paperMeta.tags : [];
  const sourceLabel = getSourceLabel(tree.root.meta?.generatedBy);
  const sourceHint =
    sourceLabel === "LLM"
      ? "当前展示 LLM 生成的结构化摘要；如模型调用失败会自动回退规则版。"
      : sourceLabel === "Hybrid"
      ? "当前展示 Hybrid 增强版结构化摘要；如模型调用失败会自动回退规则版。"
      : "当前先展示无 LLM 的规则版结构化摘要。旧缓存会自动重建成新格式。";
  const detail =
    selectedNode.type !== "paper"
      ? {
          title: selectedNode.title,
          type: getNodeTypeLabel(selectedNode.type),
          summary: selectedNode.summary,
          keywords: selectedNode.keywords,
          path: buildNodePath(tree, selectedNode.id),
          levelLabel: getNodeLevelLabel(selectedNode.type),
          relatedPaperCount: 1,
          imageCount: 0,
        }
      : undefined;

  return `
    ${renderStyles()}
    <div class="zmm-shell" data-scroll-id="shell">
      <aside class="zmm-panel zmm-sidebar" data-scroll-id="sidebar">
          <div>
            <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Paper</div>
            <div class="zmm-block" style="margin-top:8px;font-size:20px;font-weight:800;line-height:1.35;color:#0f172a;">
              ${escapeHtml(paperMeta?.title || tree.root.title)}
            </div>
            <div style="margin-top:6px;color:#64748b;">Zotero Item ${tree.source.zoteroItemID}</div>
          </div>

          <div>
            ${renderMetadataRow("Journal", paperMeta?.publicationTitle)}
            ${renderMetadataRow("Year", paperMeta?.year)}
            ${renderMetadataRow("Author", paperMeta?.authors?.join(", "))}
            ${renderMetadataRow("Keywords", keywords.join(" · ") || undefined)}
            ${renderMetadataRow("Source", tree.source.contentSource)}
          </div>

          ${
            tags.length
              ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${tags.slice(0, 8).map((tag) => renderChip(tag, "teal")).join("")}
          </div>`
              : ""
          }

          <div>
            <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">说明</div>
            <div style="color:#475569;font-size:12px;line-height:1.75;">
              ${escapeHtml(sourceHint)}
            </div>
          </div>
      </aside>

      <main class="zmm-panel zmm-main" data-scroll-id="main">
          <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Mind Map</div>
              <div style="margin-top:6px;font-size:18px;font-weight:800;">结构化总结</div>
            </div>
          </div>
          <div id="mindmap-tree" style="display:grid;gap:18px;">
            ${renderTreeHeader(tree)}
            ${renderCanvas(canvasLayout, viewport, selectedNode.id, detail, toolMode)}
          </div>
          ${options.showDebug ? renderDebugLogPanel(options.debugLogs || []) : ""}
      </main>
    </div>
  `;
}
