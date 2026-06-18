import { describe, expect, it } from "vitest";

import {
  OVERLAY_ANIMATION_MS,
  buildHorizontalPanelMotionStyle,
  getAnimatedNumberValue,
  isTimedAnimationActive,
} from "../../src/modules/ui/overlay-animation";

describe("overlay-animation", () => {
  it("computes a left panel opening motion from off-screen to visible", () => {
    const style = buildHorizontalPanelMotionStyle({
      side: "left",
      hiddenOffsetPx: 344,
      nowMs: OVERLAY_ANIMATION_MS / 2,
      transition: {
        fromOpen: false,
        toOpen: true,
        startedAtMs: 0,
      },
    });

    expect(style).toContain("opacity:0.875");
    expect(style).toContain("transform:translateX(-43px)");
    expect(style).toContain("pointer-events:none");
  });

  it("computes a right panel closing motion from visible to off-screen", () => {
    const style = buildHorizontalPanelMotionStyle({
      side: "right",
      hiddenOffsetPx: 414,
      nowMs: OVERLAY_ANIMATION_MS / 2,
      transition: {
        fromOpen: true,
        toOpen: false,
        startedAtMs: 0,
      },
    });

    expect(style).toContain("opacity:0.125");
    expect(style).toContain("transform:translateX(362px)");
    expect(style).toContain("pointer-events:none");
  });

  it("interpolates animated numeric values such as minimap left offsets", () => {
    expect(
      getAnimatedNumberValue({
        fallbackValue: 32,
        nowMs: OVERLAY_ANIMATION_MS / 2,
        transition: {
          fromValue: 32,
          toValue: 380,
          startedAtMs: 0,
        },
      }),
    ).toBe(337);
  });

  it("marks timed transitions inactive after the animation duration", () => {
    expect(
      isTimedAnimationActive({
        nowMs: OVERLAY_ANIMATION_MS - 1,
        startedAtMs: 0,
      }),
    ).toBe(true);
    expect(
      isTimedAnimationActive({
        nowMs: OVERLAY_ANIMATION_MS,
        startedAtMs: 0,
      }),
    ).toBe(false);
  });
});
