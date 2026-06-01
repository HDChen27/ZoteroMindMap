import { describe, expect, it } from "vitest";

import { markdownToPaperIR } from "../../src/modules/parser/markdown-to-ir";

describe("markdownToPaperIR", () => {
  it("builds sections and blocks from mineru markdown", async () => {
    const markdown = [
      "# Title",
      "",
      "## Abstract",
      "",
      "This paper studies zinc batteries.",
      "",
      "## Results",
      "",
      "- Coulombic efficiency reached 99.1%",
    ].join("\n");

    const ir = await markdownToPaperIR(markdown, { zoteroItemID: 1 });

    expect(ir.frontmatter.title).toBe("Title");
    expect(ir.sections.map((section) => section.title)).toEqual([
      "Abstract",
      "Results",
    ]);
    expect(ir.blocks[0].type).toBe("paragraph");
    expect(ir.blocks[1].type).toBe("list");
  });
});
