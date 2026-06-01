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
    expect(result.source.contentSource).toBe("cached-markdown");
  });

  it("marks a fresh MinerU parse as the active source", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 2,
        attachmentItemID: 3,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue(null),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn().mockResolvedValue({
        markdownText: "# Fresh Title\n\n## Abstract\n\nHello again.",
      }),
    };

    const result = await buildMindMapForItem(2, deps);

    expect(result.root.title).toBe("Fresh Title");
    expect(deps.parsePDFWithMinerU).toHaveBeenCalledTimes(1);
    expect(result.source.contentSource).toBe("mineru-markdown");
  });
});
