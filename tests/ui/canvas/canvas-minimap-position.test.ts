import { describe, expect, it } from "vitest";

import {
  MINIMAP_DEFAULT_LEFT,
  MINIMAP_DRAWER_AVOID_LEFT,
  getMinimapLeft,
} from "../../../src/modules/ui/canvas/canvas-minimap-position";

describe("canvas-minimap-position", () => {
  it("keeps the minimap at the default left position when the paper drawer is closed", () => {
    expect(
      getMinimapLeft({
        paperDrawerOpen: false,
        stageHeight: 820,
        drawerTop: 104,
        drawerHeight: 620,
      }),
    ).toBe(MINIMAP_DEFAULT_LEFT);
  });

  it("keeps the minimap in place when the open drawer does not extend into the minimap area", () => {
    expect(
      getMinimapLeft({
        paperDrawerOpen: true,
        stageHeight: 1100,
        drawerTop: 104,
        drawerHeight: 420,
      }),
    ).toBe(MINIMAP_DEFAULT_LEFT);
  });

  it("pushes the minimap right only when the open drawer would overlap it in a smaller window", () => {
    expect(
      getMinimapLeft({
        paperDrawerOpen: true,
        stageHeight: 820,
        drawerTop: 104,
        drawerHeight: 620,
      }),
    ).toBe(MINIMAP_DRAWER_AVOID_LEFT);
  });
});
