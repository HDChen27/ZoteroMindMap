import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import { MindMapPipelineError } from "../domain/pipeline-error";
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import { getSummaryPrefs, type SummaryPrefsState } from "../prefs";
import {
  shouldUseLLMSummary,
  buildLLMMindMapTree,
  LLM_SUMMARY_PROMPT_VERSION,
} from "../summary/llm-tree";
import type { MindMapCacheEntry } from "./cache";
import type { MindMapTree } from "../domain/types";
import type { MinerUParseProgress } from "./client";
import {
  isPdfAttachmentLike,
  type ResolvedPDFAttachment,
} from "../zotero/item-resolver";
import { getPaperMetadata } from "../zotero/paper-metadata";

const sessionTreeCache = new Map<number, MindMapTree>();
function getRuntimeSummaryPrefs(readPrefs?: () => SummaryPrefsState | null) {
  if (readPrefs) return readPrefs();
  return typeof Zotero === "undefined" ? null : getSummaryPrefs();
}

export interface MindMapBuildProgress {
  stage:
    | "read-cache"
    | "resolve-pdf"
    | "parse-pdf"
    | "build-ir"
    | "build-tree"
    | "write-cache"
    | "done";
  message: string;
  progress: number;
}

export function clearMindMapSessionTree(itemID?: number) {
  if (itemID == null) {
    sessionTreeCache.clear();
    return;
  }
  sessionTreeCache.delete(itemID);
}

function getRequestedSummaryLanguage(
  readPrefs?: () => SummaryPrefsState | null,
) {
  return getRuntimeSummaryPrefs(readPrefs)?.language || "zh-CN";
}

function getRequestedSelectionContext(itemID: number) {
  if (typeof Zotero === "undefined") {
    return {
      zoteroItemID: itemID,
      attachmentItemID: undefined as number | undefined,
    };
  }
  const item = Zotero.Items.get(itemID);
  if (!item || !isPdfAttachmentLike(item)) {
    return {
      zoteroItemID: itemID,
      attachmentItemID: undefined as number | undefined,
    };
  }
  const parentID = Number(item.parentID);
  if (!Number.isFinite(parentID) || parentID <= 0) {
    return {
      zoteroItemID: itemID,
      attachmentItemID: undefined as number | undefined,
    };
  }
  return {
    zoteroItemID: parentID,
    attachmentItemID: itemID,
  };
}

function matchesSelectionContext(
  tree: MindMapTree,
  context: { zoteroItemID: number; attachmentItemID?: number },
) {
  if (tree.source.zoteroItemID !== context.zoteroItemID) {
    return false;
  }
  if (context.attachmentItemID == null) {
    return true;
  }
  return tree.source.attachmentItemID === context.attachmentItemID;
}

function isSemanticSummaryTree(tree: MindMapTree) {
  return (
    tree.root.meta?.generatedBy === "llm" || tree.source.summaryMode === "llm"
  );
}

function buildFallbackPaperMeta(tree: MindMapTree) {
  return {
    title: tree.root.title,
    authors: [],
    keywords: tree.root.keywords || [],
    tags: tree.source.paperMeta?.tags || [],
    year: undefined as string | undefined,
    publicationTitle: undefined as string | undefined,
    abstractNote: tree.root.summary,
  };
}

function needsSemanticRefresh(
  tree: MindMapTree,
  readPrefs?: () => SummaryPrefsState | null,
) {
  const requestedLanguage = getRequestedSummaryLanguage(readPrefs);
  const summary = tree.root.summary || "";
  const keywords = tree.source.paperMeta?.keywords || [];
  const tags = tree.source.paperMeta?.tags || [];
  const generatedBy = tree.root.meta?.generatedBy;
  const cachedMode =
    tree.source.summaryMode || (generatedBy === "llm" ? "llm" : "rule");

  const hasLegacyMetadataSummary =
    /(^|[\s·])Journal:|(^|[\s·])Year:|(^|[\s·])Keywords:/u.test(summary);
  const keywordsMirrorTags =
    keywords.length > 0 &&
    keywords.length === tags.length &&
    keywords.every((keyword, index) => keyword === tags[index]);
  const missingDocumentType = !tree.source.documentType;
  const languageChanged = tree.source.summaryLanguage !== requestedLanguage;
  const llmPromptChanged =
    tree.source.summaryPromptVersion !== LLM_SUMMARY_PROMPT_VERSION;

  return (
    missingDocumentType ||
    hasLegacyMetadataSummary ||
    keywordsMirrorTags ||
    cachedMode !== "llm" ||
    languageChanged ||
    llmPromptChanged
  );
}

