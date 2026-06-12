import type { PaperIRBlock, PaperIRSection } from "../domain/types";

export interface ParsedDocumentFigure {
  id: string;
  caption?: string;
  localPath?: string;
  assetPath?: string;
  page?: number;
  bbox?: [number, number, number, number];
}

export interface ParsedDocument {
  schemaVersion: "parsed-document-v1";
  itemId: number;
  attachmentItemId: number;
  pdfPath: string;
  pdfFileName: string;
  sourceHash: string;
  parsedAt: string;
  taskId?: string;
  frontmatter: {
    title: string;
    authors: string[];
    abstract?: string;
    keywords: string[];
  };
  sections: PaperIRSection[];
  blocks: PaperIRBlock[];
  figures: ParsedDocumentFigure[];
  pages: number[];
  markdown: string;
  metadata?: {
    migratedFromLegacy?: boolean;
    provider?: "mineru-v1" | "mineru-v4" | "mineru-legacy-cache";
  };
}

export type ParsedDocumentRecord = Omit<ParsedDocument, "markdown">;

export interface ParsedDocumentCacheKey {
  zoteroItemID: number;
  attachmentItemID: number;
}
