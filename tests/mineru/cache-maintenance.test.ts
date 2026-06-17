import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { MindMapTree } from "../../src/modules/domain/types";
import {
  clearAllCaches,
  repairAllCaches,
} from "../../src/modules/mineru/cache-maintenance";
import { createParsedDocumentCache } from "../../src/modules/mineru/parsed-document-cache";
import type { ParsedDocument } from "../../src/modules/mineru/parsed-document-types";
import { createMindMapCache } from "../../src/modules/summary/mindmap-cache";
import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";

function makeIO() {
  return {
    ensureDir: async (dir: string) => {
      await mkdir(dir, { recursive: true });
    },
    exists: async (path: string) => {
      try {
        await access(path);
        return true;
      } catch {
        return false;
      }
    },
    readText: async (path: string) => readFile(path, "utf8"),
    readJSON: async <T>(path: string) =>
      JSON.parse(await readFile(path, "utf8")) as T,
    writeTextAtomic: async (path: string, content: string) => {
      await writeFile(path, content, "utf8");
    },
    writeJSONAtomic: async (path: string, content: unknown) => {
      await writeFile(path, JSON.stringify(content, null, 2), "utf8");
    },
    getChildren: async (dir: string) => readdir(dir),
    remove: async (path: string) => {
      await rm(path, { recursive: true, force: true });
    },
  };
}

function buildParsedDocument(): ParsedDocument {
  return {
    schemaVersion: "parsed-document-v1",
    itemId: 10,
    attachmentItemId: 101,
    pdfPath: "paper.pdf",
    pdfFileName: "paper.pdf",
    sourceHash: "hash-1",
    parsedAt: "2026-06-12T00:00:00.000Z",
    frontmatter: {
      title: "Parsed Title",
      authors: ["Author A"],
      keywords: ["zinc"],
      abstract: "Abstract",
    },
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
    pages: [1],
    markdown: "# Parsed Title\n\n## Abstract\n\nBody.\n",
    metadata: {
      provider: "mineru-v1",
    },
  };
}

function buildTree(
  hash = "hash-1",
  promptVersion = LLM_SUMMARY_PROMPT_VERSION,
): MindMapTree {
  return {
    version: "1.0",
    generatedAt: "2026-06-12T00:00:00.000Z",
    source: {
      zoteroItemID: 10,
      attachmentItemID: 101,
      summaryMode: "llm",
      summaryLanguage: "zh-CN",
      summaryPromptVersion: promptVersion,
      documentType: "research",
      contentSource: "mineru-markdown",
      markdownHash: hash,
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
        { id: "innovation", type: "section", title: "创新点", children: [] },
        { id: "method", type: "section", title: "实验方法", children: [] },
        { id: "conclusion", type: "section", title: "主要结论", children: [] },
      ],
      meta: {
        generatedBy: "llm",
      },
    },
  };
}

describe("cache-maintenance", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (tempDirs.length) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });

  it("keeps valid parsed and mindmap caches", async () => {
    const baseDir = await mkdtemp(join(tmpdir(), "zmm-cache-maintain-"));
    tempDirs.push(baseDir);
    const io = makeIO();
    const parsedCache = createParsedDocumentCache({ baseDir, io });
    const mindMapCache = createMindMapCache({ baseDir, io });

    await parsedCache.write(buildParsedDocument());
    await mindMapCache.write({
      schemaVersion: "mindmap-cache-v1",
      itemId: 10,
      attachmentItemId: 101,
      sourceHash: "hash-1",
      promptVersion: LLM_SUMMARY_PROMPT_VERSION,
      generatedAt: "2026-06-12T00:00:00.000Z",
      tree: buildTree(),
    });

    const result = await repairAllCaches({ baseDir, io });

    expect(result.repaired).toBe(0);
    expect(result.removed).toBe(0);
    expect(result.skipped).toBe(2);
    await expect(
      parsedCache.read({ zoteroItemID: 10, attachmentItemID: 101 }),
    ).resolves.toBeTruthy();
    await expect(
      mindMapCache.read({ zoteroItemID: 10, attachmentItemID: 101 }),
    ).resolves.toBeTruthy();
  });

  it("clears stale mindmap cache when source hash mismatches", async () => {
    const baseDir = await mkdtemp(join(tmpdir(), "zmm-cache-maintain-"));
    tempDirs.push(baseDir);
    const io = makeIO();
    const parsedCache = createParsedDocumentCache({ baseDir, io });
    const mindMapCache = createMindMapCache({ baseDir, io });

    await parsedCache.write(buildParsedDocument());
    await mindMapCache.write({
      schemaVersion: "mindmap-cache-v1",
      itemId: 10,
      attachmentItemId: 101,
      sourceHash: "stale-hash",
      promptVersion: LLM_SUMMARY_PROMPT_VERSION,
      generatedAt: "2026-06-12T00:00:00.000Z",
      tree: buildTree("stale-hash"),
    });

    const result = await repairAllCaches({ baseDir, io });

    expect(result.repaired).toBe(1);
    expect(
      await mindMapCache.read({ zoteroItemID: 10, attachmentItemID: 101 }),
    ).toBeNull();
    expect(
      await parsedCache.read({ zoteroItemID: 10, attachmentItemID: 101 }),
    ).toBeTruthy();
  });

  it("removes parsed, mindmap and legacy cache roots during clear", async () => {
    const baseDir = await mkdtemp(join(tmpdir(), "zmm-cache-maintain-"));
    tempDirs.push(baseDir);
    const io = makeIO();
    const parsedCache = createParsedDocumentCache({ baseDir, io });
    const mindMapCache = createMindMapCache({ baseDir, io });
    const legacyDir = join(baseDir, "cache");

    await parsedCache.write(buildParsedDocument());
    await mindMapCache.write({
      schemaVersion: "mindmap-cache-v1",
      itemId: 10,
      attachmentItemId: 101,
      sourceHash: "hash-1",
      promptVersion: LLM_SUMMARY_PROMPT_VERSION,
      generatedAt: "2026-06-12T00:00:00.000Z",
      tree: buildTree(),
    });
    await mkdir(legacyDir, { recursive: true });
    await writeFile(
      join(legacyDir, "10-101.json"),
      JSON.stringify({ markdownText: "legacy" }, null, 2),
      "utf8",
    );

    const result = await clearAllCaches({ baseDir, io });

    expect(result.total).toBe(3);
    expect(result.removed).toBe(3);
    await expect(io.exists(join(baseDir, "parsed"))).resolves.toBe(false);
    await expect(io.exists(join(baseDir, "mindmap"))).resolves.toBe(false);
    await expect(io.exists(legacyDir)).resolves.toBe(false);
  });
});
