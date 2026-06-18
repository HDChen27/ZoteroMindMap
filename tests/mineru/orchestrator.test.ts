import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MindMapPipelineError } from "../../src/modules/domain/pipeline-error";
import {
  buildMindMapForItem,
  buildMindMapForResolvedAttachment,
  clearMindMapSessionTree,
} from "../../src/modules/mineru/orchestrator";
import {
  buildLLMResponsePayload,
  buildValidCachedTree,
  llmPrefs,
} from "./orchestrator-fixtures";

function stubLLMResponse(...contents: string[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: contents.shift() } }],
      }),
    })),
  );
}

function stubLLMHTTPFailure(status = 502) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      status,
    }),
  );
}

describe("buildMindMapForItem", () => {
  beforeEach(() => {
    clearMindMapSessionTree();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reuses a schema-valid llm cached tree without resolving the pdf", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title",
        tree: buildValidCachedTree(),
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Cached Title");
    expect(deps.resolveItemPDF).not.toHaveBeenCalled();
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });

  it("rebuilds an invalid cached tree from cached markdown when llm prefs are available", async () => {
    stubLLMResponse(buildLLMResponsePayload());
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new route.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          ...buildValidCachedTree(),
          root: {
            ...buildValidCachedTree().root,
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
              },
            ],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
      getSummaryPrefs: () => llmPrefs,
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Title");
    expect(result.root.children.map((node) => node.children.length)).toEqual([
      2, 2, 2,
    ]);
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
    expect(deps.resolveItemPDF).not.toHaveBeenCalled();
  });

  it("throws LLM_CONFIG_MISSING when cache is invalid and pure llm config is absent", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title\n\n## Abstract\n\nHello.",
        tree: {
          ...buildValidCachedTree(),
          root: {
            ...buildValidCachedTree().root,
            children: [],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    await expect(buildMindMapForItem(1, deps)).rejects.toMatchObject<
      Partial<MindMapPipelineError>
    >({
      code: "LLM_CONFIG_MISSING",
    });
  });

  it("refreshes stale relative figure refs by resolving and reparsing the pdf", async () => {
    stubLLMResponse(buildLLMResponsePayload());
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 2,
        attachmentItemID: 3,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Results\n\n![Figure 1](images/figure-1.png)",
        tree: buildValidCachedTree(),
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn().mockResolvedValue({
        markdownText:
          "# Fresh Title\n\n## Results\n\n![Figure 1](data:image/png;base64,abc)\n\nFigure 1. Morphology.",
      }),
      getSummaryPrefs: () => llmPrefs,
    };

    const result = await buildMindMapForItem(2, deps);

    expect(deps.resolveItemPDF).toHaveBeenCalledTimes(1);
    expect(deps.parsePDFWithMinerU).toHaveBeenCalledTimes(1);
    expect(result.source.contentSource).toBe("mineru-markdown");
    expect(deps.writeCache).toHaveBeenCalledTimes(2);
    expect(deps.writeCache).toHaveBeenNthCalledWith(
      1,
      2,
      expect.objectContaining({
        markdownText: expect.stringContaining("# Fresh Title"),
      }),
    );
    expect(deps.writeCache).toHaveBeenNthCalledWith(
      2,
      2,
      expect.objectContaining({ tree: result }),
    );
  });

  it("reuses the in-memory tree for repeated opens in the same session", async () => {
    stubLLMResponse(buildLLMResponsePayload());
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
      getSummaryPrefs: () => llmPrefs,
    };

    const first = await buildMindMapForItem(3, deps);
    const second = await buildMindMapForItem(3, deps);

    expect(second).toBe(first);
    expect(deps.readCache).toHaveBeenCalledTimes(1);
    expect(deps.resolveItemPDF).toHaveBeenCalledTimes(1);
  });

  it("writes attachment cache and mirrors primary attachment into item cache", async () => {
    stubLLMResponse(buildLLMResponsePayload());
    const writeCache = vi.fn();

    const result = await buildMindMapForResolvedAttachment(
      {
        zoteroItemID: 8,
        attachmentItemID: 81,
        pdfPath: "paper.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        readAttachmentCache: vi.fn().mockResolvedValue(null),
        writeAttachmentCache: writeCache,
        writeItemCache: writeCache,
        parsePDFWithMinerU: vi.fn().mockResolvedValue({
          markdownText:
            "# Attachment Title\n\n## Abstract\n\nBody.\n\n## Results\n\nPerformance improved.",
        }),
        getSummaryPrefs: () => llmPrefs,
      },
      { mirrorToItemCache: true },
    );

    expect(result.root.title).toBe("Attachment Title");
    expect(writeCache).toHaveBeenNthCalledWith(
      1,
      { zoteroItemID: 8, attachmentItemID: 81 },
      expect.objectContaining({
        markdownText: expect.stringContaining("# Attachment Title"),
      }),
    );
    expect(writeCache).toHaveBeenNthCalledWith(
      2,
      8,
      expect.objectContaining({
        markdownText: expect.stringContaining("# Attachment Title"),
      }),
    );
  });

  it("writes MinerU markdown before llm generation so failures can be retried from cache", async () => {
    stubLLMHTTPFailure();
    const writeCache = vi.fn();

    await expect(
      buildMindMapForResolvedAttachment(
        {
          zoteroItemID: 9,
          attachmentItemID: 91,
          pdfPath: "paper.pdf",
          attachmentTitle: "Full Text PDF",
        },
        {
          readAttachmentCache: vi.fn().mockResolvedValue(null),
          writeAttachmentCache: writeCache,
          parsePDFWithMinerU: vi.fn().mockResolvedValue({
            markdownText:
              "# MinerU Title\n\n## Abstract\n\nWe propose a new route for zinc anodes.\n\n## Results\n\n![Figure 1](data:image/png;base64,abc)\n\nFigure 1. Morphology.\n\nThe cycle stability improved significantly.",
          }),
          getSummaryPrefs: () => llmPrefs,
        },
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_REQUEST_FAILED",
    });

    expect(writeCache).toHaveBeenCalledWith(
      { zoteroItemID: 9, attachmentItemID: 91 },
      expect.objectContaining({
        markdownText: expect.stringContaining("data:image/png;base64,abc"),
      }),
    );
  });
});
