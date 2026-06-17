import { MindMapPipelineError } from "../domain/pipeline-error";
import type { SummaryLanguage } from "../prefs";
import {
  clampConfidence,
  clampPointTitle,
  isLowValuePoint,
  normalizeEvidenceType,
  normalizeRelatedFigures,
  normalizeSourceBlockIds,
  normalizeString,
  parseLLMSummaryPayload,
  truncateTitle,
  type LLMEvidenceType,
  type LLMRelatedFigure,
  type LLMSummaryPoint,
} from "./llm-normalize-helpers";
export { parseLLMSummaryPayload } from "./llm-normalize-helpers";

export type ResearchSectionId = "innovation" | "method" | "conclusion";
export type ReviewSectionId = "topic" | "problems" | "outlook";
export type SupportedSectionId = ResearchSectionId | ReviewSectionId;

export interface LLMSummaryPayload {
  documentType: "research" | "review";
  paperSummary?: string;
  paperTypeConfidence?: number;
  title?: string;
  root?: unknown;
  sections?: unknown;
  mindmap?: unknown;
}

type SectionValue = unknown;

function looksLikeChineseText(value: string) {
  return /[\u3400-\u9fff]/u.test(value);
}

const ZH_ALIASES: Record<SupportedSectionId, string[]> = {
  innovation: ["创新点"],
  method: ["实验方法", "主要方法"],
  conclusion: ["主要结论"],
  topic: ["主题"],
  problems: ["当前问题", "挑战", "问题"],
  outlook: ["展望", "未来方向"],
};

const EN_ALIASES: Record<SupportedSectionId, string[]> = {
  innovation: [
    "innovation",
    "innovations",
    "keyInnovations",
    "highlights",
    "novelty",
  ],
  method: [
    "method",
    "methods",
    "experimentalMethods",
    "approach",
    "preparation",
    "fabrication",
  ],
  conclusion: [
    "conclusion",
    "conclusions",
    "mainConclusions",
    "findings",
    "results",
  ],
  topic: ["topic", "topics", "theme", "themes", "subject"],
  problems: [
    "problems",
    "currentProblems",
    "issues",
    "challenges",
    "limitations",
    "bottlenecks",
  ],
  outlook: [
    "outlook",
    "outlooks",
    "prospects",
    "futureOutlook",
    "futureDirections",
    "perspectives",
  ],
};

function normalizeDocumentType(payload: Record<string, unknown>) {
  const paperType = normalizeString(payload.paper_type);
  if (paperType === "research_article") {
    return "research" as const;
  }
  if (paperType === "review") {
    return "review" as const;
  }
  const legacy = normalizeString(payload.documentType);
  if (legacy === "research" || legacy === "review") {
    return legacy;
  }
  throw new MindMapPipelineError(
    "LLM_SCHEMA_INVALID",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: "模型返回的 paper_type/documentType 无效",
    },
  );
}

function extractPointArray(value: SectionValue): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const nested =
      record.points || record.items || record.list || record.children;
    if (Array.isArray(nested)) {
      return nested;
    }
    if (typeof nested === "string" && nested.trim()) {
      return [nested.trim()];
    }
    return [value];
  }
  return [];
}

