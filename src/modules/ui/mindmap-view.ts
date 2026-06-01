import type { MindMapNode, MindMapTree } from "../domain/types";
import {
  collectSectionNodes,
  getSelectedMindMapNode,
  selectMindMapNode,
  viewState,
} from "./view-state";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderKeywords(node: MindMapNode): string {
  if (!node.keywords?.length) {
    return `<div style="color:#6b7280;">无关键词</div>`;
  }

  return `
    <div style="display:flex;flex-wrap:wrap;gap:6px;">
      ${node.keywords
        .map(
          (keyword) =>
            `<span style="padding:2px 8px;border-radius:999px;background:#eef2ff;color:#3730a3;">${escapeHtml(keyword)}</span>`,
        )
        .join("")}
    </div>
  `;
}

function renderContentSourceLabel(tree: MindMapTree): string {
  const source = tree.source.contentSource || "unknown";
  const labelMap: Record<string, string> = {
    "mineru-markdown": "MinerU 新解析",
    "cached-markdown": "缓存 Markdown",
    "cached-tree": "缓存 Tree",
    metadata: "Metadata",
    unknown: "未知来源",
  };
  const label = labelMap[source] || source;
  return `<div style="padding:4px 8px;border-radius:999px;background:#ecfeff;color:#155e75;font-size:12px;">文本来源 ${escapeHtml(label)}</div>`;
}

