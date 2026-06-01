import { paperIRToMindMapTree } from "../parser/ir-to-mindmap";
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import type { MindMapCacheEntry } from "./cache";
import type { MindMapTree } from "../domain/types";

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
  const item = await deps.resolveItemPDF(zoteroItemID);
  const cached = await deps.readCache(item.zoteroItemID);
  if (cached?.tree) {
    return cached.tree;
  }

  const markdown =
    cached?.markdownText ??
    (await deps.parsePDFWithMinerU(item.pdfPath)).markdownText;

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

  await deps.writeCache(item.zoteroItemID, {
    markdownText: markdown,
    tree,
  });

  return tree;
}
