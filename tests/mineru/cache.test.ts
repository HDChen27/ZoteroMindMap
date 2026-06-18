import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { afterEach, describe, expect, it } from "vitest";

import {
  createMindMapCache,
  getMindMapCacheDir,
  getMindMapCachePath,
} from "../../src/modules/mineru/cache";

describe("createMindMapCache", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (tempDirs.length) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });

  it("writes and reads a per-attachment cache file", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "zotero-mindmap-cache-"));
    tempDirs.push(tempDir);

    const cache = createMindMapCache({
      baseDir: tempDir,
      io: {
        ensureDir: async (dir) => {
          await mkdir(dir, { recursive: true });
        },
        exists: async (path) => {
          try {
            await access(path);
            return true;
          } catch {
            return false;
          }
        },
        readJSON: async (path) => {
          return JSON.parse(await readFile(path, "utf8"));
        },
        writeJSON: async (path, entry) => {
          await writeFile(path, JSON.stringify(entry, null, 2), "utf8");
        },
        remove: async (path) => {
          await rm(path, { force: true });
        },
      },
    });

    await cache.write(
      {
        zoteroItemID: 42,
        attachmentItemID: 99,
      },
      {
        markdownText: "# Title",
        tree: {
          version: "1.0",
          generatedAt: "2026-05-31T00:00:00.000Z",
          source: { zoteroItemID: 42, attachmentItemID: 99 },
          root: {
            id: "paper-root",
            type: "paper",
            title: "Title",
            children: [],
          },
        },
      },
    );

    const entry = await cache.read({
      zoteroItemID: 42,
      attachmentItemID: 99,
    });

    expect(entry?.markdownText).toBe("# Title");
    expect(entry?.tree?.root.title).toBe("Title");
  });

  it("still supports metadata-level cache files without attachment ids", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "zotero-mindmap-cache-"));
    tempDirs.push(tempDir);

    const cache = createMindMapCache({
      baseDir: tempDir,
      io: {
        ensureDir: async (dir) => {
          await mkdir(dir, { recursive: true });
        },
        exists: async (path) => {
          try {
            await access(path);
            return true;
          } catch {
            return false;
          }
        },
        readJSON: async (path) => {
          return JSON.parse(await readFile(path, "utf8"));
        },
        writeJSON: async (path, entry) => {
          await writeFile(path, JSON.stringify(entry, null, 2), "utf8");
        },
        remove: async (path) => {
          await rm(path, { force: true });
        },
      },
    });

    await cache.write(
      {
        zoteroItemID: 42,
      },
      {
        markdownText: "# Metadata",
      },
    );

    const entry = await cache.read({
      zoteroItemID: 42,
    });

    expect(entry?.markdownText).toBe("# Metadata");
  });

  it("keeps Windows cache paths in native separator form", () => {
    const baseDir = "D:\\Zotero\\zoteromindmap";

    expect(getMindMapCacheDir(baseDir)).toBe(
      "D:\\Zotero\\zoteromindmap\\cache",
    );
    expect(
      getMindMapCachePath(
        {
          zoteroItemID: 42,
          attachmentItemID: 99,
        },
        baseDir,
      ),
    ).toBe("D:\\Zotero\\zoteromindmap\\cache\\42-99.json");
    expect(
      getMindMapCachePath(
        {
          zoteroItemID: 42,
        },
        baseDir,
      ),
    ).toBe("D:\\Zotero\\zoteromindmap\\cache\\42.json");
  });
});
