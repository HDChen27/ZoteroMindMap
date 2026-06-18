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

import type { MindMapCacheEntry } from "../../src/modules/mineru/cache";
import { syncAllMindMapCache } from "../../src/modules/mineru/cache-admin";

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
    getChildren: async (dir: string) => readdir(dir),
    readJSON: async (path: string) =>
      JSON.parse(await readFile(path, "utf8")) as MindMapCacheEntry,
    writeJSON: async (path: string, entry: MindMapCacheEntry) => {
      await writeFile(path, JSON.stringify(entry, null, 2), "utf8");
    },
    remove: async (path: string) => {
      await rm(path, { force: true });
    },
  };
}

describe("cache-admin", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (tempDirs.length) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });

  it("rebuilds attachment-level cache entries without losing attachment ids", async () => {
    const baseDir = await mkdtemp(join(tmpdir(), "zmm-cache-admin-"));
    tempDirs.push(baseDir);
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    const path = join(cacheDir, "501-9001.json");

    await mkdir(cacheDir, { recursive: true });
    await writeFile(
      path,
      JSON.stringify({ markdownText: "# Attachment cache\n\nBody." }, null, 2),
      "utf8",
    );

    const result = await syncAllMindMapCache({ baseDir, io });

    expect(result.total).toBe(1);
    expect(result.synced).toBe(1);

    const updated = JSON.parse(
      await readFile(path, "utf8"),
    ) as MindMapCacheEntry;
    expect(updated.tree?.source.zoteroItemID).toBe(501);
    expect(updated.tree?.source.attachmentItemID).toBe(9001);
  });
});
