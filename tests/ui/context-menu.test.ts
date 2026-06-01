import { afterEach, describe, expect, it, vi } from "vitest";

describe("registerMindMapContextMenu", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("registers one item menu and one tools menu with toolkit", async () => {
    const register = vi.fn();
    vi.stubGlobal("addon", {
      data: {
        config: {
          addonRef: "zoteromindmap",
        },
      },
    });
    vi.stubGlobal("ztoolkit", {
      Menu: {
        register,
      },
    });
    vi.stubGlobal("Zotero", {
      getActiveZoteroPane: vi.fn(),
    });

    const { registerMindMapContextMenu } = await import(
      "../../src/modules/ui/context-menu"
    );

    registerMindMapContextMenu();

    expect(register).toHaveBeenCalledTimes(2);
    expect(register.mock.calls[0][0]).toBe("item");
    expect(register.mock.calls[1][0]).toBe("menuTools");
    expect(register.mock.calls[0][1].label).toBe("Open Mind Map");
    expect(register.mock.calls[1][1].label).toBe("Open Mind Map");
  });
});
