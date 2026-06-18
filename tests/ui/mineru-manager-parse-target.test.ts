import { describe, expect, it } from "vitest";

import {
  getGroupParseTarget,
  type ManagerRow,
  type ManagerRowGroup,
} from "../../src/modules/ui/mineru-manager-model";

function makeRow(
  overrides: Partial<ManagerRow> &
    Pick<ManagerRow, "itemID" | "attachmentItemID">,
): ManagerRow {
  return {
    itemID: overrides.itemID,
    attachmentItemID: overrides.attachmentItemID,
    title: overrides.title || "Paper",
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

function makeGroup(rows: ManagerRow[]): ManagerRowGroup {
  return {
    itemID: rows[0].itemID,
    title: rows[0].title,
    author: rows[0].author,
    year: rows[0].year,
    rows,
  };
}

describe("getGroupParseTarget", () => {
  it("returns a single attachment target for collapsed single-file titles", () => {
    const row = makeRow({ itemID: 1, attachmentItemID: 11 });

    const target = getGroupParseTarget(makeGroup([row]));

    expect(target).toMatchObject({
      label: "解析文件：Full Text PDF",
    });
    expect(target?.rows.map((item) => item.attachmentItemID)).toEqual([11]);
  });

  it("returns one attachment when an expanded child row is targeted", () => {
    const rows = [
      makeRow({ itemID: 1, attachmentItemID: 11, attachmentTitle: "Main PDF" }),
      makeRow({ itemID: 1, attachmentItemID: 12, attachmentTitle: "SI PDF" }),
    ];

    const target = getGroupParseTarget(makeGroup(rows), 12);

    expect(target).toMatchObject({
      label: "解析文件：SI PDF",
    });
    expect(target?.rows.map((item) => item.attachmentItemID)).toEqual([12]);
  });

  it("returns all attachments for a grouped title row", () => {
    const rows = [
      makeRow({ itemID: 1, attachmentItemID: 11, attachmentTitle: "Main PDF" }),
      makeRow({ itemID: 1, attachmentItemID: 12, attachmentTitle: "SI PDF" }),
    ];

    const target = getGroupParseTarget(makeGroup(rows));

    expect(target).toMatchObject({
      label: "解析标题下全部附件（2）",
    });
    expect(target?.rows.map((item) => item.attachmentItemID)).toEqual([11, 12]);
  });
});
