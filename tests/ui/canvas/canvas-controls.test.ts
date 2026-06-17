import { describe, expect, it } from "vitest";

import * as controls from "../../../src/modules/ui/canvas/canvas-controls";

describe("canvas-controls", () => {
  it("clamps zoom values into the supported range", () => {
    expect(controls.clampScale(0.05)).toBe(0.35);
    expect(controls.clampScale(1.2)).toBe(1.2);
    expect(controls.clampScale(5)).toBe(2.5);
  });

  it("zooms viewport while preserving translation", () => {
    const next = controls.zoomViewportBy({ x: 10, y: 20, scale: 1 }, 0.4);

    expect(next.x).toBe(10);
    expect(next.y).toBe(20);
    expect(next.scale).toBe(1.4);
  });

  it("zooms around the mouse anchor without moving the world point under the cursor", () => {
    const next = controls.zoomViewportAt(
      { x: 120, y: 80, scale: 1 },
      1.2,
      320,
      240,
    );
    const worldXBefore = (320 - 120) / 1;
    const worldYBefore = (240 - 80) / 1;
    const worldXAfter = (320 - next.x) / next.scale;
    const worldYAfter = (240 - next.y) / next.scale;

    expect(next.scale).toBe(1.2);
    expect(worldXAfter).toBeCloseTo(worldXBefore, 6);
    expect(worldYAfter).toBeCloseTo(worldYBefore, 6);
  });

  it("pans viewport by the provided delta", () => {
    expect(controls.panViewportBy({ x: 10, y: -5, scale: 1 }, 24, 16)).toEqual({
      x: 34,
      y: 11,
      scale: 1,
    });
  });

  it("resets viewport to the default origin and scale", () => {
    expect(controls.resetViewport()).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it("fits bounds into a viewport with padding", () => {
    const next = controls.fitViewportToBounds(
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

  it("fits bounds into a visible center frame between floating side panels", () => {
    expect("fitViewportToVisibleFrame" in controls).toBe(true);

    const fitViewportToVisibleFrame = (
      controls as typeof controls & {
        fitViewportToVisibleFrame: (
          bounds: { x: number; y: number; width: number; height: number },
          frame: { x: number; y: number; width: number; height: number },
        ) => { x: number; y: number; scale: number };
      }
    ).fitViewportToVisibleFrame;

    const bounds = { x: 80, y: 188, width: 960, height: 284 };
    const frame = { x: 388, y: 120, width: 468, height: 604 };
    const next = fitViewportToVisibleFrame(bounds, frame);
    const left = bounds.x * next.scale + next.x;
    const right = (bounds.x + bounds.width) * next.scale + next.x;
    const top = bounds.y * next.scale + next.y;
    const bottom = (bounds.y + bounds.height) * next.scale + next.y;

    expect(next.scale).toBeGreaterThanOrEqual(0.35);
    expect(left).toBeGreaterThanOrEqual(frame.x);
    expect(right).toBeLessThanOrEqual(frame.x + frame.width);
    expect(top).toBeGreaterThanOrEqual(frame.y);
    expect(bottom).toBeLessThanOrEqual(frame.y + frame.height);
  });

  it("preserves scale and shifts content left when the right detail panel narrows the frame", () => {
    const shiftViewportLeftToFitFrameRight = (
      controls as typeof controls & {
        shiftViewportLeftToFitFrameRight: (
          bounds: { x: number; y: number; width: number; height: number },
          viewport: { x: number; y: number; scale: number },
          frame: { x: number; y: number; width: number; height: number },
        ) => { x: number; y: number; scale: number };
      }
    ).shiftViewportLeftToFitFrameRight;

    expect(typeof shiftViewportLeftToFitFrameRight).toBe("function");

    const viewport = { x: 120, y: 48, scale: 1.25 };
    const bounds = { x: 80, y: 100, width: 900, height: 360 };
    const frame = { x: 360, y: 72, width: 680, height: 600 };
    const next = shiftViewportLeftToFitFrameRight(bounds, viewport, frame);
    const nextRight = (bounds.x + bounds.width) * next.scale + next.x;

    expect(next.scale).toBe(viewport.scale);
    expect(next.y).toBe(viewport.y);
    expect(next.x).toBeLessThan(viewport.x);
    expect(nextRight).toBe(frame.x + frame.width);
  });

  it("does not move the viewport when content already clears the right detail panel", () => {
    const shiftViewportLeftToFitFrameRight = (
      controls as typeof controls & {
        shiftViewportLeftToFitFrameRight: (
          bounds: { x: number; y: number; width: number; height: number },
          viewport: { x: number; y: number; scale: number },
          frame: { x: number; y: number; width: number; height: number },
        ) => { x: number; y: number; scale: number };
      }
    ).shiftViewportLeftToFitFrameRight;

    const viewport = { x: -160, y: 32, scale: 0.9 };
    const bounds = { x: 80, y: 100, width: 620, height: 280 };
    const frame = { x: 360, y: 72, width: 680, height: 600 };

    expect(shiftViewportLeftToFitFrameRight(bounds, viewport, frame)).toEqual(
      viewport,
    );
  });
});
