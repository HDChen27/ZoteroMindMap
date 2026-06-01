import { getMinerUAPIKey, isMinerUEnabled } from "../prefs";
import {
  clearAllMindMapCache,
  repairAllMindMapCache,
} from "../mineru/cache-admin";
import {
  getMindMapCachePath,
  readMindMapCache,
  writeMindMapCache,
} from "../mineru/cache";
import { createMinerUClient } from "../mineru/client";
import { buildMindMapForItem } from "../mineru/orchestrator";
import { resolveItemPDF } from "../zotero/item-resolver";

interface ManagerRow {
  itemID: number;
  title: string;
  author: string;
  year: string;
  dateAdded: string;
  group: string;
  hasCache: boolean;
  status: "ready" | "running" | "failed";
  errorMessage?: string;
}

interface ManagerState {
  rows: ManagerRow[];
  filter: string;
  running: boolean;
  done: number;
  total: number;
}

const stateMap = new WeakMap<Window, ManagerState>();

function getState(window: Window): ManagerState {
  let state = stateMap.get(window);
  if (!state) {
    state = {
      rows: [],
      filter: "all",
      running: false,
      done: 0,
      total: 0,
    };
    stateMap.set(window, state);
  }
  return state;
}

function getElements(window: Window) {
  const doc = window.document;
  return {
    sidebar: doc.getElementById("zmm-mineru-mgr-sidebar"),
    list: doc.getElementById("zmm-mineru-mgr-list"),
    startBtn: doc.getElementById("zmm-mineru-mgr-start") as HTMLButtonElement | null,
    repairBtn: doc.getElementById("zmm-mineru-mgr-repair") as HTMLButtonElement | null,
    clearBtn: doc.getElementById("zmm-mineru-mgr-clear") as HTMLButtonElement | null,
    progressFill: doc.getElementById("zmm-mineru-mgr-progress-fill") as HTMLElement | null,
    progressLabel: doc.getElementById("zmm-mineru-mgr-progress-label") as HTMLElement | null,
    status: doc.getElementById("zmm-mineru-mgr-status") as HTMLElement | null,
  };
}

function setStatus(window: Window, text: string) {
  const { status } = getElements(window);
  if (status) {
    status.textContent = text;
  }
}

function setProgress(window: Window, done: number, total: number) {
  const { progressFill, progressLabel } = getElements(window);
  if (progressLabel) {
    progressLabel.textContent = `${done} / ${total}`;
  }
  if (progressFill) {
    const percent = total > 0 ? Math.max(0, Math.min(100, Math.round((done / total) * 100))) : 0;
    progressFill.style.width = `${percent}%`;
  }
}

function formatAdded(dateAdded: string) {
  return dateAdded.slice(0, 10).replaceAll("-", "-");
}

function getRowGroup(item: Zotero.Item) {
  const collectionIDs = item.getCollections();
  if (!collectionIDs.length) {
    return "未分类";
  }

  const first = Zotero.Collections.get(collectionIDs[0]);
  return first?.name || "未分类";
}

async function listRows(): Promise<ManagerRow[]> {
  const items = await Zotero.Items.getAll(
    Zotero.Libraries.userLibraryID,
    true,
    false,
    false,
  );
  const rows: ManagerRow[] = [];

  for (const item of items) {
    if (!item?.isRegularItem?.()) {
      continue;
    }

    rows.push({
      itemID: item.id,
      title: item.getDisplayTitle() || `Item ${item.id}`,
      author: item.firstCreator || "-",
      year: String(item.getField("year") || ""),
      dateAdded: formatAdded(String(item.getField("dateAdded") || "")),
      group: getRowGroup(item),
      hasCache: false,
      status: "ready",
    });
  }

  rows.sort((a, b) => a.title.localeCompare(b.title));
  return rows;
}

function getVisibleRows(state: ManagerState) {
  if (state.filter === "all") return state.rows;
  if (state.filter === "cached") return state.rows.filter((row) => row.hasCache);
  if (state.filter === "uncached") return state.rows.filter((row) => !row.hasCache);
  return state.rows.filter((row) => row.group === state.filter);
}

