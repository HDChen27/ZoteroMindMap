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

function buildFigureRenderKey(figure: CanvasDetailFigure) {
  return [
    figure.src || figure.localPath || "",
    figure.page ?? "",
    figure.bbox?.join(",") || "",
  ].join("|");
}

function dedupeFigures(figures: CanvasDetailFigure[]) {
  const seen = new Set<string>();
  return figures.filter((figure) => {
    const key = buildFigureRenderKey(figure);
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function renderFigures(figures: CanvasDetailFigure[]) {
  const uniqueFigures = dedupeFigures(figures);
  if (!uniqueFigures.length) {
    return `<div class="zmm-canvas-detail-gallery-empty">暂无关联图像</div>`;
  }
  const captionCounts = new Map<string, number>();
  uniqueFigures.forEach((figure) => {
    const caption = (figure.caption || "").trim();
    if (!caption) {
      return;
    }
    captionCounts.set(caption, (captionCounts.get(caption) || 0) + 1);
  });

  return uniqueFigures
    .map(
      (figure, index) => {
        const baseCaption = (figure.caption || "").trim() || `Figure ${index + 1}`;
        const displayCaption =
          (captionCounts.get(baseCaption) || 0) > 1
            ? `${baseCaption}${figure.page ? ` · p${figure.page}` : ` · #${index + 1}`}`
            : baseCaption;

        return `
        <div
          role="button"
          tabindex="0"
          class="zmm-canvas-detail-figure"
          data-action="open-node-figure"
          data-figure-id="${escapeHtml(figure.id)}"
          data-figure-page="${figure.page ?? ""}"
          title="${escapeHtml(displayCaption)}"
        >
          ${
            figure.src || figure.localPath
              ? `<img class="zmm-canvas-detail-figure-image" src="${escapeHtml(figure.src || figure.localPath || "")}" alt="${escapeHtml(displayCaption)}">`
              : `<div class="zmm-canvas-detail-gallery-thumb"></div>`
          }
          <div class="zmm-canvas-detail-figure-caption">${escapeHtml(displayCaption)}</div>
        </div>
      `;
      },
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
