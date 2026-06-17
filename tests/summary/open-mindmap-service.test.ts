import { describe, expect, it, vi } from "vitest";

import { MindMapPipelineError } from "../../src/modules/domain/pipeline-error";
import type { MindMapTree } from "../../src/modules/domain/types";
import type { ParsedDocument } from "../../src/modules/mineru/parsed-document-types";
import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";
import { openMindMapFromParsedDocument } from "../../src/modules/summary/open-mindmap-service";

function buildParsedDocument(): ParsedDocument {
  return {
    schemaVersion: "parsed-document-v1",
    itemId: 10,
    attachmentItemId: 101,
    pdfPath: "paper.pdf",
    pdfFileName: "paper.pdf",
    markdown: "# Parsed Title\n\n## Abstract\n\nBody.\n",
    sections: [
      {
        id: "section-1",
        title: "Abstract",
        level: 2,
        sectionType: "abstract",
      },
    ],
    blocks: [
      {
        id: "block-1",
        sectionId: "section-1",
        type: "paragraph",
        text: "Body.",
      },
    ],
    figures: [],
    pages: [],
    parsedAt: "2026-06-12T00:00:00.000Z",
    sourceHash: "hash-1",
  };
}

function buildTree(): MindMapTree {
  return {
    version: "1.0",
    generatedAt: "2026-06-12T00:00:00.000Z",
    source: {
      zoteroItemID: 10,
      attachmentItemID: 101,
      summaryMode: "llm",
      summaryLanguage: "zh-CN",
      summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
      documentType: "research",
      contentSource: "mineru-markdown",
      markdownHash: "hash-1",
      paperMeta: {
        title: "Parsed Title",
        authors: [],
        keywords: [],
        tags: [],
      },
    },
    root: {
      id: "paper-root",
      type: "paper",
      title: "Parsed Title",
      children: [
        {
          id: "category-innovation",
          type: "section",
          title: "创新点",
          children: [
            {
              id: "leaf-innovation-1",
              type: "insight",
              title: "富氟界面层设计",
              shortTitle: "富氟界面层设计",
              summary: "构建富氟界面层以调控锌沉积。",
              detail: {
                sourceTextOriginal:
                  "A fluorine-rich interphase was designed to regulate Zn deposition.",
                sourceTextCn: "构建富氟界面层以调控锌沉积。",
                sourceTextZh: "构建富氟界面层以调控锌沉积。",
              },
              children: [],
            },
          ],
        },
        {
          id: "category-method",
          type: "section",
          title: "实验方法",
          children: [],
        },
        {
          id: "category-conclusion",
          type: "section",
          title: "主要结论",
          children: [],
        },
      ],
      meta: {
        generatedBy: "llm",
      },
    },
  };
}

