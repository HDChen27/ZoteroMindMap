import {
  buildCollectionTree,
  collectTagCounts,
  formatRowTitle,
  getVisibleRows,
  type ManagerFilters,
  groupManagerRows,
  type ManagerRow,
  type ManagerRowGroup,
} from "./mineru-manager-model";

const HTML_NS = "http://www.w3.org/1999/xhtml";

export interface ManagerViewState {
  rows: ManagerRow[];
  filters: ManagerFilters;
  tagQuery: string;
  expandedItemIDs: Set<number>;
}

export function getManagerElements(window: Window) {
  const doc = window.document;
  return {
    collections: doc.getElementById("zmm-mineru-mgr-collections"),
    tagStats: doc.getElementById("zmm-mineru-mgr-tag-stats"),
    tags: doc.getElementById("zmm-mineru-mgr-tags"),
    tagQuery: doc.getElementById(
      "zmm-mineru-mgr-tag-query",
    ) as HTMLInputElement | null,
    list: doc.getElementById("zmm-mineru-mgr-list"),
    startBtn: doc.getElementById(
      "zmm-mineru-mgr-start",
    ) as HTMLButtonElement | null,
    repairBtn: doc.getElementById(
      "zmm-mineru-mgr-repair",
    ) as HTMLButtonElement | null,
    clearBtn: doc.getElementById(
      "zmm-mineru-mgr-clear",
    ) as HTMLButtonElement | null,
    copyLogBtn: doc.getElementById(
      "zmm-mineru-mgr-copy-log",
    ) as HTMLButtonElement | null,
    clearLogBtn: doc.getElementById(
      "zmm-mineru-mgr-clear-log",
    ) as HTMLButtonElement | null,
    debugLog: doc.getElementById(
      "zmm-mineru-mgr-debug-log",
    ) as HTMLTextAreaElement | null,
    progressFill: doc.getElementById(
      "zmm-mineru-mgr-progress-fill",
    ) as HTMLElement | null,
    progressLabel: doc.getElementById(
      "zmm-mineru-mgr-progress-label",
    ) as HTMLElement | null,
    status: doc.getElementById("zmm-mineru-mgr-status") as HTMLElement | null,
  };
}

function createNode<K extends keyof HTMLElementTagNameMap>(
  window: Window,
  tag: K,
  options: {
    text?: string;
    className?: string;
    title?: string;
    style?: string;
  } = {},
) {
  const node = window.document.createElementNS(
    HTML_NS,
    tag,
  ) as HTMLElementTagNameMap[K];
  if (options.text != null) node.textContent = options.text;
  if (options.className) node.className = options.className;
  if (options.title) node.title = options.title;
  if (options.style) node.setAttribute("style", options.style);
  return node;
}

function clearNode(node: Element | null) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function statusColor(row: ManagerRow) {
  if (row.status === "running") return "#f59e0b";
  if (row.status === "failed") return "#ef4444";
  return row.hasCache ? "#10b981" : "#9ca3af";
}

function groupStatusColor(group: ManagerRowGroup) {
  if (group.rows.some((row) => row.status === "running")) return "#f59e0b";
  if (group.rows.some((row) => row.status === "failed")) return "#ef4444";
  if (group.rows.every((row) => row.hasCache)) return "#10b981";
  return "#9ca3af";
}

export function setManagerStatus(window: Window, text: string) {
  const { status } = getManagerElements(window);
  if (status) status.textContent = text;
}

export function setManagerProgress(
  window: Window,
  done: number,
  total: number,
) {
  const { progressFill, progressLabel } = getManagerElements(window);
  if (progressLabel) progressLabel.textContent = `${done} / ${total}`;
  if (progressFill) {
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    progressFill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  }
}

export function setManagerButtonsDisabled(window: Window, disabled: boolean) {
  const { startBtn, repairBtn, clearBtn } = getManagerElements(window);
  if (startBtn) startBtn.disabled = disabled;
  if (repairBtn) repairBtn.disabled = disabled;
  if (clearBtn) clearBtn.disabled = disabled;
}

export function renderManagerDebugLog(window: Window, logs: string[]) {
  const { debugLog } = getManagerElements(window);
  if (!debugLog) return;
  const text = logs.join("\n");
  if (debugLog.value !== text) {
    debugLog.value = text;
    debugLog.scrollTop = debugLog.scrollHeight;
  }
}

