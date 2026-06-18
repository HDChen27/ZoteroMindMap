import type {
  MindMapNode,
  MindMapTree,
  PaperIR,
  PaperIRSection,
} from "../domain/types";
import type { SummaryLanguage } from "../prefs";
import { summarizeMindMapText } from "./mindmap-highlights";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { resolvePaperKeywords } from "./paper-keywords";
import {
  buildNodeDetailText,
  buildNodeFigures,
  buildNodeShortTitle,
} from "./mindmap-node-detail";

export type PaperSummaryCategoryId = "innovation" | "method" | "conclusion";

export interface PaperSummaryCategory {
  id: PaperSummaryCategoryId;
  title: string;
  highlights: string[];
  children: PaperSummaryPoint[];
  anchorSectionIds: string[];
}

export interface PaperSummaryPoint {
  title: string;
  summary: string;
  highlights: string[];
  sectionId?: string;
  blockId?: string;
}

const CATEGORY_TITLES: Record<
  SummaryLanguage,
  Record<PaperSummaryCategoryId, string>
> = {
  "zh-CN": {
    innovation: "创新点",
    method: "实验方法",
    conclusion: "主要结论",
  },
  en: {
    innovation: "Key Innovations",
    method: "Experimental Methods",
    conclusion: "Main Conclusions",
  },
};

function getCategoryTitleMap(language: SummaryLanguage) {
  return CATEGORY_TITLES[language] || CATEGORY_TITLES["zh-CN"];
}

const CATEGORY_KEYWORDS: Record<PaperSummaryCategoryId, string[]> = {
  innovation: [
    "novel",
    "new",
    "first",
    "propose",
    "introduce",
    "design",
    "develop",
    "innovative",
    "首次",
    "提出",
    "创新",
    "新型",
    "设计",
    "构建",
    "开发",
  ],
  method: [
    "method",
    "methods",
    "methodology",
    "experimental",
    "experiment",
    "prepare",
    "preparation",
    "synthes",
    "fabricat",
    "characteriz",
    "measure",
    "test",
    "表征",
    "制备",
    "合成",
    "实验",
    "测试",
    "测量",
  ],
  conclusion: [
    "result",
    "results",
    "findings",
    "show",
    "shows",
    "demonstrate",
    "indicate",
    "achieve",
    "improve",
    "significant",
    "conclude",
    "表明",
    "显示",
    "证明",
    "实现",
    "提升",
    "显著",
  ],
};

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function truncateText(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  const clipped = text.slice(0, limit);
  const breakpoints = [
    clipped.lastIndexOf(" "),
    clipped.lastIndexOf("，"),
    clipped.lastIndexOf("。"),
    clipped.lastIndexOf("；"),
    clipped.lastIndexOf(";"),
    clipped.lastIndexOf(","),
    clipped.lastIndexOf("、"),
  ].filter((index) => index > Math.floor(limit * 0.5));
  const end = breakpoints.length ? Math.max(...breakpoints) : limit;
  return `${clipped.slice(0, end).replace(/[\s,，。；;、:.!?]+$/u, "")}…`;
}

function splitSentences(text: string): string[] {
  return normalizeText(text)
    .split(/(?<=[。！？!?；;:.])\s+/)
    .map((sentence) => sentence.replace(/^[\s•·\-\u2022\d.)、]+/, "").trim())
    .filter((sentence) => sentence.length >= 16);
}

