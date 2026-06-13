import type { MindMapTree, PaperIR } from "../domain/types";
import { MindMapPipelineError } from "../domain/pipeline-error";
import type { SummaryPrefsState } from "../prefs";
import type { LLMBuildTelemetry } from "./llm-observability";
import { buildLLMMindMapTree, shouldUseLLMSummary } from "./llm-tree";
import type { ParsedDocument } from "../mineru/parsed-document-types";
import type { PaperMetadata } from "../zotero/paper-metadata";

function buildPaperIR(parsedDocument: ParsedDocument): PaperIR {
  return {
    frontmatter: parsedDocument.frontmatter,
    sections: parsedDocument.sections,
    blocks: parsedDocument.blocks,
  };
}

function buildFallbackMetadata(parsedDocument: ParsedDocument): PaperMetadata {
  return {
    title: parsedDocument.frontmatter.title,
    authors: parsedDocument.frontmatter.authors,
    keywords: parsedDocument.frontmatter.keywords,
    tags: [],
    abstractNote: parsedDocument.frontmatter.abstract,
  };
}

export async function generateMindMapFromParsedDocument(
  parsedDocument: ParsedDocument,
  prefs: SummaryPrefsState,
  metadata?: PaperMetadata | null,
  telemetry?: LLMBuildTelemetry,
): Promise<MindMapTree> {
  if (!shouldUseLLMSummary(prefs)) {
    throw new MindMapPipelineError(
      "LLM_CONFIG_MISSING",
      "LLM 生成失败，请检查模型配置或网络连接",
      { detail: "当前未找到可用的 API URL / API Key / Model 配置" },
    );
  }

  const tree = await buildLLMMindMapTree(
    buildPaperIR(parsedDocument),
    {
      zoteroItemID: parsedDocument.itemId,
      attachmentItemID: parsedDocument.attachmentItemId,
    },
    metadata || buildFallbackMetadata(parsedDocument),
    prefs,
    telemetry,
  );

  tree.source = {
    ...tree.source,
    markdownHash: parsedDocument.sourceHash,
    mineruTaskId: parsedDocument.taskId,
    pdfFileName: parsedDocument.pdfFileName,
    contentSource: "mineru-markdown",
  };

  return tree;
}
