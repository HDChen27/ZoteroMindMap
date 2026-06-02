import { getMinerUAPIKey, isMinerUEnabled } from "../prefs";
import { clearAllMindMapCache, repairAllMindMapCache } from "../mineru/cache-admin";
import { getMindMapCachePath, readMindMapCache, writeMindMapCache } from "../mineru/cache";
import { createMinerUClient } from "../mineru/client";
import { buildMindMapForResolvedAttachment } from "../mineru/orchestrator";
import { appendManagerLog, formatManagerLogs } from "./mineru-debug-log";
import {
  createManagerContextMenu,
  getManagerContextTarget,
} from "./mineru-manager-context-menu";
import { listManagerRows } from "./mineru-manager-data";
import {
  getGroupParseTarget,
  groupManagerRows,
  getVisibleRows,
  type ManagerFilters,
  type ManagerRow,
} from "./mineru-manager-model";
import {
  getManagerElements,
  renderManagerList,
  renderManagerSidebar,
  renderManagerDebugLog,
  setManagerButtonsDisabled,
  setManagerProgress,
  setManagerStatus,
  type ManagerViewState,
} from "./mineru-manager-render";

interface ManagerState extends ManagerViewState {
  running: boolean;
  done: number;
  total: number;
  debugLogs: string[];
}

const stateMap = new WeakMap<Window, ManagerState>();
const menuMap = new WeakMap<Window, ReturnType<typeof createManagerContextMenu>>();

function getState(window: Window): ManagerState {
  let state = stateMap.get(window);
  if (!state) {
    state = {
      rows: [],
      filters: {} as ManagerFilters,
      tagQuery: "",
      expandedItemIDs: new Set<number>(),
      running: false,
      done: 0,
      total: 0,
      debugLogs: [],
    };
    stateMap.set(window, state);
  }
  return state;
}

function formatError(error: unknown) {
  if (error instanceof Error) return error.message || error.name || "Unknown error";
  if (typeof error === "string") return error;
  return error == null ? "Unknown error" : String(error);
}

function render(window: Window) {
  const state = getState(window);
  const rerender = () => render(window);
  renderManagerSidebar(window, state, rerender);
  renderManagerList(window, state);
  renderManagerDebugLog(window, state.debugLogs);
}

function addManagerLog(window: Window, message: string) {
  const state = getState(window);
  state.debugLogs = appendManagerLog(state.debugLogs, message);
  renderManagerDebugLog(window, state.debugLogs);
  ztoolkit.log("ZoteroMindMap MinerU", message);
}

async function refresh(window: Window) {
  const state = getState(window);
  setManagerStatus(window, "正在加载 PDF 附件...");
  state.rows = await listManagerRows();
  state.total = state.rows.length;
  state.done = 0;
  render(window);
  setManagerProgress(window, 0, state.rows.length);

  const chunkSize = 64;
  for (let i = 0; i < state.rows.length; i += chunkSize) {
    const chunk = state.rows.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (row) => {
        row.hasCache = await IOUtils.exists(
          getMindMapCachePath({
            zoteroItemID: row.itemID,
            attachmentItemID: row.attachmentItemID,
          }),
        );
      }),
    );
    state.done = Math.min(state.rows.length, i + chunk.length);
    render(window);
    setManagerProgress(window, state.done, state.rows.length);
    setManagerStatus(window, `正在扫描附件缓存：${state.done}/${state.rows.length}`);
    await Zotero.Promise.delay(0);
  }

  const readable = state.rows.filter((row) => row.isReadable).length;
  setManagerStatus(
    window,
    `已加载 ${state.rows.length} 个 PDF 附件，其中可解析 ${readable} 个`,
  );
}