function hasRelativeFigureRefs(markdownText: string) {
  return /\]\((images\/[^)]+)\)/iu.test(markdownText);
}

function getTreeSchemaIssues(tree: MindMapTree) {
  return validateMindMapTree(tree);
}

function getCacheInvalidReason(cached: MindMapCacheEntry) {
  if (!cached.tree) {
    return null;
  }
  const issues = getTreeSchemaIssues(cached.tree);
  if (issues.length) {
    return `CACHE_SCHEMA_INVALID: ${issues.join("；")}`;
  }
  if (hasRelativeFigureRefs(cached.markdownText)) {
    return "FIGURE_DATA_MISSING: 缓存中的 Markdown 仍引用相对图片路径，需刷新 MinerU 结果";
  }
  return null;
}

function shouldRefreshCachedEntry(
  cached: MindMapCacheEntry | null,
  readPrefs?: () => SummaryPrefsState | null,
) {
  if (!cached?.tree) {
    return true;
  }
  if (!isSemanticSummaryTree(cached.tree)) {
    return true;
  }
  if (needsSemanticRefresh(cached.tree, readPrefs)) {
    return true;
  }
  return Boolean(getCacheInvalidReason(cached));
}

function rethrowBuildError(error: unknown): never {
  if (error instanceof MindMapPipelineError) {
    throw error;
  }
  throw new MindMapPipelineError(
    "LLM_REQUEST_FAILED",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: error instanceof Error ? error.message : "unknown error",
      retryable: true,
    },
  );
}

function mergePaperMeta(
  tree: MindMapTree,
  fallback: ReturnType<typeof buildFallbackPaperMeta>,
) {
  const zoteroMeta =
    typeof Zotero === "undefined"
      ? null
      : getPaperMetadata(tree.source.zoteroItemID);
  if (!zoteroMeta) {
    return tree.source.paperMeta || fallback;
  }

  return {
    ...fallback,
    ...tree.source.paperMeta,
    ...zoteroMeta,
    title: zoteroMeta.title || tree.source.paperMeta?.title || fallback.title,
    authors: zoteroMeta.authors.length
      ? zoteroMeta.authors
      : tree.source.paperMeta?.authors?.length
        ? tree.source.paperMeta.authors
        : fallback.authors,
    keywords: zoteroMeta.keywords.length
      ? zoteroMeta.keywords
      : tree.source.paperMeta?.keywords?.length
        ? tree.source.paperMeta.keywords
        : fallback.keywords,
    tags: zoteroMeta.tags.length
      ? zoteroMeta.tags
      : tree.source.paperMeta?.tags?.length
        ? tree.source.paperMeta.tags
        : fallback.tags,
    publicationTitle:
      zoteroMeta.publicationTitle ||
      tree.source.paperMeta?.publicationTitle ||
      fallback.publicationTitle,
    year: zoteroMeta.year || tree.source.paperMeta?.year || fallback.year,
    abstractNote:
      zoteroMeta.abstractNote ||
      tree.source.paperMeta?.abstractNote ||
      fallback.abstractNote,
  };
}

