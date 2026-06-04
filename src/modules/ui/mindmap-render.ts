import type { MindMapNode, MindMapTree } from "../domain/types";
import { renderDebugLogPanel } from "./mindmap-debug-render";
import { getSelectedMindMapNode } from "./view-state";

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

function renderChip(text: string, color = "slate"): string {
  const palette: Record<string, { bg: string; fg: string }> = {
    blue: { bg: "#eff6ff", fg: "#1d4ed8" },
    teal: { bg: "#ecfeff", fg: "#155e75" },
    gray: { bg: "#f3f4f6", fg: "#374151" },
    green: { bg: "#ecfdf5", fg: "#047857" },
  };
  const tone = palette[color] || palette.gray;
  return `<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;background:${tone.bg};color:${tone.fg};font-size:12px;line-height:1.2;">${escapeHtml(text)}</span>`;
}

function renderBulletList(items: string[], limit = 3): string {
  if (!items.length) {
    return `<div style="color:#94a3b8;font-size:12px;">暂无要点</div>`;
  }

  return `
    <ul style="margin:8px 0 0 18px;padding:0;color:#334155;font-size:12px;line-height:1.6;">
      ${items
        .slice(0, limit)
        .map((item) => `<li style="margin:2px 0;">${escapeHtml(truncateText(item, 140))}</li>`)
        .join("")}
    </ul>
  `;
}

function renderMetadataList(labels: Array<[string, string | undefined]>): string {
  return labels
    .filter(([, value]) => Boolean(value))
    .map(([label, value]) => {
      return `
        <div style="display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #eef2f7;">
          <span style="color:#64748b;font-size:12px;">${escapeHtml(label)}</span>
          <span style="color:#0f172a;font-weight:600;text-align:right;overflow-wrap:anywhere;">${escapeHtml(value || "")}</span>
        </div>
      `;
    })
    .join("");
}

function renderSectionNode(node: MindMapNode, selectedNodeId: string, depth = 0): string {
  const selected = node.id === selectedNodeId;
  const hasChildren = node.children.length > 0;
  const cardPadding = depth === 0 ? "16px" : "12px";
  const childList =
    hasChildren && depth < 2
      ? `<div style="margin-top:10px;display:grid;gap:8px;">${node.children
          .map((child) => renderSectionNode(child, selectedNodeId, depth + 1))
          .join("")}</div>`
      : "";

  return `
    <div
      role="button"
      tabindex="0"
      data-node-id="${escapeHtml(node.id)}"
      style="
        box-sizing:border-box;
        border:1px solid ${selected ? "#2563eb" : "#dbe3ee"};
        border-radius:18px;
        background:${selected ? "#eff6ff" : depth === 0 ? "#f8fbff" : "#ffffff"};
        box-shadow:${selected ? "0 0 0 2px rgba(37,99,235,0.12)" : "0 8px 24px rgba(15,23,42,0.04)"};
        padding:${cardPadding};
        cursor:pointer;
      "
    >
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
        <div style="min-width:0;">
          <div style="font-size:${depth === 0 ? "18px" : "14px"};font-weight:700;line-height:1.3;color:#0f172a;overflow-wrap:anywhere;">
            ${escapeHtml(node.title)}
          </div>
          ${
            node.summary
              ? `<div style="margin-top:8px;color:#475569;font-size:12px;line-height:1.65;">${escapeHtml(truncateText(node.summary, depth === 0 ? 260 : 180))}</div>`
              : ""
          }
        </div>
        <div style="flex:0 0 auto;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(node.type)}</div>
      </div>
      ${node.highlights?.length ? renderBulletList(node.highlights, depth === 0 ? 3 : 2) : ""}
      ${childList}
    </div>
  `;
}

