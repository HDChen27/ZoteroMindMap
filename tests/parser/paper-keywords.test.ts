import { describe, expect, it } from "vitest";

import {
  extractKeywordsFromKeywordLine,
  resolvePaperKeywords,
} from "../../src/modules/parser/paper-keywords";

describe("paper keywords", () => {
  it("extracts explicit keywords from keyword lines", () => {
    expect(
      extractKeywordsFromKeywordLine(
        "Keywords: zinc battery; electrolyte additive; interface engineering",
      ),
    ).toEqual([
      "zinc battery",
      "electrolyte additive",
      "interface engineering",
    ]);
  });

  it("infers keywords from title and abstract when explicit keywords are missing", () => {
    const keywords = resolvePaperKeywords({
      title: "Water-based zinc-ion battery anode interface engineering",
      explicitKeywords: [],
      abstractText:
        "This work improves the zinc anode interface and electrolyte stability in a water-based zinc-ion battery.",
      tags: ["锌电"],
      max: 5,
    });

    expect(keywords).toContain("zinc-ion battery");
    expect(keywords).toContain("anode interface");
    expect(keywords).not.toEqual(["锌电"]);
  });
});