function isRelevantSection(
  section: PaperIRSection,
  categoryId: PaperSummaryCategoryId,
): boolean {
  const title = section.title.trim().toLowerCase();
  if (categoryId === "innovation") {
    return (
      section.sectionType === "abstract" ||
      section.sectionType === "discussion" ||
      section.sectionType === "results" ||
      title.includes("abstract") ||
      title.includes("result") ||
      title.includes("discussion") ||
      title.includes("conclusion") ||
      title.includes("summary")
    );
  }
  if (categoryId === "method") {
    return (
      section.sectionType === "method" ||
      title.includes("method") ||
      title.includes("experiment") ||
      title.includes("experimental") ||
      title.includes("preparation") ||
      title.includes("synthesis") ||
      title.includes("fabrication")
    );
  }
  return (
    section.sectionType === "results" ||
    section.sectionType === "discussion" ||
    section.sectionType === "conclusion" ||
    title.includes("result") ||
    title.includes("conclusion") ||
    title.includes("finding") ||
    title.includes("discussion") ||
    title.includes("summary")
  );
}

function scoreSentence(
  sentence: string,
  categoryId: PaperSummaryCategoryId,
  section: PaperIRSection,
): number {
  const lower = sentence.toLowerCase();
  let score = 0;
  for (const keyword of CATEGORY_KEYWORDS[categoryId]) {
    if (lower.includes(keyword.toLowerCase())) {
      score += 3;
    }
  }

  if (categoryId === "method" && /[0-9]/.test(sentence)) score += 1;
  if (categoryId === "conclusion" && /[0-9]/.test(sentence)) score += 2;
  if (
    categoryId === "innovation" &&
    /first|novel|new|提出|创新|首次/i.test(sentence)
  )
    score += 4;

  if (section.sectionType === "abstract" && categoryId !== "method") score += 2;
  if (section.sectionType === "method" && categoryId === "method") score += 3;
  if (section.sectionType === "results" && categoryId === "conclusion")
    score += 3;
  if (section.sectionType === "discussion" && categoryId !== "method")
    score += 1;

  score += Math.min(sentence.length / 120, 1);
  return score;
}

