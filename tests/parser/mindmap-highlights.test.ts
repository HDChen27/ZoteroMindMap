import { describe, expect, it } from "vitest";

import {
  extractMindMapHighlights,
  summarizeMindMapText,
} from "../../src/modules/parser/mindmap-highlights";

describe("mindmap-highlights", () => {
  it("extracts a few concise points from long text", () => {
    const points = extractMindMapHighlights(
      [
        "The study improves cycle stability significantly.",
        "It suppresses dendrite growth and parasitic reactions.",
        "The device retains nearly 100% capacity after 120,000 cycles.",
      ].join(" "),
      2,
    );

    expect(points).toHaveLength(2);
    expect(points[0]).toContain("cycle stability");
  });

  it("summarizes text into a short readable line", () => {
    const summary = summarizeMindMapText(
      "The study improves cycle stability significantly. It suppresses dendrite growth.",
    );

    expect(summary).toContain("cycle stability");
  });
});
