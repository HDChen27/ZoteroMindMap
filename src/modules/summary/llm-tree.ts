import { MindMapPipelineError } from "../domain/pipeline-error";
import type { MindMapNode, MindMapTree, PaperIR } from "../domain/types";
import type { SummaryLanguage, SummaryPrefsState } from "../prefs";
import type { PaperMetadata } from "../zotero/paper-metadata";
import { summarizeMindMapText } from "../parser/mindmap-highlights";
import {
  buildExplicitFigureData,
  buildNodeShortTitle,
} from "../parser/mindmap-node-detail";
import {
  createLLMMetricRecorder,
  type LLMBuildTelemetry,
} from "./llm-observability";
import { validateBuiltTree } from "./llm-tree-validation";
import { buildLLMRepairPrompt, buildLLMPrompt } from "./llm-prompt";
import { requestModelContent } from "./llm-request";
import {
  getMatchedSourceBlock,
  resolveSourceAnchor,
  SOURCE_ANCHOR_SCHEMA_VERSION,
} from "./source-anchor";
import {
  collectSectionPoints,
  getSectionTitles,
  normalizeLLMSummaryPayload,
  parseLLMSummaryPayload,
  type LLMSummaryPayload,
  type SupportedSectionId,
} from "./llm-normalize";

export const LLM_SUMMARY_PROMPT_VERSION = "llm-v10";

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
  return ir.sections.find(
    (section) => normalizeSectionKey(section.title) === normalizedTitle,
  );
}

function compactText(text?: string) {
  return (text || "").replace(/\s+/g, " ").trim();
}

function hasEllipsis(text?: string) {
  return /(\.\.\.|……|…)/u.test(text || "");
}

function isLikelyShortEvidence(text?: string) {
  const clean = compactText(text);
  if (!clean) {
    return true;
  }
  const hasCJK = /[\u3400-\u9fff]/u.test(clean);
  if (hasCJK) {
    return Array.from(clean).length < 10 || !/[。！？；]/u.test(clean);
  }
  return (
    clean.split(/\s+/u).filter(Boolean).length < 9 || !/[.!?;]/u.test(clean)
  );
}

function expandEvidenceText(
  current: string | undefined,
  fullText: string | undefined,
) {
  const cleanCurrent = compactText(current);
  const cleanFull = compactText(fullText);
  if (!cleanFull) {
    return cleanCurrent;
  }
  if (!cleanCurrent) {
    return cleanFull;
  }
  if (hasEllipsis(cleanCurrent) && !hasEllipsis(cleanFull)) {
    return cleanFull;
  }
  if (
    cleanFull.length > cleanCurrent.length &&
    isLikelyShortEvidence(cleanCurrent)
  ) {
    return cleanFull;
  }
  return cleanCurrent;
}