function renderAnchor(node: MindMapNode): string {
  if (!node.anchor) {
    return `<div style="color:#6b7280;">暂无锚点信息</div>`;
  }

  const anchor = node.anchor;
  const details: string[] = [`Zotero Item: ${anchor.zoteroItemID}`];

  if (anchor.attachmentItemID != null) {
    details.push(`Attachment: ${anchor.attachmentItemID}`);
  }
  if (anchor.markdownSectionId) {
    details.push(`Section: ${escapeHtml(anchor.markdownSectionId)}`);
  }
  if (anchor.sourceBlockId) {
    details.push(`Block: ${escapeHtml(anchor.sourceBlockId)}`);
  }
  if (anchor.pageStart != null || anchor.pageEnd != null) {
    details.push(
      `Page: ${anchor.pageStart ?? "?"}-${anchor.pageEnd ?? "?"}`,
    );
  }

  return `<div style="display:grid;gap:6px;color:#374151;">${details
    .map((item) => `<div>${item}</div>`)
    .join("")}</div>`;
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

  return `
    <div style="display:flex;flex-wrap:wrap;gap:6px;color:#6b7280;font-size:12px;">
      ${path
        .map((node, index) => {
          const isLast = index === path.length - 1;
          return `<span style="font-weight:${isLast ? 700 : 500};color:${isLast ? "#111827" : "#6b7280"};">${escapeHtml(node.title)}</span>`;
        })
        .join(`<span>/</span>`)}
    </div>
  `;
}

function renderNodeTree(node: MindMapNode, selectedNodeId: string, depth = 0): string {
  const selected = node.id === selectedNodeId;
  const children = node.children
    .map((child) => renderNodeTree(child, selectedNodeId, depth + 1))
    .join("");
  const hasChildren = node.children.length > 0;
  const indent = Math.min(depth, 4) * 14;

  return `
    <div style="margin-left:${indent}px;">
      <div
        role="button"
        tabindex="0"
        data-node-id="${escapeHtml(node.id)}"
        style="
          width:100%;
          box-sizing:border-box;
          text-align:left;
          border:1px solid ${selected ? "#2563eb" : "#d1d5db"};
          background:${selected ? "#eff6ff" : depth === 0 ? "#ffffff" : "#f9fafb"};
          color:#111827;
          border-radius:12px;
          padding:10px 12px;
          margin:4px 0;
          cursor:pointer;
          box-shadow:${selected ? "0 0 0 2px rgba(37,99,235,0.12)" : "none"};
        "
      >
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
          <div style="min-width:0;">
            <div style="font-size:${depth === 0 ? "16px" : "13px"};font-weight:${depth === 0 ? 700 : 600};line-height:1.35;overflow-wrap:anywhere;">
              ${escapeHtml(node.title)}
            </div>
            ${
              node.summary
                ? `<div style="margin-top:4px;color:#4b5563;font-size:12px;line-height:1.5;overflow-wrap:anywhere;">${escapeHtml(node.summary)}</div>`
                : ""
            }
          </div>
          <div style="flex:0 0 auto;font-size:11px;color:#6b7280;text-transform:uppercase;">
            ${escapeHtml(node.type)}
          </div>
        </div>
      </div>
      ${hasChildren ? `<div style="margin-left:10px;border-left:1px dashed #d1d5db;padding-left:10px;">${children}</div>` : ""}
    </div>
  `;
}

function renderSectionNav(tree: MindMapTree, selectedNodeId: string): string {
  const sections = collectSectionNodes(tree.root);

  if (!sections.length) {
    return `<div style="color:#6b7280;">暂无章节节点</div>`;
  }

  return sections
    .map((section) => {
      const selected = section.id === selectedNodeId;
      return `
        <div
          role="button"
          tabindex="0"
          data-node-id="${escapeHtml(section.id)}"
          style="
            width:100%;
            box-sizing:border-box;
            text-align:left;
            border:1px solid ${selected ? "#2563eb" : "#d1d5db"};
            background:${selected ? "#eff6ff" : "#fff"};
            border-radius:10px;
            padding:8px 10px;
            margin-bottom:8px;
            cursor:pointer;
          "
        >
          <div style="font-size:13px;font-weight:600;color:#111827;">${escapeHtml(section.title)}</div>
          <div style="font-size:11px;color:#6b7280;margin-top:2px;">${escapeHtml(section.meta?.sectionType ?? "other")} · level ${section.meta?.level ?? 1}</div>
        </div>
      `;
    })
    .join("");
}

function renderDetails(tree: MindMapTree, selectedNode: MindMapNode): string {
  return `
    <div style="display:grid;gap:12px;">
      <div>
        <div style="font-size:20px;font-weight:700;line-height:1.3;color:#111827;">${escapeHtml(selectedNode.title)}</div>
        <div style="margin-top:4px;color:#6b7280;">${escapeHtml(selectedNode.type)} · children ${selectedNode.children.length}</div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:6px;">摘要</div>
        <div style="color:#111827;line-height:1.7;">
          ${selectedNode.summary ? escapeHtml(selectedNode.summary) : '<span style="color:#6b7280;">暂无摘要</span>'}
        </div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:6px;">关键词</div>
        ${renderKeywords(selectedNode)}
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:6px;">锚点</div>
        ${renderAnchor(selectedNode)}
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:6px;">路径</div>
        ${renderNodePath(tree, selectedNode)}
      </div>

      <div style="font-size:12px;color:#6b7280;">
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
        grid-template-columns: minmax(210px, 240px) minmax(0, 1fr) minmax(240px, 280px);
        gap: 16px;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 100%;
        box-sizing: border-box;
        padding: 16px;
        font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
        color: #111827;
      }

      .zmm-panel {
        min-width: 0;
        min-height: 0;
        height: 100%;
        border: 1px solid #dbe3ee;
        border-radius: 16px;
        padding: 14px;
        background: #ffffff;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
        overflow: auto;
      }

      .zmm-sidebar,
      .zmm-detail {
        display: grid;
        gap: 14px;
        align-content: start;
      }

      .zmm-main {
        display: grid;
        gap: 12px;
        align-content: start;
      }

      .zmm-wrap {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      @media (max-width: 1100px) {
        .zmm-shell {
          grid-template-columns: minmax(200px, 220px) minmax(0, 1fr);
        }

        .zmm-detail {
          grid-column: 1 / -1;
          max-height: 240px;
        }
      }

      @media (max-width: 760px) {
        #mindmap-root {
          width: 100%;
          height: 100%;
        }

        .zmm-shell {
          grid-template-columns: minmax(0, 1fr);
          padding: 12px;
        }

        .zmm-detail {
          max-height: none;
        }
      }
    </style>
  `;
}

function renderMindMapShell(tree: MindMapTree): string {
  const selectedNode = getSelectedMindMapNode() || tree.root;
  const sectionCount = collectSectionNodes(tree.root).length;

  return `
    ${renderMindMapStyles()}
    <div class="zmm-shell">
      <aside class="zmm-panel zmm-sidebar">
        <div>
          <div style="font-size:12px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">Paper</div>
          <div class="zmm-wrap" style="margin-top:6px;font-size:16px;font-weight:700;line-height:1.35;">${escapeHtml(tree.root.title)}</div>
          <div style="margin-top:6px;color:#6b7280;">Zotero Item ${tree.source.zoteroItemID}</div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <div style="padding:4px 8px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:12px;">Sections ${sectionCount}</div>
          <div style="padding:4px 8px;border-radius:999px;background:#f3f4f6;color:#374151;font-size:12px;">Source ${tree.source.attachmentItemID != null ? "PDF" : "Metadata"}</div>
          ${renderContentSourceLabel(tree)}
        </div>

        <div>
          <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:8px;">章节导航</div>
          <div id="mindmap-sections" style="display:grid;">${renderSectionNav(tree, selectedNode.id)}</div>
        </div>
      </aside>

      <main class="zmm-panel zmm-main">
        <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">Mind Map</div>
            <div style="margin-top:6px;font-size:18px;font-weight:700;">树状结构</div>
          </div>
          <div style="color:#6b7280;font-size:12px;">点击节点查看右侧详情</div>
        </div>

        <div id="mindmap-tree" style="display:grid;gap:4px;">${renderNodeTree(tree.root, selectedNode.id)}</div>
      </main>

      <aside class="zmm-panel zmm-detail">
        <div>
          <div style="font-size:12px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">Node Detail</div>
          <div style="margin-top:6px;font-size:16px;font-weight:700;">当前节点</div>
        </div>
        <div id="mindmap-details">${renderDetails(tree, selectedNode)}</div>
      </aside>
    </div>
  `;
}

function mountMindMapView(dialog: any, tree: MindMapTree) {
  const root = dialog.window?.document.getElementById("mindmap-root");
  if (!root) {
    return;
  }

  const render = () => {
    root.innerHTML = renderMindMapShell(tree);
  };

  if (!root.dataset.mindmapBound) {
    root.dataset.mindmapBound = "true";
    root.addEventListener("click", (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const nodeElement = target?.closest("[data-node-id]") as HTMLElement | null;
      if (!nodeElement) return;

      const nodeId = nodeElement.dataset.nodeId;
      if (!nodeId) return;

      selectMindMapNode(nodeId);
      render();
    });
    root.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;

      const target = event.target as HTMLElement | null;
      const nodeElement = target?.closest("[data-node-id]") as HTMLElement | null;
      if (!nodeElement?.dataset.nodeId) return;

      event.preventDefault();
      selectMindMapNode(nodeElement.dataset.nodeId);
      render();
    });
  }

  render();
}

export async function openMindMapView(tree: MindMapTree) {
  viewState.tree = tree;
  selectMindMapNode(tree.root.id);

  let dialog: any;
  const dialogData = {
    loadCallback: () => {
      if (!dialog) return;
      mountMindMapView(dialog, tree);
      ztoolkit.log("Mind map view opened");
    },
    unloadCallback: () => {
      ztoolkit.log("Mind map view closed");
    },
  };

  dialog = new ztoolkit.Dialog(1, 1)
    .addCell(0, 0, {
      tag: "div",
      namespace: "html",
      attributes: {
        id: "mindmap-root",
      },
      properties: {
        innerHTML: "",
      },
      styles: {
        width: "100%",
        maxWidth: "calc(100vw - 32px)",
        height: "100%",
        maxHeight: "calc(100vh - 32px)",
        minWidth: "320px",
        minHeight: "320px",
        overflow: "auto",
      },
    })
    .setDialogData(dialogData);

  dialog.open("ZoteroMindMap", {
    centerscreen: true,
    resizable: true,
    fitContent: false,
    width: 1280,
    height: 840,
    noDialogMode: true,
  });
}
