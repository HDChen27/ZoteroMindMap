import type { MindMapTree, PaperIR } from "../domain/types";

export function paperIRToMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
): MindMapTree {
  return {
    version: "1.0" as const,
    generatedAt: new Date().toISOString(),
    source,
    root: {
      id: "paper-root",
      type: "paper" as const,
      title: ir.frontmatter.title,
      children: ir.sections.slice(0, 3).map((section) => {
        const sectionBlocks = ir.blocks
          .filter((block) => block.sectionId === section.id)
          .slice(0, 3);

        return {
          id: section.id,
          type: "section" as const,
          title: section.title,
          children: sectionBlocks.map((block) => ({
            id: `insight-${block.id}`,
            type: "insight" as const,
            title: block.text.split(".")[0] || block.text,
            children: [
              {
                id: `evidence-${block.id}`,
                type: "evidence" as const,
                title: block.text,
                children: [],
                anchor: {
                  zoteroItemID: source.zoteroItemID,
                  attachmentItemID: source.attachmentItemID,
                  sourceBlockId: block.id,
                },
              },
            ],
            anchor: {
              zoteroItemID: source.zoteroItemID,
              attachmentItemID: source.attachmentItemID,
              sourceBlockId: block.id,
            },
          })),
          anchor: {
            zoteroItemID: source.zoteroItemID,
            attachmentItemID: source.attachmentItemID,
            markdownSectionId: section.id,
          },
        };
      }),
    },
  };
}
