import type { MindMapNode, MindMapTree } from "../domain/types";
import { getNodeDisplayTitle } from "../domain/mindmap-node-display";
import { getDetailSourceLanguageMode } from "../prefs";
import type { CanvasDetailData } from "./canvas/canvas-detail";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderChip(
  text: string,
  tone: "teal" | "green",
) {
  const palette = tone === "green"
    ? { bg: "#ecfdf5", fg: "#047857" }
    : { bg: "#ecfeff", fg: "#155e75" };
  return `<span style="display:inline-flex;align-items:center;padding:4px 9px;border-radius:999px;background:${palette.bg};color:${palette.fg};font-size:12px;line-height:1.2;">${escapeHtml(text)}</span>`;
}

function renderMetadataRow(label: string, value?: string) {
  if (!value) {
    return "";
  }
  return `
    <div style="display:grid;grid-template-columns:82px minmax(0,1fr);gap:12px;padding:8px 0;border-bottom:1px solid #eef2f7;">
      <div style="color:#64748b;font-size:12px;">${escapeHtml(label)}</div>
      <div style="color:#0f172a;font-weight:600;line-height:1.5;word-break:break-word;">${escapeHtml(value)}</div>
    </div>
  `;
}

function getSourceLabel() {
  return "LLM";
}

function looksLikeChineseText(value?: string) {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value));
}

export function buildPanelDetail(selectedNode: MindMapNode | null): CanvasDetailData {
  const detail = selectedNode?.detail;
  const sourceTextOriginal = detail?.sourceTextOriginal || detail?.sourceTextZh;
  const sourceTextCn = detail?.sourceTextCn;
  const hasTranslatedSource = Boolean(
    sourceTextOriginal &&
      sourceTextCn &&
      sourceTextOriginal.trim() &&
      sourceTextCn.trim() &&
      sourceTextOriginal.trim() !== sourceTextCn.trim() &&
      !looksLikeChineseText(sourceTextOriginal),
  );
  const preferredMode = getDetailSourceLanguageMode();
  return {
    title: selectedNode ? getNodeDisplayTitle(selectedNode) : "",
    sourceTextOriginal,
    sourceTextCn,
    sourceLanguageMode: hasTranslatedSource ? preferredMode : "original",
    showSourceLanguageToggle: hasTranslatedSource,
    canLocateSource: Boolean(selectedNode?.anchor?.attachmentItemID || selectedNode?.anchor?.zoteroItemID),
    visible: Boolean(selectedNode),
  };
}

export function renderPaperDrawer(tree: MindMapTree, open: boolean) {
  const paperMeta = tree.source.paperMeta;
  const keywords = paperMeta?.keywords?.length
    ? paperMeta.keywords
    : tree.root.keywords || [];
  const tags = paperMeta?.tags?.length ? paperMeta.tags : [];
  const sourceLabel = getSourceLabel();

  return `
    <aside class="zmm-left-paper-drawer" data-open="${open ? "true" : "false"}" aria-hidden="${open ? "false" : "true"}" data-scroll-id="sidebar">
      <div>
        <div class="zmm-left-drawer-header">
          <div style="font-size:12px;font-weight:700;color:#64748b;letter-spacing:0.04em;">基本信息</div>
          <div
            role="button"
            tabindex="0"
            class="zmm-left-drawer-close"
            data-action="toggle-paper-drawer"
            aria-label="收起文献详情"
            title="收起"
          >
            <span aria-hidden="true">×</span>
          </div>
        </div>
        <div class="zmm-block" style="margin-top:10px;font-size:18px;font-weight:800;line-height:1.24;color:#0f172a;">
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
          ? `<div style="display:flex;flex-wrap:wrap;gap:6px;">${tags
              .slice(0, 8)
              .map((tag) => renderChip(tag, "teal"))
              .join("")}</div>`
          : ""
      }

      <div style="margin-top:auto;">
        <div
          role="button"
          tabindex="0"
          class="zmm-paper-drawer-open-zotero"
          data-action="open-zotero-item"
          aria-label="在 Zotero 中查看"
        >
          在 Zotero 中查看
        </div>
      </div>
    </aside>
  `;
}
