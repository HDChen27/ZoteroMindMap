import { describe, expect, it } from "vitest";

import { paperIRToMindMapTree } from "../../src/modules/parser/ir-to-mindmap";

describe("paperIRToMindMapTree", () => {
  it("creates concise point-based section and insight nodes", () => {
    const tree = paperIRToMindMapTree(
      {
        frontmatter: { title: "Paper", authors: [], keywords: [] },
        sections: [
          { id: "s1", title: "Results", level: 2, sectionType: "results" },
        ],
        blocks: [
          {
            id: "b1",
            sectionId: "s1",
            type: "paragraph",
            text: "Cycle life improved by 28%.",
          },
        ],
      },
      { zoteroItemID: 1 },
    );

    expect(tree.root.type).toBe("paper");
    expect(tree.root.children[0].type).toBe("section");
    expect(tree.root.children[0].children[0].type).toBe("insight");
    expect(tree.root.children[0].children[0].children).toHaveLength(0);
    expect(tree.root.highlights?.length).toBeGreaterThan(0);
    expect(tree.root.children[0].highlights?.length).toBeGreaterThan(0);
  });
});
