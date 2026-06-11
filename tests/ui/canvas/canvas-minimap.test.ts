import { describe, expect, it } from "vitest";

import { buildMinimapModel } from "../../../src/modules/ui/canvas/canvas-minimap";
import type { CanvasLayout } from "../../../src/modules/ui/canvas/canvas-types";

const layout: CanvasLayout = {
  nodes: [
    {
      id: "root",
      treeNodeId: "root",
      type: "root",
      title: "Root",
      label: "Root",
      x: 80,
      y: 120,
      width: 220,
      height: 96,
      tone: "blue",
    },
    {
      id: "child",
      treeNodeId: "child",
      type: "point",
      title: "Child",
      label: "Child",
      x: 620,
      y: 220,
      width: 260,
      height: 52,
      tone: "green",
    },
  ],
  edges: [
    {
      id: "root->child",
      fromNodeId: "root",
      toNodeId: "child",
      tone: "green",
    },
  ],
  bounds: {
    x: 80,
    y: 120,
    width: 800,
    height: 152,
  },
};

describe("canvas-minimap", () => {
  it("keeps the viewport rectangle inside the preview by using minimapBounds that include visibleWorldRect", () => {
    const model = buildMinimapModel(
      layout,
      { x: -640, y: -360, scale: 0.42 },
      { x: 356, y: 132, width: 820, height: 556 },
    );

    expect(model.viewport.x).toBeGreaterThanOrEqual(model.preview.x);
    expect(model.viewport.y).toBeGreaterThanOrEqual(model.preview.y);
    expect(model.viewport.x + model.viewport.width).toBeLessThanOrEqual(
      model.preview.x + model.preview.width,
    );
    expect(model.viewport.y + model.viewport.height).toBeLessThanOrEqual(
      model.preview.y + model.preview.height,
    );
  });
});
