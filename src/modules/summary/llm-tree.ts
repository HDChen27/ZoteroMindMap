import type { MindMapNode, MindMapTree, PaperIR } from "../domain/types";
import type { SummaryLanguage, SummaryPrefsState } from "../prefs";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { summarizeMindMapText } from "../parser/mindmap-highlights";
import { getSummaryChatCompletionsURL } from "./endpoint";
import { buildLLMSummaryInput } from "./llm-input";

type ResearchSectionId = "innovation" | "method" | "conclusion";
type ReviewSectionId = "topic" | "problems" | "outlook";
type SupportedSectionId = ResearchSectionId | ReviewSectionId;

interface LLMSummaryPoint {
  title: string;
  summary: string;
}

interface LLMSummaryPayload {
  documentType: "research" | "review";
  paperSummary?: string;
  sections?: Partial<Record<SupportedSectionId, LLMSummaryPoint[]>>;
}

type SectionValue = unknown;

export const LLM_SUMMARY_PROMPT_VERSION = "llm-v3";

const RESEARCH_TITLES: Record<SummaryLanguage, Record<ResearchSectionId, string>> = {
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

const REVIEW_TITLES: Record<SummaryLanguage, Record<ReviewSectionId, string>> = {
  "zh-CN": {
    topic: "主题",
    problems: "当前问题",
    outlook: "展望",
  },
  en: {
    topic: "Topic",
    problems: "Current Problems",
    outlook: "Outlook",
  },
};

function normalizeInteger(value: string, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function normalizeTemperature(value: string, fallback: number) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(2, Math.max(0, parsed));
}

function parseJsonContent(text: string): LLMSummaryPayload {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/iu, "")
    .replace(/^```\s*/u, "")
    .replace(/\s*```$/u, "");
  return JSON.parse(cleaned) as LLMSummaryPayload;
}

function getMessageContent(payload: unknown): string {
  const content = (payload as { choices?: Array<{ message?: { content?: unknown } }> })
    ?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === "string" ? part : typeof part?.text === "string" ? part.text : "",
      )
      .join("");
  }
  throw new Error("模型返回为空");
}

function validatePoint(point: unknown): point is LLMSummaryPoint {
  return Boolean(
    point &&
      typeof (point as LLMSummaryPoint).title === "string" &&
      (point as LLMSummaryPoint).title.trim() &&
      typeof (point as LLMSummaryPoint).summary === "string" &&
      (point as LLMSummaryPoint).summary.trim(),
  );
}

function normalizeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function truncateTitle(text: string, limit = 30) {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit).trim()}...`;
}

function extractPointArray(value: SectionValue): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const nested = record.points || record.items || record.list;
    if (Array.isArray(nested)) {
      return nested;
    }
  }
  return [];
}

function coercePoint(point: unknown, categoryTitle: string): LLMSummaryPoint | null {
  if (validatePoint(point)) {
    return {
      title: point.title.trim(),
      summary: point.summary.trim(),
    };
  }

  if (typeof point === "string" && point.trim()) {
    const summary = point.trim();
    return {
      title:
        categoryTitle === "实验方法" || categoryTitle === "Experimental Methods"
          ? "方法要点"
          : truncateTitle(summary, 24),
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
    normalizeString(record.keyword);
  const summary =
    normalizeString(record.summary) ||
    normalizeString(record.flow) ||
    normalizeString(record.content) ||
    normalizeString(record.detail) ||
    normalizeString(record.finding) ||
    normalizeString(record.description);

  if (title && summary) {
    return { title, summary };
  }
  if (title) {
    return { title, summary: title };
  }
  if (summary) {
    return {
      title:
        categoryTitle === "实验方法" || categoryTitle === "Experimental Methods"
          ? "方法要点"
          : truncateTitle(summary, 24),
      summary,
    };
  }
  return null;
}

function getSectionAliases(id: SupportedSectionId, language: SummaryLanguage) {
  const zhAliases: Record<SupportedSectionId, string[]> = {
    innovation: ["创新点"],
    method: ["实验方法", "主要方法"],
    conclusion: ["主要结论"],
    topic: ["主题"],
    problems: ["当前问题"],
    outlook: ["展望"],
  };
  const enAliases: Record<SupportedSectionId, string[]> = {
    innovation: ["innovation", "innovations", "keyInnovations"],
    method: ["method", "methods", "experimentalMethods"],
    conclusion: ["conclusion", "conclusions", "mainConclusions"],
    topic: ["topic", "topics"],
    problems: ["problems", "currentProblems", "issues"],
    outlook: ["outlook", "prospects", "futureOutlook"],
  };
  const localizedTitle =
    id === "innovation" || id === "method" || id === "conclusion"
      ? RESEARCH_TITLES[language][id]
      : REVIEW_TITLES[language][id];

  return Array.from(
    new Set([id, ...enAliases[id], ...zhAliases[id], localizedTitle].filter(Boolean)),
  );
}

function collectSectionPoints(
  payload: LLMSummaryPayload,
  id: SupportedSectionId,
  categoryTitle: string,
  language: SummaryLanguage,
) {
  const payloadRecord = payload as unknown as Record<string, unknown>;
  const sectionsRecord = payload.sections as Record<string, unknown> | undefined;
  const values = getSectionAliases(id, language).flatMap((alias) => {
    const sectionValue = sectionsRecord?.[alias];
    if (sectionValue !== undefined) {
      return [sectionValue];
    }
    const topLevelValue = payloadRecord[alias];
    return topLevelValue !== undefined ? [topLevelValue] : [];
  });

  return values
    .flatMap((value) => extractPointArray(value))
    .map((point) => coercePoint(point, categoryTitle))
    .filter((point): point is LLMSummaryPoint => Boolean(point));
}

function normalizePayload(payload: LLMSummaryPayload) {
  if (payload.documentType !== "research" && payload.documentType !== "review") {
    throw new Error("模型返回的 documentType 无效");
  }
  return payload;
}

function buildPrompt(ir: PaperIR, metadata: PaperMetadata, prefs: SummaryPrefsState) {
  const input = buildLLMSummaryInput(ir, metadata, prefs);
  const maxPoints = normalizeInteger(prefs.maxPointsPerCategory, 4, 1, 8);
  const languageInstruction =
    prefs.language === "en"
      ? "All titles and summaries must be written in English."
      : "所有标题和摘要都必须使用简体中文。";

  return [
    "你是 ZoteroMindMap 的论文结构化摘要生成器。",
    languageInstruction,
    "先判断论文是 research 还是 review，再按对应结构输出 JSON。",
    "禁止输出解释性前后文，禁止输出 Markdown，禁止重复同一事实。",
    `每个 section 最多输出 ${maxPoints} 个 point。`,
    "Research 结构必须使用 innovation / method / conclusion。",
    "Review 结构必须使用 topic / problems / outlook。",
    "创新点和主要结论不要重复；实验方法只写方法名和一句流程；Review 的主题尽量收敛成一个词或短语。",
    '只返回 JSON，格式为 {"documentType":"research|review","paperSummary":"...","sections":{...}}。',
    JSON.stringify(input, null, 2),
  ].join("\n\n");
}

function buildCategoryNodes(
  payload: LLMSummaryPayload,
  source: { zoteroItemID: number; attachmentItemID?: number },
  language: SummaryLanguage,
) : MindMapNode[] {
  if (payload.documentType === "review") {
    return buildTypedCategoryNodes(
      ["topic", "problems", "outlook"],
      REVIEW_TITLES[language],
      payload,
      source,
      language,
    );
  }
  return buildTypedCategoryNodes(
    ["innovation", "method", "conclusion"],
    RESEARCH_TITLES[language],
    payload,
    source,
    language,
  );
}

function buildTypedCategoryNodes<T extends SupportedSectionId>(
  ids: T[],
  titles: Record<T, string>,
  payload: LLMSummaryPayload,
  source: { zoteroItemID: number; attachmentItemID?: number },
  language: SummaryLanguage,
): MindMapNode[] {
  return ids.map((id, categoryIndex) => {
    const points = collectSectionPoints(payload, id, titles[id], language);
    const children: MindMapNode[] = points.map((point, pointIndex) => ({
      id: `llm-${id}-${pointIndex}`,
      type: "insight",
      title: point.title.trim(),
      summary: point.summary.trim(),
      highlights: [point.summary.trim()],
      children: [],
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
      },
      meta: { generatedBy: "llm", importance: pointIndex === 0 ? 1 : 2 },
    }));

    return {
      id: `category-${id}`,
      type: "section" as const,
      title: titles[id],
      summary: summarizeMindMapText(children.map((child) => child.summary || child.title).join(" "), 140),
      highlights: children.map((child) => child.summary || child.title).slice(0, 3),
      children,
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
      },
      meta: {
        generatedBy: "llm",
        level: 1,
        importance: (categoryIndex === 0 ? 1 : 2) as 1 | 2,
      },
    };
  });
}

export function shouldUseLLMSummary(prefs: SummaryPrefsState | null | undefined) {
  return Boolean(
    prefs?.llmEnabled &&
      prefs.apiUrl.trim() &&
      prefs.apiKey.trim() &&
      prefs.model.trim(),
  );
}

export async function buildLLMMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
): Promise<MindMapTree> {
  const response = await fetch(getSummaryChatCompletionsURL(prefs.apiUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${prefs.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: prefs.model.trim(),
      temperature: normalizeTemperature(prefs.temperature, 0.7),
      max_tokens: normalizeInteger(prefs.maxOutputTokens, 2048, 256, 8192),
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You are a strict JSON-only academic summary generator.",
        },
        {
          role: "user",
          content: buildPrompt(ir, metadata, prefs),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`LLM HTTP ${response.status}`);
  }

  const payload = normalizePayload(parseJsonContent(getMessageContent(await response.json())));
  const categoryNodes = buildCategoryNodes(payload, source, prefs.language);
  const highlights = categoryNodes.flatMap((node) => node.highlights || []).slice(0, 5);

  return {
    version: "1.0",
    generatedAt: new Date().toISOString(),
    source: {
      zoteroItemID: source.zoteroItemID,
      attachmentItemID: source.attachmentItemID,
      summaryLanguage: prefs.language,
      summaryMode: "llm",
      summaryModel: prefs.model.trim(),
      summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
      documentType: payload.documentType,
      contentSource: "mineru-markdown",
      paperMeta: metadata,
    },
    root: {
      id: "paper-root",
      type: "paper",
      title: metadata.title || ir.frontmatter.title,
      summary: payload.paperSummary?.trim(),
      highlights,
      keywords: metadata.keywords,
      children: categoryNodes,
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
      },
      meta: { generatedBy: "llm" },
    },
  };
}
