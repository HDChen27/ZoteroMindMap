import type { MindMapAnchor, PaperIR, PaperIRBlock } from "../domain/types";

export const SOURCE_ANCHOR_SCHEMA_VERSION = "source-anchor-v2";

export interface SourceAnchorInput {
  zoteroItemID: number;
  attachmentItemID?: number;
  sectionId?: string;
  sourceBlockIds?: string[];
  sourceQuote?: string;
  sourceTextOriginal?: string;
  sourceTextCn?: string;
}

interface MatchResult {
  block?: PaperIRBlock;
  method: NonNullable<MindMapAnchor["matchMethod"]>;
  confidence: number;
}

function compactText(text?: string) {
  return (text || "").replace(/\s+/g, " ").trim();
}

export function normalizeSourceQuote(text?: string) {
  return compactText(text)
    .toLowerCase()
    .replace(/[^0-9a-z\u3400-\u9fff]+/giu, "");
}

function getBlockPageStart(block?: PaperIRBlock) {
  if (!block) {
    return undefined;
  }
  if (
    typeof block.page === "number" &&
    Number.isFinite(block.page) &&
    block.page > 0
  ) {
    return block.page;
  }
  if (
    typeof block.pageIndex === "number" &&
    Number.isFinite(block.pageIndex) &&
    block.pageIndex >= 0
  ) {
    return block.pageIndex + 1;
  }
  return undefined;
}

function getBlockPageIndex(block?: PaperIRBlock) {
  if (!block) {
    return undefined;
  }
  if (
    typeof block.pageIndex === "number" &&
    Number.isFinite(block.pageIndex) &&
    block.pageIndex >= 0
  ) {
    return block.pageIndex;
  }
  const pageStart = getBlockPageStart(block);
  return pageStart != null ? Math.max(0, pageStart - 1) : undefined;
}

export function convertMinerUBBoxToZoteroRects(
  block: Pick<PaperIRBlock, "bbox" | "rects">,
) {
  if (block.rects?.length) {
    return block.rects;
  }
  if (!block.bbox?.every((value) => Number.isFinite(value))) {
    return undefined;
  }
  return [block.bbox];
}

function getCandidateBlocks(ir: PaperIR, sectionId?: string) {
  const textBlocks = ir.blocks.filter(
    (block) => block.text.trim() && block.type !== "figure",
  );
  if (!sectionId) {
    return textBlocks;
  }
  const sectionBlocks = textBlocks.filter(
    (block) => block.sectionId === sectionId,
  );
  return sectionBlocks.length ? sectionBlocks : textBlocks;
}

function findBlockById(ir: PaperIR, blockIds?: string[]) {
  const ids = (blockIds || []).map((id) => id.trim()).filter(Boolean);
  if (!ids.length) {
    return undefined;
  }
  return ir.blocks.find((block) => ids.includes(block.id));
}

function tokenSet(text: string) {
  return new Set(
    normalizeSourceQuote(text).match(/[0-9a-z]+|[\u3400-\u9fff]/giu) || [],
  );
}

function fuzzyScore(quote: string, blockText: string) {
  const quoteTokens = tokenSet(quote);
  const blockTokens = tokenSet(blockText);
  if (!quoteTokens.size || !blockTokens.size) {
    return 0;
  }
  let overlap = 0;
  quoteTokens.forEach((token) => {
    if (blockTokens.has(token)) {
      overlap += 1;
    }
  });
  return overlap / quoteTokens.size;
}

function matchQuote(
  ir: PaperIR,
  sectionId: string | undefined,
  quote: string,
): MatchResult {
  const candidates = getCandidateBlocks(ir, sectionId);
  const cleanQuote = compactText(quote);
  const normalizedQuote = normalizeSourceQuote(cleanQuote);
  if (!cleanQuote || normalizedQuote.length < 8) {
    return { method: "page-only", confidence: 0.25 };
  }

  const exact = candidates.find((block) =>
    compactText(block.text).includes(cleanQuote),
  );
  if (exact) {
    return { block: exact, method: "exact-quote", confidence: 0.95 };
  }

  const normalized = candidates.find((block) =>
    normalizeSourceQuote(block.text).includes(normalizedQuote),
  );
  if (normalized) {
    return { block: normalized, method: "normalized-quote", confidence: 0.85 };
  }

  const fuzzy = candidates
    .map((block) => ({ block, score: fuzzyScore(cleanQuote, block.text) }))
    .sort((a, b) => b.score - a.score)[0];
  if (fuzzy?.score >= 0.78) {
    return {
      block: fuzzy.block,
      method: "fuzzy-quote",
      confidence: fuzzy.score,
    };
  }
  return {
    method: "page-only",
    confidence: Math.min(fuzzy?.score || 0.25, 0.77),
  };
}

function getPageOnlyBlock(ir: PaperIR, sectionId?: string) {
  return getCandidateBlocks(ir, sectionId).find(
    (block) => getBlockPageIndex(block) != null,
  );
}

export function resolveSourceAnchor(
  ir: PaperIR,
  input: SourceAnchorInput,
): MindMapAnchor {
  const blockById = findBlockById(ir, input.sourceBlockIds);
  const quote =
    compactText(input.sourceQuote) ||
    compactText(input.sourceTextOriginal) ||
    compactText(input.sourceTextCn);
  const match = blockById
    ? ({ block: blockById, method: "block-id", confidence: 1 } as MatchResult)
    : matchQuote(ir, input.sectionId, quote);
  const pageOnlyBlock = match.block
    ? undefined
    : getPageOnlyBlock(ir, input.sectionId);
  const block = match.block || pageOnlyBlock;
  const pageStart = getBlockPageStart(block);
  const pageIndex = getBlockPageIndex(block);
  const rects = match.block
    ? convertMinerUBBoxToZoteroRects(match.block)
    : undefined;
  const precision: MindMapAnchor["precision"] = match.block
    ? rects?.length
      ? "block"
      : "page"
    : "page";

  return {
    zoteroItemID: input.zoteroItemID,
    attachmentItemID: input.attachmentItemID,
    attachmentId: input.attachmentItemID,
    markdownSectionId: input.sectionId,
    sectionId: input.sectionId,
    sourceBlockId: match.block?.id,
    sourceBlockIds: input.sourceBlockIds,
    pageStart,
    pageEnd: pageStart,
    pageIndex,
    pageLabel: block?.pageLabel,
    rects,
    quote: quote || match.block?.text,
    normalizedQuote: normalizeSourceQuote(quote || match.block?.text),
    confidence: match.confidence,
    matchMethod: match.method,
    precision,
    anchorSchemaVersion: SOURCE_ANCHOR_SCHEMA_VERSION,
  };
}

export function getMatchedSourceBlock(ir: PaperIR, anchor?: MindMapAnchor) {
  if (!anchor?.sourceBlockId) {
    return undefined;
  }
  return ir.blocks.find((block) => block.id === anchor.sourceBlockId);
}
