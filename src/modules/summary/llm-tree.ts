import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import {
  MindMapPipelineError,
} from "../domain/pipeline-error";
import type { MindMapNode, MindMapTree, PaperIR } from "../domain/types";
import type { SummaryLanguage, SummaryPrefsState } from "../prefs";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { summarizeMindMapText } from "../parser/mindmap-highlights";
import {
  buildExplicitFigureData,
  buildNodeShortTitle,
} from "../parser/mindmap-node-detail";
import { getSummaryChatCompletionsURL } from "./endpoint";
import { buildLLMRepairPrompt, buildLLMPrompt } from "./llm-prompt";
import {
  collectSectionPoints,
  getSectionTitles,
  normalizeLLMSummaryPayload,
  parseLLMSummaryPayload,
  type LLMSummaryPayload,
  type SupportedSectionId,
} from "./llm-normalize";

export const LLM_SUMMARY_PROMPT_VERSION = "llm-v8";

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

function buildConfigError(prefs: SummaryPrefsState) {
  const missing: string[] = [];
  if (!prefs.apiUrl.trim()) missing.push("apiUrl");
  if (!prefs.apiKey.trim()) missing.push("apiKey");
  if (!prefs.model.trim()) missing.push("model");
  return new MindMapPipelineError(
    "LLM_CONFIG_MISSING",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: `缺少配置字段：${missing.join(", ") || "unknown"}`,
    },
  );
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
  throw new MindMapPipelineError(
    "LLM_RESPONSE_EMPTY",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: "模型返回 choices[0].message.content 为空",
      retryable: true,
    },
  );
}

async function getResponseSummary(response: Response) {
  try {
    const text = await response.clone().text();
    return text.replace(/\s+/g, " ").trim().slice(0, 240);
  } catch {
    return "";
  }
}

