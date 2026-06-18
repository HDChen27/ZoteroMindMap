export interface CollectionPathNode {
  id: number;
  name: string;
}

export interface ManagerRow {
  itemID: number;
  attachmentItemID: number;
  title: string;
  attachmentTitle: string;
  author: string;
  year: string;
  collectionScopeIDs: number[];
  collectionPath: CollectionPathNode[];
  tags: string[];
  pdfPath?: string;
  isPrimary: boolean;
  isReadable: boolean;
  hasCache: boolean;
  status: "ready" | "running" | "failed";
  errorMessage?: string;
}

export interface ManagerFilters {
  collectionID?: number;
  tag?: string;
}

export interface CollectionTreeNode {
  id: number;
  name: string;
  count: number;
  children: CollectionTreeNode[];
}

export interface ManagerRowGroup {
  itemID: number;
  title: string;
  author: string;
  year: string;
  rows: ManagerRow[];
}

export interface ManagerParseTarget {
  rows: ManagerRow[];
  label: string;
}

export function getVisibleRows(rows: ManagerRow[], filters: ManagerFilters) {
  return rows.filter((row) => {
    if (
      filters.collectionID != null &&
      !row.collectionScopeIDs.includes(filters.collectionID)
    ) {
      return false;
    }

    if (filters.tag && !row.tags.includes(filters.tag)) {
      return false;
    }

    return true;
  });
}

export function buildCollectionTree(rows: ManagerRow[]) {
  const nodeMap = new Map<number, CollectionTreeNode>();
  const rootIDs = new Set<number>();

  function getNode(id: number, name: string) {
    let node = nodeMap.get(id);
    if (!node) {
      node = {
        id,
        name,
        count: 0,
        children: [],
      };
      nodeMap.set(id, node);
    }
    return node;
  }

  for (const row of rows) {
    let parent: CollectionTreeNode | null = null;

    for (const segment of row.collectionPath) {
      const node = getNode(segment.id, segment.name);
      node.count += 1;

      if (!parent) {
        rootIDs.add(node.id);
      } else if (!parent.children.some((child) => child.id === node.id)) {
        parent.children.push(node);
      }

      parent = node;
    }
  }

  const sortNodes = (nodes: CollectionTreeNode[]) => {
    nodes.sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
    for (const node of nodes) {
      sortNodes(node.children);
    }
  };

  const roots = Array.from(rootIDs)
    .map((id) => nodeMap.get(id))
    .filter((node): node is CollectionTreeNode => node != null);
  sortNodes(roots);
  return roots;
}

export function collectTagCounts(rows: ManagerRow[]) {
  const counts = new Map<string, number>();

  for (const row of rows) {
    for (const tag of row.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => {
      if (right.count !== left.count) {
        return right.count - left.count;
      }
      return left.name.localeCompare(right.name, "zh-CN");
    });
}

export function groupManagerRows(rows: ManagerRow[]) {
  const groupMap = new Map<number, ManagerRowGroup>();

  for (const row of rows) {
    let group = groupMap.get(row.itemID);
    if (!group) {
      group = {
        itemID: row.itemID,
        title: row.title,
        author: row.author,
        year: row.year,
        rows: [],
      };
      groupMap.set(row.itemID, group);
    }
    group.rows.push(row);
  }

  return Array.from(groupMap.values()).map((group) => ({
    ...group,
    rows: [...group.rows].sort((left, right) =>
      left.attachmentTitle.localeCompare(right.attachmentTitle, "zh-CN"),
    ),
  }));
}

export function getGroupParseTarget(
  group: ManagerRowGroup,
  attachmentItemID?: number,
): ManagerParseTarget | null {
  if (attachmentItemID != null) {
    const row = group.rows.find(
      (candidate) => candidate.attachmentItemID === attachmentItemID,
    );
    if (!row) return null;
    return {
      rows: [row],
      label: `解析文件：${row.attachmentTitle}`,
    };
  }

  if (group.rows.length === 1) {
    return {
      rows: [group.rows[0]],
      label: `解析文件：${group.rows[0].attachmentTitle}`,
    };
  }

  return {
    rows: [...group.rows],
    label: `解析标题下全部附件（${group.rows.length}）`,
  };
}

export function formatRowTitle(
  row: Pick<ManagerRow, "title" | "attachmentTitle">,
) {
  return row.attachmentTitle
    ? `${row.title} · ${row.attachmentTitle}`
    : row.title;
}