async function buildTreeFromMarkdown(
  item: { zoteroItemID: number; attachmentItemID?: number },
  markdown: string,
  contentSource: NonNullable<MindMapTree["source"]["contentSource"]>,
  onProgress?: (event: MindMapBuildProgress) => void,
  readSummaryPrefs?: () => SummaryPrefsState | null,
) {
  onProgress?.({
    stage: "build-ir",
    message: "正在整理文章结构",
    progress: 0.92,
  });
  const ir = await markdownToPaperIR(markdown, {
    zoteroItemID: item.zoteroItemID,
  });
  onProgress?.({
    stage: "build-tree",
    message: "正在生成思维导图节点",
    progress: 0.96,
  });
  const fallbackMetadata = {
    title: ir.frontmatter.title,
    authors: ir.frontmatter.authors,
    year: undefined as string | undefined,
    keywords: ir.frontmatter.keywords,
    tags: [],
    abstractNote: ir.frontmatter.abstract,
  };
  const zoteroMetadata =
    typeof Zotero === "undefined" ? null : getPaperMetadata(item.zoteroItemID);
  const metadata = zoteroMetadata
    ? {
        ...fallbackMetadata,
        ...zoteroMetadata,
        title: zoteroMetadata.title || fallbackMetadata.title,
        authors: zoteroMetadata.authors.length
          ? zoteroMetadata.authors
          : fallbackMetadata.authors,
        keywords: zoteroMetadata.keywords.length
          ? zoteroMetadata.keywords
          : fallbackMetadata.keywords,
        tags: zoteroMetadata.tags.length
          ? zoteroMetadata.tags
          : fallbackMetadata.tags,
        abstractNote:
          zoteroMetadata.abstractNote || fallbackMetadata.abstractNote,
      }
    : fallbackMetadata;
  const summaryPrefs = getRuntimeSummaryPrefs(readSummaryPrefs);
  const source = {
    zoteroItemID: item.zoteroItemID,
    attachmentItemID: item.attachmentItemID,
  };
  if (!summaryPrefs || !shouldUseLLMSummary(summaryPrefs)) {
    throw new MindMapPipelineError(
      "LLM_CONFIG_MISSING",
      "LLM 生成失败，请检查模型配置或网络连接",
      {
        detail: "当前未找到可用的 API URL / API Key / Model 配置",
      },
    );
  }
  try {
    const tree = await buildLLMMindMapTree(ir, source, metadata, summaryPrefs);
    tree.source = {
      ...tree.source,
      contentSource,
    };
    return tree;
  } catch (error) {
    rethrowBuildError(error);
  }
}