function renderTreeCanvas(tree: MindMapTree, selectedNodeId: string): string {
  const root = tree.root;
  const categories = root.children;

  return `
    <div style="display:grid;gap:18px;">
      <div
        role="button"
        tabindex="0"
        data-node-id="${escapeHtml(root.id)}"
        style="
          border:1px solid #c7d2fe;
          border-radius:20px;
          background:linear-gradient(180deg,#eef4ff 0%,#ffffff 100%);
          padding:18px 20px;
          box-shadow:0 10px 26px rgba(37,99,235,0.08);
          cursor:pointer;
        "
      >
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Paper</div>
            <div style="margin-top:8px;font-size:22px;font-weight:800;line-height:1.25;color:#0f172a;overflow-wrap:anywhere;">
              ${escapeHtml(root.title)}
            </div>
            ${
              root.summary
                ? `<div style="margin-top:10px;color:#334155;font-size:13px;line-height:1.75;">${escapeHtml(truncateText(root.summary, 260))}</div>`
                : ""
            }
          </div>
          <div style="flex:0 0 auto;">${renderChip("Main", "blue")}</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;">
        ${categories
          .map((node) => renderSectionNode(node, selectedNodeId, 0))
          .join("")}
      </div>
    </div>
  `;
}

function renderNodePath(tree: MindMapTree, selectedNode: MindMapNode): string {
  const path: MindMapNode[] = [];

  function walk(node: MindMapNode): boolean {
    path.push(node);
    if (node.id === selectedNode.id) {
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

  return path
    .map((node, index) => {
      const isLast = index === path.length - 1;
      return `<span style="font-weight:${isLast ? 700 : 500};color:${isLast ? "#0f172a" : "#64748b"};">${escapeHtml(node.title)}</span>`;
    })
    .join(`<span style="color:#cbd5e1;padding:0 6px;">/</span>`);
}

function renderDetails(tree: MindMapTree, selectedNode: MindMapNode): string {
  const summary = selectedNode.summary ? truncateText(selectedNode.summary, 420) : "";

  return `
    <div style="display:grid;gap:14px;">
      <div>
        <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Node Detail</div>
        <div style="margin-top:6px;font-size:20px;font-weight:800;color:#0f172a;line-height:1.25;">当前节点</div>
      </div>

      <div>
        <div style="font-size:22px;font-weight:800;line-height:1.3;color:#0f172a;overflow-wrap:anywhere;">
          ${escapeHtml(selectedNode.title)}
        </div>
        <div style="margin-top:4px;color:#64748b;">${escapeHtml(selectedNode.type)} · children ${selectedNode.children.length}</div>
      </div>

      ${
        selectedNode.highlights?.length
          ? `<div><div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">要点</div>${renderBulletList(selectedNode.highlights, 5)}</div>`
          : ""
      }

      <div>
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">摘要</div>
        <div style="color:#0f172a;line-height:1.75;">${summary ? escapeHtml(summary) : '<span style="color:#94a3b8;">暂无摘要</span>'}</div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">关键词</div>
        ${
          selectedNode.keywords?.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">${selectedNode.keywords.map((keyword) => renderChip(keyword, "teal")).join("")}</div>`
            : '<div style="color:#94a3b8;">无关键词</div>'
        }
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">锚点</div>
        <div style="display:grid;gap:6px;color:#334155;font-size:12px;">
          ${
            selectedNode.anchor
              ? [
                  `Zotero Item: ${selectedNode.anchor.zoteroItemID}`,
                  selectedNode.anchor.attachmentItemID != null
                    ? `Attachment: ${selectedNode.anchor.attachmentItemID}`
                    : "",
                  selectedNode.anchor.markdownSectionId
                    ? `Section: ${selectedNode.anchor.markdownSectionId}`
                    : "",
                  selectedNode.anchor.sourceBlockId
                    ? `Block: ${selectedNode.anchor.sourceBlockId}`
                    : "",
                ]
                  .filter(Boolean)
                  .map((item) => `<div>${escapeHtml(item)}</div>`)
                  .join("")
              : '<div style="color:#94a3b8;">暂无锚点信息</div>'
          }
        </div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">路径</div>
        <div style="display:flex;flex-wrap:wrap;gap:0;font-size:12px;line-height:1.6;">${renderNodePath(tree, selectedNode)}</div>
      </div>

      <div style="font-size:12px;color:#94a3b8;">
        generated at ${escapeHtml(tree.generatedAt)}
      </div>
    </div>
  `;
}

function renderMindMapStyles(): string {
  return `
    <style>
      #mindmap-root {
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: auto;
      }

      .zmm-shell {
        display: grid;
        grid-template-columns: minmax(240px, 280px) minmax(0, 1fr) minmax(280px, 340px);
        gap: 16px;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 100%;
        box-sizing: border-box;
        padding: 16px;
        font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: radial-gradient(circle at top left, #f1f5ff 0%, #f8fafc 32%, #ffffff 100%);
        color: #0f172a;
      }

      .zmm-panel {
        min-width: 0;
        min-height: 0;
        height: 100%;
        border: 1px solid #dbe3ee;
        border-radius: 20px;
        padding: 16px;
        background: rgba(255, 255, 255, 0.92);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.05);
        overflow: auto;
        backdrop-filter: blur(6px);
      }

      .zmm-sidebar,
      .zmm-detail {
        display: grid;
        gap: 14px;
        align-content: start;
      }

      .zmm-main {
        display: grid;
        gap: 16px;
        align-content: start;
      }

      .zmm-block {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      @media (max-width: 1220px) {
        .zmm-shell {
          grid-template-columns: minmax(220px, 260px) minmax(0, 1fr);
        }

        .zmm-detail {
          grid-column: 1 / -1;
          max-height: 320px;
        }
      }

      @media (max-width: 860px) {
        .zmm-shell {
          grid-template-columns: minmax(0, 1fr);
          padding: 12px;
        }

        .zmm-detail {
          max-height: none;
        }

        .zmm-main > div:nth-child(2) {
          grid-template-columns: minmax(0, 1fr);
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
  const paperMeta = tree.source.paperMeta;
  const leftKeywords = paperMeta?.keywords?.length ? paperMeta.keywords : tree.root.keywords || [];
  const leftTags = paperMeta?.tags?.length ? paperMeta.tags : [];

  return `
    ${renderMindMapStyles()}
    <div class="zmm-shell" data-scroll-id="shell">
      <aside class="zmm-panel zmm-sidebar" data-scroll-id="sidebar">
        <div>
          <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Paper</div>
          <div class="zmm-block" style="margin-top:8px;font-size:20px;font-weight:800;line-height:1.35;color:#0f172a;">${escapeHtml(paperMeta?.title || tree.root.title)}</div>
          <div style="margin-top:6px;color:#64748b;">Zotero Item ${tree.source.zoteroItemID}</div>
        </div>

        <div style="display:grid;gap:6px;">
          ${renderMetadataList([
            ["Title", paperMeta?.title],
            ["Author", paperMeta?.authors?.join(", ")],
            ["Year", paperMeta?.year],
            ["Keywords", leftKeywords.join(" · ") || undefined],
            ["Tags", leftTags.join(" · ") || undefined],
            ["Source", tree.source.contentSource],
          ])}
        </div>

        <div>
          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">信息提示</div>
          <div style="color:#475569;line-height:1.75;font-size:12px;">
            当前视图先展示规则版结构化摘要，后续可在这里切换 LLM 增强模式。
          </div>
        </div>
      </aside>

      <main class="zmm-panel zmm-main" data-scroll-id="main">
        <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;">Mind Map</div>
            <div style="margin-top:6px;font-size:18px;font-weight:800;">结构化总结</div>
          </div>
          <div style="color:#64748b;font-size:12px;">点击节点查看右侧详情</div>
        </div>

        <div id="mindmap-tree" style="display:grid;gap:4px;">${renderTreeCanvas(tree, selectedNode.id)}</div>
      </main>

      <aside class="zmm-panel zmm-detail" data-scroll-id="detail">
        <div id="mindmap-details">${renderDetails(tree, selectedNode)}</div>
        ${options.showDebug ? renderDebugLogPanel(options.debugLogs || []) : ""}
      </aside>
    </div>
  `;
}