function buildCategoryNodes(
  ir: PaperIR,
  payload: LLMSummaryPayload,
  source: { zoteroItemID: number; attachmentItemID?: number },
  language: SummaryLanguage,
): MindMapNode[] {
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
      const anchorSectionId =
        resolvedSection?.id || point.sourceSectionId || undefined;
      const anchor = resolveSourceAnchor(ir, {
        zoteroItemID: source.zoteroItemID,
        attachmentItemID: source.attachmentItemID,
        sectionId: anchorSectionId,
        sourceBlockIds: point.sourceBlockIds,
        sourceQuote: point.sourceQuote,
        sourceTextOriginal: point.sourceTextOriginal,
        sourceTextCn: point.sourceTextCn,
      });
      const matchedBlock = getMatchedSourceBlock(ir, anchor);
      const sourceTextOriginal = expandEvidenceText(
        point.sourceTextOriginal || point.sourceQuote,
        point.sourceQuote || matchedBlock?.text,
      );
      const sourceTextCn = expandEvidenceText(
        point.sourceTextCn,
        matchedBlock?.text || sourceTextOriginal,
      );
      return {
        id: `llm-${id}-${pointIndex}`,
        type: "insight",
        title: point.title.trim(),
        shortTitle: buildNodeShortTitle(point.shortTitle || point.title),
        summary: point.summary.trim(),
        highlights: [point.summary.trim()],
        detail: {
          summaryCn: point.summary.trim(),
          sourceTextOriginal,
          sourceTextCn: sourceTextCn || undefined,
          sourceTextZh: sourceTextCn || sourceTextOriginal,
          sourceSection: resolvedSection?.title,
          evidenceType: point.evidenceType,
          confidence: point.confidence,
          figureDebug: figureData.debug,
          figures: figureData.figures,
        },
        children: [],
        anchor,
        meta: { generatedBy: "llm", importance: pointIndex === 0 ? 1 : 2 },
      };
    });

    return {
      id: `category-${id}`,
      type: "section" as const,
      title: titles[id],
      shortTitle: buildNodeShortTitle(titles[id]),
      summary: summarizeMindMapText(
        children.map((child) => child.summary || child.title).join(" "),
        140,
      ),
      highlights: children
        .map((child) => child.summary || child.title)
        .slice(0, 3),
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

export function shouldUseLLMSummary(
  prefs: SummaryPrefsState | null | undefined,
) {
  return Boolean(
    prefs?.apiUrl.trim() && prefs.apiKey.trim() && prefs.model.trim(),
  );
}

export async function buildLLMMindMapTree(
  ir: PaperIR,
  source: { zoteroItemID: number; attachmentItemID?: number },
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
  telemetry?: LLMBuildTelemetry,
): Promise<MindMapTree> {
  if (!shouldUseLLMSummary(prefs)) {
    throw buildConfigError(prefs);
  }

  const metrics = createLLMMetricRecorder(telemetry);
  const prompt = metrics.measureSync("promptBuildMs", () =>
    buildLLMPrompt(ir, metadata, prefs),
  );
  let payload: LLMSummaryPayload;
  let categoryNodes: MindMapNode[];
  let rawContent = "";

  rawContent = await metrics.measureAsync("llmRequestMs", () =>
    requestModelContent(prefs, prompt, true),
  );
  try {
    payload = metrics.measureSync("normalizeMs", () =>
      normalizeLLMSummaryPayload(parseLLMSummaryPayload(rawContent)),
    );
  } catch (error) {
    if (
      error instanceof MindMapPipelineError &&
      (error.code === "LLM_JSON_PARSE_FAILED" ||
        error.code === "LLM_SCHEMA_INVALID" ||
        error.code === "LLM_TREE_INCOMPLETE")
    ) {
      const repairedRaw = await metrics.measureAsync("llmRepairMs", () =>
        requestModelContent(
          prefs,
          buildLLMRepairPrompt(
            rawContent,
            error.detail || error.code,
            ir,
            metadata,
            prefs,
          ),
          true,
          4096,
        ),
      );
      rawContent = repairedRaw;
      payload = metrics.measureSync("normalizeMs", () =>
        normalizeLLMSummaryPayload(parseLLMSummaryPayload(repairedRaw)),
      );
    } else {
      throw error;
    }
  }
  categoryNodes = metrics.measureSync("figureMatchMs", () =>
    buildCategoryNodes(ir, payload, source, prefs.language),
  );
  const highlights = categoryNodes
    .flatMap((node) => node.highlights || [])
    .slice(0, 5);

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
      anchorSchemaVersion: SOURCE_ANCHOR_SCHEMA_VERSION,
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
    if (
      !(error instanceof MindMapPipelineError) ||
      (error.code !== "LLM_SCHEMA_INVALID" &&
        error.code !== "LLM_TREE_INCOMPLETE")
    ) {
      throw error;
    }
    const repairedRaw = await metrics.measureAsync("llmRepairMs", () =>
      requestModelContent(
        prefs,
        buildLLMRepairPrompt(
          rawContent,
          error.detail || "schema invalid",
          ir,
          metadata,
          prefs,
        ),
        true,
      ),
    );
    payload = metrics.measureSync("normalizeMs", () =>
      normalizeLLMSummaryPayload(parseLLMSummaryPayload(repairedRaw)),
    );
    categoryNodes = metrics.measureSync("figureMatchMs", () =>
      buildCategoryNodes(ir, payload, source, prefs.language),
    );
    tree = {
      ...tree,
      source: {
        ...tree.source,
        documentType: payload.documentType,
      },
      root: {
        ...tree.root,
        summary: payload.paperSummary?.trim(),
        highlights: categoryNodes
          .flatMap((node) => node.highlights || [])
          .slice(0, 5),
        children: categoryNodes,
      },
    };
    return validateBuiltTree(tree);
  }
}
