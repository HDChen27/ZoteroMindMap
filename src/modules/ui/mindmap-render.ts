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

function renderBulletList(items: string[], limit = 3): string {
  if (!items.length) {
    return "";
  }
  return `
    <ul style="margin:10px 0 0 18px;padding:0;color:#334155;font-size:12px;line-height:1.7;">
      ${items
        .slice(0, limit)
        .map((item) => `<li style="margin:2px 0;">${escapeHtml(truncateText(item, 150))}</li>`)
        .join("")}
    </ul>
  `;
}

function renderInsightCard(node: MindMapNode, selectedNodeId: string): string {
  const selected = node.id === selectedNodeId;
  return `
    <div
      role="button"
      tabindex="0"
      data-node-id="${escapeHtml(node.id)}"
      style="
        border:1px solid ${selected ? "#2563eb" : "#dbe3ee"};
        border-radius:14px;
        background:${selected ? "#eff6ff" : "#ffffff"};
        padding:12px 14px;
        box-shadow:${selected ? "0 0 0 2px rgba(37,99,235,0.12)" : "0 6px 18px rgba(15,23,42,0.04)"};
        cursor:pointer;
      "
    >
      <div style="font-size:14px;font-weight:700;line-height:1.5;color:#0f172a;word-break:break-word;">
        ${escapeHtml(node.title)}
      </div>
      ${
        node.summary
          ? `<div style="margin-top:8px;color:#475569;font-size:12px;line-height:1.7;">${escapeHtml(truncateText(node.summary, 180))}</div>`
          : ""
      }
    </div>
  `;
}

function renderCategoryCard(node: MindMapNode, selectedNodeId: string): string {
  const selected = node.id === selectedNodeId;
  return `
    <section
      role="button"
      tabindex="0"
      data-node-id="${escapeHtml(node.id)}"
      style="
        border:1px solid ${selected ? "#2563eb" : "#dbe3ee"};
        border-radius:20px;
        background:${selected ? "#f8fbff" : "#ffffff"};
        padding:18px 20px;
        box-shadow:${selected ? "0 0 0 2px rgba(37,99,235,0.12)" : "0 10px 24px rgba(15,23,42,0.05)"};
        cursor:pointer;
      "
    >
      <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;">
        <div style="min-width:0;">
          <div style="font-size:22px;font-weight:800;line-height:1.25;color:#0f172a;word-break:break-word;">
            ${escapeHtml(node.title)}
          </div>
          ${
            node.summary
              ? `<div style="margin-top:8px;color:#475569;font-size:13px;line-height:1.8;">${escapeHtml(truncateText(node.summary, 240))}</div>`
              : ""
          }
        </div>
        <div style="flex:0 0 auto;">${renderChip(`${node.children.length} 个要点`, "blue")}</div>
      </div>
      ${node.highlights?.length ? renderBulletList(node.highlights, 3) : ""}
      ${
        node.children.length
          ? `<div style="margin-top:14px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">${node.children
              .map((child) => renderInsightCard(child, selectedNodeId))
              .join("")}</div>`
          : ""
      }
    </section>
  `;
}

function renderTreeCanvas(tree: MindMapTree, selectedNodeId: string): string {
  const root = tree.root;
  return `
    <div style="display:grid;gap:18px;">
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
          <div style="flex:0 0 auto;">${renderChip("规则版", "green")}</div>
        </div>
      </header>

      <div style="display:grid;gap:14px;">
        ${root.children.map((node) => renderCategoryCard(node, selectedNodeId)).join("")}
      </div>
    </div>
  `;
}

