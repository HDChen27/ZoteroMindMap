import { describe, expect, it } from "vitest";

import {
  captureScrollPositions,
  restoreScrollPositions,
} from "../../src/modules/ui/mindmap-scroll";

describe("mindmap-scroll", () => {
  it("restores scroll positions for marked panels after rerender", () => {
    const main = {
      dataset: { scrollId: "main" },
      scrollTop: 240,
      scrollLeft: 16,
    };
    const detail = {
      dataset: { scrollId: "detail" },
      scrollTop: 480,
      scrollLeft: 0,
    };
    const root = {
      querySelectorAll: () => [main, detail],
    };

    const positions = captureScrollPositions(root as unknown as HTMLElement);

    const nextMain = {
      dataset: { scrollId: "main" },
      scrollTop: 0,
      scrollLeft: 0,
    };
    const nextDetail = {
      dataset: { scrollId: "detail" },
      scrollTop: 0,
      scrollLeft: 0,
    };
    const rerenderedRoot = {
      querySelectorAll: () => [nextMain, nextDetail],
    };

    restoreScrollPositions(
      rerenderedRoot as unknown as HTMLElement,
      positions,
    );

    expect(nextMain.scrollTop).toBe(240);
    expect(nextMain.scrollLeft).toBe(16);
    expect(nextDetail.scrollTop).toBe(480);
  });
});