function buildCandidatePoints(
  ir: PaperIR,
  categoryId: PaperSummaryCategoryId,
): PaperSummaryPoint[] {
  const candidates: Array<{
    sentence: string;
    score: number;
    sectionId: string;
    blockId: string;
    sectionTitle: string;
  }> = [];

  for (const section of ir.sections) {
    if (!isRelevantSection(section, categoryId)) {
      continue;
    }
    const blocks = ir.blocks.filter((block) => block.sectionId === section.id);
    for (const block of blocks) {
      for (const sentence of splitSentences(block.text)) {
        candidates.push({
          sentence,
          score: scoreSentence(sentence, categoryId, section),
          sectionId: section.id,
          blockId: block.id,
          sectionTitle: section.title,
        });
      }
    }
  }

  if (!candidates.length && ir.frontmatter.abstract) {
    for (const sentence of splitSentences(ir.frontmatter.abstract)) {
      candidates.push({
        sentence,
        score: scoreSentence(sentence, categoryId, {
          id: "abstract",
          title: "Abstract",
          level: 1,
          sectionType: "abstract",
        }),
        sectionId: "abstract",
        blockId: "abstract",
        sectionTitle: "Abstract",
      });
    }
  }

  if (!candidates.length) {
    for (const section of ir.sections) {
      const blocks = ir.blocks.filter(
        (block) => block.sectionId === section.id,
      );
      for (const block of blocks) {
        for (const sentence of splitSentences(block.text)) {
          candidates.push({
            sentence,
            score: scoreSentence(sentence, categoryId, section) * 0.8,
            sectionId: section.id,
            blockId: block.id,
            sectionTitle: section.title,
          });
        }
      }
    }
  }

  const seen = new Set<string>();
  return candidates
    .sort((left, right) => right.score - left.score)
    .filter(({ sentence }) => {
      const key = sentence.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, 4)
    .map((candidate) => ({
      title: truncateText(candidate.sentence, 76),
      summary: truncateText(candidate.sentence, 220),
      highlights: [candidate.sentence],
      sectionId: candidate.sectionId,
      blockId: candidate.blockId,
    }));
}

function buildCategorySummary(points: PaperSummaryPoint[]): string | undefined {
  if (!points.length) {
    return undefined;
  }
  return summarizeMindMapText(
    points.map((point) => point.summary).join(" "),
    180,
  );
}

function buildRootSummary(
  ir: PaperIR,
  categories: PaperSummaryCategory[],
): string | undefined {
  const summaryText = categories
    .flatMap((category) => category.highlights || [])
    .join(" ");

  return (
    summarizeMindMapText(summaryText, 220) ||
    summarizeMindMapText(ir.frontmatter.abstract || "", 220)
  );
}

export function buildPaperSemanticSummary(
  ir: PaperIR,
  language: SummaryLanguage = "zh-CN",
): PaperSummaryCategory[] {
  const titles = getCategoryTitleMap(language);
  return (["innovation", "method", "conclusion"] as const).map((categoryId) => {
    const children = buildCandidatePoints(ir, categoryId);
    return {
      id: categoryId,
      title: titles[categoryId],
      highlights: children.map((point) => point.summary).slice(0, 3),
      children,
      anchorSectionIds: ir.sections
        .filter((section) => isRelevantSection(section, categoryId))
        .map((section) => section.id),
    };
  });
}

export function createSemanticMindMapTree(
  ir: PaperIR,
  metadata: PaperMetadata,
  source: { zoteroItemID: number; attachmentItemID?: number },
  language: SummaryLanguage = "zh-CN",
): MindMapTree {
  const categories = buildPaperSemanticSummary(ir, language);
  const keywords = resolvePaperKeywords({
    title: metadata.title || ir.frontmatter.title,
    explicitKeywords: metadata.keywords.length
      ? metadata.keywords
      : ir.frontmatter.keywords,
    abstractText: metadata.abstractNote || ir.frontmatter.abstract,
    tags: metadata.tags,
    max: 8,
  });
  const paperMeta = {
    ...metadata,
    keywords,
  };

  const categoryNodes: MindMapNode[] = categories.map((category) => ({
    id: `category-${category.id}`,
    type: "section",
    title: category.title,
    shortTitle: buildNodeShortTitle(category.title),
    summary: buildCategorySummary(category.children),
    highlights: category.highlights,
    children: category.children.map((point, index) => ({
      id: `point-${category.id}-${index}`,
      type: "insight",
      title: point.title,
      shortTitle: buildNodeShortTitle(point.title),
      summary: point.summary,
      highlights: point.highlights,
      detail: {
        sourceTextZh: buildNodeDetailText(point.summary, point.highlights),
        figures: buildNodeFigures(ir, {
          zoteroItemID: source.zoteroItemID,
          attachmentItemID: source.attachmentItemID,
          markdownSectionId: point.sectionId,
          sourceBlockId: point.blockId,
        }),
      },
      children: [],
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
        markdownSectionId: point.sectionId,
        sourceBlockId: point.blockId,
      },
      meta: { generatedBy: "rule", importance: index === 0 ? 1 : 2 },
    })),
    anchor: {
      zoteroItemID: source.zoteroItemID,
      attachmentItemID: source.attachmentItemID,
      markdownSectionId: category.anchorSectionIds[0],
    },
    meta: { level: 1, sectionType: "other", generatedBy: "rule" },
  }));

  const paperHighlights = categoryNodes
    .flatMap((node) => node.highlights || [])
    .slice(0, 5);

  return {
    version: "1.0",
    generatedAt: new Date().toISOString(),
    source: {
      zoteroItemID: source.zoteroItemID,
      attachmentItemID: source.attachmentItemID,
      summaryLanguage: language,
      contentSource: "mineru-markdown",
      paperMeta,
    },
    root: {
      id: "paper-root",
      type: "paper" as const,
      title: paperMeta.title,
      shortTitle: buildNodeShortTitle(paperMeta.title),
      summary: buildRootSummary(ir, categories),
      highlights: paperHighlights,
      keywords,
      children: categoryNodes,
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
      },
      meta: { generatedBy: "rule" },
    },
  };
}
