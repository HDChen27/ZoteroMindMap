import { describe, expect, it } from "vitest";

import type { MindMapTree } from "../../../src/modules/domain/types";
import { treeToCanvasLayout } from "../../../src/modules/ui/canvas/tree-to-canvas";

function buildTree(documentType: "research" | "review" = "research"): MindMapTree {
  return {
    version: "1.0",
    generatedAt: "2026-06-06T00:00:00.000Z",
    source: {
      zoteroItemID: 1,
      documentType,
      paperMeta: {
        title: "Paper A",
        authors: ["Author A"],
        keywords: [],
        tags: [],
      },
    },
    root: {
      id: "root",
      type: "paper",
      title: "Paper A",
      children: [
        {
          id: "cat-1",
          type: "section",
          title: documentType === "review" ? "主题" : "创新点",
          children: [
            {
              id: "point-1",
              type: "insight",
              title: "Point 1",
              children: [],
              anchor: { zoteroItemID: 1 },
            },
          ],
          anchor: { zoteroItemID: 1 },
        },
        {
          id: "cat-2",
          type: "section",
          title: documentType === "review" ? "当前问题" : "实验方法",
          children: [
            {
              id: "point-2",
              type: "insight",
              title: "Point 2",
              children: [],
              anchor: { zoteroItemID: 1 },
            },
          ],
          anchor: { zoteroItemID: 1 },
        },
        {
          id: "cat-3",
          type: "section",
          title: documentType === "review" ? "展望" : "主要结论",
          children: [],
          anchor: { zoteroItemID: 1 },
        },
      ],
      anchor: { zoteroItemID: 1 },
      meta: { generatedBy: "llm" },
    },
  };
}

describe("treeToCanvasLayout", () => {
  it("places root, category, and point nodes in separate columns", () => {
    const layout = treeToCanvasLayout(buildTree());

    const root = layout.nodes.find((node) => node.id === "root");
    const category = layout.nodes.find((node) => node.id === "cat-1");
    const point = layout.nodes.find((node) => node.id === "point-1");

    expect(root).toBeDefined();
    expect(category).toBeDefined();
    expect(point).toBeDefined();
    expect(root?.type).toBe("root");
    expect(category?.type).toBe("category");
    expect(point?.type).toBe("point");
    expect(root!.x).toBeLessThan(category!.x);
    expect(category!.x).toBeLessThan(point!.x);
  });

  it("maps research sections to stable tones", () => {
    const layout = treeToCanvasLayout(buildTree("research"));

    expect(layout.nodes.find((node) => node.id === "cat-1")?.tone).toBe("green");
    expect(layout.nodes.find((node) => node.id === "cat-2")?.tone).toBe("amber");
    expect(layout.nodes.find((node) => node.id === "cat-3")?.tone).toBe("violet");
  });

  it("maps review sections to stable tones", () => {
    const layout = treeToCanvasLayout(buildTree("review"));

    expect(layout.nodes.find((node) => node.id === "cat-1")?.tone).toBe("blue");
    expect(layout.nodes.find((node) => node.id === "cat-2")?.tone).toBe("amber");
    expect(layout.nodes.find((node) => node.id === "cat-3")?.tone).toBe("green");
  });

  it("renders empty categories as canvas nodes", () => {
    const layout = treeToCanvasLayout(buildTree());

    const emptyCategory = layout.nodes.find((node) => node.id === "cat-3");

    expect(emptyCategory).toBeDefined();
    expect(emptyCategory?.type).toBe("category");
    expect(layout.edges.some((edge) => edge.toNodeId === "cat-3")).toBe(true);
  });
});
