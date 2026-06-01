import { afterEach, describe, expect, it, vi } from "vitest";

describe("registerMindMapItemPaneSection", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("registers item pane l10n IDs with addon prefix", async () => {
    const registerSection = vi.fn();
    vi.stubGlobal("addon", {
      data: {
        config: {
          addonID: "zotero-mindmap@chenhaodong.dev",
          addonRef: "zoteromindmap",
        },
      },
    });
    vi.stubGlobal("Zotero", {
      ItemPaneManager: {
        registerSection,
      },
    });

    const { registerMindMapItemPaneSection } = await import(
      "../../src/modules/ui/item-pane"
    );

    registerMindMapItemPaneSection();

    expect(registerSection).toHaveBeenCalledTimes(1);
    const config = registerSection.mock.calls[0][0];
    expect(config.header.l10nID).toBe("zoteromindmap-item-section-mindmap-head-text");
    expect(config.sidenav.l10nID).toBe(
      "zoteromindmap-item-section-mindmap-sidenav-tooltip",
    );
  });
});
