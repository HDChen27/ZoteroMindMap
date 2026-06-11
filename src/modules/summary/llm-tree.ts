import type { MindMapNode, MindMapTree, PaperIR } from "../domain/types";
import type { SummaryLanguage, SummaryPrefsState } from "../prefs";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { summarizeMindMapText } from "../parser/mindmap-highlights";
import {
  buildNodeFigures,
  buildNodeShortTitle,
} from "../parser/mindmap-node-detail";
import { getSummaryChatCompletionsURL } from "./endpoint";
import { buildLLMSummaryInput } from "./llm-input";
import {
  collectSectionPoints,
  getSectionTitles,
  normalizeLLMSummaryPayload,
  type LLMSummaryPayload,
  type SupportedSectionId,
} from "./llm-normalize";

export const LLM_SUMMARY_PROMPT_VERSION = "llm-v6";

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

function buildPrompt(ir: PaperIR, metadata: PaperMetadata, prefs: SummaryPrefsState) {
  const input = buildLLMSummaryInput(ir, metadata, prefs);
  const maxPoints = normalizeInteger(prefs.maxPointsPerCategory, 4, 2, 8);
  const languageInstruction =
    prefs.language === "en"
      ? "All titles and summaries must be written in English."
      : "所有标题和摘要都必须使用简体中文。";

  return [
    "你是 ZoteroMindMap 的论文结构化摘要生成器。",
    languageInstruction,
    "先判断论文是 research 还是 review，再按对应结构输出 JSON。",
    "禁止输出解释性前后文，禁止输出 Markdown，禁止重复同一事实。",
    `每个主要分类通常输出 2-${maxPoints} 个 leaf point；Review 的 topic 可以输出 1-${Math.max(1, maxPoints - 1)} 个。`,
    "Research 结构必须使用 innovation / method / conclusion。",
    "Review 结构必须使用 topic / problems / outlook。",
    "root 节点始终使用论文标题，不要缩写论文标题。",
    "section 节点始终使用分类名本身，例如 创新点 / 实验方法 / 主要结论 / 当前问题 / 展望。",
    "每个 point 必须包含 title、shortTitle、summary、sourceTextZh、sourceSectionId。",
    "只有 leaf point 的 shortTitle 需要使用简体中文，长度不超过 20 个中文字符，适合思维导图节点单行展示。",
    "不要把整个分类压缩成一条；每个 point 代表一个独立的三级节点。",
    "sourceTextZh 必须是对应原文片段的中文翻译，不是重新总结。",
    "sourceSectionId 必须从输入 sections[].id 中选择最匹配的一项。",
    "创新点和主要结论不要重复；实验方法只写方法名和一句流程；Review 的主题尽量收敛成一个词或短语。",
    '只返回 JSON，格式为 {"documentType":"research|review","paperSummary":"...","sections":{...}}。',
    JSON.stringify(input, null, 2),
  ].join("\n\n");
}

function buildCategoryNodes(
  ir: PaperIR,
  payload: LLMSummaryPayload,
  source: { zoteroItemID: number; attachmentItemID?: number },
  language: SummaryLanguage,
) : MindMapNode[] {
  const sectionTitles = getSectionTitles(language);
  if (payload.documentType === "review") {
    return buildTypedCategoryNodes(
      ir,
      ["topic", "problems", "outlook"],
      sectionTitles.review,
      payload,
      source,
    );
  }
  return buildTypedCategoryNodes(
    ir,
    ["innovation", "method", "conclusion"],
    sectionTitles.research,
    payload,
    source,
  );
}

function buildTypedCategoryNodes<T extends SupportedSectionId>(
  ir: PaperIR,
  ids: T[],
  titles: Record<T, string>,
  payload: LLMSummaryPayload,
  source: { zoteroItemID: number; attachmentItemID?: number },
): MindMapNode[] {
  return ids.map((id, categoryIndex) => {
    const points = collectSectionPoints(payload, id, titles[id]);
    const children: MindMapNode[] = points.map((point, pointIndex) => ({
      id: `llm-${id}-${pointIndex}`,
      type: "insight",
      title: point.title.trim(),
      shortTitle: buildNodeShortTitle(point.shortTitle || point.title),
      summary: point.summary.trim(),
      highlights: [point.summary.trim()],
      detail: {
        sourceTextZh: (point.sourceTextZh || point.summary).trim(),
        figures: buildNodeFigures(ir, {
          zoteroItemID: source.zoteroItemID,
          attachmentItemID: source.attachmentItemID,
          markdownSectionId: point.sourceSectionId || undefined,
        }),
      },
      children: [],
      anchor: {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
        markdownSectionId: point.sourceSectionId || undefined,
      },
      meta: { generatedBy: "llm", importance: pointIndex === 0 ? 1 : 2 },
    }));

    return {
      id: `category-${id}`,
      type: "section" as const,
      title: titles[id],
      shortTitle: buildNodeShortTitle(titles[id]),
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
    prefs?.apiUrl.trim() &&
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

  const payload = normalizeLLMSummaryPayload(parseJsonContent(getMessageContent(await response.json())));
  const categoryNodes = buildCategoryNodes(ir, payload, source, prefs.language);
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
      shortTitle: buildNodeShortTitle(metadata.title || ir.frontmatter.title),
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
