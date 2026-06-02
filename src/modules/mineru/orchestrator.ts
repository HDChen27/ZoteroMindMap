import { paperIRToMindMapTree } from "../parser/ir-to-mindmap";
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import type { MindMapCacheEntry } from "./cache";
import type { MindMapTree } from "../domain/types";

const sessionTreeCache = new Map<number, MindMapTree>();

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
    parsePDFWithMinerU: (pdfPath: string) => Promise<{ markdownText: string }>;
  },
): Promise<MindMapTree> {
  const sessionTree = sessionTreeCache.get(zoteroItemID);
  if (sessionTree) {
    return sessionTree;
  }

  const cached = await deps.readCache(zoteroItemID);
  if (cached?.tree) {
    cached.tree.source = {
      ...cached.tree.source,
      contentSource: cached.tree.source.contentSource || "cached-tree",
    };
    sessionTreeCache.set(zoteroItemID, cached.tree);
    return cached.tree;
  }

  const item = await deps.resolveItemPDF(zoteroItemID);
  const markdown =
    cached?.markdownText ??
    (await deps.parsePDFWithMinerU(item.pdfPath)).markdownText;
  const contentSource = cached?.markdownText
    ? "cached-markdown"
    : "mineru-markdown";

  if (!cached) {
    await deps.writeCache(item.zoteroItemID, { markdownText: markdown });
  }

  const ir = await markdownToPaperIR(markdown, {
    zoteroItemID: item.zoteroItemID,
  });
  const tree = paperIRToMindMapTree(ir, {
    zoteroItemID: item.zoteroItemID,
    attachmentItemID: item.attachmentItemID,
  });

  tree.source = {
    ...tree.source,
    contentSource,
  };

  await deps.writeCache(item.zoteroItemID, {
    markdownText: markdown,
    tree,
  });
  sessionTreeCache.set(item.zoteroItemID, tree);

  return tree;
}
