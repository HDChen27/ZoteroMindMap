import type { MindMapTree, PaperIR } from "../domain/types";
import {
  extractMindMapHighlights,
  summarizeMindMapText,
} from "./mindmap-highlights";

export function paperIRToMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
): MindMapTree {
  const sectionNodes = ir.sections.slice(0, 4).map((section) => {
    const sectionBlocks = ir.blocks
      .filter((block) => block.sectionId === section.id)
      .slice(0, 3);

    const insightNodes = sectionBlocks.map((block, index) => {
      const highlights = extractMindMapHighlights(block.text, 1);

      return {
        id: `insight-${block.id}`,
        type: "insight" as const,
        title:
          highlights[0] ||
          `Point ${index + 1}`,
        summary: summarizeMindMapText(block.text, 180),
        highlights,
        children: [],
        anchor: {
          zoteroItemID: source.zoteroItemID,
          attachmentItemID: source.attachmentItemID,
          sourceBlockId: block.id,
        },
      };
    });

    const sectionHighlights = insightNodes
      .flatMap((node) => node.highlights || [])
      .slice(0, 3);

    return {
      id: section.id,
      type: "section" as const,
      title: section.title,
      summary: summarizeMindMapText(
        sectionBlocks.map((block) => block.text).join(" "),
        220,
      ),
      highlights: sectionHighlights,
      children: insightNodes,
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
        markdownSectionId: section.id,
      },
    };
  });

  return {
    version: "1.0" as const,
    generatedAt: new Date().toISOString(),
    source,
    root: {
      id: "paper-root",
      type: "paper" as const,
      title: ir.frontmatter.title,
      summary: summarizeMindMapText(
        sectionNodes.flatMap((section) => section.highlights || []).join(" "),
        200,
      ),
      highlights: sectionNodes.flatMap((section) => section.highlights || []).slice(0, 4),
      children: sectionNodes,
    },
  };
}
