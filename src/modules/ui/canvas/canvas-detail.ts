function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderDetailList(items: string[]): string {
  if (!items.length) {
    return "";
  }

  return `
    <ul class="zmm-canvas-detail-list">
      ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
    </ul>
  `;
}

export interface CanvasDetailData {
  title: string;
  type: string;
  summary?: string;
  keywords?: string[];
  path?: string[];
}

export function renderCanvasDetail(detail: CanvasDetailData): string {
  return `
    <aside class="zmm-canvas-detail" data-scroll-id="detail">
      <div class="zmm-canvas-detail-header">
        <div class="zmm-canvas-detail-title">${escapeHtml(detail.title)}</div>
        <div class="zmm-canvas-detail-chip">${escapeHtml(detail.type)}</div>
      </div>
      ${
        detail.path?.length
          ? `<div class="zmm-canvas-detail-path">${escapeHtml(detail.path.join(" / "))}</div>`
          : ""
      }
      ${
        detail.summary
          ? `<div class="zmm-canvas-detail-block"><div class="zmm-canvas-detail-label">内容摘要</div><div class="zmm-canvas-detail-text">${escapeHtml(detail.summary)}</div></div>`
          : ""
      }
      ${
        detail.keywords?.length
          ? `<div class="zmm-canvas-detail-block"><div class="zmm-canvas-detail-label">关键词</div>${renderDetailList(detail.keywords)}</div>`
          : ""
      }
    </aside>
  `;
}
