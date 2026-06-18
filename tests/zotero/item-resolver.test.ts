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

    const { resolveItemPDF } =
      await import("../../src/modules/zotero/item-resolver");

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

    const { resolveItemPDFs } =
      await import("../../src/modules/zotero/item-resolver");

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

    const { resolveItemPDFs } =
      await import("../../src/modules/zotero/item-resolver");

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

    const { resolveItemPDFs } =
      await import("../../src/modules/zotero/item-resolver");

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

    const { resolveItemPDF } =
      await import("../../src/modules/zotero/item-resolver");

    await expect(resolveItemPDF(20)).resolves.toEqual({
      zoteroItemID: 7,
      attachmentItemID: 20,
      pdfPath: "E:/child.pdf",
    });
  });

  it("prefers the main full-text PDF over supporting information attachments", async () => {
    const itemMap = new Map<number, any>([
      [
        30,
        {
          getAttachments: () => [301, 302, 303],
          getField: (field: string) =>
            field === "title"
              ? "Multifunctional etching strategy for passivation-Free Zn Anode"
              : field === "DOI"
                ? "10.1016/j.ensm.2025.104350"
                : "",
        },
      ],
      [
        301,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/si.pdf",
          getDisplayTitle: () => "Supporting Information",
          attachmentFilename: "supporting-information.pdf",
        },
      ],
      [
        302,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/full-text.pdf",
          getDisplayTitle: () => "Full Text PDF",
          attachmentFilename: "full-text.pdf",
        },
      ],
      [
        303,
        {
          isPDFAttachment: () => false,
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDF, selectPrimaryFullTextAttachment } =
      await import("../../src/modules/zotero/item-resolver");

    const candidates = await (
      await import("../../src/modules/zotero/item-resolver")
    ).resolveItemPDFs(30);
    const selected = selectPrimaryFullTextAttachment(
      candidates,
      itemMap.get(30),
    );

    expect(selected.attachment.attachmentItemID).toBe(302);
    expect(selected.reason).toContain("full text");
    await expect(resolveItemPDF(30)).resolves.toEqual({
      zoteroItemID: 30,
      attachmentItemID: 302,
      pdfPath: "E:/full-text.pdf",
    });
  });

  it("keeps the only PDF when an item has a single readable pdf attachment", async () => {
    const itemMap = new Map<number, any>([
      [
        40,
        {
          getAttachments: () => [401, 402],
        },
      ],
      [
        401,
        {
          isPDFAttachment: () => false,
        },
      ],
      [
        402,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/only.pdf",
          getDisplayTitle: () => "Only PDF",
          attachmentFilename: "only.pdf",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const { resolveItemPDF, resolveItemPDFs, selectPrimaryFullTextAttachment } =
      await import("../../src/modules/zotero/item-resolver");

    const candidates = await resolveItemPDFs(40);
    const selected = selectPrimaryFullTextAttachment(
      candidates,
      itemMap.get(40),
    );

    expect(selected.attachment.attachmentItemID).toBe(402);
    expect(selected.reason).toContain("single readable pdf");
    await expect(resolveItemPDF(40)).resolves.toEqual({
      zoteroItemID: 40,
      attachmentItemID: 402,
      pdfPath: "E:/only.pdf",
    });
  });

  it("returns selection details for the chosen primary pdf and ignored attachments", async () => {
    const itemMap = new Map<number, any>([
      [
        50,
        {
          getAttachments: () => [501, 502, 503],
          getField: (field: string) =>
            field === "title" ? "Electrolyte Regulation for Zinc Anodes" : "",
        },
      ],
      [
        501,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/si.pdf",
          getDisplayTitle: () => "Supporting Information",
          attachmentFilename: "supporting-information.pdf",
        },
      ],
      [
        502,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/main.pdf",
          getDisplayTitle: () => "Full Text PDF",
          attachmentFilename: "full-text.pdf",
        },
      ],
      [
        503,
        {
          isPDFAttachment: () => true,
          getFilePath: () => "E:/snapshot.pdf",
          getDisplayTitle: () => "Snapshot",
          attachmentFilename: "snapshot.pdf",
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const itemResolver = await import("../../src/modules/zotero/item-resolver");

    expect(typeof itemResolver.resolvePrimaryItemPDF).toBe("function");
    if (typeof itemResolver.resolvePrimaryItemPDF !== "function") {
      return;
    }

    await expect(itemResolver.resolvePrimaryItemPDF(50)).resolves.toMatchObject(
      {
        attachment: {
          zoteroItemID: 50,
          attachmentItemID: 502,
          pdfPath: "E:/main.pdf",
          attachmentTitle: "Full Text PDF",
        },
        otherAttachmentCount: 2,
        reason: expect.stringContaining("full text"),
        ignoredAttachments: [
          expect.objectContaining({
            attachmentItemID: 501,
            attachmentTitle: "Supporting Information",
          }),
          expect.objectContaining({
            attachmentItemID: 503,
            attachmentTitle: "Snapshot",
          }),
        ],
      },
    );
  });
});
