import { describe, expect, it } from "vitest";

import { normalizeSectionType } from "../../src/modules/domain/section-normalizer";

describe("normalizeSectionType", () => {
  it("maps common paper headings", () => {
    expect(normalizeSectionType("Abstract")).toBe("abstract");
    expect(normalizeSectionType("Introduction")).toBe("introduction");
    expect(normalizeSectionType("Methods")).toBe("method");
    expect(normalizeSectionType("Results")).toBe("results");
    expect(normalizeSectionType("Discussion")).toBe("discussion");
    expect(normalizeSectionType("Conclusion")).toBe("conclusion");
  });

  it("falls back to other", () => {
    expect(normalizeSectionType("Appendix A")).toBe("other");
  });
});
