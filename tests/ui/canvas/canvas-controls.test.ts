import { describe, expect, it } from "vitest";

import {
  clampScale,
  fitViewportToBounds,
  panViewportBy,
  resetViewport,
  zoomViewportBy,
} from "../../../src/modules/ui/canvas/canvas-controls";

describe("canvas-controls", () => {
  it("clamps zoom values into the supported range", () => {
    expect(clampScale(0.05)).toBe(0.35);
    expect(clampScale(1.2)).toBe(1.2);
    expect(clampScale(5)).toBe(2.5);
  });

  it("zooms viewport while preserving translation", () => {
    const next = zoomViewportBy({ x: 10, y: 20, scale: 1 }, 0.4);

    expect(next.x).toBe(10);
    expect(next.y).toBe(20);
    expect(next.scale).toBe(1.4);
  });

  it("pans viewport by the provided delta", () => {
    expect(panViewportBy({ x: 10, y: -5, scale: 1 }, 24, 16)).toEqual({
      x: 34,
      y: 11,
      scale: 1,
    });
  });

  it("resets viewport to the default origin and scale", () => {
    expect(resetViewport()).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it("fits bounds into a viewport with padding", () => {
    const next = fitViewportToBounds(
      { x: 80, y: 120, width: 920, height: 520 },
      { width: 1200, height: 800 },
    );

    expect(next.scale).toBeGreaterThan(0.35);
    expect(next.scale).toBeLessThanOrEqual(2.5);
    expect(Number.isFinite(next.x)).toBe(true);
    expect(Number.isFinite(next.y)).toBe(true);
    expect(next.x).not.toBe(0);
    expect(next.y).not.toBe(0);
  });
});