export async function buildMindMapForResolvedAttachment(
  item: ResolvedPDFAttachment,
  deps: {
    readAttachmentCache: (key: {
      zoteroItemID: number;
      attachmentItemID: number;
    }) => Promise<MindMapCacheEntry | null>;
    writeAttachmentCache: (
      key: { zoteroItemID: number; attachmentItemID: number },
      entry: MindMapCacheEntry,
    ) => Promise<void>;
    writeItemCache?: (
      itemID: number,
      entry: MindMapCacheEntry,
    ) => Promise<void>;
    parsePDFWithMinerU: (
      pdfPath: string,
      onProgress?: (event: MinerUParseProgress) => void,
    ) => Promise<{ markdownText: string }>;
    onProgress?: (event: MindMapBuildProgress) => void;
    getSummaryPrefs?: () => SummaryPrefsState | null;
  },
  options: {
    mirrorToItemCache?: boolean;
  } = {},
): Promise<MindMapTree> {
  const cacheKey = {
    zoteroItemID: item.zoteroItemID,
    attachmentItemID: item.attachmentItemID,
  };

  deps.onProgress?.({
    stage: "read-cache",
    message: "正在读取附件缓存",
    progress: 0.08,
  });
  const cached = await deps.readAttachmentCache(cacheKey);
  if (cached?.tree) {
    const cacheInvalidReason = getCacheInvalidReason(cached);
    if (
      !cacheInvalidReason &&
      !shouldRefreshCachedEntry(cached, deps.getSummaryPrefs)
    ) {
      const fallbackMeta = buildFallbackPaperMeta(cached.tree);
      cached.tree.source = {
        ...cached.tree.source,
        paperMeta: mergePaperMeta(cached.tree, fallbackMeta),
        contentSource: cached.tree.source.contentSource || "cached-tree",
      };
      deps.onProgress?.({
        stage: "done",
        message: "已直接读取附件缓存中的思维导图",
        progress: 1,
      });
      return cached.tree;
    }

    deps.onProgress?.({
      stage: "build-ir",
      message:
        cacheInvalidReason ||
        (isSemanticSummaryTree(cached.tree)
          ? "检测到旧版语义缓存，正在刷新关键词和摘要布局"
          : "检测到旧版缓存，正在重建结构化摘要"),
      progress: 0.7,
    });
    if (hasRelativeFigureRefs(cached.markdownText)) {
      deps.onProgress?.({
        stage: "parse-pdf",
        message:
          "FIGURE_DATA_MISSING: 检测到旧版图片路径缓存，正在刷新 MinerU 结果",
        progress: 0.76,
      });
      const refreshed = await deps.parsePDFWithMinerU(item.pdfPath, (event) => {
        deps.onProgress?.({
          stage: "parse-pdf",
          message: event.message,
          progress: event.progress,
        });
      });
      await deps.writeAttachmentCache(cacheKey, {
        markdownText: refreshed.markdownText,
      });
      const rebuilt = await buildTreeFromMarkdown(
        item,
        refreshed.markdownText,
        "mineru-markdown",
        deps.onProgress,
        deps.getSummaryPrefs,
      );
      await deps.writeAttachmentCache(cacheKey, {
        markdownText: refreshed.markdownText,
        tree: rebuilt,
      });
      deps.onProgress?.({
        stage: "done",
        message: "已刷新包含真实图像资源的 MinerU 缓存",
        progress: 1,
      });
      return rebuilt;
    }
    const rebuilt = await buildTreeFromMarkdown(
      item,
      cached.markdownText,
      "cached-markdown",
      deps.onProgress,
      deps.getSummaryPrefs,
    );
    const nextEntry = {
      ...cached,
      tree: rebuilt,
    };
    await deps.writeAttachmentCache(cacheKey, nextEntry);
    deps.onProgress?.({
      stage: "done",
      message: "旧版缓存已重建为结构化摘要",
      progress: 1,
    });
    return rebuilt;
  }

  deps.onProgress?.({
    stage: "parse-pdf",
    message: cached?.markdownText
      ? "正在使用附件缓存 Markdown"
      : "正在请求 MinerU 解析 PDF",
    progress: cached?.markdownText ? 0.5 : 0.22,
  });
  const markdown =
    cached?.markdownText ??
    (
      await deps.parsePDFWithMinerU(item.pdfPath, (event) => {
        deps.onProgress?.({
          stage: "parse-pdf",
          message: event.message,
          progress: event.progress,
        });
      })
    ).markdownText;
  const contentSource = cached?.markdownText
    ? "cached-markdown"
    : "mineru-markdown";
  if (!cached?.markdownText) {
    await deps.writeAttachmentCache(cacheKey, {
      markdownText: markdown,
    });
    if (options.mirrorToItemCache && deps.writeItemCache) {
      await deps.writeItemCache(item.zoteroItemID, {
        markdownText: markdown,
      });
    }
  }
  const tree = await buildTreeFromMarkdown(
    item,
    markdown,
    contentSource,
    deps.onProgress,
    deps.getSummaryPrefs,
  );

  deps.onProgress?.({
    stage: "write-cache",
    message: "正在写入缓存",
    progress: 0.99,
  });
  const entry = {
    markdownText: markdown,
    tree,
  };
  await deps.writeAttachmentCache(cacheKey, entry);
  if (options.mirrorToItemCache && deps.writeItemCache) {
    await deps.writeItemCache(item.zoteroItemID, entry);
  }
  deps.onProgress?.({
    stage: "done",
    message: "思维导图已准备完成",
    progress: 1,
  });

  return tree;
}

