import { describe, expect, it, vi } from "vitest";

import { openAttachmentOrSelectItem } from "../../src/modules/ui/zotero-open";

describe("zotero-open", () => {
  it("falls back to selecting the library item when no PDF reader open path is available", async () => {
    const selectItem = vi.fn();

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) =>
          id === 1
            ? {
                id: 1,
                isPDFAttachment: () => false,
              }
            : null,
      },
      getActiveZoteroPane: () => ({
        selectItem,
      }),
      Reader: {},
    });

    await openAttachmentOrSelectItem({
      zoteroItemID: 1,
    });

    expect(selectItem).toHaveBeenCalledWith(1);
  });
});