export function renderManagerSidebar(
  window: Window,
  state: ManagerViewState,
  onChange: () => void,
) {
  const { collections, tagStats, tags, tagQuery } = getManagerElements(window);
  clearNode(collections);
  clearNode(tagStats);
  clearNode(tags);

  const visibleRows = getVisibleRows(state.rows, {
    collectionID: state.filters.collectionID,
  });
  const collectionTree = buildCollectionTree(state.rows);
  const renderCollectionNode = (
    node: (typeof collectionTree)[number],
    depth: number,
  ) => {
    const active = state.filters.collectionID === node.id;
    const item = createNode(window, "div", {
      style: `
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        padding:6px 10px 6px ${10 + depth * 16}px;border-radius:8px;cursor:pointer;
        background:${active ? "#e8f0ff" : "transparent"};
        color:${active ? "#1d4ed8" : "#111827"};font-size:13px;
      `,
    });
    const label = createNode(window, "span", {
      text: node.name,
      style:
        "flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;",
    });
    const count = createNode(window, "span", {
      text: String(node.count),
      style: "color:#6b7280;flex:0 0 auto;",
    });
    item.addEventListener("click", () => {
      state.filters.collectionID =
        state.filters.collectionID === node.id ? undefined : node.id;
      onChange();
    });
    item.append(label, count);
    collections?.appendChild(item);
    for (const child of node.children) {
      renderCollectionNode(child, depth + 1);
    }
  };

  const libraryItem = createNode(window, "div", {
    style: `
      display:flex;align-items:center;justify-content:space-between;gap:8px;
      padding:8px 10px;border-radius:10px;cursor:pointer;
      background:${state.filters.collectionID == null ? "#e8f0ff" : "#f8fafc"};
      color:${state.filters.collectionID == null ? "#1d4ed8" : "#111827"};
      font-size:14px;font-weight:600;
    `,
  });
  libraryItem.append(
    createNode(window, "span", { text: "我的文献库" }),
    createNode(window, "span", {
      text: String(state.rows.length),
      style: "color:#6b7280;font-weight:500;",
    }),
  );
  libraryItem.addEventListener("click", () => {
    state.filters.collectionID = undefined;
    onChange();
  });
  collections?.appendChild(libraryItem);
  for (const node of collectionTree) {
    renderCollectionNode(node, 0);
  }

  const cachedCount = visibleRows.filter((row) => row.hasCache).length;
  const unreadableCount = visibleRows.filter((row) => !row.isReadable).length;
  tagStats?.appendChild(
    createNode(window, "div", {
      text: `已缓存 ${cachedCount}  未缓存 ${visibleRows.length - cachedCount}  不可读 ${unreadableCount}`,
      style: "font-size:12px;color:#6b7280;line-height:1.5;",
    }),
  );

  if (tagQuery && tagQuery.value !== state.tagQuery) {
    tagQuery.value = state.tagQuery;
  }
  if (tagQuery) {
    tagQuery.oninput = () => {
      state.tagQuery = tagQuery.value.trim();
      onChange();
    };
  }

  const tagCounts = collectTagCounts(visibleRows).filter((tag) =>
    state.tagQuery ? tag.name.includes(state.tagQuery) : true,
  );
  for (const tag of tagCounts) {
    const active = state.filters.tag === tag.name;
    const chip = createNode(window, "button", {
      text: `${tag.name} ${tag.count}`,
      style: `
        border:1px solid ${active ? "#2563eb" : "#d1d5db"};
        background:${active ? "#eff6ff" : "#ffffff"};
        color:${active ? "#1d4ed8" : "#374151"};
        border-radius:999px;padding:3px 9px;font-size:11px;cursor:pointer;
      `,
    });
    chip.addEventListener("click", () => {
      state.filters.tag = state.filters.tag === tag.name ? undefined : tag.name;
      onChange();
    });
    tags?.appendChild(chip);
  }
}

