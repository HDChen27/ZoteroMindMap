import { describe, expect, it } from "vitest";

import type { MindMapTree } from "../../../src/modules/domain/types";
import { treeToCanvasLayout } from "../../../src/modules/ui/canvas/tree-to-canvas";

function buildTree(
  documentType: "research" | "review" = "research",
): MindMapTree {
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
      title:
        "Multifunctional etching strategy for passivation-Free Zn Anode with 3D surface architecture and (101) preferred orientation",
      shortTitle: "错误根标题",
      children: [
        {
          id: "cat-1",
          type: "section",
          title: documentType === "review" ? "主题" : "创新点",
          shortTitle: "错误分类",
          children: [
            {
              id: "point-1",
              type: "insight",
              title: "首次利用 DL-酒石酸蚀刻实现(101)晶面暴露",
              shortTitle: "DL-酒石酸蚀刻暴露(101)晶面实现更均匀沉积",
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

    expect(layout.nodes.find((node) => node.id === "cat-1")?.tone).toBe(
      "green",
    );
    expect(layout.nodes.find((node) => node.id === "cat-2")?.tone).toBe(
      "amber",
    );
    expect(layout.nodes.find((node) => node.id === "cat-3")?.tone).toBe(
      "violet",
    );
  });

  it("maps review sections to stable tones", () => {
    const layout = treeToCanvasLayout(buildTree("review"));

    expect(layout.nodes.find((node) => node.id === "cat-1")?.tone).toBe("blue");
    expect(layout.nodes.find((node) => node.id === "cat-2")?.tone).toBe(
      "amber",
    );
    expect(layout.nodes.find((node) => node.id === "cat-3")?.tone).toBe(
      "green",
    );
  });

  it("renders empty categories as canvas nodes", () => {
    const layout = treeToCanvasLayout(buildTree());

    const emptyCategory = layout.nodes.find((node) => node.id === "cat-3");

    expect(emptyCategory).toBeDefined();
    expect(emptyCategory?.type).toBe("category");
    expect(layout.edges.some((edge) => edge.toNodeId === "cat-3")).toBe(true);
  });

  it("keeps root/category titles untruncated and only shortens leaf labels", () => {
    const layout = treeToCanvasLayout(buildTree());

    expect(layout.nodes.find((node) => node.id === "root")?.label).toContain(
      "Multifunctional etching strategy",
    );
    expect(layout.nodes.find((node) => node.id === "cat-1")?.label).toBe(
      "创新点",
    );
    expect(layout.nodes.find((node) => node.id === "point-1")?.label).toBe(
      "DL-酒石酸蚀刻暴露(101)晶面实现…",
    );
  });

  it("keeps all leaf nodes under the same category instead of collapsing them", () => {
    const layout = treeToCanvasLayout({
      ...buildTree(),
      root: {
        ...buildTree().root,
        children: [
          {
            id: "cat-long",
            type: "section",
            title: "当前问题",
            children: [
              {
                id: "point-long-1",
                type: "insight",
                title:
                  "缺乏高电位高容量结构稳定且具备长循环寿命的锌离子电池阴极材料设计策略",
                shortTitle: "高容量结构稳定性不足",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
              {
                id: "point-long-2",
                type: "insight",
                title:
                  "反应机制复杂且伴随界面副反应、枝晶沉积与副产物累积等多因素耦合问题",
                shortTitle: "副反应与枝晶耦合",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
              {
                id: "point-long-3",
                type: "insight",
                title:
                  "开发新型电解液与结构调控策略以兼顾倍率性能、稳定性与实际应用潜力",
                shortTitle: "电解液与结构协同设计",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
            ],
            anchor: { zoteroItemID: 1 },
          },
        ],
      },
    });

    const points = layout.nodes
      .filter((node) => node.type === "point")
      .sort((a, b) => a.y - b.y);

    expect(points).toHaveLength(3);
    expect(points[0].height).toBe(56);
    expect(points[1].y).toBeGreaterThanOrEqual(
      points[0].y + points[0].height + 20,
    );
    expect(points[2].y).toBeGreaterThanOrEqual(
      points[1].y + points[1].height + 20,
    );
    expect(points.map((point) => point.label)).toEqual([
      "高容量结构稳定性不足",
      "副反应与枝晶耦合",
      "电解液与结构协同设计",
    ]);
  });
});
