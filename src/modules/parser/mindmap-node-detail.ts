import { clampNodeShortTitle } from "../domain/mindmap-node-display";
import type { MindMapNode, PaperIR } from "../domain/types";

function collectSectionFigureBlocks(ir: PaperIR, sectionId?: string) {
  if (!sectionId) {
    return [];
  }
  return ir.blocks.filter(
    (block) => block.sectionId === sectionId && block.type === "figure" && block.assetPath,
  );
}

export function buildNodeFigures(
  ir: PaperIR,
  anchor?: MindMapNode["anchor"],
) {
  return collectSectionFigureBlocks(ir, anchor?.markdownSectionId)
    .slice(0, 4)
    .map((block, index) => ({
      id: `${anchor?.markdownSectionId || "figure"}-${index + 1}`,
      src: block.assetPath,
      localPath: block.assetPath,
      page: block.page,
      bbox: block.bbox,
      caption: block.text,
    }));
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
