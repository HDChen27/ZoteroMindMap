import { describe, expect, it } from "vitest";

import { renderCanvas, renderCanvasStyles } from "../../../src/modules/ui/canvas/canvas-render";
import { treeToCanvasLayout } from "../../../src/modules/ui/canvas/tree-to-canvas";
import type { MindMapTree } from "../../../src/modules/domain/types";

const frame = { x: 388, y: 120, width: 468, height: 604 };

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
              title: "Point 1 with a much longer sentence than the visible node label should allow",
              shortTitle: "Point 1",
              summary: "Should not appear",
              detail: {
                sourceTextZh: "原文内容",
                figures: [],
              },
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
  it("renders one SVG edge layer and one HTML node layer inside a shared CanvasWorld", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "point-1");

    expect(html).toContain('class="zmm-floating-toolbar zmm-canvas-toolbar"');
    expect(html).toContain('class="zmm-canvas-stage zmm-canvas-viewport-shell"');
    expect(html).toContain('class="zmm-canvas-viewport"');
    expect(html).toContain('class="zmm-canvas-world"');
    expect(html).toContain('class="zmm-svg-edges-layer zmm-canvas-edges"');
    expect(html).toContain('class="zmm-html-nodes-layer zmm-canvas-nodes"');
    expect(html).toContain('class="zmm-canvas-minimap"');
    expect(html).toContain('class="zmm-canvas-hint-bar zmm-canvas-statusbar"');
    expect(html).toContain('data-node-id="root"');
    expect(html).toContain('data-node-id="cat-innovation"');
    expect(html).toContain('data-node-id="point-1"');
    expect(html.indexOf('class="zmm-floating-toolbar zmm-canvas-toolbar"')).toBeLessThan(
      html.indexOf('class="zmm-canvas-world"'),
    );
  });

  it("renders point cards as title-only nodes", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "point-1");

    expect(html).toContain('<span class="zmm-canvas-point-title">Point 1</span>');
    expect(html).toContain('aria-label="Point 1 with a much longer sentence than the visible node label should allow"');
    expect(html).not.toContain("Should not appear");
  });

  it("exposes selected node styles and canvas styling hooks", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(
      layout,
      { x: 24, y: 12, scale: 1.15 },
      frame,
      true,
      "point-1",
    );
    const css = renderCanvasStyles();

    expect(html).toContain('data-selected="true"');
    expect(html).toContain("translate(24px, 12px) scale(1.15)");
    expect(html).toContain('data-action="fit"');
    expect(html).toContain("115%");
    expect(css).toContain(".zmm-canvas-shell");
    expect(css).toContain(".zmm-floating-toolbar");
    expect(css).toContain(".zmm-canvas-world");
    expect(css).toContain(".zmm-canvas-minimap");
    expect(css).toContain(".zmm-canvas-node");
    expect(css).toContain(".zmm-canvas-path");
    expect(css).toContain("top: 24px;");
    expect(css).toContain(".zmm-svg-edges-layer {");
    expect(css).toContain(".zmm-html-nodes-layer {");
    expect(css).toContain("z-index: 1;");
    expect(css).toContain("z-index: 2;");
    expect(css).toContain("width: 180px;");
  });

  it("does not render the detail panel inside the canvas shell", () => {
    const layout = treeToCanvasLayout(buildTree());
    const pointHtml = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "point-1");
    const rootHtml = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "root");

    expect(pointHtml).not.toContain('class="zmm-node-detail-panel"');
    expect(pointHtml).not.toContain('class="zmm-canvas-detail"');
    expect(rootHtml).not.toContain('class="zmm-canvas-detail"');
  });

  it("renders toolbar mode state with select active by default", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "point-1");

    expect(html).toContain('data-action="select"');
    expect(html).toContain('data-action="toggle-paper-drawer"');
    expect(html).toContain('data-tool-mode="select"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-disabled="true"');
    expect(html).toContain("选择/移动");
    expect(html).toContain("文献");
  });

  it("keeps a single primary toolbar tool active when requested", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(
      layout,
      { x: 0, y: 0, scale: 1 },
      frame,
      true,
      "point-1",
      undefined,
      "select",
    );

    expect(html).toContain('data-tool-mode="select"');
    expect(html).toContain('data-active="true"');
    expect(html).not.toContain('data-action="move"');
  });

  it("avoids native button elements for nodes and floating controls in Zotero dialogs", () => {
    const layout = treeToCanvasLayout(buildTree());
    const html = renderCanvas(layout, { x: 0, y: 0, scale: 1 }, frame, true, "point-1");

    expect(html).not.toContain("<button");
    expect(html).toContain('role="button"');
    expect(html).toContain('tabindex="0"');
  });
});