function coercePoint(
  point: unknown,
  categoryTitle: string,
): LLMSummaryPoint | null {
  if (typeof point === "string" && point.trim()) {
    const summary = point.trim();
    return {
      title: truncateTitle(summary),
      shortTitle: truncateTitle(summary, 20),
      summary,
      sourceTextOriginal: summary,
      sourceTextCn: looksLikeChineseText(summary) ? summary : undefined,
      relatedFigures: [],
    };
  }

  if (!point || typeof point !== "object") {
    return null;
  }

  const record = point as Record<string, unknown>;
  const title =
    normalizeString(record.title) ||
    normalizeString(record.point) ||
    normalizeString(record.name) ||
    normalizeString(record.topic) ||
    normalizeString(record.method) ||
    normalizeString(record.label);
  const summary =
    normalizeString(record.summary_cn) ||
    normalizeString(record.summary) ||
    normalizeString(record.flow) ||
    normalizeString(record.content) ||
    normalizeString(record.detail) ||
    normalizeString(record.description) ||
    normalizeString(record.statement);
  const sourceTextOriginal =
    normalizeString(record.source_text) ||
    normalizeString(record.source_text_original) ||
    normalizeString(record.sourceTextOriginal) ||
    normalizeString(record.source_text_en) ||
    normalizeString(record.sourceTextEn) ||
    normalizeString(record.sourceTextZh) ||
    normalizeString(record.sourceText);
  const sourceTextCn =
    normalizeString(record.source_text_cn) ||
    normalizeString(record.sourceTextCn) ||
    normalizeString(record.source_text_zh) ||
    normalizeString(record.evidenceZh) ||
    normalizeString(record.quoteZh);
  const sourceBlockIds = normalizeSourceBlockIds(
    record.source_block_ids,
    record.sourceBlockIds,
    record.source_block_id,
    record.sourceBlockId,
  );
  const sourceQuote =
    normalizeString(record.source_quote) ||
    normalizeString(record.sourceQuote) ||
    normalizeString(record.quote) ||
    normalizeString(record.evidence);
  const shortTitle =
    normalizeString(record.shortTitle) ||
    normalizeString(record.short_label) ||
    normalizeString(record.short_label_zh);
  const sourceSection =
    normalizeString(record.source_section) ||
    normalizeString(record.sourceSection);
  const sourceSectionId =
    normalizeString(record.sourceSectionId) ||
    normalizeString(record.source_section_id) ||
    normalizeString(record.sectionId);

  const rawTitle =
    title ||
    shortTitle ||
    truncateTitle(
      summary || sourceTextOriginal || sourceTextCn || categoryTitle,
    );
  const normalizedTitle = clampPointTitle(rawTitle);
  const normalizedSummary =
    summary || sourceTextCn || sourceTextOriginal || normalizedTitle;
  const normalizedSourceTextOriginal = sourceTextOriginal || sourceTextCn || "";
  const normalizedSourceTextCn =
    sourceTextCn ||
    (looksLikeChineseText(normalizedSourceTextOriginal)
      ? normalizedSourceTextOriginal
      : undefined);
  if (!normalizedTitle || !normalizedSummary) {
    return null;
  }

  const normalizedPoint: LLMSummaryPoint = {
    title: normalizedTitle,
    shortTitle: shortTitle || clampPointTitle(normalizedTitle),
    summary: normalizedSummary,
    sourceTextOriginal: normalizedSourceTextOriginal,
    sourceTextCn: normalizedSourceTextCn,
    sourceBlockIds: sourceBlockIds.length ? sourceBlockIds : undefined,
    sourceQuote: sourceQuote || undefined,
    sourceSection: sourceSection || undefined,
    sourceSectionId: sourceSectionId || undefined,
    evidenceType: normalizeEvidenceType(
      record.evidence_type || record.evidenceType,
    ),
    relatedFigures: normalizeRelatedFigures(
      record.related_figures || record.relatedFigures,
    ),
    confidence: clampConfidence(record.confidence),
  };

  return isLowValuePoint(normalizedPoint) ? null : normalizedPoint;
}

function getSectionAliases(id: SupportedSectionId, title: string) {
  return Array.from(
    new Set([id, ...EN_ALIASES[id], ...ZH_ALIASES[id], title].filter(Boolean)),
  );
}

function extractSectionValuesFromArray(sections: unknown, aliases: string[]) {
  if (!Array.isArray(sections)) {
    return [];
  }
  return sections.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as Record<string, unknown>;
    const id = normalizeString(record.id);
    const title = normalizeString(record.title);
    if (!aliases.includes(id) && !aliases.includes(title)) {
      return [];
    }
    const content =
      record.points ?? record.items ?? record.list ?? record.children ?? entry;
    return [content];
  });
}

