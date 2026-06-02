import { getMinerUAPIKey, isMinerUEnabled } from "../prefs";
import {
  clearMindMapCache,
  readMindMapCache,
  writeMindMapCache,
} from "../mineru/cache";
import { createMinerUClient } from "../mineru/client";
import {
  buildMindMapForItem,
  clearMindMapSessionTree,
} from "../mineru/orchestrator";
import { buildMetadataMindMapTree } from "../zotero/metadata-mindmap";
import { resolveItemPDF } from "../zotero/item-resolver";
import { openMindMapView } from "./mindmap-view";

async function parsePDFWithMinerU(pdfPath: string) {
  if (!isMinerUEnabled()) {
    throw new Error("MinerU parsing is disabled");
  }

  const client = createMinerUClient();
  return client.parsePDF(pdfPath, getMinerUAPIKey());
}

function showMindMapMessage(text: string, type: "default" | "success" | "error") {
  new ztoolkit.ProgressWindow("ZoteroMindMap")
    .createLine({ text, type })
    .show();
}

export async function openMindMapForItem(zoteroItemID: number) {
  try {
    const tree = await buildMindMapForItem(zoteroItemID, {
      resolveItemPDF,
      readCache: readMindMapCache,
      writeCache: writeMindMapCache,
      parsePDFWithMinerU,
    });
    await openMindMapView(tree);
  } catch (error) {
    ztoolkit.log("ZoteroMindMap openMindMapForItem failed", error);
    try {
      const tree = buildMetadataMindMapTree(zoteroItemID);
      await openMindMapView(tree);
      showMindMapMessage("Opened metadata fallback mind map", "default");
    } catch (fallbackError) {
      ztoolkit.log("ZoteroMindMap metadata fallback failed", fallbackError);
      showMindMapMessage(
        error instanceof Error ? error.message : "Failed to open mind map",
        "error",
      );
    }
  }
}

export async function regenerateMindMapForItem(zoteroItemID: number) {
  clearMindMapSessionTree(zoteroItemID);
  await clearMindMapCache(zoteroItemID);
  showMindMapMessage(`Regenerating item ${zoteroItemID}...`, "default");
  await openMindMapForItem(zoteroItemID);
}
