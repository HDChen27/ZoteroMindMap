import type { MindMapTree, PaperIR } from "../domain/types";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { createSemanticMindMapTree } from "./paper-semantic-summary";

function fallbackMetadata(ir: PaperIR): PaperMetadata {
  return {
    title: ir.frontmatter.title,
    authors: ir.frontmatter.authors,
    keywords: ir.frontmatter.keywords,
    tags: ir.frontmatter.keywords,
    abstractNote: ir.frontmatter.abstract,
  };
}

export function paperIRToMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
  metadata?: PaperMetadata,
): MindMapTree {
  return createSemanticMindMapTree(ir, metadata || fallbackMetadata(ir), source);
}
