import { afterEach, describe, expect, it, vi } from "vitest";

describe("item-resolver", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("picks the first readable PDF attachment instead of the first attachment blindly", async () => {
    const itemMap = new Map<number, any>([
      [
        1,
        {
          getAttachments: () => [10, 11, 12],
        },
      ],
      [
        10,
        {
          isPDFAttachment: () => false,
        },
      ],
      [
        11,
        {
          isPDFAttachment: () => true,
          getFilePath: () => null,
        },
      ],
      [
        12,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/paper.pdf",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDF } = await import(
      "../../src/modules/zotero/item-resolver"
    );

    await expect(resolveItemPDF(1)).resolves.toEqual({
      zoteroItemID: 1,
      attachmentItemID: 12,
      pdfPath: "E:/paper.pdf",
    });
  });

  it("returns every readable PDF attachment so the manager can parse main text and SI", async () => {
    const itemMap = new Map<number, any>([
      [
        1,
        {
          getAttachments: () => [10, 11, 12, 13],
        },
      ],
      [
        10,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/Full Text PDF.pdf",
          getDisplayTitle: () => "Full Text PDF",
        },
      ],
      [
        11,
        {
          isPDFAttachment: () => false,
        },
      ],
      [
        12,
        {
          isPDFAttachment: () => true,
          getFilePath: () => null,
          getDisplayTitle: () => "Unreadable PDF",
        },
      ],
      [
        13,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/supplementary.pdf",
          getDisplayTitle: () => "Supplementary Information",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDFs } = await import(
      "../../src/modules/zotero/item-resolver"
    );

    await expect(resolveItemPDFs(1)).resolves.toEqual([
      {
        zoteroItemID: 1,
        attachmentItemID: 10,
        pdfPath: "E:/Full Text PDF.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        zoteroItemID: 1,
        attachmentItemID: 13,
        pdfPath: "E:/supplementary.pdf",
        attachmentTitle: "Supplementary Information",
      },
    ]);
  });

  it("falls back to async and raw attachment paths when resolving PDFs", async () => {
    const itemMap = new Map<number, any>([
      [
        1,
        {
          getAttachments: () => [10, 11],
        },
      ],
      [
        10,
        {
          isPDFAttachment: () => true,
          attachmentContentType: "application/pdf",
          attachmentFilename: "full-text.pdf",
          getFilePathAsync: async () => null,
          getFilePath: () => null,
          attachmentPath: "E:/full-text.pdf",
          getDisplayTitle: () => "Full Text PDF",
        },
      ],
      [
        11,
        {
          isPDFAttachment: () => false,
          attachmentContentType: "application/pdf",
          attachmentFilename: "supplement.pdf",
          getFilePathAsync: async () => "E:/supplement.pdf",
          getDisplayTitle: () => "Supplementary Information",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDFs } = await import(
      "../../src/modules/zotero/item-resolver"
    );

    await expect(resolveItemPDFs(1)).resolves.toEqual([
      {
        zoteroItemID: 1,
        attachmentItemID: 10,
        pdfPath: "E:/full-text.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        zoteroItemID: 1,
        attachmentItemID: 11,
        pdfPath: "E:/supplement.pdf",
        attachmentTitle: "Supplementary Information",
      },
    ]);
  });

  it("resolves a standalone PDF attachment directly", async () => {
    const itemMap = new Map<number, any>([
      [
        20,
        {
          isPDFAttachment: () => false,
          isAttachment: () => true,
          attachmentContentType: "application/pdf",
          attachmentFilename: "standalone.pdf",
          getFilePathAsync: async () => "E:/standalone.pdf",
          getDisplayTitle: () => "Standalone PDF",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDFs } = await import(
      "../../src/modules/zotero/item-resolver"
    );

    await expect(resolveItemPDFs(20)).resolves.toEqual([
      {
        zoteroItemID: 20,
        attachmentItemID: 20,
        pdfPath: "E:/standalone.pdf",
        attachmentTitle: "Standalone PDF",
      },
    ]);
  });

  it("resolves a child PDF attachment back to its parent item metadata context", async () => {
    const itemMap = new Map<number, any>([
      [
        20,
        {
          isPDFAttachment: () => true,
          isAttachment: () => true,
          parentID: 7,
          attachmentContentType: "application/pdf",
          attachmentFilename: "child.pdf",
          getFilePathAsync: async () => "E:/child.pdf",
          getDisplayTitle: () => "Child PDF",
        },
      ],
      [
        7,
        {
          getDisplayTitle: () => "Parent Paper",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDF } = await import(
      "../../src/modules/zotero/item-resolver"
    );

    await expect(resolveItemPDF(20)).resolves.toEqual({
      zoteroItemID: 7,
      attachmentItemID: 20,
      pdfPath: "E:/child.pdf",
    });
  });
});
