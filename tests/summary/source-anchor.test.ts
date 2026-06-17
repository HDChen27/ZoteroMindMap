import { describe, expect, it } from "vitest";

import type { PaperIR } from "../../src/modules/domain/types";
import {
  convertMinerUBBoxToZoteroRects,
  resolveSourceAnchor,
} from "../../src/modules/summary/source-anchor";

const ir: PaperIR = {
  frontmatter: { title: "Paper", authors: [], keywords: [] },
  sections: [
    { id: "s1", title: "Results", level: 1, sectionType: "results" },
    { id: "s2", title: "Conclusion", level: 1, sectionType: "conclusion" },
  ],
  blocks: [
    {
      id: "p1-b1",
      sectionId: "s1",
      type: "paragraph",
      text: "Repeated evidence appears here but this is page one.",
      page: 1,
      bbox: [10, 20, 110, 60],
    },
    {
      id: "p3-b7",
      sectionId: "s1",
      type: "paragraph",
      text: "Repeated evidence appears here but this is page three.",
      page: 3,
      bbox: [30, 40, 180, 88],
    },
    {
      id: "p5-b2",
      sectionId: "s2",
      type: "paragraph",
      text: "The complete conclusion sentence reports stable cycling and suppressed dendrite growth.",
      page: 5,
    },
  ],
};

describe("source-anchor", () => {
  it("converts 1-based PaperIR page to 0-based Zotero pageIndex without double subtracting", () => {
    const anchor = resolveSourceAnchor(ir, {
      zoteroItemID: 1,
      attachmentItemID: 2,
      sectionId: "s1",
      sourceBlockIds: ["p1-b1"],
      sourceQuote: "Repeated evidence appears here but this is page one.",
    });

    expect(anchor).toMatchObject({
      pageStart: 1,
      pageIndex: 0,
      sourceBlockId: "p1-b1",
      matchMethod: "block-id",
      precision: "block",
      confidence: 1,
    });
  });

  it("uses sourceBlockIds to choose the correct duplicate text page", () => {
    const anchor = resolveSourceAnchor(ir, {
      zoteroItemID: 1,
      attachmentItemID: 2,
      sectionId: "s1",
      sourceBlockIds: ["p3-b7"],
      sourceQuote: "Repeated evidence appears here",
    });

    expect(anchor.sourceBlockId).toBe("p3-b7");
    expect(anchor.pageIndex).toBe(2);
    expect(anchor.rects).toEqual([[30, 40, 180, 88]]);
  });

  it("matches an exact sourceQuote to the correct block", () => {
    const anchor = resolveSourceAnchor(ir, {
      zoteroItemID: 1,
      attachmentItemID: 2,
      sectionId: "s2",
      sourceQuote: "stable cycling and suppressed dendrite growth",
    });

    expect(anchor).toMatchObject({
      sourceBlockId: "p5-b2",
      pageIndex: 4,
      matchMethod: "exact-quote",
      precision: "page",
    });
  });

  it("does not fabricate a precise block when fuzzy matching is below threshold", () => {
    const anchor = resolveSourceAnchor(ir, {
      zoteroItemID: 1,
      attachmentItemID: 2,
      sectionId: "s1",
      sourceQuote: "unrelated phrase that does not exist",
    });

    expect(anchor.sourceBlockId).toBeUndefined();
    expect(anchor.rects).toBeUndefined();
    expect(anchor.matchMethod).toBe("page-only");
    expect(anchor.precision).toBe("page");
    expect(anchor.confidence).toBeLessThan(0.78);
  });

  it("keeps MinerU bbox conversion centralized", () => {
    expect(convertMinerUBBoxToZoteroRects({ bbox: [1, 2, 3, 4] })).toEqual([
      [1, 2, 3, 4],
    ]);
    expect(convertMinerUBBoxToZoteroRects({})).toBeUndefined();
  });
});
