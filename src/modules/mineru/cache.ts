import type { MindMapTree } from "../domain/types";

export interface MindMapCacheEntry {
  markdownText: string;
  tree?: MindMapTree;
}

interface CacheDeps {
  baseDir?: string;
  io?: Partial<CacheIO>;
}

interface CacheIO {
  ensureDir(dir: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  readJSON(path: string): Promise<MindMapCacheEntry>;
  writeJSON(path: string, entry: MindMapCacheEntry): Promise<void>;
  remove(path: string): Promise<void>;
}

export interface MindMapCache {
  read(itemID: number): Promise<MindMapCacheEntry | null>;
  write(itemID: number, entry: MindMapCacheEntry): Promise<void>;
  clear(itemID: number): Promise<void>;
}

function joinPath(...parts: string[]) {
  const filtered = parts.filter(Boolean);
  const separator = filtered.some((part) => part.includes("\\")) ? "\\" : "/";

  return filtered
    .map((part, index) => {
      const trimmedEnd = part.replace(/[\\/]+$/g, "");
      const normalized = index === 0
        ? trimmedEnd
        : trimmedEnd.replace(/^[\\/]+/g, "");
      return normalized || separator;
    })
    .join(separator)
    .replace(new RegExp(`\\${separator}{2,}`, "g"), separator);
}

function getBaseDir(baseDir?: string) {
  return baseDir || joinPath(Zotero.DataDirectory.dir, "zoteromindmap");
}

export function getMindMapCacheDir(baseDir?: string) {
  return joinPath(getBaseDir(baseDir), "cache");
}

export function getMindMapCachePath(itemID: number, baseDir?: string) {
  return joinPath(getMindMapCacheDir(baseDir), `${itemID}.json`);
}

function getDefaultIO(): Partial<CacheIO> {
  if (typeof Zotero === "undefined") {
    return {};
  }

  return {
    ensureDir: async (dir: string) => {
      await Zotero.File.createDirectoryIfMissingAsync(dir);
    },
    exists: async (path: string) => IOUtils.exists(path),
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
  };
}

function resolveIO(io?: Partial<CacheIO>): CacheIO {
  return {
    ...getDefaultIO(),
    ...io,
  } as CacheIO;
}

export function createMindMapCache(deps: CacheDeps = {}): MindMapCache {
  const io = resolveIO(deps.io);

  return {
    async read(itemID: number) {
      const path = getMindMapCachePath(itemID, deps.baseDir);
      if (!(await io.exists(path))) {
        return null;
      }

      try {
        return await io.readJSON(path);
      } catch {
        return null;
      }
    },

    async write(itemID: number, entry: MindMapCacheEntry) {
      const dir = getMindMapCacheDir(deps.baseDir);
      await io.ensureDir(dir);
      const path = getMindMapCachePath(itemID, deps.baseDir);
      await io.writeJSON(path, entry);
    },

    async clear(itemID: number) {
      const path = getMindMapCachePath(itemID, deps.baseDir);
      await io.remove(path);
    },
  };
}

let defaultCache: MindMapCache | null = null;

function getDefaultCache() {
  if (!defaultCache) {
    defaultCache = createMindMapCache();
  }
  return defaultCache;
}

export async function readMindMapCache(itemID: number) {
  return getDefaultCache().read(itemID);
}

export async function writeMindMapCache(
  itemID: number,
  entry: MindMapCacheEntry,
) {
  return getDefaultCache().write(itemID, entry);
}

export async function clearMindMapCache(itemID: number) {
  return getDefaultCache().clear(itemID);
}
