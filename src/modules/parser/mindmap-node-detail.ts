import { clampNodeShortTitle } from "../domain/mindmap-node-display";
import type { MindMapNode, PaperIR } from "../domain/types";
import { collectPaperFigures, normalizeFigureId } from "./paper-figures";

function isRenderableFigurePath(path?: string) {
  if (!path) {
    return false;
  }
  return /^(data:|blob:|https?:\/\/|file:\/\/|[a-zA-Z]:[\\/])/u.test(path);
}

function collectSectionFigureBlocks(ir: PaperIR, sectionId?: string) {
  if (!sectionId) {
    return [];
  }
  return ir.blocks.filter(
    (block) =>
      block.sectionId === sectionId &&
      block.type === "figure" &&
      block.assetPath,
  );
}

function buildFigureKey(block: PaperIR["blocks"][number]) {
  return [
    block.assetPath || "",
    block.page ?? "",
    block.bbox?.join(",") || "",
  ].join("|");
}

function dedupeFigureBlocks(blocks: PaperIR["blocks"]) {
  const seen = new Set<string>();
  return blocks.filter((block) => {
    const key = buildFigureKey(block);
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function buildNodeFigureData(
  ir: PaperIR,
  anchor?: MindMapNode["anchor"],
) {
  const figureBlocks = dedupeFigureBlocks(
    collectSectionFigureBlocks(ir, anchor?.markdownSectionId),
  );
  const renderableFigureBlocks = figureBlocks.filter((block) =>
    isRenderableFigurePath(block.assetPath),
  );

  if (!figureBlocks.length) {
    return {
      figures: [],
      debug: "FIGURE_DATA_MISSING: 当前节点无关联 figure 数据",
    };
  }
  if (!renderableFigureBlocks.length) {
    return {
      figures: [],
      debug:
        "FIGURE_DATA_MISSING: figure 路径不可访问，当前缓存缺少可渲染缩略图资源",
    };
  }

  return {
    figures: renderableFigureBlocks.slice(0, 4).map((block, index) => ({
      id: `${anchor?.markdownSectionId || "figure"}-${index + 1}`,
      src: block.assetPath,
      localPath: block.assetPath,
      page: block.page,
      bbox: block.bbox,
      caption: block.text || `Figure ${index + 1}`,
    })),
    debug: undefined,
  };
}

export function buildExplicitFigureData(
  ir: PaperIR,
  relatedFigures: Array<{
    figureId: string;
    caption?: string;
    reason?: string;
  }>,
) {
  const lookup = new Map(
    collectPaperFigures(ir).map((figure) => [
      normalizeFigureId(figure.figureId),
      figure,
    ]),
  );
  const seen = new Set<string>();
  const figures = relatedFigures
    .map((figure) => {
      const figureId = normalizeFigureId(figure.figureId);
      if (!figureId || seen.has(figureId)) {
        return null;
      }
      seen.add(figureId);
      const matched = lookup.get(figureId);
      if (!matched || !isRenderableFigurePath(matched.assetPath)) {
        return null;
      }
      return {
        id: figureId,
        src: matched.assetPath,
        localPath: matched.assetPath,
        page: matched.page,
        bbox: matched.bbox,
        caption: matched.caption || figure.caption || figureId,
        reason: figure.reason,
      };
    })
    .filter((figure): figure is NonNullable<typeof figure> => Boolean(figure));

  return {
    figures,
    debug:
      relatedFigures.length && !figures.length
        ? "FIGURE_DATA_MISSING: 模型关联的 figure_id 未匹配到当前论文可渲染图片"
        : undefined,
  };
}

export function buildNodeFigures(ir: PaperIR, anchor?: MindMapNode["anchor"]) {
  return buildNodeFigureData(ir, anchor).figures;
}

export function buildNodeShortTitle(title: string) {
  return clampNodeShortTitle(title);
}

export function buildNodeDetailText(summary?: string, highlights?: string[]) {
  const preferred = (highlights || []).find((item) => item.trim());
  return (summary || preferred || "").trim();
}
