import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";

export const llmPrefs = {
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

export function buildValidCachedTree(overrides: Record<string, unknown> = {}) {
  return {
    version: "1.0" as const,
    generatedAt: "2026-06-02T00:00:00.000Z",
    source: {
      zoteroItemID: 1,
      summaryLanguage: "zh-CN" as const,
      summaryMode: "llm" as const,
      summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
      documentType: "research" as const,
      ...((overrides.source as Record<string, unknown> | undefined) || {}),
    },
    root: {
      id: "paper-root",
      type: "paper" as const,
      title: "Cached Title",
      children: [
        {
          id: "category-innovation",
          type: "section" as const,
          title: "创新点",
          children: [
            {
              id: "i-1",
              type: "insight" as const,
              title: "创新点1",
              summary: "内容1",
              children: [],
            },
            {
              id: "i-2",
              type: "insight" as const,
              title: "创新点2",
              summary: "内容2",
              children: [],
            },
          ],
          meta: { generatedBy: "llm" as const },
        },
        {
          id: "category-method",
          type: "section" as const,
          title: "实验方法",
          children: [
            {
              id: "m-1",
              type: "insight" as const,
              title: "方法1",
              summary: "内容1",
              children: [],
            },
            {
              id: "m-2",
              type: "insight" as const,
              title: "方法2",
              summary: "内容2",
              children: [],
            },
          ],
          meta: { generatedBy: "llm" as const },
        },
        {
          id: "category-conclusion",
          type: "section" as const,
          title: "主要结论",
          children: [
            {
              id: "c-1",
              type: "insight" as const,
              title: "结论1",
              summary: "内容1",
              children: [],
            },
            {
              id: "c-2",
              type: "insight" as const,
              title: "结论2",
              summary: "内容2",
              children: [],
            },
          ],
          meta: { generatedBy: "llm" as const },
        },
      ],
      meta: { generatedBy: "llm" as const },
      ...((overrides.root as Record<string, unknown> | undefined) || {}),
    },
  };
}

export function buildLLMResponsePayload() {
  return JSON.stringify({
    documentType: "research",
    paperSummary: "文章提出新的界面策略。",
    sections: {
      innovation: [
        {
          title: "新的创新点",
          shortTitle: "新的创新点",
          summary: "模型直接输出新的创新点。",
          sourceTextZh: "原文指出新的界面策略提升了稳定性。",
          sourceSectionId: "section-3",
        },
        {
          title: "界面稳定增强",
          shortTitle: "界面稳定增强",
          summary: "界面稳定性明显增强。",
          sourceTextZh: "原文指出界面稳定性明显增强。",
          sourceSectionId: "section-3",
        },
      ],
      method: [
        {
          title: "水热法",
          shortTitle: "水热法",
          summary: "通过水热制备并完成后处理。",
          sourceTextZh: "原文说明采用水热路线制备样品。",
          sourceSectionId: "section-2",
        },
        {
          title: "退火处理",
          shortTitle: "退火处理",
          summary: "退火后处理优化了结构。",
          sourceTextZh: "原文说明退火后处理优化了结构。",
          sourceSectionId: "section-2",
        },
      ],
      conclusion: [
        {
          title: "性能提升",
          shortTitle: "性能提升",
          summary: "循环稳定性获得提升。",
          sourceTextZh: "原文指出循环稳定性获得提升。",
          sourceSectionId: "section-3",
        },
        {
          title: "副反应抑制",
          shortTitle: "副反应抑制",
          summary: "副反应被有效抑制。",
          sourceTextZh: "原文指出副反应被有效抑制。",
          sourceSectionId: "section-3",
        },
      ],
    },
  });
}
