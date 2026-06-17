import { afterEach, describe, expect, it, vi } from "vitest";

import type { MindMapTree } from "../../src/modules/domain/types";
import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";

function buildTree(): MindMapTree {
  return {
    version: "1.0",
    generatedAt: "2026-06-13T00:00:00.000Z",
    source: {
      zoteroItemID: 30,
      attachmentItemID: 302,
      summaryMode: "llm",
      summaryLanguage: "zh-CN",
      summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
      summaryModel: "gpt-4.1",
      documentType: "research",
      contentSource: "mineru-markdown",
      markdownHash: "hash-1",
      paperMeta: {
        title: "Paper A",
        authors: [],
        keywords: [],
        tags: [],
      },
    },
    root: {
      id: "paper-root",
      type: "paper",
      title: "Paper A",
      children: [],
      meta: {
        generatedBy: "llm",
      },
    },
  };
}

describe("openMindMapForItem", () => {
  afterEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses the richer primary pdf resolver and logs selected plus ignored attachments", async () => {
    const controller = {
      log: vi.fn(),
      showLoading: vi.fn(),
      showTree: vi.fn(),
      showError: vi.fn(),
    };
    const resolvePrimaryItemPDF = vi.fn().mockResolvedValue({
      attachment: {
        zoteroItemID: 30,
        attachmentItemID: 302,
        pdfPath: "E:/full-text.pdf",
        attachmentTitle: "Full Text PDF",
      },
      otherAttachmentCount: 1,
      reason: "matched full text attachment heuristics",
      ignoredAttachments: [
        {
          attachmentItemID: 301,
          attachmentTitle: "Supporting Information",
          pdfPath: "E:/si.pdf",
          reason: "deprioritized supporting information attachment",
        },
      ],
    });
    const resolveItemPDF = vi.fn().mockResolvedValue({
      zoteroItemID: 30,
      attachmentItemID: 302,
      pdfPath: "E:/full-text.pdf",
    });
    const openMindMapFromParsedDocument = vi
      .fn()
      .mockResolvedValue(buildTree());

    vi.doMock("../../src/modules/prefs", () => ({
      isMindMapDebugLoggingEnabled: () => false,
      getSummaryPrefs: () => ({
        apiUrl: "https://api.example.com/v1",
        model: "gpt-4.1",
      }),
    }));
    vi.doMock("../../src/modules/summary/mindmap-cache", () => ({
      clearMindMapCacheEntry: vi.fn(),
      loadMindMapCache: vi.fn().mockResolvedValue(null),
      saveMindMapCache: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("../../src/modules/mineru/parsed-document-cache", () => ({
      loadParsedDocumentCache: vi.fn().mockResolvedValue({
        sourceHash: "hash-1",
      }),
    }));
    vi.doMock("../../src/modules/summary/open-mindmap-service", () => ({
      openMindMapFromParsedDocument,
    }));
    vi.doMock("../../src/modules/summary/generate-mindmap-service", () => ({
      generateMindMapFromParsedDocument: vi.fn(),
    }));
    vi.doMock("../../src/modules/domain/pipeline-error", async () => {
      const actual = await vi.importActual<
        typeof import("../../src/modules/domain/pipeline-error")
      >("../../src/modules/domain/pipeline-error");
      return actual;
    });
    vi.doMock("../../src/modules/zotero/item-resolver", () => ({
      resolvePrimaryItemPDF,
      resolveItemPDF,
    }));
    vi.doMock("../../src/modules/zotero/paper-metadata", () => ({
      getPaperMetadata: vi.fn().mockReturnValue({
        title: "Paper A",
        authors: [],
        keywords: [],
        tags: [],
      }),
    }));
    vi.doMock("../../src/modules/ui/mindmap-view", () => ({
      createMindMapWindowController: vi.fn().mockReturnValue(controller),
    }));

    vi.stubGlobal("Zotero", {
      Items: {
        get: vi.fn().mockReturnValue({
          getDisplayTitle: () => "Paper A",
        }),
      },
    });
    vi.stubGlobal("ztoolkit", {
      log: vi.fn(),
      ProgressWindow: class {
        createLine() {
          return this;
        }

        show() {
          return this;
        }
      },
    });

    const { openMindMapForItem } =
      await import("../../src/modules/ui/commands");

    await openMindMapForItem(30);

    expect(resolvePrimaryItemPDF).toHaveBeenCalledWith(30);
    expect(resolveItemPDF).not.toHaveBeenCalled();
    expect(openMindMapFromParsedDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        zoteroItemID: 30,
        attachmentItemID: 302,
      }),
    );

    const logs = controller.log.mock.calls.map(([message]) => String(message));
    expect(
      logs.some((message) => message.includes("selectedAttachmentId=302")),
    ).toBe(true);
    expect(
      logs.some((message) =>
        message.includes("selectedAttachmentTitle=Full Text PDF"),
      ),
    ).toBe(true);
    expect(
      logs.some((message) =>
        message.includes(
          "selectionReason=matched full text attachment heuristics",
        ),
      ),
    ).toBe(true);
    expect(
      logs.some(
        (message) =>
          message.includes("ignored attachment") &&
          message.includes("Supporting Information"),
      ),
    ).toBe(true);
  });

  it("logs attachment selection, cache read, and total timing fields", async () => {
    const controller = {
      log: vi.fn(),
      showLoading: vi.fn(),
      showTree: vi.fn(),
      showError: vi.fn(),
    };
    const resolvePrimaryItemPDF = vi.fn().mockResolvedValue({
      attachment: {
        zoteroItemID: 30,
        attachmentItemID: 302,
        pdfPath: "E:/full-text.pdf",
        attachmentTitle: "Full Text PDF",
      },
      otherAttachmentCount: 0,
      reason: "single readable pdf",
      ignoredAttachments: [],
    });

    vi.spyOn(Date, "now")
      .mockImplementationOnce(() => 1000)
      .mockImplementationOnce(() => 1012)
      .mockImplementationOnce(() => 1024)
      .mockImplementationOnce(() => 1037)
      .mockImplementationOnce(() => 1062)
      .mockImplementationOnce(() => 1099);

    vi.doMock("../../src/modules/prefs", () => ({
      isMindMapDebugLoggingEnabled: () => false,
      getSummaryPrefs: () => ({
        apiUrl: "https://api.example.com/v1",
        model: "gpt-4.1",
      }),
    }));
    vi.doMock("../../src/modules/summary/mindmap-cache", () => ({
      clearMindMapCacheEntry: vi.fn(),
      loadMindMapCache: vi.fn().mockResolvedValue(null),
      saveMindMapCache: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("../../src/modules/mineru/parsed-document-cache", () => ({
      loadParsedDocumentCache: vi.fn().mockResolvedValue({
        sourceHash: "hash-1",
      }),
    }));
    vi.doMock("../../src/modules/summary/open-mindmap-service", () => ({
      openMindMapFromParsedDocument: vi.fn().mockResolvedValue(buildTree()),
    }));
    vi.doMock("../../src/modules/summary/generate-mindmap-service", () => ({
      generateMindMapFromParsedDocument: vi.fn(),
    }));
    vi.doMock("../../src/modules/domain/pipeline-error", async () => {
      const actual = await vi.importActual<
        typeof import("../../src/modules/domain/pipeline-error")
      >("../../src/modules/domain/pipeline-error");
      return actual;
    });
    vi.doMock("../../src/modules/zotero/item-resolver", () => ({
      resolvePrimaryItemPDF,
      resolveItemPDF: vi.fn(),
    }));
    vi.doMock("../../src/modules/zotero/paper-metadata", () => ({
      getPaperMetadata: vi.fn().mockReturnValue({
        title: "Paper A",
        authors: [],
        keywords: [],
        tags: [],
      }),
    }));
    vi.doMock("../../src/modules/ui/mindmap-view", () => ({
      createMindMapWindowController: vi.fn().mockReturnValue(controller),
    }));

    vi.stubGlobal("Zotero", {
      Items: {
        get: vi.fn().mockReturnValue({
          getDisplayTitle: () => "Paper A",
        }),
      },
    });
    vi.stubGlobal("ztoolkit", {
      log: vi.fn(),
      ProgressWindow: class {
        createLine() {
          return this;
        }

        show() {
          return this;
        }
      },
    });

    const { openMindMapForItem } =
      await import("../../src/modules/ui/commands");

    await openMindMapForItem(30);

    const logs = controller.log.mock.calls.map(([message]) => String(message));
    expect(
      logs.some((message) => message.includes("attachmentSelectionMs=12")),
    ).toBe(true);
    expect(logs.some((message) => message.includes("cacheReadMs=25"))).toBe(
      true,
    );
    expect(logs.some((message) => message.includes("totalMs=99"))).toBe(true);
  });

  it("deduplicates repeated opens by item before attachment selection finishes", async () => {
    const resolvePrimaryItemPDF = vi.fn();
    const firstController = {
      log: vi.fn(),
      showLoading: vi.fn(),
      showTree: vi.fn(),
      showError: vi.fn(),
    };
    const secondController = {
      log: vi.fn(),
      showLoading: vi.fn(),
      showTree: vi.fn(),
      showError: vi.fn(),
    };
    let releaseSelection: ((value: unknown) => void) | null = null;
    const selectionPromise = new Promise((resolve) => {
      releaseSelection = resolve;
    });
    resolvePrimaryItemPDF.mockReturnValue(selectionPromise);

    vi.doMock("../../src/modules/prefs", () => ({
      isMindMapDebugLoggingEnabled: () => false,
      getSummaryPrefs: () => ({
        apiUrl: "https://api.example.com/v1",
        model: "gpt-4.1",
      }),
    }));
    vi.doMock("../../src/modules/summary/mindmap-cache", () => ({
      clearMindMapCacheEntry: vi.fn(),
      loadMindMapCache: vi.fn().mockResolvedValue(null),
      saveMindMapCache: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("../../src/modules/mineru/parsed-document-cache", () => ({
      loadParsedDocumentCache: vi.fn().mockResolvedValue({
        sourceHash: "hash-1",
      }),
    }));
    const openMindMapFromParsedDocument = vi
      .fn()
      .mockResolvedValue(buildTree());
    vi.doMock("../../src/modules/summary/open-mindmap-service", () => ({
      openMindMapFromParsedDocument,
    }));
    vi.doMock("../../src/modules/summary/generate-mindmap-service", () => ({
      generateMindMapFromParsedDocument: vi.fn(),
    }));
    vi.doMock("../../src/modules/domain/pipeline-error", async () => {
      const actual = await vi.importActual<
        typeof import("../../src/modules/domain/pipeline-error")
      >("../../src/modules/domain/pipeline-error");
      return actual;
    });
    vi.doMock("../../src/modules/zotero/item-resolver", () => ({
      resolvePrimaryItemPDF,
      resolveItemPDF: vi.fn(),
    }));
    vi.doMock("../../src/modules/zotero/paper-metadata", () => ({
      getPaperMetadata: vi.fn().mockReturnValue({
        title: "Paper A",
        authors: [],
        keywords: [],
        tags: [],
      }),
    }));
    vi.doMock("../../src/modules/ui/mindmap-view", () => ({
      createMindMapWindowController: vi
        .fn()
        .mockImplementationOnce(() => firstController)
        .mockImplementationOnce(() => secondController),
    }));

    vi.stubGlobal("Zotero", {
      Items: {
        get: vi.fn().mockReturnValue({
          getDisplayTitle: () => "Paper A",
        }),
      },
    });
    vi.stubGlobal("ztoolkit", {
      log: vi.fn(),
      ProgressWindow: class {
        createLine() {
          return this;
        }

        show() {
          return this;
        }
      },
    });

    const { openMindMapForItem } =
      await import("../../src/modules/ui/commands");

    const first = openMindMapForItem(30);
    const second = openMindMapForItem(30);

    releaseSelection?.({
      attachment: {
        zoteroItemID: 30,
        attachmentItemID: 302,
        pdfPath: "E:/full-text.pdf",
        attachmentTitle: "Full Text PDF",
      },
      otherAttachmentCount: 0,
      reason: "single readable pdf",
      ignoredAttachments: [],
    });

    await Promise.all([first, second]);

    expect(resolvePrimaryItemPDF).toHaveBeenCalledTimes(1);
    expect(openMindMapFromParsedDocument).toHaveBeenCalledTimes(1);
    expect(firstController.showTree).toHaveBeenCalledTimes(1);
    expect(secondController.showTree).toHaveBeenCalledTimes(1);
    const secondLogs = secondController.log.mock.calls.map(([message]) =>
      String(message),
    );
    expect(
      secondLogs.some((message) => message.includes("复用进行中的条目任务")),
    ).toBe(true);
  });

  it("forwards cache diagnostics and llm metrics into the open logs", async () => {
    const controller = {
      log: vi.fn(),
      showLoading: vi.fn(),
      showTree: vi.fn(),
      showError: vi.fn(),
    };
    const resolvePrimaryItemPDF = vi.fn().mockResolvedValue({
      attachment: {
        zoteroItemID: 30,
        attachmentItemID: 302,
        pdfPath: "E:/full-text.pdf",
        attachmentTitle: "Full Text PDF",
      },
      otherAttachmentCount: 0,
      reason: "single readable pdf",
      ignoredAttachments: [],
    });
    const openMindMapFromParsedDocument = vi
      .fn()
      .mockImplementation(async (deps) => {
        deps.onDiagnostic?.({
          stage: "mindmap-cache",
          status: "invalid",
          code: "MINDMAP_CACHE_INCOMPLETE",
          detail: "tree has no leaf nodes",
        });
        const parsedDocument = await deps.loadParsedDocument();
        return deps.generateMindMap(parsedDocument);
      });
    const generateMindMapFromParsedDocument = vi
      .fn()
      .mockImplementation(async (_document, _prefs, _metadata, telemetry) => {
        telemetry?.onMetric?.("promptBuildMs", 12);
        telemetry?.onMetric?.("llmRequestMs", 48);
        return buildTree();
      });

    vi.doMock("../../src/modules/prefs", () => ({
      isMindMapDebugLoggingEnabled: () => false,
      getSummaryPrefs: () => ({
        apiUrl: "https://api.example.com/v1",
        model: "gpt-4.1",
      }),
    }));
    vi.doMock("../../src/modules/summary/mindmap-cache", () => ({
      clearMindMapCacheEntry: vi.fn(),
      loadMindMapCache: vi.fn().mockResolvedValue(null),
      saveMindMapCache: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("../../src/modules/mineru/parsed-document-cache", () => ({
      loadParsedDocumentCache: vi.fn().mockResolvedValue({
        itemId: 30,
        attachmentItemId: 302,
        sourceHash: "hash-1",
      }),
    }));
    vi.doMock("../../src/modules/summary/open-mindmap-service", () => ({
      openMindMapFromParsedDocument,
    }));
    vi.doMock("../../src/modules/summary/generate-mindmap-service", () => ({
      generateMindMapFromParsedDocument,
    }));
    vi.doMock("../../src/modules/domain/pipeline-error", async () => {
      const actual = await vi.importActual<
        typeof import("../../src/modules/domain/pipeline-error")
      >("../../src/modules/domain/pipeline-error");
      return actual;
    });
    vi.doMock("../../src/modules/zotero/item-resolver", () => ({
      resolvePrimaryItemPDF,
      resolveItemPDF: vi.fn(),
    }));
    vi.doMock("../../src/modules/zotero/paper-metadata", () => ({
      getPaperMetadata: vi.fn().mockReturnValue({
        title: "Paper A",
        authors: [],
        keywords: [],
        tags: [],
      }),
    }));
    vi.doMock("../../src/modules/ui/mindmap-view", () => ({
      createMindMapWindowController: vi.fn().mockReturnValue(controller),
    }));

    vi.stubGlobal("Zotero", {
      Items: {
        get: vi.fn().mockReturnValue({
          getDisplayTitle: () => "Paper A",
        }),
      },
    });
    vi.stubGlobal("ztoolkit", {
      log: vi.fn(),
      ProgressWindow: class {
        createLine() {
          return this;
        }

        show() {
          return this;
        }
      },
    });

    const { openMindMapForItem } =
      await import("../../src/modules/ui/commands");

    await openMindMapForItem(30);

    const logs = controller.log.mock.calls.map(([message]) => String(message));
    expect(
      logs.some(
        (message) =>
          message.includes("stage=mindmap-cache") &&
          message.includes("code=MINDMAP_CACHE_INCOMPLETE"),
      ),
    ).toBe(true);
    expect(logs.some((message) => message.includes("promptBuildMs=12"))).toBe(
      true,
    );
    expect(logs.some((message) => message.includes("llmRequestMs=48"))).toBe(
      true,
    );
  });
});
