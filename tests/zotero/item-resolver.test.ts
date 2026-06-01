import { afterEach, describe, expect, it, vi } from "vitest";

describe("resolveItemPDF", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("picks the first PDF attachment instead of the first attachment blindly", async () => {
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
          isPDFAttachment: () => false,
        },
      ],
      [
        11,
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
      attachmentItemID: 11,
      pdfPath: "E:/paper.pdf",
    });
  });
});
