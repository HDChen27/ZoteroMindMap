import { paperIRToMindMapTree } from "../parser/ir-to-mindmap";
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import type { MindMapCacheEntry } from "./cache";
import type { MindMapTree } from "../domain/types";
import type { MinerUParseProgress } from "./client";

const sessionTreeCache = new Map<number, MindMapTree>();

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
  },
): Promise<MindMapTree> {
  const sessionTree = sessionTreeCache.get(zoteroItemID);
  if (sessionTree) {
    deps.onProgress?.({
      stage: "done",
      message: "已复用当前会话中的思维导图",
      progress: 1,
    });
    return sessionTree;
  }

  deps.onProgress?.({
    stage: "read-cache",
    message: "正在读取缓存",
    progress: 0.08,
  });
  const cached = await deps.readCache(zoteroItemID);
  if (cached?.tree) {
    cached.tree.source = {
      ...cached.tree.source,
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
    stage: "resolve-pdf",
    message: "正在定位 PDF 附件",
    progress: 0.16,
  });
  const item = await deps.resolveItemPDF(zoteroItemID);
  deps.onProgress?.({
    stage: "parse-pdf",
    message: cached?.markdownText
      ? "正在使用缓存 Markdown"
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

  if (!cached) {
    await deps.writeCache(item.zoteroItemID, { markdownText: markdown });
  }

  deps.onProgress?.({
    stage: "build-ir",
    message: "正在整理文章结构",
    progress: 0.92,
  });
  const ir = await markdownToPaperIR(markdown, {
    zoteroItemID: item.zoteroItemID,
  });
  deps.onProgress?.({
    stage: "build-tree",
    message: "正在生成思维导图节点",
    progress: 0.96,
  });
  const tree = paperIRToMindMapTree(ir, {
    zoteroItemID: item.zoteroItemID,
    attachmentItemID: item.attachmentItemID,
  });

  tree.source = {
    ...tree.source,
    contentSource,
  };

  deps.onProgress?.({
    stage: "write-cache",
    message: "正在写入缓存",
    progress: 0.99,
  });
  await deps.writeCache(item.zoteroItemID, {
    markdownText: markdown,
    tree,
  });
  sessionTreeCache.set(item.zoteroItemID, tree);
  deps.onProgress?.({
    stage: "done",
    message: "思维导图已准备完成",
    progress: 1,
  });

  return tree;
}
