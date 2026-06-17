import { afterEach, describe, expect, it, vi } from "vitest";
import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";

describe("mindmap-view", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("opens the Zotero window at the medium default size", async () => {
    const open = vi.fn();

    class FakeDialog {
      addCell() {
        return this;
      }

      setDialogData() {
        return this;
      }

      open(...args: unknown[]) {
        open(...args);
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      "ZoteroMindMap",
      expect.objectContaining({
        centerscreen: true,
        resizable: true,
        fitContent: false,
        width: 1280,
        height: 820,
        noDialogMode: true,
      }),
    );
  });

  it("logs layoutMs and renderMs when the tree is displayed", async () => {
    const log = vi.fn();
    const root = {
      innerHTML: "",
      dataset: {},
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn(),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log,
    });
    vi.spyOn(Date, "now")
      .mockImplementationOnce(() => 1000)
      .mockImplementationOnce(() => 1008)
      .mockImplementationOnce(() => 1008)
      .mockImplementationOnce(() => 1016);

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: true,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        attachmentItemID: 2,
        summaryMode: "llm",
        summaryLanguage: "zh-CN",
        summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
        summaryModel: "gpt-4.1",
        documentType: "research",
        contentSource: "mineru-markdown",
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
    });

    expect(
      log.mock.calls.some(
        ([scope, message]) =>
          scope === "ZoteroMindMap" &&
          String(message).includes("layoutMs=8 renderMs=8"),
      ),
    ).toBe(true);
  });

  it("collapses floating detail cards on blank canvas click without changing zoom", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    const root = {
      innerHTML: "",
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn(),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      isNodeDetailOpen,
      isPaperDrawerOpen,
      setMindMapViewport,
      setNodeDetailOpen,
      setPaperDrawerOpen,
      viewState,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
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
    });

    const viewport = { x: 120, y: 48, scale: 1.33 };
    setMindMapViewport(viewport);
    setPaperDrawerOpen(true);
    setNodeDetailOpen(true);

    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isPaperDrawerOpen()).toBe(false);
    expect(isNodeDetailOpen()).toBe(false);
    expect(viewState.viewport).toEqual(viewport);
  });
});
