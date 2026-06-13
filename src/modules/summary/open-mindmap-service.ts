import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import { MindMapPipelineError } from "../domain/pipeline-error";
import type { MindMapTree } from "../domain/types";
import type { ParsedDocument } from "../mineru/parsed-document-types";
import { LLM_SUMMARY_PROMPT_VERSION } from "./llm-tree";
import { hasMindMapLeafNodes } from "./llm-tree-validation";
import type { MindMapCacheEntry } from "./mindmap-cache";

interface OpenMindMapDeps {
  zoteroItemID: number;
  attachmentItemID: number;
  loadParsedDocument: () => Promise<ParsedDocument | null>;
  loadMindMapCache: () => Promise<MindMapCacheEntry | MindMapTree | null>;
  saveMindMapCache: (tree: MindMapTree) => Promise<void>;
  generateMindMap: (parsedDocument: ParsedDocument) => Promise<MindMapTree>;
}

function validateMindMapCache(
  cached: MindMapCacheEntry | MindMapTree | null,
  parsedDocument: ParsedDocument,
) {
  if (!cached) {
    return null;
  }
  const entry = "tree" in cached
    ? cached
    : {
        sourceHash: cached.source.markdownHash,
        promptVersion: cached.source.summaryPromptVersion,
        tree: cached,
      };
  if (!entry.tree) {
    return null;
  }
  if ((entry.sourceHash || "") !== parsedDocument.sourceHash) {
    return null;
  }
  if ((entry.promptVersion || "") !== LLM_SUMMARY_PROMPT_VERSION) {
    return null;
  }
  if (validateMindMapTree(entry.tree).length) {
    return null;
  }
  if (!hasMindMapLeafNodes(entry.tree)) {
    return null;
  }
  return entry.tree;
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

  const cached = validateMindMapCache(
    await deps.loadMindMapCache(),
    parsedDocument,
  );
  if (cached) {
    return cached;
  }

  const tree = await deps.generateMindMap(parsedDocument);
  await deps.saveMindMapCache(tree);
  return tree;
}
