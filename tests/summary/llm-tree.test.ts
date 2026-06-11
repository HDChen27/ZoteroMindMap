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
                        shortTitle: "界面设计",
                        summary: "提出新的界面设计以提升稳定性。",
                        sourceTextZh: "原文指出通过新的界面设计提升锌负极稳定性。",
                        sourceSectionId: "s3",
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
    expect(tree.root.children[0].children[0].shortTitle).toBe("界面设计");
    expect(tree.root.children[0].children[0].detail?.sourceTextZh).toContain("原文指出");
    expect(tree.root.children[0].children[0].anchor?.markdownSectionId).toBe("s3");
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

  it("accepts review sections returned as an array with single-string topic and outlook points", async () => {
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
                  paperSummary: "文章聚焦锌负极结构设计。",
                  sections: [
                    {
                      id: "topic",
                      title: "主题",
                      points: "锌负极结构设计",
                    },
                    {
                      id: "problems",
                      title: "当前问题",
                      points: [
                        "枝晶生长导致电池短路和失效",
                        "析氢反应引起电池膨胀和性能下降",
                      ],
                    },
                    {
                      id: "outlook",
                      title: "展望",
                      points: "通过界面工程和3D基底协同提升稳定性",
                    },
                  ],
                }),
              },
            },
          ],
        }),
      }),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 4 },
      {
        title: "Review B",
        authors: ["Author B"],
        keywords: ["zinc"],
        tags: [],
        abstractNote: "文章聚焦锌负极结构设计。",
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

    expect(tree.root.children[0].children[0].title).toBe("锌负极结构设计");
    expect(tree.root.children[1].children).toHaveLength(2);
    expect(tree.root.children[2].children[0].title).toContain("通过界面工程");
  });

  it("accepts chinese top-level keys and nested points from the llm response", async () => {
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
                  paperSummary: "文章聚焦界面调控。",
                  创新点: {
                    points: [
                      {
                        title: "界面调控策略",
                        summary: "提出新的表面调控策略以抑制副反应。",
                      },
                    ],
                  },
                  实验方法: [
                    {
                      method: "刻蚀法",
                      flow: "采用化学刻蚀结合晶面暴露完成负极构建。",
                    },
                  ],
                  主要结论: [
                    "实现了稳定循环并揭示了界面保护机制。",
                  ],
                }),
              },
            },
          ],
        }),
      }),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 5, attachmentItemID: 6 },
      {
        title: "Paper B",
        authors: ["Author B"],
        keywords: ["zinc"],
        tags: [],
        abstractNote: "文章聚焦界面调控。",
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

    expect(tree.root.children[0].children[0].title).toBe("界面调控策略");
    expect(tree.root.children[1].children[0].title).toBe("刻蚀法");
    expect(tree.root.children[2].children[0].summary).toContain("稳定循环");
  });

  it("uses summary text as the visible point title when methods are returned without explicit method names", async () => {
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
                  paperSummary: "文章聚焦界面调控。",
                  sections: {
                    innovation: [
                      {
                        title: "界面调控策略",
                        summary: "提出新的表面调控策略以抑制副反应。",
                      },
                    ],
                    method: [
                      {
                        summary: "采用化学刻蚀结合晶面暴露完成负极构建。",
                      },
                    ],
                    conclusion: [
                      {
                        title: "稳定循环",
                        summary: "实现了稳定循环并揭示了界面保护机制。",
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
      { zoteroItemID: 5, attachmentItemID: 6 },
      {
        title: "Paper C",
        authors: ["Author C"],
        keywords: ["zinc"],
        tags: [],
        abstractNote: "文章聚焦界面调控。",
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

    expect(tree.root.children[1].children[0].title).toContain("采用化学刻蚀结合晶面暴露");
  });
});
