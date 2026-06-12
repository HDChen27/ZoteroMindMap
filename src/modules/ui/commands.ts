import {
  isMindMapDebugLoggingEnabled,
  getSummaryPrefs,
} from "../prefs";
import {
  clearMindMapCacheEntry,
  loadMindMapCache,
  saveMindMapCache,
} from "../summary/mindmap-cache";
import { loadParsedDocumentCache } from "../mineru/parsed-document-cache";
import { openMindMapFromParsedDocument } from "../summary/open-mindmap-service";
import { generateMindMapFromParsedDocument } from "../summary/generate-mindmap-service";
import type { MindMapTree } from "../domain/types";
import {
  formatMindMapPipelineError,
  getMindMapPipelineUserMessage,
} from "../domain/pipeline-error";
import { resolveItemPDF } from "../zotero/item-resolver";
import { LLM_SUMMARY_PROMPT_VERSION } from "../summary/llm-tree";
import { getPaperMetadata } from "../zotero/paper-metadata";
import { createMindMapWindowController } from "./mindmap-view";

function showMindMapMessage(text: string, type: "default" | "success" | "error") {
  new ztoolkit.ProgressWindow("ZoteroMindMap")
    .createLine({ text, type })
    .show();
}

const openTaskMap = new Map<string, Promise<MindMapTree>>();
type MindMapStage =
  | "read-cache"
  | "resolve-pdf"
  | "parse-pdf"
  | "build-ir"
  | "build-tree"
  | "write-cache"
  | "done";

function stageLabel(stage: MindMapStage) {
  const labels: Record<MindMapStage, string> = {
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

function getOpenTaskKey(zoteroItemID: number, attachmentItemID: number) {
  return `${zoteroItemID}-${attachmentItemID}`;
}

function getProviderLabel(apiUrl: string) {
  try {
    const host = new URL(apiUrl).hostname.trim().toLowerCase();
    return host || apiUrl.trim();
  } catch {
    return apiUrl.trim();
  }
}

function buildMindMapCacheEntry(
  tree: MindMapTree,
  sourceHash: string,
) {
  const prefs = getSummaryPrefs();
  return {
    schemaVersion: "mindmap-cache-v1" as const,
    itemId: tree.source.zoteroItemID,
    attachmentItemId: tree.source.attachmentItemID || 0,
    sourceHash,
    promptVersion: LLM_SUMMARY_PROMPT_VERSION,
    model: prefs.model.trim() || tree.source.summaryModel,
    provider: getProviderLabel(prefs.apiUrl),
    generatedAt: new Date().toISOString(),
    tree,
  };
}

async function openMindMapWithCache(
  zoteroItemID: number,
  attachmentItemID: number,
  controller: ReturnType<typeof createMindMapWindowController>,
) {
  const taskKey = getOpenTaskKey(zoteroItemID, attachmentItemID);
  const inFlight = openTaskMap.get(taskKey);
  if (inFlight) {
    controller.log(`复用进行中的任务：${taskKey}`);
    return inFlight;
  }

  const task = (async () => {
    controller.log(`收到打开请求：item ${zoteroItemID}`);
    controller.showLoading({
      stage: "读取缓存",
      message: "正在读取缓存",
      progress: 0.08,
    });
    const parsedDocument = await loadParsedDocumentCache({
      zoteroItemID,
      attachmentItemID,
    });
    controller.log("读取缓存：正在读取附件缓存");
    if (!parsedDocument) {
      controller.log("解析 PDF：未找到 MinerU 解析缓存");
    } else {
      controller.log("解析 PDF：正在使用附件缓存 Markdown");
      controller.showLoading({
        stage: stageLabel("parse-pdf"),
        message: "正在使用附件缓存 Markdown",
        progress: 0.3,
      });
      controller.log("整理结构：正在整理文章结构");
      controller.showLoading({
        stage: stageLabel("build-ir"),
        message: "正在整理文章结构",
        progress: 0.48,
      });
    }

    return openMindMapFromParsedDocument({
      zoteroItemID,
      attachmentItemID,
      loadParsedDocument: async () => parsedDocument,
      loadMindMapCache: async () =>
        loadMindMapCache({
          zoteroItemID,
          attachmentItemID,
        }),
      saveMindMapCache: async (tree) =>
        saveMindMapCache(buildMindMapCacheEntry(tree, parsedDocument?.sourceHash || "")),
      generateMindMap: async (document) => {
        controller.log("生成导图：正在生成思维导图节点");
        controller.showLoading({
          stage: "生成导图",
          message: "正在生成思维导图节点",
          progress: 0.72,
        });
        const tree = await generateMindMapFromParsedDocument(
          document,
          getSummaryPrefs(),
          getPaperMetadata(document.itemId),
        );
        controller.log("写入缓存：正在写入思维导图缓存");
        controller.showLoading({
          stage: stageLabel("write-cache"),
          message: "正在写入思维导图缓存",
          progress: 0.9,
        });
        return tree;
      },
    });
  })().finally(() => {
    openTaskMap.delete(taskKey);
  });

  openTaskMap.set(taskKey, task);
  return task;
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
    controller.log("定位 PDF：正在定位 PDF 附件");
    controller.showLoading({
      stage: "定位 PDF",
      message: "正在定位 PDF 附件",
      progress: 0.16,
    });
    const attachment = await resolveItemPDF(zoteroItemID);
    const tree = await openMindMapWithCache(
      attachment.zoteroItemID,
      attachment.attachmentItemID,
      controller,
    );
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
  const attachment = await resolveItemPDF(zoteroItemID);
  await clearMindMapCacheEntry({
    zoteroItemID: attachment.zoteroItemID,
    attachmentItemID: attachment.attachmentItemID,
  });
  showMindMapMessage(`Regenerating item ${attachment.zoteroItemID}...`, "default");
  await openMindMapForItem(zoteroItemID);
}
