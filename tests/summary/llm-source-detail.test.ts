import { afterEach, describe, expect, it, vi } from "vitest";

import type { PaperIR } from "../../src/modules/domain/types";
import { buildLLMMindMapTree } from "../../src/modules/summary/llm-tree";

const prefs = {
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

const ir: PaperIR = {
  frontmatter: {
    title: "Zinc Paper",
    authors: ["A"],
    keywords: ["zinc"],
  },
  sections: [
    { id: "s1", title: "Results", level: 1, sectionType: "results" },
    { id: "s2", title: "Methods", level: 1, sectionType: "method" },
    { id: "s3", title: "Conclusion", level: 1, sectionType: "conclusion" },
  ],
  blocks: [
    {
      id: "p4-b18",
      sectionId: "s1",
      type: "paragraph",
      text: "The TA-based etching strategy effectively removes the poorly conductive passivation layer and constructs a 3D surface architecture for stable zinc deposition.",
      page: 4,
      bbox: [12, 24, 420, 96],
    },
    {
      id: "p2-b4",
      sectionId: "s2",
      type: "paragraph",
      text: "Samples were prepared by immersing zinc foils in tannic acid solution at room temperature.",
      page: 2,
    },
    {
      id: "p8-b2",
      sectionId: "s3",
      type: "paragraph",
      text: "The treated zinc anode maintains stable cycling and suppresses interfacial side reactions.",
      page: 8,
    },
  ],
};

function stubPayload(payload: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(payload) } }],
      }),
    }),
  );
}

function payload() {
  return {
    paper_type: "research_article",
    title: "Zinc Paper",
    root_summary_cn: "提出 TA 刻蚀锌负极策略。",
    root: {
      title: "Zinc Paper",
      children: [
        {
          title: "创新点",
          children: [
            {
              shortTitle: "去除钝化层",
              summary_cn: "通过 TA 刻蚀去除低导电性钝化层。",
              source_text: "removes the poorly conductive passivation layer",
              source_text_cn: "去除低导电性钝化层",
              source_block_ids: ["p4-b18"],
              source_quote:
                "The TA-based etching strategy effectively removes the poorly conductive passivation layer and constructs a 3D surface architecture for stable zinc deposition.",
              source_section: "Results",
              evidence_type: "result",
              related_figures: [],
              confidence: 0.95,
            },
          ],
        },
        {
          title: "实验方法",
          children: [
            {
              shortTitle: "TA浸泡制备",
              summary_cn: "锌箔在单宁酸溶液中室温浸泡。",
              source_text:
                "Samples were prepared by immersing zinc foils in tannic acid solution at room temperature.",
              source_section: "Methods",
              evidence_type: "method",
              related_figures: [],
              confidence: 0.9,
            },
          ],
        },
        {
          title: "主要结论",
          children: [
            {
              shortTitle: "稳定循环",
              summary_cn: "处理后的锌负极循环更稳定。",
              source_text:
                "The treated zinc anode maintains stable cycling and suppresses interfacial side reactions.",
              source_section: "Conclusion",
              evidence_type: "conclusion",
              related_figures: [],
              confidence: 0.9,
            },
          ],
        },
      ],
    },
  };
}

describe("llm source detail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("expands short LLM evidence phrases to the matched full source block", async () => {
    stubPayload(payload());

    const tree = await buildLLMMindMapTree(
      ir,
      { zoteroItemID: 1, attachmentItemID: 3 },
      {
        title: "Zinc Paper",
        authors: ["A"],
        keywords: [],
        tags: [],
      },
      prefs,
    );

    const leaf = tree.root.children[0].children[0];
    expect(leaf.detail?.sourceTextOriginal).toBe(ir.blocks[0].text);
    expect(leaf.detail?.sourceTextCn).toBe(ir.blocks[0].text);
    expect(leaf.anchor).toMatchObject({
      sourceBlockId: "p4-b18",
      sourceBlockIds: ["p4-b18"],
      pageIndex: 3,
      precision: "block",
      matchMethod: "block-id",
      rects: [[12, 24, 420, 96]],
    });
  });
});