async function parseOne(window: Window, row: ManagerRow) {
  const apiKey = getMinerUAPIKey().trim();
  if (!isMinerUEnabled()) {
    throw new Error("MinerU 已禁用");
  }
  if (!apiKey) {
    throw new Error("请先配置 MinerU API 密钥");
  }
  if (!row.pdfPath) {
    throw new Error("PDF 附件没有可读文件路径");
  }

  const client = createMinerUClient();
  addManagerLog(
    window,
    `开始解析：item=${row.itemID} attachment=${row.attachmentItemID} title=${row.title}`,
  );
  await buildMindMapForResolvedAttachment(
    {
      zoteroItemID: row.itemID,
      attachmentItemID: row.attachmentItemID,
      pdfPath: row.pdfPath,
      attachmentTitle: row.attachmentTitle,
    },
    {
      readAttachmentCache: readMindMapCache,
      writeAttachmentCache: writeMindMapCache,
      writeItemCache: writeMindMapCache,
      parsePDFWithMinerU: (pdfPath: string, onProgress) =>
        client.parsePDF(pdfPath, apiKey, onProgress),
      onProgress: (event) => {
        addManagerLog(
          window,
          `item=${row.itemID} attachment=${row.attachmentItemID} ${event.message}`,
        );
        setManagerStatus(window, event.message);
      },
    },
    {
      mirrorToItemCache: row.isPrimary,
    },
  );
}

async function startAll(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  setManagerButtonsDisabled(window, true);

  try {
    const visible = getVisibleRows(state.rows, state.filters);
    const targets = visible.filter((row) => !row.hasCache && row.isReadable);
    const unreadable = visible.filter((row) => !row.isReadable).length;
    state.total = targets.length;
    state.done = 0;
    setManagerProgress(window, 0, state.total);

    if (!targets.length) {
      setManagerStatus(
        window,
        unreadable
          ? `当前筛选没有可解析的附件，另有 ${unreadable} 个附件文件不可读`
          : "当前筛选没有需要解析的附件",
      );
      return;
    }

    for (const row of targets) {
      row.status = "running";
      renderManagerList(window, state);
      setManagerStatus(window, `正在解析：${row.title} · ${row.attachmentTitle}`);
      try {
        await parseOne(window, row);
        row.hasCache = true;
        row.status = "ready";
        row.errorMessage = undefined;
        addManagerLog(window, `解析完成：item=${row.itemID} attachment=${row.attachmentItemID}`);
      } catch (error) {
        row.status = "failed";
        row.errorMessage = formatError(error);
        addManagerLog(
          window,
          `解析失败：item=${row.itemID} attachment=${row.attachmentItemID} ${row.errorMessage}`,
        );
        ztoolkit.log(
          "ZoteroMindMap manager parse failed",
          row.itemID,
          row.attachmentItemID,
          error,
        );
      }
      state.done += 1;
      setManagerProgress(window, state.done, state.total);
      render(window);
    }

    const failed = targets.filter((row) => row.status === "failed").length;
    const succeeded = targets.length - failed;
    setManagerStatus(
      window,
      `批量解析结束：成功 ${succeeded}，失败 ${failed}，不可读 ${unreadable}`,
    );
  } catch (error) {
    setManagerStatus(window, `批量解析中断：${formatError(error)}`);
  } finally {
    state.running = false;
    setManagerButtonsDisabled(window, false);
  }
}

async function parseFromContext(
  window: Window,
  itemID: number,
  attachmentItemID?: number,
) {
  const state = getState(window);
  if (state.running) {
    setManagerStatus(window, "当前已有解析任务在运行，请稍候");
    return;
  }

  const visibleGroups = groupManagerRows(getVisibleRows(state.rows, state.filters));
  const group = visibleGroups.find((candidate) => candidate.itemID === itemID);
  if (!group) {
    setManagerStatus(window, "未找到当前标题对应的附件");
    return;
  }

  const target = getGroupParseTarget(group, attachmentItemID);
  if (!target) {
    setManagerStatus(window, "未找到当前附件");
    return;
  }

  state.running = true;
  setManagerButtonsDisabled(window, true);
  state.total = target.rows.length;
  state.done = 0;
  setManagerProgress(window, 0, state.total);
  setManagerStatus(window, target.label);

  try {
    for (const row of target.rows) {
      row.status = "running";
      renderManagerList(window, state);
      setManagerStatus(window, `正在解析：${row.title} · ${row.attachmentTitle}`);
      try {
        await parseOne(window, row);
        row.hasCache = true;
        row.status = "ready";
        row.errorMessage = undefined;
        addManagerLog(window, `解析完成：item=${row.itemID} attachment=${row.attachmentItemID}`);
      } catch (error) {
        row.status = "failed";
        row.errorMessage = formatError(error);
        addManagerLog(
          window,
          `解析失败：item=${row.itemID} attachment=${row.attachmentItemID} ${row.errorMessage}`,
        );
      }
      state.done += 1;
      setManagerProgress(window, state.done, state.total);
      render(window);
    }

    const failed = target.rows.filter((row) => row.status === "failed").length;
    setManagerStatus(
      window,
      failed
        ? `${target.label}结束：成功 ${target.rows.length - failed}，失败 ${failed}`
        : `${target.label}完成`,
    );
  } finally {
    state.running = false;
    setManagerButtonsDisabled(window, false);
  }
}

