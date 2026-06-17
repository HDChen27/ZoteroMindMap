export type SectionType =
  | "abstract"
  | "introduction"
  | "method"
  | "results"
  | "discussion"
  | "conclusion"
  | "other";

export interface PaperIRSection {
  id: string;
  title: string;
  level: number;
  sectionType: SectionType;
}

export interface PaperIRBlock {
  id: string;
  sectionId: string;
  type: "paragraph" | "list" | "table" | "figureCaption" | "quote" | "figure";
  text: string;
  assetPath?: string;
  page?: number;
  pageIndex?: number;
  pageLabel?: string;
  bbox?: [number, number, number, number];
  rects?: number[][];
  pageWidth?: number;
  pageHeight?: number;
}

export interface PaperIR {
  frontmatter: {
    title: string;
    authors: string[];
    abstract?: string;
    keywords: string[];
  };
  sections: PaperIRSection[];
  blocks: PaperIRBlock[];
}

export type MindMapNodeType =
  | "paper"
  | "section"
  | "insight"
  | "evidence"
  | "figure"
  | "table";

export interface MindMapAnchor {
  zoteroItemID: number;
  attachmentItemID?: number;
  attachmentId?: number;
  markdownSectionId?: string;
  sourceBlockId?: string;
  sourceBlockIds?: string[];
  pageStart?: number;
  pageEnd?: number;
  pageIndex?: number;
  pageLabel?: string;
  rects?: number[][];
  quote?: string;
  normalizedQuote?: string;
  sectionId?: string;
  confidence?: number;
  matchMethod?:
    | "block-id"
    | "exact-quote"
    | "normalized-quote"
    | "fuzzy-quote"
    | "page-only";
  precision?: "sentence" | "block" | "page";
  anchorSchemaVersion?: string;
}

export interface MindMapNode {
  id: string;
  type: MindMapNodeType;
  title: string;
  shortTitle?: string;
  summary?: string;
  highlights?: string[];
  keywords?: string[];
  detail?: {
    summaryCn?: string;
    sourceTextZh?: string;
    sourceTextOriginal?: string;
    sourceTextCn?: string;
    sourceSection?: string;
    evidenceType?:
      | "abstract"
      | "introduction"
      | "method"
      | "result"
      | "discussion"
      | "conclusion"
      | "figure_caption"
      | "review_analysis"
      | "outlook";
    confidence?: number;
    figureDebug?: string;
    figures?: Array<{
      id: string;
      src?: string;
      localPath?: string;
      page?: number;
      bbox?: [number, number, number, number];
      caption?: string;
      reason?: string;
    }>;
  };
  children: MindMapNode[];
  anchor?: MindMapAnchor;
  meta?: {
    level?: number;
    sectionType?: SectionType;
    importance?: 1 | 2 | 3;
    generatedBy?: "rule" | "llm" | "hybrid";
  };
}

export interface MindMapTree {
  version: "1.0";
  root: MindMapNode;
  generatedAt: string;
  source: {
    zoteroItemID: number;
    attachmentItemID?: number;
    summaryLanguage?: "zh-CN" | "en";
    summaryMode?: "rule" | "llm" | "hybrid";
    summaryModel?: string;
    summaryPromptVersion?: string;
    documentType?: "research" | "review";
    pdfFileName?: string;
    mineruTaskId?: string;
    markdownHash?: string;
    anchorSchemaVersion?: string;
    contentSource?:
      | "mineru-markdown"
      | "cached-markdown"
      | "cached-tree"
      | "metadata";
    paperMeta?: {
      title: string;
      authors: string[];
      year?: string;
      keywords: string[];
      tags: string[];
      publicationTitle?: string;
      abstractNote?: string;
    };
  };
}
