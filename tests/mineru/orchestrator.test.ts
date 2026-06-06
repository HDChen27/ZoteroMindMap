import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildMindMapForResolvedAttachment,
  buildMindMapForItem,
  clearMindMapSessionTree,
} from "../../src/modules/mineru/orchestrator";

describe("buildMindMapForItem", () => {
  beforeEach(() => {
    clearMindMapSessionTree();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a semantic cached tree without resolving the PDF attachment", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            summaryLanguage: "zh-CN" as const,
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
                children: [],
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
              },
            ],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Cached Title");
    expect(deps.resolveItemPDF).not.toHaveBeenCalled();
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });

  it("rebuilds a semantic cached tree when it still carries legacy metadata summary text", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\nKeywords: zinc battery; interface engineering\n\n## Abstract\n\nWe propose a new interface strategy.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            contentSource: "cached-tree" as const,
            paperMeta: {
              title: "Old Cached Title",
              authors: [],
              year: "2026",
              keywords: ["锌电"],
              tags: ["锌电"],
              publicationTitle: "Journal A",
            },
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Old Cached Title",
            summary: "Journal: Journal A · Year: 2026 · Keywords: 锌电",
            keywords: ["锌电"],
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
              },
            ],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Title");
    expect(result.root.summary).not.toContain("Journal:");
    expect(result.root.keywords).toEqual([
      "zinc battery",
      "interface engineering",
    ]);
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
  });

  it("rebuilds a semantic cached tree when the requested summary language changed", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new interface strategy.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            contentSource: "cached-tree" as const,
            summaryLanguage: "en" as const,
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Cached English Title",
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
            ],
            meta: { generatedBy: "rule" as const },
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
      getSummaryPrefs: () => ({
        apiKey: "",
        apiUrl: "",
        model: "",
        language: "zh-CN" as const,
        llmEnabled: false,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      }),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.source.summaryLanguage).toBe("zh-CN");
    expect(result.root.title).toBe("Title");
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
  });

  it("rebuilds an attachment-selected cached tree when old cache stored attachment metadata as paper metadata", async () => {
    const itemMap = new Map<number, any>([
      [
        78,
        {
          isPDFAttachment: () => true,
          parentID: 76,
        },
      ],
      [
        76,
        {
          getField: (field: string) => (field === "title" ? "Parent Paper" : ""),
          getCreators: () => [],
          getTags: () => [],
        },
      ],
    ]);

    vi.stubGlobal("Zotero", {
      Items: {
        get: (id: number) => itemMap.get(id),
      },
    });

    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new interface strategy.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 78,
            attachmentItemID: 78,
            contentSource: "cached-tree" as const,
            summaryLanguage: "zh-CN" as const,
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "ScienceDirect Full Text PDF",
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
            ],
            meta: { generatedBy: "rule" as const },
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
      getSummaryPrefs: () => ({
        apiKey: "",
        apiUrl: "",
        model: "",
        language: "zh-CN" as const,
        llmEnabled: false,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      }),
    };

    const result = await buildMindMapForItem(78, deps);

    expect(result.source.zoteroItemID).toBe(76);
    expect(result.source.attachmentItemID).toBe(78);
    expect(result.root.title).toBe("Parent Paper");
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
  });

  it("reuses the in-memory tree for repeated opens in the same session", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 3,
        attachmentItemID: 4,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue({
        markdownText: "# Title\n\n## Abstract\n\nHello.",
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const first = await buildMindMapForItem(3, deps);
    const second = await buildMindMapForItem(3, deps);

    expect(second).toBe(first);
    expect(deps.readCache).toHaveBeenCalledTimes(1);
    expect(deps.resolveItemPDF).toHaveBeenCalledTimes(1);
  });

  it("uses cached markdown and returns a tree", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 1,
        attachmentItemID: 2,
        pdfPath: "paper.pdf",
      }),
      readCache: vi
        .fn()
        .mockResolvedValue({ markdownText: "# Title\n\n## Abstract\n\nHello." }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Title");
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
    expect(result.source.contentSource).toBe("cached-markdown");
  });

  it("rebuilds a stale cached tree from cached markdown", async () => {
    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new route.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            contentSource: "cached-tree" as const,
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Old Cached Title",
            children: [
              {
                id: "old-section",
                type: "section" as const,
                title: "Results and Discussion",
                children: [],
              },
            ],
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.title).toBe("Title");
    expect(result.root.children.map((node) => node.title)).toEqual([
      "创新点",
      "实验方法",
      "主要结论",
    ]);
    expect(deps.resolveItemPDF).not.toHaveBeenCalled();
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });

  it("marks a fresh MinerU parse as the active source", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 2,
        attachmentItemID: 3,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue(null),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn().mockResolvedValue({
        markdownText: "# Fresh Title\n\n## Abstract\n\nHello again.",
      }),
    };

    const result = await buildMindMapForItem(2, deps);

    expect(result.root.title).toBe("Fresh Title");
    expect(deps.parsePDFWithMinerU).toHaveBeenCalledTimes(1);
    expect(result.source.contentSource).toBe("mineru-markdown");
  });

  it("rebuilds cached markdown into an llm tree when llm summary is enabled", async () => {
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
                  paperSummary: "文章提出新的界面策略。",
                  sections: {
                    innovation: [
                      {
                        title: "新的创新点",
                        summary: "模型直接输出新的创新点。",
                      },
                    ],
                    method: [
                      {
                        title: "水热法",
                        summary: "通过水热制备并完成后处理。",
                      },
                    ],
                    conclusion: [
                      {
                        title: "性能提升",
                        summary: "循环稳定性获得提升。",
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

    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new route.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            contentSource: "cached-tree" as const,
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Title",
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
                meta: { generatedBy: "rule" as const },
              },
            ],
            meta: { generatedBy: "rule" as const },
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
      getSummaryPrefs: () => ({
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
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.root.meta?.generatedBy).toBe("llm");
    expect(result.root.children[0].children[0].title).toBe("新的创新点");
    expect(result.root.children[1].title).toBe("实验方法");
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
  });

  it("rebuilds an llm cached tree when the prompt version changed", async () => {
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
                  paperSummary: "文章提出新的界面策略。",
                  sections: {
                    innovation: [
                      {
                        title: "新的创新点",
                        summary: "模型直接输出新的创新点。",
                      },
                    ],
                    method: [
                      {
                        title: "水热法",
                        summary: "通过水热制备并完成后处理。",
                      },
                    ],
                    conclusion: [
                      {
                        title: "性能提升",
                        summary: "循环稳定性获得提升。",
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

    const deps = {
      resolveItemPDF: vi.fn(),
      readCache: vi.fn().mockResolvedValue({
        markdownText:
          "# Title\n\n## Abstract\n\nWe propose a new route.\n\n## Methods\n\nThe material was prepared hydrothermally.\n\n## Results\n\nPerformance improved.",
        tree: {
          version: "1.0" as const,
          generatedAt: "2026-06-02T00:00:00.000Z",
          source: {
            zoteroItemID: 1,
            contentSource: "cached-tree" as const,
            summaryMode: "llm" as const,
            summaryPromptVersion: "llm-v3",
          },
          root: {
            id: "paper-root",
            type: "paper" as const,
            title: "Title",
            children: [
              {
                id: "category-innovation",
                type: "section" as const,
                title: "创新点",
                children: [],
                meta: { generatedBy: "llm" as const },
              },
              {
                id: "category-method",
                type: "section" as const,
                title: "实验方法",
                children: [],
                meta: { generatedBy: "llm" as const },
              },
              {
                id: "category-conclusion",
                type: "section" as const,
                title: "主要结论",
                children: [],
                meta: { generatedBy: "llm" as const },
              },
            ],
            meta: { generatedBy: "llm" as const },
          },
        },
      }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
      getSummaryPrefs: () => ({
        apiKey: "sk",
        apiUrl: "https://api.deepseek.com",
        model: "deepseek-chat",
        language: "zh-CN" as const,
        llmEnabled: true,
        fallbackToRule: true,
        temperature: "0.7",
        maxOutputTokens: "2048",
        maxInputChars: "12000",
        maxPointsPerCategory: "4",
        maxEvidencePerCategory: "5",
      }),
    };

    const result = await buildMindMapForItem(1, deps);

    expect(result.source.summaryPromptVersion).toBe("llm-v4");
    expect(result.root.children[0].children[0].title).toBe("新的创新点");
    expect(deps.writeCache).toHaveBeenCalledTimes(1);
  });

  it("reports progress across cache, parse, and build stages", async () => {
    const progress: string[] = [];
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({
        zoteroItemID: 4,
        attachmentItemID: 5,
        pdfPath: "paper.pdf",
      }),
      readCache: vi.fn().mockResolvedValue(null),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn().mockImplementation(
        async (
          _pdfPath: string,
          reportProgress?: (event: { stage: string }) => void,
        ) => {
          reportProgress?.({ stage: "create-task" });
          reportProgress?.({ stage: "download-markdown" });
          return {
            markdownText: "# Fresh Title\n\n## Abstract\n\nHello again.",
          };
        },
      ),
    };

    await buildMindMapForItem(4, {
      ...deps,
      onProgress: (event) => {
        progress.push(event.stage);
      },
    });

    expect(progress[0]).toBe("read-cache");
    expect(progress[1]).toBe("resolve-pdf");
    expect(progress).toContain("parse-pdf");
    expect(progress.slice(-4)).toEqual([
      "build-ir",
      "build-tree",
      "write-cache",
      "done",
    ]);
  });

  it("writes attachment cache and mirrors the primary attachment into item cache", async () => {
    const writeCache = vi.fn();

    const result = await buildMindMapForResolvedAttachment(
      {
        zoteroItemID: 8,
        attachmentItemID: 81,
        pdfPath: "paper.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        readAttachmentCache: vi.fn().mockResolvedValue(null),
        writeAttachmentCache: writeCache,
        writeItemCache: writeCache,
        parsePDFWithMinerU: vi.fn().mockResolvedValue({
          markdownText: "# Attachment Title\n\n## Abstract\n\nBody.",
        }),
      },
      {
        mirrorToItemCache: true,
      },
    );

    expect(result.root.title).toBe("Attachment Title");
    expect(writeCache).toHaveBeenNthCalledWith(
      1,
      {
        zoteroItemID: 8,
        attachmentItemID: 81,
      },
      expect.objectContaining({
        markdownText: "# Attachment Title\n\n## Abstract\n\nBody.",
      }),
    );
    expect(writeCache).toHaveBeenNthCalledWith(
      2,
      8,
      expect.objectContaining({
        markdownText: "# Attachment Title\n\n## Abstract\n\nBody.",
      }),
    );
  });
});
