import { describe, expect, it } from "vitest";

import { buildNodeFigureData } from "../../src/modules/parser/mindmap-node-detail";

describe("buildNodeFigureData", () => {
  it("dedupes figures by path and returns figure debug when no renderable asset exists", () => {
    const ir = {
      frontmatter: { title: "Paper", authors: [], keywords: [] },
      sections: [
        {
          id: "section-1",
          title: "Results",
          level: 2,
          sectionType: "results" as const,
        },
      ],
      blocks: [
        {
          id: "f1",
          sectionId: "section-1",
          type: "figure" as const,
          text: "Figure 1",
          assetPath: "data:image/png;base64,abc",
          page: 2,
        },
        {
          id: "f2",
          sectionId: "section-1",
          type: "figure" as const,
          text: "Figure 1",
          assetPath: "data:image/png;base64,abc",
          page: 2,
        },
        {
          id: "f3",
          sectionId: "section-1",
          type: "figure" as const,
          text: "Figure 2",
          assetPath: "images/figure-2.png",
          page: 3,
        },
      ],
    };

    const result = buildNodeFigureData(ir, {
      zoteroItemID: 1,
      markdownSectionId: "section-1",
    });
    expect(result.figures).toHaveLength(1);
    expect(result.figures[0].src).toBe("data:image/png;base64,abc");
    expect(result.debug).toBeUndefined();

    const missing = buildNodeFigureData(ir, {
      zoteroItemID: 1,
      markdownSectionId: "missing",
    });
    expect(missing.figures).toEqual([]);
    expect(missing.debug).toContain("FIGURE_DATA_MISSING");
  });
});
