import { describe, expect, it } from "vitest";

import { markdownToPaperIR } from "../../src/modules/parser/markdown-to-ir";

describe("markdownToPaperIR", () => {
  it("captures markdown image blocks as figure blocks with asset paths and following captions", async () => {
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
          text: "Figure 1. Morphology of the Zn anode after cycling.",
        }),
      ]),
    );
  });

  it("uses stable incremental fallback captions for multiple uncaptained figures", async () => {
    const ir = await markdownToPaperIR(
      [
        "# Paper",
        "",
        "## Results",
        "",
        "![](images/figure-a.png)",
        "",
        "![](images/figure-b.png)",
      ].join("\n"),
      { zoteroItemID: 2 },
    );

    const figures = ir.blocks.filter((block) => block.type === "figure");
    expect(figures.map((block) => block.text)).toEqual([
      "Figure 1",
      "Figure 2",
    ]);
  });
});
