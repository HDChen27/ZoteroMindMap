import type { PaperIR } from "../domain/types";
import type { SummaryPrefsState } from "../prefs";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { collectPaperFigures } from "../parser/paper-figures";

export interface LLMSummaryInput {
  title: string;
  authors: string[];
  journal?: string;
  year?: string;
  abstract?: string;
  keywords: string[];
  tags: string[];
  sections: Array<{
    id: string;
    title: string;
    type: string;
    snippet: string;
    blocks: Array<{
      id: string;
      page?: number;
      text: string;
    }>;
  }>;
  figures: Array<{
    figure_id: string;
    caption: string;
    section_id: string;
    section_title?: string;
  }>;
}

function normalizeInteger(
  value: string,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function normalizeText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function truncateText(text: string, limit: number) {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit).replace(/[\s,，。；;、:.!?]+$/u, "")}…`;
}

function buildSectionSnippet(ir: PaperIR, sectionId: string, budget: number) {
  const lines = ir.blocks
    .filter((block) => block.sectionId === sectionId)
    .map((block) => {
      const text = normalizeText(block.text);
      const page =
        block.page ||
        (block.pageIndex != null ? block.pageIndex + 1 : undefined);
      const pagePart = page != null ? ` PAGE=${page}` : "";
      return text ? `[BLOCK_ID=${block.id}${pagePart}] ${text}` : "";
    })
    .filter(Boolean)
    .join("\n");
  return truncateText(lines, budget);
}

function buildSectionBlocks(ir: PaperIR, sectionId: string) {
  return ir.blocks
    .filter((block) => block.sectionId === sectionId)
    .map((block) => ({
      id: block.id,
      page:
        block.page ||
        (block.pageIndex != null ? block.pageIndex + 1 : undefined),
      text: normalizeText(block.text),
    }))
    .filter((block) => block.text);
}

export function buildLLMSummaryInput(
  ir: PaperIR,
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
): LLMSummaryInput {
  const maxInputChars = normalizeInteger(
    prefs.maxInputChars,
    12000,
    2000,
    24000,
  );
  const normalizedKeywords = metadata.keywords.length
    ? metadata.keywords
    : ir.frontmatter.keywords;
  const title = metadata.title || ir.frontmatter.title;
  const abstract = metadata.abstractNote || ir.frontmatter.abstract || "";
  const headerBudget = Math.min(Math.floor(maxInputChars * 0.25), 2400);
  const abstractSnippet = truncateText(normalizeText(abstract), headerBudget);
  const remaining = Math.max(2400, maxInputChars - abstractSnippet.length);
  const perSectionBudget = Math.max(
    300,
    Math.floor(remaining / Math.max(ir.sections.length, 1)),
  );

  const sections = ir.sections
    .map((section) => ({
      id: section.id,
      title: section.title,
      type: section.sectionType,
      snippet: buildSectionSnippet(ir, section.id, perSectionBudget),
      blocks: buildSectionBlocks(ir, section.id),
    }))
    .filter((section) => section.snippet);

  return {
    title,
    authors: metadata.authors.length
      ? metadata.authors
      : ir.frontmatter.authors,
    journal: metadata.publicationTitle,
    year: metadata.year,
    abstract: abstractSnippet || undefined,
    keywords: normalizedKeywords,
    tags: metadata.tags,
    sections,
    figures: collectPaperFigures(ir).map((figure) => ({
      figure_id: figure.figureId,
      caption: figure.caption,
      section_id: figure.sectionId,
      section_title: figure.sectionTitle,
    })),
  };
}
