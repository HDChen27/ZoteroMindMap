import { afterEach, describe, expect, it, vi } from "vitest";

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

    const { createMindMapWindowController } = await import(
      "../../src/modules/ui/mindmap-view"
    );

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

    const { createMindMapWindowController } = await import(
      "../../src/modules/ui/mindmap-view"
    );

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
        summaryPromptVersion: "llm-v9",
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
});
