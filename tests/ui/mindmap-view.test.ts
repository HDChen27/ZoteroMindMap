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
});
