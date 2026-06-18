import { afterEach, describe, expect, it, vi } from "vitest";

describe("getSummaryPrefs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("always returns chinese summary language even if an older pref stored english", async () => {
    vi.stubGlobal("Zotero", {
      Prefs: {
        get: vi.fn((key: string) => {
          if (String(key).endsWith(".summary.language")) {
            return "en";
          }
          return undefined;
        }),
      },
    });

    const { getSummaryPrefs } = await import("../src/modules/prefs");

    expect(getSummaryPrefs().language).toBe("zh-CN");
  });
});