export async function buildMindMapForItem(
  zoteroItemID: number,
  deps: {
    resolveItemPDF: (itemID: number) => Promise<{
      zoteroItemID: number;
      attachmentItemID: number;
      pdfPath: string;
    }>;
    readCache: (itemID: number) => Promise<MindMapCacheEntry | null>;
    writeCache: (itemID: number, entry: MindMapCacheEntry) => Promise<void>;
    parsePDFWithMinerU: (
      pdfPath: string,
      onProgress?: (event: MinerUParseProgress) => void,
    ) => Promise<{ markdownText: string }>;
    onProgress?: (event: MindMapBuildProgress) => void;
    getSummaryPrefs?: () => SummaryPrefsState | null;
  },
): Promise<MindMapTree> {
  const selectionContext = getRequestedSelectionContext(zoteroItemID);
  const sessionTree = sessionTreeCache.get(zoteroItemID);
  if (
    sessionTree &&
    matchesSelectionContext(sessionTree, selectionContext) &&
    isSemanticSummaryTree(sessionTree) &&
    !needsSemanticRefresh(sessionTree, deps.getSummaryPrefs) &&
    !getTreeSchemaIssues(sessionTree).length
  ) {
    deps.onProgress?.({
      stage: "done",
      message: "已复用当前会话中的思维导图",
      progress: 1,
    });
    return sessionTree;
  }
  if (sessionTree) {
    sessionTreeCache.delete(zoteroItemID);
  }

  deps.onProgress?.({
    stage: "read-cache",
    message: "正在读取缓存",
    progress: 0.08,
  });
  const cached = await deps.readCache(zoteroItemID);
  if (cached?.tree) {
    const cacheInvalidReason = getCacheInvalidReason(cached);
    if (
      !cacheInvalidReason &&
      matchesSelectionContext(cached.tree, selectionContext) &&
      !shouldRefreshCachedEntry(cached, deps.getSummaryPrefs)
    ) {
      const fallbackMeta = buildFallbackPaperMeta(cached.tree);
      cached.tree.source = {
        ...cached.tree.source,
        paperMeta: mergePaperMeta(cached.tree, fallbackMeta),
        contentSource: cached.tree.source.contentSource || "cached-tree",
      };
      sessionTreeCache.set(zoteroItemID, cached.tree);
      deps.onProgress?.({
        stage: "done",
        message: "已直接读取缓存中的思维导图",
        progress: 1,
      });
      return cached.tree;
    }

    deps.onProgress?.({
      stage: "build-ir",
      message:
        cacheInvalidReason ||
        (isSemanticSummaryTree(cached.tree)
          ? "检测到旧版语义缓存，正在刷新关键词和摘要布局"
          : "检测到旧版缓存，正在重建结构化摘要"),
      progress: 0.72,
    });
    if (hasRelativeFigureRefs(cached.markdownText)) {
      deps.onProgress?.({
        stage: "resolve-pdf",
        message:
          "FIGURE_DATA_MISSING: 旧缓存仅有相对图片路径，正在重新定位 PDF 附件",
        progress: 0.16,
      });
    } else {
      const rebuilt = await buildTreeFromMarkdown(
        selectionContext.attachmentItemID != null
          ? selectionContext
          : {
              zoteroItemID,
              attachmentItemID: cached.tree.source.attachmentItemID,
            },
        cached.markdownText,
        "cached-markdown",
        deps.onProgress,
        deps.getSummaryPrefs,
      );
      await deps.writeCache(zoteroItemID, {
        ...cached,
        tree: rebuilt,
      });
      sessionTreeCache.set(zoteroItemID, rebuilt);
      deps.onProgress?.({
        stage: "done",
        message: "旧版缓存已重建为结构化摘要",
        progress: 1,
      });
      return rebuilt;
    }
  }

  deps.onProgress?.({
    stage: "resolve-pdf",
    message: "正在定位 PDF 附件",
    progress: 0.16,
  });
  const item = await deps.resolveItemPDF(zoteroItemID);
  const tree = await buildMindMapForResolvedAttachment(
    {
      ...item,
      attachmentTitle: "",
    },
    {
      readAttachmentCache: async () => cached,
      writeAttachmentCache: async (_key, entry) => {
        await deps.writeCache(item.zoteroItemID, entry);
      },
      parsePDFWithMinerU: deps.parsePDFWithMinerU,
      onProgress: deps.onProgress,
      getSummaryPrefs: deps.getSummaryPrefs,
    },
  );
  sessionTreeCache.set(item.zoteroItemID, tree);

  return tree;
}
