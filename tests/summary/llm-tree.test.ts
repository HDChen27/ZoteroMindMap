import { afterEach, describe, expect, it, vi } from "vitest";

import { validateMindMapTree } from "../../src/modules/domain/mindmap-tree-schema";
import { MindMapPipelineError } from "../../src/modules/domain/pipeline-error";
import {
  buildLLMMindMapTree,
  LLM_SUMMARY_PROMPT_VERSION,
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
    {
      id: "s2",
      title: "Introduction",
      level: 1,
      sectionType: "introduction" as const,
    },
    { id: "s3", title: "Methods", level: 1, sectionType: "method" as const },
    { id: "s4", title: "Results", level: 1, sectionType: "results" as const },
    {
      id: "s5",
      title: "Conclusion",
      level: 1,
      sectionType: "conclusion" as const,
    },
  ],
  blocks: [
    {
      id: "b1",
      sectionId: "s1",
      type: "paragraph" as const,
      text: "We propose a new strategy for stable Zn anodes.",
      page: 1,
    },
    {
      id: "b2",
      sectionId: "s3",
      type: "paragraph" as const,
      text: "The materials were prepared by a hydrothermal route and annealed before testing.",
      page: 3,
    },
    {
      id: "b3",
      sectionId: "s4",
      type: "paragraph" as const,
      text: "A new interfacial design strategy improves Zn anode stability and guides uniform deposition.",
      page: 4,
    },
    {
      id: "b4",
      sectionId: "s5",
      type: "paragraph" as const,
      text: "The cycle life and rate capability improved significantly.",
      page: 5,
    },
    {
      id: "f1",
      sectionId: "s4",
      type: "figure" as const,
      text: "Figure 1 Surface morphology and Zn deposition behavior.",
      assetPath: "E:\\agent\\ZoteroMindMap\\.tmp-figure-1.png",
      page: 4,
    },
    {
      id: "f2",
      sectionId: "s4",
      type: "figure" as const,
      text: "Figure 2 Electrochemical stability results.",
      assetPath: "E:\\agent\\ZoteroMindMap\\.tmp-figure-2.png",
      page: 5,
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

function stubFetchPayloads(...contents: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: contents.shift() } }],
      }),
    })),
  );
}

function stubFetchWith(...contents: string[]) {
  stubFetchPayloads(...contents);
}

function buildMetadata(title = "Paper A") {
  return {
    title,
    authors: ["Author A"],
    keywords: ["zinc"],
    tags: ["锌电"],
    abstractNote: "We propose a new strategy for Zn anodes.",
    publicationTitle: "Journal A",
    year: "2025",
  };
}

function buildResearchMindmapPayload(overrides: Record<string, unknown> = {}) {
  return {
    paper_type: "research_article",
    paper_type_confidence: 0.91,
    title: "Paper A",
    root_summary_cn: "围绕锌负极界面调控展开研究。",
    mindmap: [
      {
        level: 2,
        title: "创新点",
        children: [
          {
            level: 3,
            title: "新的界面设计策略并显著提升沉积均匀性和长期循环稳定性",
            summary_cn: "提出新的界面设计策略以提升锌负极稳定性。",
            source_text:
              "A new interfacial design strategy improves Zn anode stability.",
            source_text_cn: "新的界面设计策略提升了锌负极稳定性。",
            source_section: "Results",
            evidence_type: "result",
            related_figures: [
              {
                figure_id: "Figure 1",
                caption: "Surface morphology and Zn deposition behavior.",
                reason: "展示界面结构和沉积均匀性变化",
              },
              {
                figure_id: "Figure 1",
                caption: "duplicate",
                reason: "duplicate",
              },
              {
                figure_id: "Figure 99",
                caption: "missing",
                reason: "invalid",
              },
            ],
            confidence: 0.93,
          },
        ],
      },
      {
        level: 2,
        title: "实验方法",
        children: [
          {
            level: 3,
            title: "水热制备",
            summary_cn: "采用水热法制备样品并进行退火。",
            source_text:
              "The materials were prepared by a hydrothermal route and annealed.",
            source_text_cn: "样品通过水热路线制备并进行退火。",
            source_section: "Methods",
            evidence_type: "method",
            related_figures: [],
            confidence: 0.87,
          },
          {
            level: 3,
            title: "CR2032 扣式电池",
            summary_cn: "使用 CR2032 coin cell 进行常规测试。",
            source_text: "CR2032 coin cells were assembled.",
            source_section: "Methods",
            evidence_type: "method",
            related_figures: [],
            confidence: 0.61,
          },
        ],
      },
      {
        level: 2,
        title: "主要结论",
        children: [
          {
            level: 3,
            title: "循环稳定性提升",
            summary_cn: "循环寿命和倍率性能显著提升。",
            source_text:
              "The cycle life and rate capability improved significantly.",
            source_text_cn: "循环寿命和倍率性能显著提升。",
            source_section: "Conclusion",
            evidence_type: "conclusion",
            related_figures: [
              {
                figure_id: "Figure 2",
                caption: "Electrochemical stability results.",
                reason: "性能结果",
              },
            ],
            confidence: 0.89,
          },
        ],
      },
    ],
    ...overrides,
  };
}

