import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildMindMapForItem,
  clearMindMapSessionTree,
} from "../../src/modules/mineru/orchestrator";

describe("buildMindMapForItem", () => {
  beforeEach(() => {
    clearMindMapSessionTree();
  });

  it("returns cached tree without resolving the PDF attachment", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Cached Title",
            children: [],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Cached Title");
    expect(deps.resolveItemPDF).not.toHaveBeenCalled();
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });

  it("reuses the in-memory tree for repeated opens in the same session", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 3,
        attachmentItemID: 4,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title\n\n## Abstract\n\nHello.",
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const first = await buildMindMapForItem(3, deps);
    const second = await buildMindMapForItem(3, deps);

    expect(second).toBe(first);
    expect(deps.readCache).toHaveBeenCalledTimes(1);
    expect(deps.resolveItemPDF).toHaveBeenCalledTimes(1);
  });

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
