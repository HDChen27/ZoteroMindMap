import { afterEach, describe, expect, it, vi } from "vitest";

import { MindMapPipelineError } from "../../src/modules/domain/pipeline-error";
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

const summaryPrefs = {
  apiKey: "sk",
  apiUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
  language: "zh-CN" as const,
  temperature: "0.7",
  maxOutputTokens: "2048",
  maxInputChars: "12000",
  maxPointsPerCategory: "4",
  maxEvidencePerCategory: "5",
};

function mockFetchSequence(...contents: string[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: contents.shift(),
            },
          },
        ],
      }),
    })),
  );
}

function buildResearchPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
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
        {
          title: "定向暴露(101)晶面提升沉积均匀性",
          shortTitle: "定向暴露(101)晶面提升沉积均匀性并抑制枝晶",
          summary: "通过定向暴露(101)晶面改善沉积均匀性。",
          sourceTextZh: "原文指出定向暴露(101)晶面能够改善 Zn 沉积均匀性。",
          sourceSectionId: "s3",
        },
      ],
      method: [
        {
          title: "水热法",
          shortTitle: "水热法",
          summary: "通过水热合成并结合退火完成材料制备。",
          sourceTextZh: "原文说明采用水热路线制备样品。",
          sourceSectionId: "s2",
        },
        {
          title: "退火后处理",
          shortTitle: "退火后处理",
          summary: "通过退火优化材料结构并完成后处理。",
          sourceTextZh: "原文说明样品制备后进行了退火处理。",
          sourceSectionId: "s2",
        },
      ],
      conclusion: [
        {
          title: "循环性能提升",
          shortTitle: "循环性能提升",
          summary: "循环寿命和倍率性能均明显提升。",
          sourceTextZh: "原文指出循环寿命和倍率性能均明显提升。",
          sourceSectionId: "s3",
        },
        {
          title: "沉积均匀性增强",
          shortTitle: "沉积均匀性增强",
          summary: "Zn 沉积均匀性增强并抑制副反应。",
          sourceTextZh: "原文指出 Zn 沉积更均匀且副反应被抑制。",
          sourceSectionId: "s3",
        },
      ],
    },
    ...overrides,
  });
}

function buildReviewPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    documentType: "review",
    paperSummary: "This review focuses on Zn anode design.",
    sections: {
      topic: [
        {
          title: "Zn anode design",
          shortTitle: "锌负极设计",
          summary: "The review centers on 3D host and interface regulation.",
          sourceTextZh: "综述聚焦 3D 基底与界面调控。",
          sourceSectionId: "s1",
        },
      ],
      problems: [
        {
          title: "Side reactions",
          shortTitle: "副反应问题",
          summary: "Dendrites, HER and passivation remain major challenges.",
          sourceTextZh: "枝晶、析氢和钝化仍是主要挑战。",
          sourceSectionId: "s3",
        },
        {
          title: "Interface instability",
          shortTitle: "界面不稳定",
          summary: "Interfacial instability limits cycle life and reversibility.",
          sourceTextZh: "界面不稳定限制循环寿命和可逆性。",
          sourceSectionId: "s3",
        },
      ],
      outlook: [
        {
          title: "Rational 3D hosts",
          shortTitle: "合理3D基底",
          summary: "Future work should design stable 3D hosts with targeted regulation.",
          sourceTextZh: "未来应设计稳定的 3D 基底并进行定向调控。",
          sourceSectionId: "s2",
        },
        {
          title: "Electrolyte engineering",
          shortTitle: "电解液工程",
          summary: "Electrolyte engineering should complement host and interface design.",
          sourceTextZh: "电解液工程需与基底和界面设计协同。",
          sourceSectionId: "s2",
        },
      ],
    },
    ...overrides,
  });
}