describe("openMindMapFromParsedDocument", () => {
  it("throws when parsed document cache is missing and does not call llm", async () => {
    const generateMindMap = vi.fn();

    await expect(
      openMindMapFromParsedDocument({
        zoteroItemID: 10,
        attachmentItemID: 101,
        loadParsedDocument: vi.fn().mockResolvedValue(null),
        loadMindMapCache: vi.fn(),
        saveMindMapCache: vi.fn(),
        generateMindMap,
      }),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "PARSED_DOCUMENT_NOT_FOUND",
    });

    expect(generateMindMap).not.toHaveBeenCalled();
  });

  it("reuses valid llm mind map cache when parsed document exists", async () => {
    const tree = buildTree();
    const generateMindMap = vi.fn();

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(tree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
    });

    expect(result).toBe(tree);
    expect(generateMindMap).not.toHaveBeenCalled();
  });

  it("generates and saves mind map only after parsed document cache is available", async () => {
    const tree = buildTree();
    const saveMindMapCache = vi.fn();
    const generateMindMap = vi.fn().mockResolvedValue(tree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(null),
      saveMindMapCache,
      generateMindMap,
    });

    expect(result).toBe(tree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(saveMindMapCache).toHaveBeenCalledWith(tree);
  });

  it("regenerates when cached mind map source hash is stale", async () => {
    const cachedTree = buildTree();
    const freshTree = buildTree();
    freshTree.generatedAt = "2026-06-12T00:01:00.000Z";
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);
    const saveMindMapCache = vi.fn();

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue({
        ...cachedTree,
        source: {
          ...cachedTree.source,
          markdownHash: "stale-hash",
        },
      }),
      saveMindMapCache,
      generateMindMap,
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(saveMindMapCache).toHaveBeenCalledWith(freshTree);
  });

  it("accepts compatible legacy tree cache when hash and prompt version still match", async () => {
    const tree = buildTree();
    const generateMindMap = vi.fn();

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(tree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
    });

    expect(result).toBe(tree);
    expect(generateMindMap).not.toHaveBeenCalled();
  });

  it("regenerates when cached mind map has no leaf nodes", async () => {
    const cachedTree = buildTree();
    cachedTree.root.children.forEach((category) => {
      category.children = [];
    });
    const freshTree = buildTree();
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(cachedTree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
  });

  it("throws PARSE_CACHE_INVALID when parsed document cache is structurally invalid", async () => {
    const generateMindMap = vi.fn();
    const invalidDocument = {
      ...buildParsedDocument(),
      sourceHash: "",
    };

    await expect(
      openMindMapFromParsedDocument({
        zoteroItemID: 10,
        attachmentItemID: 101,
        loadParsedDocument: vi.fn().mockResolvedValue(invalidDocument),
        loadMindMapCache: vi.fn(),
        saveMindMapCache: vi.fn(),
        generateMindMap,
      }),
    ).rejects.toMatchObject<Partial<MindMapPipelineError>>({
      code: "PARSE_CACHE_INVALID",
    });

    expect(generateMindMap).not.toHaveBeenCalled();
  });

  it("reports incomplete llm cache before regenerating from parsed markdown", async () => {
    const diagnostics: Array<Record<string, string>> = [];
    const cachedTree = buildTree();
    cachedTree.root.children.forEach((category) => {
      category.children = [];
    });
    const freshTree = buildTree();
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(cachedTree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
      onDiagnostic: (event) => {
        diagnostics.push(event as Record<string, string>);
      },
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stage: "mindmap-cache",
          status: "invalid",
          code: "MINDMAP_CACHE_INCOMPLETE",
        }),
      ]),
    );
  });

  it("rejects old rule-mode tree caches and rebuilds llm output", async () => {
    const diagnostics: Array<Record<string, string>> = [];
    const cachedTree = buildTree();
    cachedTree.source.summaryMode = "rule";
    const freshTree = buildTree();
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(cachedTree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
      onDiagnostic: (event) => {
        diagnostics.push(event as Record<string, string>);
      },
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stage: "mindmap-cache",
          status: "invalid",
          detail: expect.stringContaining("summaryMode=rule"),
        }),
      ]),
    );
  });

  it("treats cached llm trees from a different model as stale", async () => {
    const diagnostics: Array<Record<string, string>> = [];
    const cachedTree = buildTree();
    const freshTree = buildTree();
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      currentModel: "gpt-4.1",
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue({
        schemaVersion: "mindmap-cache-v1",
        itemId: 10,
        attachmentItemId: 101,
        sourceHash: "hash-1",
        promptVersion: LLM_SUMMARY_PROMPT_VERSION,
        model: "deepseek-chat",
        generatedAt: "2026-06-12T00:00:00.000Z",
        tree: cachedTree,
      }),
      saveMindMapCache: vi.fn(),
      generateMindMap,
      onDiagnostic: (event) => {
        diagnostics.push(event as Record<string, string>);
      },
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stage: "mindmap-cache",
          status: "stale",
          detail: expect.stringContaining("model mismatch"),
        }),
      ]),
    );
  });

  it("regenerates when cached leaf evidence is truncated with ellipsis", async () => {
    const diagnostics: Array<Record<string, string>> = [];
    const cachedTree = buildTree();
    cachedTree.root.children[0].children[0].detail!.sourceTextOriginal =
      "A fluorine-rich interphase was designed to regulate Zn deposition......";
    const freshTree = buildTree();
    const generateMindMap = vi.fn().mockResolvedValue(freshTree);

    const result = await openMindMapFromParsedDocument({
      zoteroItemID: 10,
      attachmentItemID: 101,
      loadParsedDocument: vi.fn().mockResolvedValue(buildParsedDocument()),
      loadMindMapCache: vi.fn().mockResolvedValue(cachedTree),
      saveMindMapCache: vi.fn(),
      generateMindMap,
      onDiagnostic: (event) => {
        diagnostics.push(event as Record<string, string>);
      },
    });

    expect(result).toBe(freshTree);
    expect(generateMindMap).toHaveBeenCalledTimes(1);
    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stage: "mindmap-cache",
          status: "invalid",
          code: "MINDMAP_CACHE_INCOMPLETE",
          detail: expect.stringContaining("省略号"),
        }),
      ]),
    );
  });
});
