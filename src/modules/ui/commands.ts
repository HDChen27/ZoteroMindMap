import {
  getMinerUAPIKey,
  isMindMapDebugLoggingEnabled,
  isMinerUEnabled,
} from "../prefs";
import {
  clearMindMapCache,
  readMindMapCache,
  writeMindMapCache,
} from "../mineru/cache";
import { createMinerUClient } from "../mineru/client";
import {
  buildMindMapForItem,
  clearMindMapSessionTree,
  type MindMapBuildProgress,
} from "../mineru/orchestrator";
import {
  formatMindMapPipelineError,
  getMindMapPipelineUserMessage,
} from "../domain/pipeline-error";
import { resolveItemPDF } from "../zotero/item-resolver";
import { createMindMapWindowController } from "./mindmap-view";

async function parsePDFWithMinerU(
  pdfPath: string,
  onProgress?: Parameters<ReturnType<typeof createMinerUClient>["parsePDF"]>[2],
) {
  if (!isMinerUEnabled()) {
    throw new Error("MinerU parsing is disabled");
  }

  const client = createMinerUClient();
  return client.parsePDF(pdfPath, getMinerUAPIKey(), onProgress);
}

function showMindMapMessage(text: string, type: "default" | "success" | "error") {
  new ztoolkit.ProgressWindow("ZoteroMindMap")
    .createLine({ text, type })
    .show();
}

function stageLabel(stage: MindMapBuildProgress["stage"]) {
  const labels: Record<MindMapBuildProgress["stage"], string> = {
    "read-cache": "读取缓存",
    "resolve-pdf": "定位 PDF",
    "parse-pdf": "解析 PDF",
    "build-ir": "整理结构",
    "build-tree": "生成导图",
    "write-cache": "写入缓存",
    done: "完成",
  };
  return labels[stage];
}

export async function openMindMapForItem(zoteroItemID: number) {
  const item = Zotero.Items.get(zoteroItemID);
  const title = item?.getDisplayTitle?.() || `Item ${zoteroItemID}`;
  const controller = createMindMapWindowController({
    title,
    showDebug: isMindMapDebugLoggingEnabled(),
  });

  controller.log(`收到打开请求：item ${zoteroItemID}`);
  controller.showLoading({
    stage: "初始化",
    message: "正在准备思维导图",
    progress: 0.03,
  });

  try {
    const tree = await buildMindMapForItem(zoteroItemID, {
      resolveItemPDF,
      readCache: readMindMapCache,
      writeCache: writeMindMapCache,
      parsePDFWithMinerU,
      onProgress: (event) => {
        controller.log(`${stageLabel(event.stage)}：${event.message}`);
        controller.showLoading({
          stage: stageLabel(event.stage),
          message: event.message,
          progress: event.progress,
        });
      },
    });
    controller.log(
      `思维导图已就绪，来源：${tree.source.contentSource || "unknown"}`,
    );
    controller.showTree(tree);
  } catch (error) {
    ztoolkit.log("ZoteroMindMap openMindMapForItem failed", error);
    controller.log(
      `主链路失败：${formatMindMapPipelineError(error)}`,
    );
    const message = getMindMapPipelineUserMessage(error);
    controller.showError(message);
    showMindMapMessage(message, "error");
  }
}

export async function regenerateMindMapForItem(zoteroItemID: number) {
  clearMindMapSessionTree(zoteroItemID);
  await clearMindMapCache(zoteroItemID);
  showMindMapMessage(`Regenerating item ${zoteroItemID}...`, "default");
  await openMindMapForItem(zoteroItemID);
}
