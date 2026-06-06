import { describe, expect, it } from "vitest";

import { renderCanvas, renderCanvasStyles } from "../../../src/modules/ui/canvas/canvas-render";
import { treeToCanvasLayout } from "../../../src/modules/ui/canvas/tree-to-canvas";
import type { MindMapTree } from "../../../src/modules/domain/types";

function buildTree(): MindMapTree {
  return {
    version: "1.0",
    generatedAt: "2026-06-06T00:00:00.000Z",
    source: {
      zoteroItemID: 1,
      documentType: "research",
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
          id: "cat-innovation",
          type: "section",
          title: "创新点",
          children: [
            {
              id: "point-1",
              type: "insight",
              title: "Point 1",
              summary: "Should not appear",
              children: [],
              anchor: { zoteroItemID: 1 },
            },
          ],
          anchor: { zoteroItemID: 1 },
        },
      ],
      anchor: { zoteroItemID: 1 },
      meta: { generatedBy: "llm" },
    },
  };
}

describe("canvas-render", () => {
  it("renders one SVG edge layer and one HTML node layer", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "point-1");

    expect(html).toContain('class="zmm-canvas-toolbar"');
    expect(html).toContain('class="zmm-canvas-stage"');
    expect(html).toContain('class="zmm-canvas-edges"');
    expect(html).toContain('class="zmm-canvas-nodes"');
    expect(html).toContain('class="zmm-canvas-minimap"');
    expect(html).toContain('class="zmm-canvas-statusbar"');
    expect(html).toContain('data-node-id="root"');
    expect(html).toContain('data-node-id="cat-innovation"');
    expect(html).toContain('data-node-id="point-1"');
  });

  it("renders point cards as title-only nodes", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "point-1");

    expect(html).toContain("Point 1");
    expect(html).not.toContain("Should not appear");
  });

  it("exposes selected node styles and canvas styling hooks", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 24, y: 12, scale: 1.15 }, "point-1");
    const css = renderCanvasStyles();

    expect(html).toContain('data-selected="true"');
    expect(html).toContain("translate(24px, 12px) scale(1.15)");
    expect(html).toContain('data-action="fit"');
    expect(html).toContain("115%");
    expect(css).toContain(".zmm-canvas-shell");
    expect(css).toContain(".zmm-canvas-toolbar");
    expect(css).toContain(".zmm-canvas-minimap");
    expect(css).toContain(".zmm-canvas-node");
    expect(css).toContain(".zmm-canvas-path");
  });

  it("renders a detail drawer hook only for selected non-root nodes", () => {
    const layout = treeToCanvasLayout(buildTree());
    const pointHtml = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "point-1", {
      title: "Point 1",
      type: "insight",
      summary: "Point detail",
      keywords: ["zinc"],
      path: ["Paper A", "创新点"],
      levelLabel: "三级节点",
      relatedPaperCount: 1,
    });
    const rootHtml = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "root");

    expect(pointHtml).toContain('class="zmm-canvas-detail"');
    expect(pointHtml).toContain("Point detail");
    expect(pointHtml).toContain("三级节点");
    expect(pointHtml).toContain("1 篇");
    expect(pointHtml).toContain("关联图像/数据");
    expect(pointHtml).toContain("暂无关联图像");
    expect(pointHtml).toContain("备注");
    expect(rootHtml).not.toContain('class="zmm-canvas-detail"');
  });

  it("renders toolbar mode state with select active by default", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "point-1");

    expect(html).toContain('data-action="select"');
    expect(html).toContain('data-action="move"');
    expect(html).toContain('data-tool-mode="select"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-disabled="true"');
  });

  it("renders toolbar with move mode when requested", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, "point-1", undefined, "move");

    expect(html).toContain('data-tool-mode="move"');
    expect(html).toContain('data-action="move"');
    expect(html).toContain('data-active="true"');
  });
});
