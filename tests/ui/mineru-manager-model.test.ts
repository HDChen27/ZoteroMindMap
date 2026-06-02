import { describe, expect, it } from "vitest";

import {
  buildCollectionTree,
  collectTagCounts,
  getVisibleRows,
  type ManagerRow,
} from "../../src/modules/ui/mineru-manager-model";

function makeRow(
  overrides: Partial<ManagerRow> & Pick<ManagerRow, "itemID" | "attachmentItemID">,
): ManagerRow {
  return {
    itemID: overrides.itemID,
    attachmentItemID: overrides.attachmentItemID,
    title: overrides.title || `Item ${overrides.itemID}`,
    attachmentTitle: overrides.attachmentTitle || "Full Text PDF",
    author: overrides.author || "-",
    year: overrides.year || "2025",
    collectionScopeIDs: overrides.collectionScopeIDs || [],
    collectionPath: overrides.collectionPath || [],
    tags: overrides.tags || [],
    pdfPath: overrides.pdfPath,
    isPrimary: overrides.isPrimary ?? true,
    isReadable: overrides.isReadable ?? true,
    hasCache: overrides.hasCache ?? false,
    status: overrides.status || "ready",
    errorMessage: overrides.errorMessage,
  };
}

describe("mineru-manager-model", () => {
  it("filters rows by collection ancestry and tag", () => {
    const rows = [
      makeRow({
        itemID: 1,
        attachmentItemID: 11,
        collectionScopeIDs: [100, 110],
        tags: ["锌电"],
      }),
      makeRow({
        itemID: 2,
        attachmentItemID: 21,
        collectionScopeIDs: [100, 120],
        tags: ["综述"],
      }),
    ];

    expect(getVisibleRows(rows, {}).length).toBe(2);
    expect(getVisibleRows(rows, { collectionID: 100 }).length).toBe(2);
    expect(getVisibleRows(rows, { collectionID: 110 }).length).toBe(1);
    expect(getVisibleRows(rows, { tag: "锌电" }).length).toBe(1);
    expect(getVisibleRows(rows, { collectionID: 120, tag: "综述" }).length).toBe(1);
  });

  it("builds collection counts and tag counts from attachment rows", () => {
    const rows = [
      makeRow({
        itemID: 1,
        attachmentItemID: 11,
        collectionScopeIDs: [100, 110],
        collectionPath: [
          { id: 100, name: "锌电" },
          { id: 110, name: "英文" },
        ],
        tags: ["锌电", "综述"],
      }),
      makeRow({
        itemID: 2,
        attachmentItemID: 21,
        collectionScopeIDs: [100, 120],
        collectionPath: [
          { id: 100, name: "锌电" },
          { id: 120, name: "中文" },
        ],
        tags: ["锌电"],
      }),
    ];

    const collections = buildCollectionTree(rows);
    const tags = collectTagCounts(rows);

    expect(collections[0]).toMatchObject({
      id: 100,
      name: "锌电",
      count: 2,
    });
    expect(collections[0].children.map((node) => node.name)).toEqual([
      "英文",
      "中文",
    ]);
    expect(tags).toEqual([
      { name: "锌电", count: 2 },
      { name: "综述", count: 1 },
    ]);
  });
});
