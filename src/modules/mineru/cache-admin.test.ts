import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type { MindMapCacheEntry } from "./cache";
import {
  clearAllMindMapCache,
  repairAllMindMapCache,
  syncAllMindMapCache,
} from "./cache-admin";

function makeBaseDir() {
  return mkdtemp(join(tmpdir(), "zoteromindmap-cache-"));
}

function makeIO() {
  return {
    ensureDir: async (dir: string) => {
      await mkdir(dir, { recursive: true });
    },
    exists: async (path: string) => {
      try {
        await readFile(path);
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
  it("syncs cache entries from markdown", async () => {
    const baseDir = await makeBaseDir();
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    await mkdir(cacheDir, { recursive: true });
    const path = join(cacheDir, "101.json");
    await writeFile(
      path,
      JSON.stringify({ markdownText: "# Title\n\nHello world." }, null, 2),
      "utf8",
    );

    const result = await syncAllMindMapCache({ baseDir, io });

    expect(result.total).toBe(1);
    expect(result.synced).toBe(1);
    const updated = JSON.parse(
      await readFile(path, "utf8"),
    ) as MindMapCacheEntry;
    expect(updated.tree?.root.title).toBe("Title");
    expect(updated.tree?.source.zoteroItemID).toBe(101);

    await rm(baseDir, { recursive: true, force: true });
  });

  it("repairs broken cache entries and removes invalid ones", async () => {
    const baseDir = await makeBaseDir();
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    await mkdir(cacheDir, { recursive: true });
    await writeFile(
      join(cacheDir, "201.json"),
      JSON.stringify({ markdownText: "# Repair me\n\nBody." }, null, 2),
      "utf8",
    );
    await writeFile(join(cacheDir, "202.json"), "{broken json", "utf8");

    const result = await repairAllMindMapCache({ baseDir, io });

    expect(result.repaired).toBe(1);
    expect(result.removed).toBe(1);

    const repaired = JSON.parse(
      await readFile(join(cacheDir, "201.json"), "utf8"),
    ) as MindMapCacheEntry;
    expect(repaired.tree?.root.title).toBe("Repair me");
    expect(await io.exists(join(cacheDir, "202.json"))).toBe(false);

    await rm(baseDir, { recursive: true, force: true });
  });

  it("clears all cache files", async () => {
    const baseDir = await makeBaseDir();
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    await mkdir(cacheDir, { recursive: true });
    await writeFile(join(cacheDir, "301.json"), "{}", "utf8");
    await writeFile(join(cacheDir, "302.json"), "{}", "utf8");

    const result = await clearAllMindMapCache({ baseDir, io });

    expect(result.total).toBe(2);
    expect(result.removed).toBe(2);
    expect(await io.exists(join(cacheDir, "301.json"))).toBe(false);
    expect(await io.exists(join(cacheDir, "302.json"))).toBe(false);

    await rm(baseDir, { recursive: true, force: true });
  });

  it("accepts absolute child paths from directory listing", async () => {
    const baseDir = await makeBaseDir();
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    await mkdir(cacheDir, { recursive: true });
    const path = join(cacheDir, "401.json");
    await writeFile(
      path,
      JSON.stringify({ markdownText: "# Absolute path\n\nBody." }, null, 2),
      "utf8",
    );

    const result = await syncAllMindMapCache({
      baseDir,
      io: {
        ...io,
        getChildren: async () => [path],
      },
    });

    expect(result.total).toBe(1);
    expect(result.synced).toBe(1);

    await rm(baseDir, { recursive: true, force: true });
  });

  it("rebuilds attachment-level cache entries without losing attachment ids", async () => {
    const baseDir = await makeBaseDir();
    const io = makeIO();
    const cacheDir = join(baseDir, "cache");
    await mkdir(cacheDir, { recursive: true });
    const path = join(cacheDir, "501-9001.json");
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

    await rm(baseDir, { recursive: true, force: true });
  });
});