function normalizeSectionKey(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function resolveSectionReference(
  ir: PaperIR,
  sectionTitle?: string,
  sectionId?: string,
) {
  const byId = sectionId
    ? ir.sections.find((section) => section.id === sectionId.trim())
    : undefined;
  if (byId) {
    return byId;
  }
  const normalizedTitle = normalizeSectionKey(sectionTitle || "");
  if (!normalizedTitle) {
    return undefined;
  }
  return ir.sections.find((section) => normalizeSectionKey(section.title) === normalizedTitle);
}

async function requestModelContent(
  prefs: SummaryPrefsState,
  prompt: string,
  retryOnFailure: boolean,
  minimumMaxTokens = 4096,
) {
  const doRequest = async () => {
    const configuredMaxTokens = normalizeInteger(prefs.maxOutputTokens, 4096, 256, 8192);
    let response: Response;
    try {
      response = await fetch(getSummaryChatCompletionsURL(prefs.apiUrl), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${prefs.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: prefs.model.trim(),
          temperature: normalizeTemperature(prefs.temperature, 0.7),
          max_tokens: Math.max(configuredMaxTokens, minimumMaxTokens),
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: "You are a strict JSON-only academic summary generator.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });
    } catch (error) {
      throw new MindMapPipelineError(
        "LLM_REQUEST_FAILED",
        "LLM 生成失败，请检查模型配置或网络连接",
        {
          detail: error instanceof Error ? error.message : "请求发送失败",
          retryable: true,
        },
      );
    }

    if (!response.ok) {
      const body = await getResponseSummary(response);
      throw new MindMapPipelineError(
        "LLM_REQUEST_FAILED",
        "LLM 生成失败，请检查模型配置或网络连接",
        {
          detail: `HTTP ${response.status}${body ? ` ${body}` : ""}`,
          retryable: response.status >= 500,
        },
      );
    }
    return getMessageContent(await response.json());
  };

  try {
    return await doRequest();
  } catch (error) {
    if (
      retryOnFailure &&
      error instanceof MindMapPipelineError &&
      error.code === "LLM_REQUEST_FAILED" &&
      error.retryable
    ) {
      return doRequest();
    }
    throw error;
  }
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
    const children: MindMapNode[] = points.map((point, pointIndex) => {
      const resolvedSection = resolveSectionReference(
        ir,
        point.sourceSection,
        point.sourceSectionId,
      );
      const figureData = buildExplicitFigureData(ir, point.relatedFigures);
      const anchorSectionId = resolvedSection?.id || point.sourceSectionId || undefined;
      return {
        id: `llm-${id}-${pointIndex}`,
        type: "insight",
        title: point.title.trim(),
        shortTitle: buildNodeShortTitle(point.shortTitle || point.title),
        summary: point.summary.trim(),
        highlights: [point.summary.trim()],
        detail: {
          summaryCn: point.summary.trim(),
          sourceTextOriginal: point.sourceTextOriginal.trim(),
          sourceTextCn: point.sourceTextCn?.trim(),
          sourceTextZh: point.sourceTextCn?.trim() || point.sourceTextOriginal.trim(),
          sourceSection: resolvedSection?.title,
          evidenceType: point.evidenceType,
          confidence: point.confidence,
          figureDebug: figureData.debug,
          figures: figureData.figures,
        },
        children: [],
        anchor: {
          zoteroItemID: source.zoteroItemID,
          attachmentItemID: source.attachmentItemID,
          markdownSectionId: anchorSectionId,
        },
        meta: { generatedBy: "llm", importance: pointIndex === 0 ? 1 : 2 },
      };
    });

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

function validateBuiltTree(tree: MindMapTree) {
  const issues = validateMindMapTree(tree);
  if (!issues.length) {
    return tree;
  }
  throw new MindMapPipelineError(
    "LLM_SCHEMA_INVALID",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: issues.join("；"),
    },
  );
}

export async function buildLLMMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
): Promise<MindMapTree> {
  if (!shouldUseLLMSummary(prefs)) {
    throw buildConfigError(prefs);
  }

  const prompt = buildLLMPrompt(ir, metadata, prefs);
  let payload: LLMSummaryPayload;
  let categoryNodes: MindMapNode[];
  let rawContent = "";

  rawContent = await requestModelContent(prefs, prompt, true);
  try {
    payload = normalizeLLMSummaryPayload(parseLLMSummaryPayload(rawContent));
  } catch (error) {
    if (
      error instanceof MindMapPipelineError &&
      (error.code === "LLM_JSON_PARSE_FAILED" || error.code === "LLM_SCHEMA_INVALID")
    ) {
      const repairedRaw = await requestModelContent(
        prefs,
        buildLLMRepairPrompt(rawContent, error.detail || error.code, ir, metadata, prefs),
        false,
        4096,
      );
      rawContent = repairedRaw;
      payload = normalizeLLMSummaryPayload(parseLLMSummaryPayload(repairedRaw));
    } else {
      throw error;
    }
  }
  categoryNodes = buildCategoryNodes(ir, payload, source, prefs.language);
  const highlights = categoryNodes.flatMap((node) => node.highlights || []).slice(0, 5);

  let tree: MindMapTree = {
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
  try {
    return validateBuiltTree(tree);
  } catch (error) {
    if (!(error instanceof MindMapPipelineError) || error.code !== "LLM_SCHEMA_INVALID") {
      throw error;
    }
    const repairedRaw = await requestModelContent(
      prefs,
      buildLLMRepairPrompt(rawContent, error.detail || "schema invalid", ir, metadata, prefs),
      false,
    );
    payload = normalizeLLMSummaryPayload(parseLLMSummaryPayload(repairedRaw));
    categoryNodes = buildCategoryNodes(ir, payload, source, prefs.language);
    tree = {
      ...tree,
      source: {
        ...tree.source,
        documentType: payload.documentType,
      },
      root: {
        ...tree.root,
        summary: payload.paperSummary?.trim(),
        highlights: categoryNodes.flatMap((node) => node.highlights || []).slice(0, 5),
        children: categoryNodes,
      },
    };
    return validateBuiltTree(tree);
  }
}