function renderSidebar(window: Window) {
  const state = getState(window);
  const { sidebar } = getElements(window);
  if (!sidebar) return;

  const groupCount = new Map<string, number>();
  for (const row of state.rows) {
    groupCount.set(row.group, (groupCount.get(row.group) || 0) + 1);
  }

  const filters: Array<{ id: string; label: string; count: number }> = [
    { id: "all", label: "全部条目", count: state.rows.length },
    { id: "cached", label: "已缓存", count: state.rows.filter((r) => r.hasCache).length },
    { id: "uncached", label: "未缓存", count: state.rows.filter((r) => !r.hasCache).length },
    ...Array.from(groupCount.entries()).map(([label, count]) => ({
      id: label,
      label,
      count,
    })),
  ];

  sidebar.innerHTML = filters
    .map((f) => {
      const active = f.id === state.filter;
      return `
        <div data-filter-id="${f.id.replaceAll('"', "&quot;")}" style="
          display:flex;justify-content:space-between;align-items:center;
          padding:6px 10px;margin:2px 6px;border-radius:6px;cursor:pointer;
          background:${active ? "#e8f0ff" : "transparent"};
          color:${active ? "#1d4ed8" : "#111827"};
          font-size:12px;">
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;">${f.label}</span>
          <span style="color:#6b7280;">${f.count}</span>
        </div>
      `;
    })
    .join("");

  sidebar.querySelectorAll("[data-filter-id]").forEach((node: Element) => {
    node.addEventListener("click", () => {
      const id = (node as HTMLElement).dataset.filterId || "all";
      state.filter = id;
      renderSidebar(window);
      renderList(window);
    });
  });
}

function statusColor(row: ManagerRow) {
  if (row.status === "running") return "#f59e0b";
  if (row.status === "failed") return "#ef4444";
  return row.hasCache ? "#10b981" : "#9ca3af";
}

function renderList(window: Window) {
  const state = getState(window);
  const { list } = getElements(window);
  if (!list) return;
  const visible = getVisibleRows(state);

  list.innerHTML = visible
    .map(
      (row) => `
      <div style="display:flex;gap:8px;align-items:center;padding:6px 10px;border-bottom:1px solid #f3f4f6;font-size:12px;">
        <span style="width:10px;flex:0 0 auto;color:${statusColor(row)};">●</span>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${(row.errorMessage ? `${row.title} | ${row.errorMessage}` : row.title).replaceAll('"', "&quot;")}">${row.title}</span>
        <span style="flex:0 0 120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#4b5563;">${row.author}</span>
        <span style="flex:0 0 42px;text-align:right;color:#4b5563;">${row.year || "-"}</span>
        <span style="flex:0 0 78px;text-align:right;color:#6b7280;">${row.dateAdded || "-"}</span>
      </div>
    `,
    )
    .join("");
}

async function refresh(window: Window) {
  const state = getState(window);
  setStatus(window, "正在加载条目...");
  state.rows = await listRows();
  state.total = state.rows.length;
  state.done = 0;
  renderSidebar(window);
  renderList(window);
  setProgress(window, 0, state.rows.length);

  const chunkSize = 64;
  for (let i = 0; i < state.rows.length; i += chunkSize) {
    const chunk = state.rows.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (row) => {
        const path = getMindMapCachePath(row.itemID);
        row.hasCache = await IOUtils.exists(path);
      }),
    );
    state.done = Math.min(state.rows.length, i + chunk.length);
    renderSidebar(window);
    renderList(window);
    setProgress(window, state.done, state.rows.length);
    setStatus(window, `正在扫描缓存：${state.done}/${state.rows.length}`);
    await Zotero.Promise.delay(0);
  }

  setStatus(window, `已加载 ${state.rows.length} 个条目`);
}

async function parseOne(itemID: number) {
  const apiKey = getMinerUAPIKey().trim();
  if (!isMinerUEnabled()) {
    throw new Error("MinerU 已禁用");
  }
  if (!apiKey) {
    throw new Error("请先配置 MinerU API 密钥");
  }

  const client = createMinerUClient();
  await buildMindMapForItem(itemID, {
    resolveItemPDF,
    readCache: readMindMapCache,
    writeCache: writeMindMapCache,
    parsePDFWithMinerU: (pdfPath: string) => client.parsePDF(pdfPath, apiKey),
  });
}