describe("llm summary", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("only enables llm summary when the endpoint config is complete", () => {
    expect(shouldUseLLMSummary({ ...summaryPrefs })).toBe(true);
    expect(shouldUseLLMSummary({ ...summaryPrefs, apiKey: "" })).toBe(false);
  });

  it("builds a research tree directly from llm json with full category leaf sets", async () => {
    mockFetchSequence(buildResearchPayload());

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 1, attachmentItemID: 2 },
      {
        title: "Paper A",
        authors: ["Author A"],
        keywords: ["zinc"],
        tags: ["锌电"],
        abstractNote: "We propose a new strategy for Zn anodes.",
      },
      summaryPrefs,
    );

    expect(tree.root.title).toBe("Paper A");
    expect(tree.root.children.map((node) => node.title)).toEqual(["创新点", "实验方法", "主要结论"]);
    expect(tree.root.children.map((node) => node.children.length)).toEqual([2, 2, 2]);
    expect(tree.root.children[0].children[0].shortTitle).toBe("界面设计");
    expect(tree.root.children[0].children[1].shortTitle).toBe("定向暴露(101)晶面提升沉积均匀性并…");
    expect(tree.root.children[0].children[0].detail?.sourceTextZh).toContain("原文指出");
    expect(tree.root.children[1].children[0].anchor?.markdownSectionId).toBe("s2");
  });

  it("builds a review tree with review-specific sections and valid leaf counts", async () => {
    mockFetchSequence(buildReviewPayload());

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
      { ...summaryPrefs, language: "en" },
    );

    expect(tree.source.documentType).toBe("review");
    expect(tree.root.children.map((node) => node.title)).toEqual(["Topic", "Current Problems", "Outlook"]);
    expect(tree.root.children.map((node) => node.children.length)).toEqual([1, 2, 2]);
  });

  it("accepts children arrays returned by the llm and preserves all leaf nodes", async () => {
    mockFetchSequence(
      JSON.stringify({
        documentType: "research",
        paperSummary: "文章聚焦界面调控。",
        sections: {
          innovation: {
            children: [
              {
                title: "界面调控策略",
                shortTitle: "界面调控策略",
                summary: "提出新的表面调控策略以抑制副反应。",
                sourceTextZh: "原文指出界面调控可以抑制副反应。",
                sourceSectionId: "s3",
              },
              {
                title: "富氧层保护",
                shortTitle: "富氧层保护",
                summary: "引入富氧层保护界面并提升稳定性。",
                sourceTextZh: "原文指出富氧层可以稳定界面。",
                sourceSectionId: "s3",
              },
            ],
          },
          method: {
            children: [
              {
                title: "刻蚀法",
                shortTitle: "刻蚀法",
                summary: "采用化学刻蚀结合晶面暴露完成负极构建。",
                sourceTextZh: "原文说明采用化学刻蚀结合晶面暴露完成负极构建。",
                sourceSectionId: "s2",
              },
              {
                title: "电化学测试",
                shortTitle: "电化学测试",
                summary: "通过对称电池和全电池测试评价性能。",
                sourceTextZh: "原文说明通过对称电池和全电池测试评价性能。",
                sourceSectionId: "s2",
              },
            ],
          },
          conclusion: {
            children: [
              {
                title: "稳定循环",
                shortTitle: "稳定循环",
                summary: "实现了稳定循环并揭示了界面保护机制。",
                sourceTextZh: "原文指出实现了稳定循环并揭示了界面保护机制。",
                sourceSectionId: "s3",
              },
              {
                title: "副反应抑制",
                shortTitle: "副反应抑制",
                summary: "副反应被明显抑制并提高效率。",
                sourceTextZh: "原文指出副反应被明显抑制并提高效率。",
                sourceSectionId: "s3",
              },
            ],
          },
        },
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
      summaryPrefs,
    );

    expect(tree.root.children[0].children.map((node) => node.title)).toEqual(["界面调控策略", "富氧层保护"]);
    expect(tree.root.children[1].children[0].title).toBe("刻蚀法");
    expect(tree.root.children[2].children[1].summary).toContain("副反应");
  });

  it("repairs a category-only llm response into a complete tree", async () => {
    const invalid = JSON.stringify({
      documentType: "research",
      paperSummary: "文章聚焦界面调控。",
      sections: {
        innovation: [{ title: "界面调控策略", summary: "提出新的表面调控策略以抑制副反应。" }],
        method: [{ title: "刻蚀法", summary: "采用化学刻蚀完成负极构建。" }],
        conclusion: [{ title: "稳定循环", summary: "实现稳定循环。" }],
      },
    });
    mockFetchSequence(invalid, buildResearchPayload());

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 7, attachmentItemID: 8 },
      {
        title: "Paper Repair",
        authors: ["Author R"],
        keywords: ["zinc"],
        tags: [],
        abstractNote: "文章聚焦界面调控。",
      },
      summaryPrefs,
    );

    expect((globalThis.fetch as any).mock.calls).toHaveLength(2);
    expect(tree.root.children.map((node) => node.children.length)).toEqual([2, 2, 2]);
  });

  it("throws LLM_CONFIG_MISSING when pure llm config is incomplete", async () => {
    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 9 },
        {
          title: "Paper Missing Config",
          authors: [],
          keywords: [],
          tags: [],
          abstractNote: "",
        },
        { ...summaryPrefs, apiKey: "" },
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_CONFIG_MISSING",
    });
  });
});
