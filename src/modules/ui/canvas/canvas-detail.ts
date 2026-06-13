function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface CanvasDetailData {
  title: string;
  sourceTextOriginal?: string;
  sourceTextCn?: string;
  sourceLanguageMode: "original" | "zh";
  showSourceLanguageToggle: boolean;
  canLocateSource: boolean;
  visible: boolean;
}

function renderSourceLanguageToggle(detail: CanvasDetailData) {
  if (!detail.showSourceLanguageToggle) {
    return "";
  }

  const items = [
    { label: "原文", mode: "original" as const },
    { label: "中文", mode: "zh" as const },
  ];

  return `
    <div class="zmm-canvas-detail-toggle" role="tablist" aria-label="原文语言切换">
      ${items
        .map(
          (item) => `
            <div
              class="zmm-canvas-detail-toggle-item"
              data-action="toggle-source-language"
              data-source-language-mode="${item.mode}"
              data-active="${detail.sourceLanguageMode === item.mode ? "true" : "false"}"
              role="tab"
              tabindex="0"
              aria-label="${item.label}"
              aria-selected="${detail.sourceLanguageMode === item.mode ? "true" : "false"}"
            >${item.label}</div>
          `,
        )
        .join("")}
    </div>
  `;
}

function getVisibleSourceText(detail: CanvasDetailData) {
  if (detail.showSourceLanguageToggle && detail.sourceLanguageMode === "zh") {
    return detail.sourceTextCn || detail.sourceTextOriginal || "";
  }
  return detail.sourceTextOriginal || detail.sourceTextCn || "";
}

export function renderCanvasDetail(detail: CanvasDetailData) {
  const sourceText = getVisibleSourceText(detail);

  return `
    <aside class="zmm-node-detail-panel zmm-canvas-detail" data-open="${detail.visible ? "true" : "false"}" aria-hidden="${detail.visible ? "false" : "true"}">
      <div class="zmm-canvas-detail-title">${escapeHtml(detail.title)}</div>
      <div class="zmm-canvas-detail-block">
        <div class="zmm-canvas-detail-header">
          <div class="zmm-canvas-detail-section-title">原文内容</div>
          ${renderSourceLanguageToggle(detail)}
        </div>
        <div class="zmm-canvas-detail-text">${escapeHtml(sourceText || "暂无对应原文片段。")}</div>
      </div>
      <div class="zmm-canvas-detail-block">
        ${
          detail.canLocateSource
            ? `
              <div
                role="button"
                tabindex="0"
                class="zmm-canvas-detail-source-link"
                data-action="open-node-source"
                aria-label="定位到原文"
              >定位到原文</div>
            `
            : `<div class="zmm-canvas-detail-source-empty">暂无原文定位信息</div>`
        }
      </div>
    </aside>
  `;
}
