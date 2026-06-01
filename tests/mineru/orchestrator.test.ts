import { describe, expect, it, vi } from "vitest";

import { buildMindMapForItem } from "../../src/modules/mineru/orchestrator";

describe("buildMindMapForItem", () => {
  it("uses cached markdown and returns a tree", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 1,
        attachmentItemID: 2,
        pdfPath: "paper.pdf",
      }),
      readCache: vi
        .fn()
        .mockResolvedValue({ markdownText: "# Title\n\n## Abstract\n\nHello." }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Title");
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });
});