function renderSidebarIcon(): string {
  return `
    <span class="zmm-sidebar-icon" aria-hidden="true"><span class="zmm-sidebar-icon-rail"></span><span class="zmm-sidebar-icon-lines"><span></span><span></span></span></span>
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
        overflow: auto;
      }

      .zmm-shell {
        display: grid;
        position: relative;
        grid-template-rows: auto minmax(0, 1fr);
        gap: 8px;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 100%;
        box-sizing: border-box;
        padding: 10px 16px 16px;
        font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: radial-gradient(circle at top left, #f1f5ff 0%, #f8fafc 32%, #ffffff 100%);
        color: #0f172a;
      }

      .zmm-toolbar {
        display:flex;
        align-items:center;
        gap:12px;
        min-width:0;
        min-height:42px;
        padding:5px 10px;
        border:1px solid #dbe3ee;
        border-radius:14px;
        background:rgba(255,255,255,0.94);
        box-shadow:0 10px 28px rgba(15,23,42,0.05);
        backdrop-filter: blur(6px);
      }

      .zmm-toolbar-button {
        flex:0 0 auto;
        width:32px;
        height:32px;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        border:1px solid #cbd5e1;
        border-radius:9px;
        background:#ffffff;
        color:#334155;
        cursor:pointer;
        box-shadow:0 4px 12px rgba(15,23,42,0.06);
      }

      .zmm-sidebar-icon {
        display:grid;
        grid-template-columns:4px 1fr;
        gap:4px;
        width:18px;
        height:18px;
        pointer-events:none;
      }

      .zmm-sidebar-icon-rail {
        width:4px;
        height:16px;
        margin-top:1px;
        border-radius:999px;
        background:currentColor;
        opacity:0.92;
      }

      .zmm-sidebar-icon-lines {
        display:grid;
        align-content:center;
        gap:5px;
      }

      .zmm-sidebar-icon-lines span {
        display:block;
        width:10px;
        height:2px;
        border-radius:999px;
        background:currentColor;
      }

      .zmm-toolbar-spacer { flex:1 1 auto; min-width:0; }

      .zmm-toolbar-hint { color:#64748b; font-size:12px; white-space:nowrap; }

      .zmm-content {
        display:grid;
        grid-template-columns:minmax(0, var(--zmm-sidebar-width, 320px)) minmax(0, 1fr);
        gap:16px;
        min-width:0;
        min-height:0;
        height:100%;
        transition:grid-template-columns 220ms ease, gap 220ms ease;
      }

      .zmm-panel {
        min-width: 0;
        min-height: 0;
        height: 100%;
        border: 1px solid #dbe3ee;
        border-radius: 20px;
        padding: 16px;
        background: rgba(255, 255, 255, 0.94);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.05);
        overflow: auto;
        backdrop-filter: blur(6px);
      }

      .zmm-sidebar-drawer {
        transform: translateX(0);
        opacity: 1;
        transition: transform 220ms ease, opacity 220ms ease, padding 220ms ease, border-width 220ms ease, box-shadow 220ms ease;
      }

      .zmm-shell[data-sidebar-open="false"] {
        --zmm-sidebar-width: 0px;
      }

      .zmm-shell[data-sidebar-open="false"] .zmm-sidebar-drawer {
        transform: translateX(-24px);
        opacity: 0;
        pointer-events: none;
        padding-left: 0;
        padding-right: 0;
        border-width: 0;
        overflow: hidden;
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

      @media (max-width: 1080px) {
        .zmm-content {
          grid-template-columns: minmax(0, var(--zmm-sidebar-width, 280px)) minmax(0, 1fr);
        }
      }

      @media (max-width: 960px) {
        .zmm-shell {
          padding: 12px;
        }

        .zmm-toolbar-hint {
          display:none;
        }

        .zmm-content {
          grid-template-columns: minmax(0, 1fr);
          position:relative;
        }

        .zmm-sidebar-drawer {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: min(320px, calc(100vw - 40px));
          z-index: 5;
          box-shadow:0 18px 34px rgba(15,23,42,0.12);
        }

        .zmm-main {
          position: relative;
          z-index: 1;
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
    sidebarOpen?: boolean;
  } = {},
): string {
  const selectedNode = getSelectedMindMapNode() || tree.root;
  const paperMeta = tree.source.paperMeta;
  const keywords = paperMeta?.keywords?.length ? paperMeta.keywords : tree.root.keywords || [];
  const tags = paperMeta?.tags?.length ? paperMeta.tags : [];
  const sidebarOpen = options.sidebarOpen ?? true;

  return `
    ${renderStyles()}
    <div class="zmm-shell" data-scroll-id="shell" data-sidebar-open="${sidebarOpen ? "true" : "false"}">
      <header class="zmm-toolbar">
        <button
          type="button"
          class="zmm-toolbar-button"
          data-action="toggle-sidebar"
          aria-label="${sidebarOpen ? "收起左侧信息栏" : "展开左侧信息栏"}"
          aria-expanded="${sidebarOpen ? "true" : "false"}"
          title="${sidebarOpen ? "收起左侧信息栏" : "展开左侧信息栏"}"
        >
          ${renderSidebarIcon()}
        </button>
        <div class="zmm-toolbar-spacer"></div>
        <div class="zmm-toolbar-hint">规则版会优先保留创新点、方法和结论</div>
      </header>

      <div class="zmm-content">
        <aside class="zmm-panel zmm-sidebar zmm-sidebar-drawer" data-scroll-id="sidebar">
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
              当前先展示无 LLM 的规则版结构化摘要。旧缓存会自动重建成新格式。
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
          <div id="mindmap-tree" style="display:grid;gap:4px;">${renderTreeCanvas(tree, selectedNode.id)}</div>
          ${options.showDebug ? renderDebugLogPanel(options.debugLogs || []) : ""}
        </main>
      </div>
    </div>
  `;
}