function extractSectionValuesFromMindmap(mindmap: unknown, aliases: string[]) {
  if (!Array.isArray(mindmap)) {
    return [];
  }
  return mindmap.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as Record<string, unknown>;
    const title = normalizeString(record.title);
    if (!aliases.includes(title)) {
      return [];
    }
    return [record.children ?? []];
  });
}

function extractSectionValuesFromRoot(root: unknown, aliases: string[]) {
  if (!root || typeof root !== "object" || Array.isArray(root)) {
    return [];
  }
  const children = (root as Record<string, unknown>).children;
  if (!Array.isArray(children)) {
    return [];
  }
  return children.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as Record<string, unknown>;
    const id = normalizeString(record.id);
    const title = normalizeString(record.title);
    if (!aliases.includes(id) && !aliases.includes(title)) {
      return [];
    }
    return [
      record.children ?? record.points ?? record.items ?? record.list ?? [],
    ];
  });
}

export function normalizeLLMSummaryPayload(
  payload: unknown,
): LLMSummaryPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new MindMapPipelineError(
      "LLM_SCHEMA_INVALID",
      "LLM 生成失败，请检查模型配置或网络连接",
      {
        detail: "模型返回根对象不是合法 JSON object",
      },
    );
  }
  const record = payload as Record<string, unknown>;
  return {
    documentType: normalizeDocumentType(record),
    paperSummary:
      normalizeString(record.root_summary_cn) ||
      normalizeString(record.paperSummary) ||
      undefined,
    paperTypeConfidence: clampConfidence(record.paper_type_confidence),
    title:
      normalizeString(record.title) ||
      normalizeString(
        (record.root as Record<string, unknown> | undefined)?.title,
      ) ||
      undefined,
    root: record.root,
    sections: record.sections,
    mindmap: record.mindmap,
  };
}

export function collectSectionPoints(
  payload: LLMSummaryPayload,
  id: SupportedSectionId,
  categoryTitle: string,
) {
  const payloadRecord = payload as unknown as Record<string, unknown>;
  const aliases = getSectionAliases(id, categoryTitle);
  const sectionsRecord =
    payload.sections && !Array.isArray(payload.sections)
      ? (payload.sections as Record<string, unknown>)
      : undefined;
  const values = [
    ...aliases.flatMap((alias) => {
      const sectionValue = sectionsRecord?.[alias];
      if (sectionValue !== undefined) {
        return [sectionValue];
      }
      const topLevelValue = payloadRecord[alias];
      return topLevelValue !== undefined ? [topLevelValue] : [];
    }),
    ...extractSectionValuesFromRoot(payload.root, aliases),
    ...extractSectionValuesFromArray(payload.sections, aliases),
    ...extractSectionValuesFromMindmap(payload.mindmap, aliases),
  ];

  const dedup = new Set<string>();
  return values
    .flatMap((value) => extractPointArray(value))
    .map((point) => coercePoint(point, categoryTitle))
    .filter((point): point is LLMSummaryPoint => Boolean(point))
    .filter((point) => {
      const key = `${point.title}||${point.summary}`;
      if (dedup.has(key)) {
        return false;
      }
      dedup.add(key);
      return true;
    })
    .slice(0, 5);
}

export function getSectionTitles(language: SummaryLanguage) {
  return {
    research:
      language === "en"
        ? {
            innovation: "Key Innovations",
            method: "Experimental Methods",
            conclusion: "Main Conclusions",
          }
        : {
            innovation: "创新点",
            method: "实验方法",
            conclusion: "主要结论",
          },
    review:
      language === "en"
        ? {
            topic: "Topic",
            problems: "Current Problems",
            outlook: "Outlook",
          }
        : {
            topic: "主题",
            problems: "当前问题",
            outlook: "展望",
          },
  };
}
