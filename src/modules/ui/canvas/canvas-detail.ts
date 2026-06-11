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
  levelLabel?: string;
  relatedPaperCount?: number;
  imageCount?: number;
}

export function renderCanvasDetail(detail: CanvasDetailData): string {
  return `
    <aside class="zmm-node-detail-panel zmm-canvas-detail" data-scroll-id="detail">
      <div class="zmm-canvas-detail-header">
        <div class="zmm-canvas-detail-title">${escapeHtml(detail.title)}</div>
        <div style="display:flex;align-items:flex-start;gap:8px;">
          <div class="zmm-canvas-detail-chip">${escapeHtml(detail.type)}</div>
          <div
            role="button"
            tabindex="0"
            class="zmm-canvas-detail-close"
            data-action="close-node-detail"
            aria-label="关闭节点详情"
            title="关闭"
          >
            ×
          </div>
        </div>
      </div>
      ${
        detail.path?.length
          ? `<div class="zmm-canvas-detail-path">${escapeHtml(detail.path.join(" / "))}</div>`
          : ""
      }
      ${
        detail.levelLabel || detail.relatedPaperCount
          ? `
            <div class="zmm-canvas-detail-block">
              <div class="zmm-canvas-detail-label">节点信息</div>
              <div class="zmm-canvas-detail-text">
                ${detail.levelLabel ? `<div>层级：${escapeHtml(detail.levelLabel)}</div>` : ""}
                ${
                  typeof detail.relatedPaperCount === "number"
                    ? `<div>关联文献：${detail.relatedPaperCount} 篇</div>`
                    : ""
                }
              </div>
            </div>
          `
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
      <div class="zmm-canvas-detail-block">
        <div class="zmm-canvas-detail-label">关联图像/数据</div>
        <div class="zmm-canvas-detail-gallery">
          ${
            detail.imageCount
              ? new Array(Math.min(detail.imageCount, 3))
                  .fill("")
                  .map(
                    (_, index) => `
                      <div class="zmm-canvas-detail-gallery-item">
                        <div class="zmm-canvas-detail-gallery-thumb"></div>
                        <div class="zmm-canvas-detail-gallery-caption">图像 ${index + 1}</div>
                      </div>
                    `,
                  )
                  .join("")
              : `
                <div class="zmm-canvas-detail-gallery-empty">暂无关联图像</div>
              `
          }
        </div>
      </div>
      <div class="zmm-canvas-detail-block">
        <div class="zmm-canvas-detail-label">备注</div>
        <div class="zmm-canvas-detail-text" style="color:#94a3b8;">点击输入备注内容...</div>
      </div>
    </aside>
  `;
}
