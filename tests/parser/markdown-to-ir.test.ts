import { describe, expect, it } from "vitest";

import { markdownToPaperIR } from "../../src/modules/parser/markdown-to-ir";

describe("markdownToPaperIR", () => {
  it("captures markdown image blocks as figure blocks with asset paths", async () => {
    const ir = await markdownToPaperIR(
      [
        "# Paper",
        "",
        "## Results",
        "",
        "![Figure 1](images/figure-1.png)",
        "",
        "Figure 1. Morphology of the Zn anode after cycling.",
      ].join("\n"),
      { zoteroItemID: 1 },
    );

    expect(ir.blocks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "figure",
          assetPath: "images/figure-1.png",
        }),
      ]),
    );
  });
});