function buildRootSchemaPayload(overrides: Record<string, unknown> = {}) {
  return {
    paper_type: "research_article",
    paper_type_confidence: 0.94,
    title: "Paper A",
    root_summary_cn: "围绕锌负极界面与沉积行为开展研究。",
    root: {
      title: "Paper A",
      children: [
        {
          title: "创新点",
          children: [
            {
              shortTitle: "富氟界面层设计",
              summary_cn: "构建富氟界面层以调控锌沉积。",
              source_text:
                "A fluorine-rich interphase was designed to regulate Zn deposition.",
              source_text_cn: "构建富氟界面层以调控锌沉积。",
              source_section: "Results",
              evidence_type: "result",
              related_figures: [],
              confidence: 0.92,
            },
            {
              shortTitle: "定向晶面暴露",
              summary_cn: "通过刻蚀暴露特定晶面以优化界面稳定性。",
              source_text:
                "Selective etching exposes a preferred crystal plane and stabilizes the interface.",
              source_text_cn: "通过刻蚀暴露特定晶面以优化界面稳定性。",
              source_section: "Results",
              evidence_type: "result",
              related_figures: [],
              confidence: 0.88,
            },
          ],
        },
        {
          title: "实验方法",
          children: [
            {
              shortTitle: "刻蚀构筑界面",
              summary_cn: "采用刻蚀步骤构筑三维界面结构。",
              source_text:
                "A controlled etching step was used to build the three-dimensional interface.",
              source_text_cn: "采用刻蚀步骤构筑三维界面结构。",
              source_section: "Methods",
              evidence_type: "method",
              related_figures: [],
              confidence: 0.87,
            },
            {
              shortTitle: "电化学测试",
              summary_cn: "通过对称电池和全电池测试验证性能。",
              source_text:
                "Symmetric and full-cell electrochemical tests were performed.",
              source_text_cn: "通过对称电池和全电池测试验证性能。",
              source_section: "Methods",
              evidence_type: "method",
              related_figures: [],
              confidence: 0.84,
            },
          ],
        },
        {
          title: "主要结论",
          children: [
            {
              shortTitle: "沉积更均匀",
              summary_cn: "界面调控显著提升锌沉积均匀性。",
              source_text:
                "The interfacial regulation significantly improved Zn deposition uniformity.",
              source_text_cn: "界面调控显著提升锌沉积均匀性。",
              source_section: "Conclusion",
              evidence_type: "conclusion",
              related_figures: [],
              confidence: 0.9,
            },
            {
              shortTitle: "循环寿命提升",
              summary_cn: "循环稳定性得到明显提升。",
              source_text: "Cycling stability was markedly improved.",
              source_text_cn: "循环稳定性得到明显提升。",
              source_section: "Conclusion",
              evidence_type: "conclusion",
              related_figures: [],
              confidence: 0.89,
            },
          ],
        },
      ],
    },
    ...overrides,
  };
}

