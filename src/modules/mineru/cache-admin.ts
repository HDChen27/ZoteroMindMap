import { markdownToPaperIR } from "../parser/markdown-to-ir";
import { paperIRToMindMapTree } from "../parser/ir-to-mindmap";
import type { MindMapTree } from "../domain/types";
import { getPaperMetadata } from "../zotero/paper-metadata";
import {
  getMindMapCacheDir,
  getMindMapCachePath,
  type MindMapCacheKey,
  type MindMapCacheEntry,
} from "./cache";

interface CacheAdminIO {
  ensureDir(dir: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  getChildren(dir: string): Promise<string[]>;
  readJSON(path: string): Promise<MindMapCacheEntry>;
  writeJSON(path: string, entry: MindMapCacheEntry): Promise<void>;
  remove(path: string): Promise<void>;
  removeDir?(path: string): Promise<void>;
}

interface CacheAdminDeps {
  baseDir?: string;
  io?: Partial<CacheAdminIO>;
}

export interface CacheMaintenanceResult {
  total: number;
  synced: number;
  repaired: number;
  removed: number;
  skipped: number;
}

function getDefaultIO(): Partial<CacheAdminIO> {
  if (typeof Zotero === "undefined") {
    return {};
  }

  return {
    ensureDir: async (dir: string) => {
      await Zotero.File.createDirectoryIfMissingAsync(dir);
    },
    exists: async (path: string) => IOUtils.exists(path),
    getChildren: async (dir: string) => {
      if (typeof IOUtils.getChildren === "function") {
        return IOUtils.getChildren(dir);
      }

      const globalObject = globalThis as any;
      const components = globalObject.Components;
      if (!components) {
        throw new Error("No directory listing API available");
      }

      const file = components.classes[
        "@mozilla.org/file/local;1"
      ].createInstance(components.interfaces.nsIFile);
      file.initWithPath(dir);

      const children: string[] = [];
      const entries = file.directoryEntries;
      while (entries.hasMoreElements()) {
        const entry = entries.getNext().QueryInterface(
          components.interfaces.nsIFile,
        );
        children.push(entry.path);
      }
      return children;
    },
    readJSON: async (path: string) =>
      (await IOUtils.readJSON(path)) as MindMapCacheEntry,
    writeJSON: async (path: string, entry: MindMapCacheEntry) => {
      await IOUtils.writeUTF8(path, JSON.stringify(entry, null, 2));
    },
    remove: async (path: string) => {
      if (await IOUtils.exists(path)) {
        await IOUtils.remove(path);
      }
    },
    removeDir: async (path: string) => {
      await IOUtils.remove(path, { recursive: true, ignoreAbsent: true });
    },
  };
}

function resolveIO(io?: Partial<CacheAdminIO>): CacheAdminIO {
  return {
    ...getDefaultIO(),
    ...io,
  } as CacheAdminIO;
}

function parseCacheKey(fileName: string): MindMapCacheKey | null {
  const normalized = fileName.split(/[\\/]/).pop() || fileName;
  const match = /^(\d+)(?:-(\d+))?\.json$/i.exec(normalized);
  if (!match) {
    return null;
  }

  return {
    zoteroItemID: Number(match[1]),
    attachmentItemID: match[2] ? Number(match[2]) : undefined,
  };
}

async function listCacheItems(
  baseDir: string | undefined,
  io: CacheAdminIO,
) {
  const cacheDir = getMindMapCacheDir(baseDir);
  if (!(await io.exists(cacheDir))) {
    return [] as Array<{ key: MindMapCacheKey; path: string }>;
  }

  let children: string[] = [];
  try {
    children = await io.getChildren(cacheDir);
  } catch {
    return [] as Array<{ key: MindMapCacheKey; path: string }>;
  }
  return children
    .map((fileName) => {
      const key = parseCacheKey(fileName);
      return key == null
        ? null
        : { key, path: getMindMapCachePath(key, baseDir) };
    })
    .filter(
      (entry): entry is { key: MindMapCacheKey; path: string } => entry != null,
    );
}

function rebuildTree(key: MindMapCacheKey, entry: MindMapCacheEntry) {
  return markdownToPaperIR(entry.markdownText, {
    zoteroItemID: key.zoteroItemID,
  }).then(
    (ir) => {
      const existingSource = (entry.tree?.source ?? {
        zoteroItemID: key.zoteroItemID,
        attachmentItemID: key.attachmentItemID,
      }) as MindMapTree["source"];
      const tree = paperIRToMindMapTree(ir, {
        zoteroItemID: key.zoteroItemID,
        attachmentItemID:
          existingSource.attachmentItemID ?? key.attachmentItemID,
      }, getPaperMetadata(key.zoteroItemID));

      tree.source = {
        ...tree.source,
        ...existingSource,
        zoteroItemID: key.zoteroItemID,
        attachmentItemID:
          existingSource.attachmentItemID ?? key.attachmentItemID,
        contentSource: "cached-markdown",
      };

      return tree;
    },
  );
}

export async function syncAllMindMapCache(deps: CacheAdminDeps = {}) {
  const io = resolveIO(deps.io);
  const entries = await listCacheItems(deps.baseDir, io);
  const result: CacheMaintenanceResult = {
    total: entries.length,
    synced: 0,
    repaired: 0,
    removed: 0,
    skipped: 0,
  };

  for (const entry of entries) {
    try {
      const cached = await io.readJSON(entry.path);
      if (!cached.markdownText) {
        result.skipped += 1;
        continue;
      }

      const tree = await rebuildTree(entry.key, cached);
      await io.ensureDir(getMindMapCacheDir(deps.baseDir));
      await io.writeJSON(entry.path, {
        ...cached,
        tree,
      });
      result.synced += 1;
    } catch {
      result.skipped += 1;
    }
  }

  return result;
}

export async function repairAllMindMapCache(deps: CacheAdminDeps = {}) {
  const io = resolveIO(deps.io);
  const entries = await listCacheItems(deps.baseDir, io);
  const result: CacheMaintenanceResult = {
    total: entries.length,
    synced: 0,
    repaired: 0,
    removed: 0,
    skipped: 0,
  };

  for (const entry of entries) {
    try {
      const cached = await io.readJSON(entry.path);
      if (!cached.markdownText) {
        await io.remove(entry.path);
        result.removed += 1;
        continue;
      }

      if (!cached.tree) {
        const tree = await rebuildTree(entry.key, cached);
        await io.ensureDir(getMindMapCacheDir(deps.baseDir));
        await io.writeJSON(entry.path, {
          ...cached,
          tree,
        });
        result.repaired += 1;
        continue;
      }

      result.skipped += 1;
    } catch {
      await io.remove(entry.path);
      result.removed += 1;
    }
  }

  return result;
}

export async function clearAllMindMapCache(deps: CacheAdminDeps = {}) {
  const io = resolveIO(deps.io);
  const entries = await listCacheItems(deps.baseDir, io);
  const cacheDir = getMindMapCacheDir(deps.baseDir);

  if (io.removeDir) {
    await io.removeDir(cacheDir);
    return {
      total: entries.length,
      removed: entries.length,
    };
  }

  let removed = 0;

  for (const entry of entries) {
    try {
      await io.remove(entry.path);
      removed += 1;
    } catch {
      // Ignore individual removal failures and continue clearing the rest.
    }
  }

  return {
    total: entries.length,
    removed,
  };
}
