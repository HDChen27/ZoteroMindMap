import { clampNodeShortTitle } from "../domain/mindmap-node-display";
import type { MindMapNode, PaperIR } from "../domain/types";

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
    (block) => block.sectionId === sectionId && block.type === "figure" && block.assetPath,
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
      debug: "FIGURE_DATA_MISSING: figure 路径不可访问，当前缓存缺少可渲染缩略图资源",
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

export function buildNodeFigures(
  ir: PaperIR,
  anchor?: MindMapNode["anchor"],
) {
  return buildNodeFigureData(ir, anchor).figures;
}

export function buildNodeShortTitle(title: string) {
  return clampNodeShortTitle(title);
}

export function buildNodeDetailText(
  summary?: string,
  highlights?: string[],
) {
  const preferred = (highlights || []).find((item) => item.trim());
  return (summary || preferred || "").trim();
}