async function repair(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  setManagerButtonsDisabled(window, true);
  setManagerStatus(window, "正在修复缓存...");
  try {
    const result = await repairAllMindMapCache();
    await refresh(window);
    setManagerStatus(
      window,
      `修复完成：修复 ${result.repaired}，删除 ${result.removed}，跳过 ${result.skipped}`,
    );
  } catch (error) {
    setManagerStatus(window, `修复失败：${formatError(error)}`);
  } finally {
    state.running = false;
    setManagerButtonsDisabled(window, false);
  }
}

async function clear(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  setManagerButtonsDisabled(window, true);
  setManagerStatus(window, "正在删除缓存...");
  try {
    const result = await clearAllMindMapCache();
    await refresh(window);
    setManagerStatus(window, `删除完成：${result.removed}/${result.total}`);
  } catch (error) {
    setManagerStatus(window, `删除失败：${formatError(error)}`);
  } finally {
    state.running = false;
    setManagerButtonsDisabled(window, false);
  }
}

export async function initMinerUManageFiles(window: Window) {
  const {
    collections,
    list,
    startBtn,
    repairBtn,
    clearBtn,
    copyLogBtn,
    clearLogBtn,
  } =
    getManagerElements(window);
  if (!collections || !list || !startBtn || !repairBtn || !clearBtn) {
    return;
  }

  const collectionsElement = collections as HTMLElement;
  if (collectionsElement.dataset.bound === "1") {
    return;
  }
  collectionsElement.dataset.bound = "1";
  menuMap.set(window, createManagerContextMenu(window));

  startBtn.addEventListener("click", () => {
    void startAll(window);
  });
  repairBtn.addEventListener("click", () => {
    void repair(window);
  });
  clearBtn.addEventListener("click", () => {
    void clear(window);
  });
  copyLogBtn?.addEventListener("click", () => {
    const state = getState(window);
    const text = formatManagerLogs(state.debugLogs);
    const { debugLog } = getManagerElements(window);
    debugLog?.select();
    void window.navigator?.clipboard?.writeText?.(text);
    setManagerStatus(window, "已复制调试日志");
  });
  clearLogBtn?.addEventListener("click", () => {
    const state = getState(window);
    state.debugLogs = [];
    renderManagerDebugLog(window, state.debugLogs);
    setManagerStatus(window, "已清空调试日志");
  });
  list.addEventListener("contextmenu", (event: MouseEvent) => {
    const menu = menuMap.get(window);
    const target = getManagerContextTarget(window, event);
    if (!menu || !target) {
      return;
    }
    event.preventDefault();

    const state = getState(window);
    const visibleGroups = groupManagerRows(getVisibleRows(state.rows, state.filters));
    const group = visibleGroups.find((candidate) => candidate.itemID === target.itemID);
    const parseTarget = group
      ? getGroupParseTarget(group, target.attachmentItemID)
      : null;
    if (!parseTarget) {
      return;
    }

    menu.show(event.clientX, event.clientY, [
      {
        label: parseTarget.label,
        onSelect: () => {
          void parseFromContext(window, target.itemID, target.attachmentItemID);
        },
      },
    ]);
  });

  try {
    await refresh(window);
  } catch (error) {
    setManagerStatus(window, `加载失败：${formatError(error)}`);
  }
}
