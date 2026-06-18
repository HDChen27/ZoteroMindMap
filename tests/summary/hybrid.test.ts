import { describe, expect, it, vi, afterEach } from "vitest";

import {
  maybeBuildHybridMindMapTree,
  shouldUseHybridSummary,
} from "../../src/modules/summary/hybrid";

const ruleTree = {
  version: "1.0" as const,
  generatedAt: "2026-06-06T00:00:00.000Z",
  source: {
    zoteroItemID: 1,
    contentSource: "mineru-markdown" as const,
    paperMeta: {
      title: "Paper A",
      authors: ["Author A"],
      keywords: ["zinc"],
      tags: ["锌电"],
      abstractNote: "We propose a new strategy.",
    },
  },
  root: {
    id: "paper-root",
    type: "paper" as const,
    title: "Paper A",
    summary: "Rule summary",
    highlights: ["Rule point"],
    children: [
      {
        id: "category-innovation",
        type: "section" as const,
        title: "创新点",
        summary: "Rule innovation",
        children: [
          {
            id: "point-innovation-0",
            type: "insight" as const,
            title: "Rule innovation point",
            summary: "Rule innovation evidence",
            highlights: ["Rule innovation evidence"],
            children: [],
            anchor: { zoteroItemID: 1, sourceBlockId: "b1" },
            meta: { generatedBy: "rule" as const },
          },
        ],
        meta: { generatedBy: "rule" as const },
      },
      {
        id: "category-method",
        type: "section" as const,
        title: "主要方法",
        summary: "Rule method",
        children: [
          {
            id: "point-method-0",
            type: "insight" as const,
            title: "Rule method point",
            summary: "Rule method evidence",
            highlights: ["Rule method evidence"],
            children: [],
            anchor: { zoteroItemID: 1, sourceBlockId: "b2" },
            meta: { generatedBy: "rule" as const },
          },
        ],
        meta: { generatedBy: "rule" as const },
      },
      {
        id: "category-conclusion",
        type: "section" as const,
        title: "主要结论",
        summary: "Rule conclusion",
        children: [
          {
            id: "point-conclusion-0",
            type: "insight" as const,
            title: "Rule conclusion point",
            summary: "Rule conclusion evidence",
            highlights: ["Rule conclusion evidence"],
            children: [],
            anchor: { zoteroItemID: 1, sourceBlockId: "b3" },
            meta: { generatedBy: "rule" as const },
          },
        ],
        meta: { generatedBy: "rule" as const },
      },
    ],
    meta: { generatedBy: "rule" as const },
  },
};

const ir = {
  frontmatter: {
    title: "Paper A",
    authors: ["Author A"],
    abstract: "We propose a new strategy.",
    keywords: ["zinc"],
  },
  sections: [],
  blocks: [],
};

describe("hybrid summary", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("only enables hybrid when the full endpoint config is present", () => {
    expect(
      shouldUseHybridSummary({
        apiKey: "sk",
        apiUrl: "https://api.deepseek.com",
        model: "deepseek-chat",
        language: "zh-CN",
        llmEnabled: true,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      }),
    ).toBe(true);

    expect(
      shouldUseHybridSummary({
        apiKey: "",
        apiUrl: "https://api.deepseek.com",
        model: "deepseek-chat",
        language: "zh-CN",
        llmEnabled: true,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      }),
    ).toBe(false);
  });

  it("rebuilds the rule tree into a hybrid tree from structured json", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  innovation: [
                    {
                      title: "新的界面设计",
                      summary: "提出了新的界面设计以提升稳定性。",
                      evidenceRefIds: ["point-innovation-0"],
                    },
                  ],
                  method: [],
                  conclusion: [
                    {
                      title: "性能显著提升",
                      summary: "循环性能和稳定性都有明显提升。",
                      evidenceRefIds: ["point-conclusion-0"],
                    },
                  ],
                }),
              },
            },
          ],
        }),
      }),
    );

    const tree = await maybeBuildHybridMindMapTree(ruleTree, ir, {
      apiKey: "sk",
      apiUrl: "https://api.deepseek.com",
      model: "deepseek-chat",
      language: "zh-CN",
      llmEnabled: true,
      fallbackToRule: true,
      temperature: "0.7",
      maxOutputTokens: "2048",
      maxInputChars: "12000",
      maxPointsPerCategory: "4",
      maxEvidencePerCategory: "5",
    });

    expect(tree.root.meta?.generatedBy).toBe("hybrid");
    expect(tree.root.children[0].children[0].title).toBe("新的界面设计");
    expect(tree.root.children[0].children[0].anchor?.sourceBlockId).toBe("b1");
    expect(tree.root.children[1].meta?.generatedBy).toBe("rule");
    expect(tree.root.children[2].children[0].summary).toContain("明显提升");
  });

  it("falls back to the rule tree when the endpoint fails and fallback is enabled", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      }),
    );

    const tree = await maybeBuildHybridMindMapTree(ruleTree, ir, {
      apiKey: "sk",
      apiUrl: "https://api.deepseek.com",
      model: "deepseek-chat",
      language: "zh-CN",
      llmEnabled: true,
      fallbackToRule: true,
      temperature: "0.7",
      maxOutputTokens: "2048",
      maxInputChars: "12000",
      maxPointsPerCategory: "4",
      maxEvidencePerCategory: "5",
    });

    expect(tree.root.meta?.generatedBy).toBe("rule");
    expect(tree.root.children[0].children[0].title).toBe(
      "Rule innovation point",
    );
  });
});
