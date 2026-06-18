import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import {
  MindMapPipelineError,
  type MindMapPipelineErrorCode,
} from "../domain/pipeline-error";
import { validateParsedDocument } from "../mineru/parse-service";
import type { MindMapTree } from "../domain/types";
import type { ParsedDocument } from "../mineru/parsed-document-types";
import { LLM_SUMMARY_PROMPT_VERSION } from "./llm-tree";
import {
  getMindMapLeafEvidenceIssue,
  hasMindMapLeafNodes,
} from "./llm-tree-validation";
import type { MindMapCacheEntry } from "./mindmap-cache";

export interface OpenMindMapDiagnostic {
  stage: "parsed-document" | "mindmap-cache";
  status: "hit" | "miss" | "invalid" | "stale";
  code?: MindMapPipelineErrorCode;
  detail: string;
}

interface OpenMindMapDeps {
  zoteroItemID: number;
  attachmentItemID: number;
  currentModel?: string;
  loadParsedDocument: () => Promise<ParsedDocument | null>;
  loadMindMapCache: () => Promise<MindMapCacheEntry | MindMapTree | null>;
  saveMindMapCache: (tree: MindMapTree) => Promise<void>;
  generateMindMap: (parsedDocument: ParsedDocument) => Promise<MindMapTree>;
  onDiagnostic?: (event: OpenMindMapDiagnostic) => void;
}

function validateMindMapCache(
  cached: MindMapCacheEntry | MindMapTree | null,
  parsedDocument: ParsedDocument,
  currentModel?: string,
) {
  if (!cached) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "miss" as const,
        detail: "mind map cache missing",
      },
    };
  }
  const entry =
    "tree" in cached
      ? cached
      : {
          sourceHash: cached.source.markdownHash,
          promptVersion: cached.source.summaryPromptVersion,
          model: cached.source.summaryModel,
          tree: cached,
        };
  if (!entry.tree) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "invalid" as const,
        code: "CACHE_SCHEMA_INVALID" as const,
        detail: "mind map cache entry has no tree payload",
      },
    };
  }
  if (
    entry.tree.source.summaryMode &&
    entry.tree.source.summaryMode !== "llm"
  ) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "invalid" as const,
        code: "CACHE_SCHEMA_INVALID" as const,
        detail: `summaryMode=${entry.tree.source.summaryMode}`,
      },
    };
  }
  if ((entry.sourceHash || "") !== parsedDocument.sourceHash) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "stale" as const,
        detail: "source hash mismatch",
      },
    };
  }
  if ((entry.promptVersion || "") !== LLM_SUMMARY_PROMPT_VERSION) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "stale" as const,
        detail: "prompt version mismatch",
      },
    };
  }
  if (
    currentModel?.trim() &&
    entry.model?.trim() &&
    entry.model.trim() !== currentModel.trim()
  ) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "stale" as const,
        detail: `model mismatch cached=${entry.model.trim()} current=${currentModel.trim()}`,
      },
    };
  }
  const schemaIssues = validateMindMapTree(entry.tree);
  if (schemaIssues.length) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "invalid" as const,
        code: "CACHE_SCHEMA_INVALID" as const,
        detail: schemaIssues.join("; "),
      },
    };
  }
  if (!hasMindMapLeafNodes(entry.tree)) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "invalid" as const,
        code: "MINDMAP_CACHE_INCOMPLETE" as const,
        detail: "tree has no leaf nodes",
      },
    };
  }
  const evidenceIssue = getMindMapLeafEvidenceIssue(entry.tree);
  if (evidenceIssue) {
    return {
      tree: null,
      diagnostic: {
        stage: "mindmap-cache" as const,
        status: "invalid" as const,
        code: "MINDMAP_CACHE_INCOMPLETE" as const,
        detail: evidenceIssue,
      },
    };
  }
  return {
    tree: entry.tree,
    diagnostic: {
      stage: "mindmap-cache" as const,
      status: "hit" as const,
      detail: "mind map cache reused",
    },
  };
}

export async function openMindMapFromParsedDocument(deps: OpenMindMapDeps) {
  const parsedDocument = await deps.loadParsedDocument();
  if (!parsedDocument) {
    throw new MindMapPipelineError(
      "PARSED_DOCUMENT_NOT_FOUND",
      "该文献尚未完成 MinerU 解析",
      {
        detail: `item=${deps.zoteroItemID} attachment=${deps.attachmentItemID}`,
      },
    );
  }
  try {
    validateParsedDocument(parsedDocument);
  } catch (error) {
    throw new MindMapPipelineError(
      "PARSE_CACHE_INVALID",
      "已缓存的 MinerU 解析结果无效，请重新解析",
      {
        detail:
          error instanceof MindMapPipelineError
            ? error.detail || error.code
            : error instanceof Error
              ? error.message
              : String(error),
      },
    );
  }
  deps.onDiagnostic?.({
    stage: "parsed-document",
    status: "hit",
    detail: "parsed document cache reused",
  });

  const cacheResult = validateMindMapCache(
    await deps.loadMindMapCache(),
    parsedDocument,
    deps.currentModel,
  );
  deps.onDiagnostic?.(cacheResult.diagnostic);
  if (cacheResult.tree) {
    return cacheResult.tree;
  }

  const tree = await deps.generateMindMap(parsedDocument);
  await deps.saveMindMapCache(tree);
  return tree;
}
