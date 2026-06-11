import type { SummaryLanguage } from "../prefs";

export type ResearchSectionId = "innovation" | "method" | "conclusion";
export type ReviewSectionId = "topic" | "problems" | "outlook";
export type SupportedSectionId = ResearchSectionId | ReviewSectionId;

export interface LLMSummaryPoint {
  title: string;
  shortTitle?: string;
  summary: string;
  sourceTextZh?: string;
  sourceSectionId?: string;
}

export interface LLMSummaryPayload {
  documentType: "research" | "review";
  paperSummary?: string;
  sections?: unknown;
}

type SectionValue = unknown;

interface SectionRecord {
  id?: string;
  title?: string;
  points?: unknown;
  items?: unknown;
  list?: unknown;
  children?: unknown;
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
  innovation: ["innovation", "innovations", "keyInnovations", "highlights", "novelty"],
  method: [
    "method",
    "methods",
    "experimentalMethods",
    "approach",
    "preparation",
    "fabrication",
  ],
  conclusion: ["conclusion", "conclusions", "mainConclusions", "findings", "results"],
  topic: ["topic", "topics", "theme", "themes", "subject"],
  problems: ["problems", "currentProblems", "issues", "challenges", "limitations", "bottlenecks"],
  outlook: ["outlook", "outlooks", "prospects", "futureOutlook", "futureDirections", "perspectives"],
};

function normalizeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function truncateTitle(text: string, limit = 48) {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit).trim()}...`;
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
    const nested = record.points || record.items || record.list || record.children;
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

function coercePoint(point: unknown, categoryTitle: string): LLMSummaryPoint | null {
  if (
    point &&
    typeof point === "object" &&
    typeof (point as LLMSummaryPoint).title === "string" &&
    (point as LLMSummaryPoint).title.trim() &&
    typeof (point as LLMSummaryPoint).summary === "string" &&
    (point as LLMSummaryPoint).summary.trim()
  ) {
    return {
      title: (point as LLMSummaryPoint).title.trim(),
      shortTitle: normalizeString((point as LLMSummaryPoint).shortTitle),
      summary: (point as LLMSummaryPoint).summary.trim(),
      sourceTextZh: normalizeString((point as LLMSummaryPoint).sourceTextZh),
      sourceSectionId: normalizeString((point as LLMSummaryPoint).sourceSectionId),
    };
  }

  if (typeof point === "string" && point.trim()) {
    const summary = point.trim();
    return {
      title: truncateTitle(summary),
      shortTitle: truncateTitle(summary, 20),
      summary,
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
    normalizeString(record.label) ||
    normalizeString(record.keyword) ||
    normalizeString(record.technique) ||
    normalizeString(record.approach);
  const summary =
    normalizeString(record.summary) ||
    normalizeString(record.flow) ||
    normalizeString(record.content) ||
    normalizeString(record.detail) ||
    normalizeString(record.finding) ||
    normalizeString(record.description) ||
    normalizeString(record.process) ||
    normalizeString(record.procedure) ||
    normalizeString(record.statement);
  const shortTitle =
    normalizeString(record.shortTitle) ||
    normalizeString(record.short_label) ||
    normalizeString(record.short_label_zh) ||
    normalizeString(record.labelShort);
  const sourceTextZh =
    normalizeString(record.sourceTextZh) ||
    normalizeString(record.source_text_zh) ||
    normalizeString(record.evidenceZh) ||
    normalizeString(record.quoteZh);
  const sourceSectionId =
    normalizeString(record.sourceSectionId) ||
    normalizeString(record.source_section_id) ||
    normalizeString(record.sectionId);

  if (title && summary) {
    return { title, shortTitle, summary, sourceTextZh, sourceSectionId };
  }
  if (title) {
    return { title, shortTitle, summary: title, sourceTextZh, sourceSectionId };
  }
  if (summary) {
    return {
      title:
        categoryTitle === "实验方法" || categoryTitle === "Experimental Methods"
          ? truncateTitle(summary)
          : truncateTitle(summary),
      shortTitle: shortTitle || truncateTitle(summary, 20),
      summary,
      sourceTextZh,
      sourceSectionId,
    };
  }
  return null;
}

function getSectionAliases(id: SupportedSectionId, title: string) {
  return Array.from(new Set([id, ...EN_ALIASES[id], ...ZH_ALIASES[id], title].filter(Boolean)));
}

function extractSectionValuesFromArray(sections: unknown, aliases: string[]) {
  if (!Array.isArray(sections)) {
    return [];
  }
  return sections.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as SectionRecord;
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

export function normalizeLLMSummaryPayload(payload: LLMSummaryPayload) {
  if (payload.documentType !== "research" && payload.documentType !== "review") {
    throw new Error("模型返回的 documentType 无效");
  }
  return payload;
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
    ...extractSectionValuesFromArray(payload.sections, aliases),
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
    });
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
