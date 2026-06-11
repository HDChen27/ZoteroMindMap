function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface CanvasDetailFigure {
  id: string;
  src?: string;
  localPath?: string;
  page?: number;
  bbox?: [number, number, number, number];
  caption?: string;
}

export interface CanvasDetailData {
  title: string;
  sourceTextZh?: string;
  figures: CanvasDetailFigure[];
  openFigureLabel?: string;
  visible: boolean;
}

function renderFigures(figures: CanvasDetailFigure[]) {
  if (!figures.length) {
    return `<div class="zmm-canvas-detail-gallery-empty">暂无关联图像</div>`;
  }

  return figures
    .map(
      (figure) => `
        <div
          role="button"
          tabindex="0"
          class="zmm-canvas-detail-figure"
          data-action="open-node-figure"
          data-figure-id="${escapeHtml(figure.id)}"
          data-figure-page="${figure.page ?? ""}"
          title="${escapeHtml(figure.caption || "打开原文位置")}"
        >
          ${
            figure.src || figure.localPath
              ? `<img class="zmm-canvas-detail-figure-image" src="${escapeHtml(figure.src || figure.localPath || "")}" alt="${escapeHtml(figure.caption || figure.id)}">`
              : `<div class="zmm-canvas-detail-gallery-thumb"></div>`
          }
          ${
            figure.caption
              ? `<div class="zmm-canvas-detail-figure-caption">${escapeHtml(figure.caption)}</div>`
              : ""
          }
        </div>
      `,
    )
    .join("");
}

export function renderCanvasDetail(detail: CanvasDetailData) {
  return `
    <aside class="zmm-node-detail-panel zmm-canvas-detail" data-open="${detail.visible ? "true" : "false"}" aria-hidden="${detail.visible ? "false" : "true"}">
      <div class="zmm-canvas-detail-title">${escapeHtml(detail.title)}</div>
      <div class="zmm-canvas-detail-block">
        <div class="zmm-canvas-detail-section-title">原文内容</div>
        <div class="zmm-canvas-detail-text">${escapeHtml(detail.sourceTextZh || "暂无对应原文片段。")}</div>
      </div>
      <div class="zmm-canvas-detail-block">
        <div class="zmm-canvas-detail-section-title">关联图像</div>
        <div class="zmm-canvas-detail-gallery">${renderFigures(detail.figures)}</div>
      </div>
    </aside>
  `;
}