function buildLegacyResearchPayload(overrides: Record<string, unknown> = {}) {
  return {
    documentType: "research",
    paperSummary: "文章聚焦锌负极界面调控。",
    sections: {
      innovation: [
        {
          title: "定向暴露(101)晶面提升沉积均匀性",
          shortTitle: "定向暴露(101)晶面提升沉积均匀性并抑制枝晶",
          summary: "通过定向暴露(101)晶面改善沉积均匀性。",
          sourceTextZh: "原文指出定向暴露(101)晶面能够改善 Zn 沉积均匀性。",
          sourceSectionId: "s4",
        },
      ],
      method: {
        children: [
          {
            title: "水热法",
            shortTitle: "水热法",
            summary: "通过水热合成并结合退火完成材料制备。",
            sourceTextZh: "原文说明采用水热路线制备样品。",
            sourceSectionId: "s3",
          },
        ],
      },
      conclusion: [
        {
          title: "循环性能提升",
          shortTitle: "循环性能提升",
          summary: "循环寿命和倍率性能均明显提升。",
          sourceTextZh: "原文指出循环寿命和倍率性能均明显提升。",
          sourceSectionId: "s5",
        },
      ],
    },
    ...overrides,
  };
}

function buildReviewMindmapPayload(overrides: Record<string, unknown> = {}) {
  return {
    paper_type: "review",
    paper_type_confidence: 0.88,
    title: "Review A",
    root_summary_cn: "综述围绕锌负极结构设计与挑战展开。",
    mindmap: [
      {
        level: 2,
        title: "当前问题",
        children: [
          {
            level: 3,
            title: "枝晶导致短路失效",
            summary_cn: "枝晶生长会导致短路和容量快速衰减。",
            source_text:
              "Dendrite growth leads to short circuit and rapid decay.",
            source_section: "Results",
            evidence_type: "review_analysis",
            related_figures: [],
            confidence: 0.83,
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("llm summary", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("only enables llm summary when endpoint config is complete", () => {
    expect(shouldUseLLMSummary({ ...summaryPrefs })).toBe(true);
    expect(shouldUseLLMSummary({ ...summaryPrefs, apiKey: "" })).toBe(false);
  });

  it("builds a research tree from new schema and keeps fixed category order", async () => {
    const response = `前置说明\n\`\`\`json\n${JSON.stringify(buildResearchMindmapPayload())}\n\`\`\``;
    stubFetchWith(response);

    const veryLongTitle =
      "A very long full paper title that must remain intact at root level and never be clamped by leaf title rules";
    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 1, attachmentItemID: 2 },
      buildMetadata(veryLongTitle),
      summaryPrefs,
    );

    expect(tree.source.summaryPromptVersion).toBe(LLM_SUMMARY_PROMPT_VERSION);
    expect(tree.root.title).toBe(veryLongTitle);
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(tree.root.children[0].children[0].title).toBe(
      "新的界面设计策略并显著提升沉积均匀性和…",
    );
    expect(tree.root.children[0].children[0].detail?.sourceSection).toBe(
      "Results",
    );
    expect(tree.root.children[0].children[0].detail?.evidenceType).toBe(
      "result",
    );
    expect(tree.root.children[0].children[0].detail?.confidence).toBe(0.93);
    expect(tree.root.children[0].children[0].detail?.sourceTextOriginal).toBe(
      "A new interfacial design strategy improves Zn anode stability.",
    );
    expect(tree.root.children[0].children[0].detail?.sourceTextCn).toBe(
      "新的界面设计策略提升了锌负极稳定性。",
    );
    expect(
      tree.root.children[0].children[0].detail?.figures?.map(
        (figure) => figure.id,
      ),
    ).toEqual(["Figure 1"]);
    expect(tree.root.children[1].children.map((node) => node.title)).toEqual([
      "水热制备",
    ]);
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("builds source anchors with page numbers from matched sections and blocks", async () => {
    stubFetchWith(JSON.stringify(buildResearchMindmapPayload()));

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 18, attachmentItemID: 19 },
      buildMetadata("Anchor Pages"),
      summaryPrefs,
    );

    expect(tree.root.children[0].children[0].anchor).toMatchObject({
      markdownSectionId: "s4",
      sourceBlockId: "b3",
      pageStart: 4,
      pageEnd: 4,
    });
    expect(tree.root.children[1].children[0].anchor).toMatchObject({
      markdownSectionId: "s3",
      sourceBlockId: "b2",
      pageStart: 3,
      pageEnd: 3,
    });
    expect(tree.root.children[2].children[0].anchor).toMatchObject({
      markdownSectionId: "s5",
      sourceBlockId: "b4",
      pageStart: 5,
      pageEnd: 5,
    });
  });

  it("builds a research tree from root.children schema and keeps third-level leaves", async () => {
    stubFetchWith(JSON.stringify(buildRootSchemaPayload()));

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 11, attachmentItemID: 12 },
      buildMetadata("Root Schema Paper"),
      summaryPrefs,
    );

    expect(tree.root.children.map((node) => node.children.length)).toEqual([
      2, 2, 2,
    ]);
    expect(tree.root.children[0].children[0].title).toBe("富氟界面层设计");
    expect(
      tree.root.children[1].children[0].detail?.sourceTextOriginal,
    ).toContain("controlled etching step");
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("normalizes old schema payloads and keeps legacy trees displayable", async () => {
    stubFetchWith(JSON.stringify(buildLegacyResearchPayload()));

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 3, attachmentItemID: 4 },
      buildMetadata("Legacy Paper"),
      summaryPrefs,
    );

    expect(tree.source.documentType).toBe("research");
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(tree.root.children.map((node) => node.children.length)).toEqual([
      1, 1, 1,
    ]);
    expect(tree.root.children[0].children[0].shortTitle).toBe(
      "定向暴露(101)晶面提升沉积均匀性并…",
    );
  });

  it("fills missing review categories with empty children and keeps order stable", async () => {
    stubFetchWith(JSON.stringify(buildReviewMindmapPayload()));

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 5 },
      buildMetadata("Review A"),
      summaryPrefs,
    );

    expect(tree.source.documentType).toBe("review");
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "主题",
      "当前问题",
      "展望",
    ]);
    expect(tree.root.children.map((node) => node.children.length)).toEqual([
      0, 1, 0,
    ]);
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("repairs incomplete category-only trees before returning success", async () => {
    stubFetchWith(
      JSON.stringify(
        buildResearchMindmapPayload({
          mindmap: [
            { level: 2, title: "创新点", children: [] },
            { level: 2, title: "实验方法", children: [] },
            { level: 2, title: "主要结论", children: [] },
          ],
        }),
      ),
      JSON.stringify(buildRootSchemaPayload()),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 6 },
      buildMetadata("Incomplete Children"),
      summaryPrefs,
    );

    expect(tree.root.children.map((node) => node.children.length)).toEqual([
      2, 2, 2,
    ]);
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("repairs research trees when the conclusion category has no third-level nodes", async () => {
    stubFetchWith(
      JSON.stringify(
        buildResearchMindmapPayload({
          mindmap: [
            {
              level: 2,
              title: "创新点",
              children: buildResearchMindmapPayload().mindmap[0].children,
            },
            {
              level: 2,
              title: "实验方法",
              children: buildResearchMindmapPayload().mindmap[1].children,
            },
            { level: 2, title: "主要结论", children: [] },
          ],
        }),
      ),
      JSON.stringify(buildRootSchemaPayload()),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 16 },
      buildMetadata("Missing Conclusion Leaves"),
      summaryPrefs,
    );

    expect(tree.root.children.map((node) => node.children.length)).toEqual([
      2, 2, 2,
    ]);
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("fails with LLM_TREE_INCOMPLETE when repair still has no leaf nodes", async () => {
    stubFetchWith(
      JSON.stringify(
        buildResearchMindmapPayload({
          mindmap: [
            { level: 2, title: "创新点", children: [] },
            { level: 2, title: "实验方法", children: [] },
            { level: 2, title: "主要结论", children: [] },
          ],
        }),
      ),
      JSON.stringify(
        buildResearchMindmapPayload({
          mindmap: [
            { level: 2, title: "创新点", children: [] },
            { level: 2, title: "实验方法", children: [] },
            { level: 2, title: "主要结论", children: [] },
          ],
        }),
      ),
    );

    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 6 },
        buildMetadata("Incomplete Children"),
        summaryPrefs,
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_TREE_INCOMPLETE",
    });
  });

  it("fails when a research tree still lacks conclusion third-level nodes after repair", async () => {
    const incompleteConclusionPayload = JSON.stringify(
      buildResearchMindmapPayload({
        mindmap: [
          {
            level: 2,
            title: "创新点",
            children: buildResearchMindmapPayload().mindmap[0].children,
          },
          {
            level: 2,
            title: "实验方法",
            children: buildResearchMindmapPayload().mindmap[1].children,
          },
          { level: 2, title: "主要结论", children: [] },
        ],
      }),
    );
    stubFetchWith(incompleteConclusionPayload, incompleteConclusionPayload);

    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 17 },
        buildMetadata("Still Missing Conclusion Leaves"),
        summaryPrefs,
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_TREE_INCOMPLETE",
      detail: "研究论文分类 主要结论 缺少三级节点",
    });
  });

  it("repairs truncated json responses instead of failing the main chain", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content:
                  '{"paper_type":"research_article","title":"Paper A","root_summary_cn":"截断',
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify(buildResearchMindmapPayload()),
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 9 },
      buildMetadata("Truncated JSON"),
      summaryPrefs,
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("repairs source text that contains ellipsis instead of treating it as valid evidence", async () => {
    stubFetchWith(
      JSON.stringify(
        buildResearchMindmapPayload({
          mindmap: [
            {
              level: 2,
              title: "创新点",
              children: [
                {
                  level: 3,
                  title: "新的界面设计策略",
                  summary_cn: "提出新的界面设计策略以提升锌负极稳定性。",
                  source_text:
                    "A new interfacial design strategy improves Zn anode stability......",
                  source_text_cn: "新的界面设计策略提升了锌负极稳定性......",
                  source_section: "Results",
                  evidence_type: "result",
                  related_figures: [],
                  confidence: 0.93,
                },
              ],
            },
            { level: 2, title: "实验方法", children: [] },
            { level: 2, title: "主要结论", children: [] },
          ],
        }),
      ),
      JSON.stringify(buildRootSchemaPayload()),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 13, attachmentItemID: 14 },
      buildMetadata("Repair Source Text"),
      summaryPrefs,
    );

    expect(
      tree.root.children[0].children[0].detail?.sourceTextOriginal,
    ).not.toContain("...");
    expect(
      tree.root.children[0].children[0].detail?.sourceTextOriginal,
    ).not.toContain("……");
    expect(
      tree.root.children[0].children[0].detail?.sourceTextCn,
    ).not.toContain("...");
  });

  it("uses matched block evidence when repaired content still contains ellipsis", async () => {
    const ellipsisPayload = JSON.stringify(
      buildResearchMindmapPayload({
        mindmap: [
          {
            level: 2,
            title: "创新点",
            children: [
              {
                level: 3,
                title: "新的界面设计策略",
                summary_cn: "提出新的界面设计策略以提升锌负极稳定性。",
                source_text:
                  "A new interfacial design strategy improves Zn anode stability...",
                source_text_cn: "新的界面设计策略提升了锌负极稳定性...",
                source_section: "Results",
                evidence_type: "result",
                related_figures: [],
                confidence: 0.93,
              },
            ],
          },
          buildResearchMindmapPayload().mindmap[1],
          buildResearchMindmapPayload().mindmap[2],
        ],
      }),
    );
    stubFetchWith(ellipsisPayload, ellipsisPayload);

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 21, attachmentItemID: 22 },
      buildMetadata("Repair Ellipsis From Block"),
      summaryPrefs,
    );

    expect(tree.root.children[0].children[0].detail?.sourceTextOriginal).toBe(
      "A new interfacial design strategy improves Zn anode stability and guides uniform deposition.",
    );
    expect(
      tree.root.children[0].children[0].detail?.sourceTextOriginal,
    ).not.toContain("...");
    expect(validateMindMapTree(tree)).toEqual([]);
  });

  it("throws a controlled error when json parsing fails", async () => {
    stubFetchWith("not a json payload", "still not a json payload");

    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 7 },
        buildMetadata("Broken JSON"),
        summaryPrefs,
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_JSON_PARSE_FAILED",
    });
  });

  it("treats whitespace-only repaired content as an empty llm response", async () => {
    stubFetchPayloads(
      '```json\n{"paper_type":"research_article","title":"Paper A"',
      [{ type: "text", text: "   \n\t  " }],
    );

    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 10 },
        buildMetadata("Whitespace Repair"),
        summaryPrefs,
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_RESPONSE_EMPTY",
    });
  });

  it("retries once when the repair response is empty and then succeeds", async () => {
    stubFetchPayloads(
      '```json\n{"paper_type":"research_article","title":"Paper A"',
      [{ type: "text", text: "   \n\t  " }],
      JSON.stringify(buildResearchMindmapPayload()),
    );

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 12 },
      buildMetadata("Retry Empty Repair"),
      summaryPrefs,
    );

    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
  });

  it("falls back without response_format when json mode repeatedly returns empty content", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ finish_reason: "stop", message: { content: "" } }],
          usage: { prompt_tokens: 9800, completion_tokens: 0 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ finish_reason: "stop", message: { content: "" } }],
          usage: { prompt_tokens: 9800, completion_tokens: 0 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify(buildResearchMindmapPayload()),
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 15 },
      buildMetadata("Fallback JSON Mode"),
      summaryPrefs,
    );

    const thirdBody = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(thirdBody.response_format).toBeUndefined();
    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
  });

  it("parses fenced json even when the model adds leading explanation text", async () => {
    stubFetchPayloads([
      { type: "text", text: "先给出结构化结果：\n\n" },
      {
        type: "text",
        text: `\`\`\`json
${JSON.stringify(buildResearchMindmapPayload())}
\`\`\`

以上是最终结果。`,
      },
    ]);

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 11 },
      buildMetadata("Fenced JSON"),
      summaryPrefs,
    );

    expect(tree.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
  });

  it("throws config error when llm config is incomplete", async () => {
    await expect(
      buildLLMMindMapTree(
        ir,
        { zoteroItemID: 8 },
        buildMetadata("Missing Config"),
        { ...summaryPrefs, apiKey: "" },
      ),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "LLM_CONFIG_MISSING",
    });
  });

  it("reports llm stage timings through the metrics callback", async () => {
    const timings: Record<string, number> = {};
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content:
                  '{"paper_type":"research_article","title":"Paper A","root_summary_cn":"截断',
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify(buildResearchMindmapPayload()),
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 9 },
      buildMetadata("Timed JSON Repair"),
      summaryPrefs,
      {
        onMetric: (name, value) => {
          timings[name] = value;
        },
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(timings.promptBuildMs).toBeTypeOf("number");
    expect(timings.llmRequestMs).toBeTypeOf("number");
    expect(timings.llmRepairMs).toBeTypeOf("number");
    expect(timings.normalizeMs).toBeTypeOf("number");
    expect(timings.figureMatchMs).toBeTypeOf("number");
  });
});