export function renderManagerList(window: Window, state: ManagerViewState) {
  const { list } = getManagerElements(window);
  clearNode(list);

  const groupedRows = groupManagerRows(
    getVisibleRows(state.rows, state.filters),
  );
  for (const group of groupedRows) {
    const expanded = state.expandedItemIDs.has(group.itemID);
    const groupItem = createNode(window, "div", {
      style:
        "display:grid;grid-template-columns:12px minmax(0,1fr) 64px 52px;gap:8px;align-items:center;padding:5px 8px;border-bottom:1px solid #f3f4f6;font-size:12px;",
      title:
        group.rows.length > 1
          ? `${group.title} | 共 ${group.rows.length} 个附件`
          : formatRowTitle(group.rows[0]),
    });
    groupItem.dataset.itemId = String(group.itemID);
    groupItem.dataset.parseContext = "group";
    groupItem.appendChild(
      createNode(window, "span", {
        text: "●",
        style: `color:${groupStatusColor(group)};`,
      }),
    );

    const titleBlock = createNode(window, "div", {
      style: "min-width:0;display:flex;flex-direction:column;gap:2px;",
    });
    const titleLine = createNode(window, "div", {
      style: "display:flex;align-items:center;gap:6px;min-width:0;",
    });
    const toggleSlot = createNode(window, "span", {
      style:
        "display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:0 0 14px;color:#6b7280;",
    });
    const toggle = createNode(window, "button", {
      text: expanded ? "▾" : "▸",
      style:
        "border:none;background:transparent;padding:0;width:14px;height:14px;color:#6b7280;font-size:13px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:0 0 14px;",
    });
    toggle.addEventListener("click", () => {
      if (state.expandedItemIDs.has(group.itemID)) {
        state.expandedItemIDs.delete(group.itemID);
      } else {
        state.expandedItemIDs.add(group.itemID);
      }
      renderManagerList(window, state);
    });
    toggleSlot.appendChild(toggle);
    titleLine.appendChild(toggleSlot);
    titleLine.dataset.parseContext = "group";
    titleLine.dataset.itemId = String(group.itemID);
    titleLine.appendChild(
      createNode(window, "span", {
        text: group.title,
        style:
          "font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;",
      }),
    );
    if (group.rows.length > 1) {
      titleLine.appendChild(
        createNode(window, "span", {
          text: `${group.rows.length} 个附件`,
          style:
            "font-size:11px;color:#1d4ed8;background:#eff6ff;border-radius:999px;padding:2px 7px;flex:0 0 auto;",
        }),
      );
    }
    titleBlock.appendChild(titleLine);
    groupItem.appendChild(titleBlock);
    groupItem.appendChild(
      createNode(window, "span", {
        text: group.author || "-",
        style:
          "width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#4b5563;",
      }),
    );
    groupItem.appendChild(
      createNode(window, "span", {
        text: group.year || "-",
        style: "width:52px;text-align:right;color:#4b5563;",
      }),
    );
    list?.appendChild(groupItem);

    if (!expanded) {
      continue;
    }

    for (const row of group.rows) {
      const item = createNode(window, "div", {
        style:
          "display:grid;grid-template-columns:12px minmax(0,1fr) 64px 52px;gap:8px;align-items:center;padding:5px 8px 5px 26px;border-bottom:1px solid #f3f4f6;font-size:12px;background:#fafafa;",
        title: row.errorMessage
          ? `${formatRowTitle(row)} | ${row.errorMessage}`
          : formatRowTitle(row),
      });
      item.dataset.itemId = String(group.itemID);
      item.dataset.attachmentItemId = String(row.attachmentItemID);
      item.dataset.parseContext = "attachment";
      item.appendChild(
        createNode(window, "span", {
          text: "●",
          style: `color:${statusColor(row)};`,
        }),
      );

      const childTitleBlock = createNode(window, "div", {
        style: "min-width:0;",
      });
      childTitleBlock.dataset.parseContext = "attachment";
      childTitleBlock.dataset.itemId = String(group.itemID);
      childTitleBlock.dataset.attachmentItemId = String(row.attachmentItemID);
      childTitleBlock.appendChild(
        createNode(window, "span", {
          text: row.attachmentTitle,
          style:
            "font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#4b5563;",
        }),
      );
      item.appendChild(childTitleBlock);
      item.appendChild(
        createNode(window, "span", {
          text: row.author || "-",
          style:
            "width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#4b5563;",
        }),
      );
      item.appendChild(
        createNode(window, "span", {
          text: row.year || "-",
          style: "width:52px;text-align:right;color:#4b5563;",
        }),
      );
      list?.appendChild(item);
    }
  }
}