async function startAll(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  const { startBtn, repairBtn, clearBtn } = getElements(window);
  if (startBtn) startBtn.disabled = true;
  if (repairBtn) repairBtn.disabled = true;
  if (clearBtn) clearBtn.disabled = true;

  try {
    const targets = getVisibleRows(state).filter((r) => !r.hasCache);
    state.total = targets.length;
    state.done = 0;
    setProgress(window, 0, state.total);
    if (!targets.length) {
      setStatus(window, "当前筛选没有需要解析的条目");
      return;
    }

    for (const row of targets) {
      row.status = "running";
      renderList(window);
      setStatus(window, `正在解析：${row.title}`);
      try {
        await parseOne(row.itemID);
        row.hasCache = true;
        row.status = "ready";
        row.errorMessage = "";
      } catch (error) {
        row.status = "failed";
        row.errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        ztoolkit.log("ZoteroMindMap manager parse failed", row.itemID, error);
      }
      state.done += 1;
      setProgress(window, state.done, state.total);
      renderList(window);
    }

    setStatus(window, `批量解析完成：${state.done}/${state.total}`);
    renderSidebar(window);
  } catch (error) {
    setStatus(
      window,
      error instanceof Error ? `批量解析中断：${error.message}` : "批量解析中断",
    );
  } finally {
    state.running = false;
    if (startBtn) startBtn.disabled = false;
    if (repairBtn) repairBtn.disabled = false;
    if (clearBtn) clearBtn.disabled = false;
  }
}

async function repair(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  const { startBtn, repairBtn, clearBtn } = getElements(window);
  if (startBtn) startBtn.disabled = true;
  if (repairBtn) repairBtn.disabled = true;
  if (clearBtn) clearBtn.disabled = true;
  setStatus(window, "正在修复缓存...");
  try {
    const result = await repairAllMindMapCache();
    await refresh(window);
    setStatus(
      window,
      `修复完成：修复 ${result.repaired}，删除 ${result.removed}，跳过 ${result.skipped}`,
    );
  } catch (error) {
    setStatus(
      window,
      error instanceof Error ? `修复失败：${error.message}` : "修复失败",
    );
  } finally {
    state.running = false;
    if (startBtn) startBtn.disabled = false;
    if (repairBtn) repairBtn.disabled = false;
    if (clearBtn) clearBtn.disabled = false;
  }
}

async function clear(window: Window) {
  const state = getState(window);
  if (state.running) return;
  state.running = true;
  const { startBtn, repairBtn, clearBtn } = getElements(window);
  if (startBtn) startBtn.disabled = true;
  if (repairBtn) repairBtn.disabled = true;
  if (clearBtn) clearBtn.disabled = true;
  setStatus(window, "正在删除缓存...");
  try {
    const result = await clearAllMindMapCache();
    await refresh(window);
    setStatus(window, `删除完成：${result.removed}/${result.total}`);
  } catch (error) {
    setStatus(
      window,
      error instanceof Error ? `删除失败：${error.message}` : "删除失败",
    );
  } finally {
    state.running = false;
    if (startBtn) startBtn.disabled = false;
    if (repairBtn) repairBtn.disabled = false;
    if (clearBtn) clearBtn.disabled = false;
  }
}

export async function initMinerUManageFiles(window: Window) {
  const { sidebar, list, startBtn, repairBtn, clearBtn } = getElements(window);
  if (!sidebar || !list || !startBtn || !repairBtn || !clearBtn) {
    return;
  }

  const sidebarElement = sidebar as HTMLElement;
  if (sidebarElement.dataset.bound === "1") {
    return;
  }
  sidebarElement.dataset.bound = "1";

  startBtn.addEventListener("click", () => {
    void startAll(window);
  });
  repairBtn.addEventListener("click", () => {
    void repair(window);
  });
  clearBtn.addEventListener("click", () => {
    void clear(window);
  });

  await refresh(window);
}
