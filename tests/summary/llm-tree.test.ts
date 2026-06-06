import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildLLMMindMapTree,
  shouldUseLLMSummary,
} from "../../src/modules/summary/llm-tree";

const ir = {
  frontmatter: {
    title: "Paper A",
    authors: ["Author A"],
    abstract: "We propose a new strategy for Zn anodes.",
    keywords: ["zinc"],
  },
  sections: [
    { id: "s1", title: "Abstract", level: 1, sectionType: "abstract" as const },
    { id: "s2", title: "Methods", level: 2, sectionType: "method" as const },
    { id: "s3", title: "Results", level: 2, sectionType: "results" as const },
  ],
  blocks: [
    {
      id: "b1",
      sectionId: "s1",
      type: "paragraph" as const,
      text: "We propose a new strategy for stable Zn anodes.",
    },
    {
      id: "b2",
      sectionId: "s2",
      type: "paragraph" as const,
      text: "The materials were prepared by a hydrothermal route and annealed before testing.",
    },
    {
      id: "b3",
      sectionId: "s3",
      type: "paragraph" as const,
      text: "The cycle life and rate capability improved significantly.",
    },
  ],
};

describe("llm summary", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("only enables llm summary when the endpoint config is complete", () => {
    expect(
      shouldUseLLMSummary({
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
      shouldUseLLMSummary({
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

  it("builds a research tree directly from llm json", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  documentType: "research",
                  paperSummary: "文章聚焦锌负极结构设计。",
                  sections: {
                    innovation: [
                      {
                        title: "新的界面设计",
                        summary: "提出新的界面设计以提升稳定性。",
                      },
                    ],
                    method: [
                      {
                        title: "水热法",
                        summary: "通过水热合成并结合退火完成材料制备。",
                      },
                    ],
                    conclusion: [
                      {
                        title: "循环性能提升",
                        summary: "循环寿命和倍率性能均明显提升。",
                      },
                    ],
                  },
                }),
              },
            },
          ],
        }),
      }),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      {
        zoteroItemID: 1,
        attachmentItemID: 2,
      },
      {
        title: "Paper A",
        authors: ["Author A"],
        keywords: ["zinc"],
        tags: ["锌电"],
        abstractNote: "We propose a new strategy for Zn anodes.",
      },
      {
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
      },
    );

    expect(tree.root.meta?.generatedBy).toBe("llm");
    expect(tree.source.summaryMode).toBe("llm");
    expect(tree.source.documentType).toBe("research");
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(tree.root.children[1].children[0].title).toBe("水热法");
  });

  it("builds a review tree with review-specific sections", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  documentType: "review",
                  paperSummary: "This review focuses on Zn anode design.",
                  sections: {
                    topic: [
                      {
                        title: "Zn anode design",
                        summary: "The review centers on 3D host and interface regulation.",
                      },
                    ],
                    problems: [
                      {
                        title: "Side reactions",
                        summary: "Dendrites, HER and passivation remain major challenges.",
                      },
                    ],
                    outlook: [
                      {
                        title: "Rational 3D hosts",
                        summary: "Future work should design stable 3D hosts with targeted regulation.",
                      },
                    ],
                  },
                }),
              },
            },
          ],
        }),
      }),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 3 },
      {
        title: "Review A",
        authors: ["Author A"],
        keywords: ["zinc"],
        tags: [],
        abstractNote: "This review focuses on Zn anode design.",
      },
      {
        apiKey: "sk",
        apiUrl: "https://api.deepseek.com",
        model: "deepseek-chat",
        language: "en",
        llmEnabled: true,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      },
    );

    expect(tree.source.documentType).toBe("review");
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "Topic",
      "Current Problems",
      "Outlook",
    ]);
  });
});
