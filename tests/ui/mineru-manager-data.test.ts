import { afterEach, describe, expect, it, vi } from "vitest";

describe("listManagerRows", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("deduplicates child PDFs and includes standalone PDF attachments", async () => {
    const regularItem = {
      id: 1,
      firstCreator: "Shi",
      isRegularItem: () => true,
      getAttachments: () => [10],
      getCollections: () => [],
      getDisplayTitle: () => "Regular Paper",
      getField: (field: string) => (field === "year" ? "2025" : ""),
      getTags: () => [{ tag: "锌电" }],
    };
    const childPDF = {
      id: 10,
      parentID: 1,
      isRegularItem: () => false,
      isAttachment: () => true,
      isPDFAttachment: () => false,
      attachmentContentType: "application/pdf",
      attachmentFilename: "full.pdf",
      getFilePathAsync: async () => "E:/full.pdf",
      getDisplayTitle: () => "Full Text PDF",
      getField: () => "",
      getTags: () => [],
    };
    const standalonePDF = {
      id: 20,
      isRegularItem: () => false,
      isAttachment: () => true,
      isPDFAttachment: () => false,
      attachmentContentType: "application/pdf",
      attachmentFilename: "standalone.pdf",
      getFilePathAsync: async () => "E:/standalone.pdf",
      getDisplayTitle: () => "Standalone PDF",
      getCollections: () => [],
      getField: () => "",
      getTags: () => [{ tag: "独立" }],
    };
    const itemMap = new Map<number, any>([
      [1, regularItem],
      [10, childPDF],
      [20, standalonePDF],
    ]);

    vi.stubGlobal("Zotero", {
      Libraries: {
        userLibraryID: 1,
      },
      Collections: {
        get: vi.fn(),
      },
      Items: {
        get: (id: number) => itemMap.get(id),
        getAll: vi
          .fn()
          .mockResolvedValue([regularItem, childPDF, standalonePDF]),
      },
    });

    const { listManagerRows } =
      await import("../../src/modules/ui/mineru-manager-data");

    const rows = await listManagerRows();

    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.attachmentItemID).sort()).toEqual([10, 20]);
    expect(rows.find((row) => row.attachmentItemID === 10)).toMatchObject({
      itemID: 1,
      title: "Regular Paper",
      author: "Shi",
      tags: ["锌电"],
    });
    expect(rows.find((row) => row.attachmentItemID === 20)).toMatchObject({
      itemID: 20,
      title: "Standalone PDF",
      author: "-",
      tags: ["独立"],
    });
  });
});
