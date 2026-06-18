import { describe, expect, it } from "vitest";

import { paperIRToMindMapTree } from "../../src/modules/parser/ir-to-mindmap";

describe("paperIRToMindMapTree", () => {
  it("creates a semantic three-branch summary tree", () => {
    const tree = paperIRToMindMapTree(
      {
        frontmatter: {
          title: "Paper",
          authors: ["A"],
          abstract: "We propose a new strategy to improve performance.",
          keywords: ["zinc"],
        },
        sections: [
          { id: "s1", title: "Abstract", level: 1, sectionType: "abstract" },
          { id: "s2", title: "Methods", level: 2, sectionType: "method" },
          { id: "s3", title: "Results", level: 2, sectionType: "results" },
        ],
        blocks: [
          {
            id: "b1",
            sectionId: "s1",
            type: "paragraph",
            text: "We propose a new strategy and first report a stable interface.",
          },
          {
            id: "b2",
            sectionId: "s2",
            type: "paragraph",
            text: "The material was prepared by a hydrothermal process and tested by CV.",
          },
          {
            id: "b3",
            sectionId: "s3",
            type: "paragraph",
            text: "Cycle life improved by 28% and the rate capability was enhanced.",
          },
        ],
      },
      { zoteroItemID: 1, attachmentItemID: 2 },
      {
        title: "Paper",
        authors: ["A"],
        keywords: ["zinc"],
        tags: ["zinc"],
        abstractNote: "We propose a new strategy to improve performance.",
      },
    );

    expect(tree.root.type).toBe("paper");
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(tree.source.paperMeta?.authors).toEqual(["A"]);
    expect(tree.root.children[0].children[0].type).toBe("insight");
    expect(tree.root.children[1].children[0].summary).toContain("prepared");
    expect(tree.root.children[2].highlights?.length).toBeGreaterThan(0);
    expect(tree.root.children[0].children[0].shortTitle).toBeTruthy();
    expect(
      Array.from(tree.root.children[0].children[0].shortTitle || "").length,
    ).toBeLessThanOrEqual(20);
    expect(tree.root.children[0].children[0].detail?.sourceTextZh).toContain(
      "stable interface",
    );
  });

  it("uses english category titles when english generation is selected", () => {
    const tree = paperIRToMindMapTree(
      {
        frontmatter: {
          title: "Paper",
          authors: ["A"],
          abstract: "We propose a new strategy to improve performance.",
          keywords: ["zinc"],
        },
        sections: [
          { id: "s1", title: "Abstract", level: 1, sectionType: "abstract" },
          { id: "s2", title: "Methods", level: 2, sectionType: "method" },
          { id: "s3", title: "Results", level: 2, sectionType: "results" },
        ],
        blocks: [
          {
            id: "b1",
            sectionId: "s1",
            type: "paragraph",
            text: "We propose a new strategy and first report a stable interface.",
          },
        ],
      },
      { zoteroItemID: 1, attachmentItemID: 2 },
      {
        title: "Paper",
        authors: ["A"],
        keywords: ["zinc"],
        tags: ["zinc"],
        abstractNote: "We propose a new strategy to improve performance.",
      },
      "en",
    );

    expect(tree.root.children.map((node) => node.title)).toEqual([
      "Key Innovations",
      "Experimental Methods",
      "Main Conclusions",
    ]);
  });
});
