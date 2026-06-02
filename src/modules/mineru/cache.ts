import type { MindMapTree } from "../domain/types";

export interface MindMapCacheEntry {
  markdownText: string;
  tree?: MindMapTree;
}

export interface MindMapCacheKey {
  zoteroItemID: number;
  attachmentItemID?: number;
}

type MindMapCacheKeyInput = number | MindMapCacheKey;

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
  read(key: MindMapCacheKeyInput): Promise<MindMapCacheEntry | null>;
  write(key: MindMapCacheKeyInput, entry: MindMapCacheEntry): Promise<void>;
  clear(key: MindMapCacheKeyInput): Promise<void>;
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

function normalizeCacheKey(key: MindMapCacheKeyInput): MindMapCacheKey {
  if (typeof key === "number") {
    return {
      zoteroItemID: key,
    };
  }

  return key;
}

function getMindMapCacheFileName(key: MindMapCacheKey) {
  const attachmentSuffix = key.attachmentItemID != null
    ? `-${key.attachmentItemID}`
    : "";
  return `${key.zoteroItemID}${attachmentSuffix}.json`;
}

export function getMindMapCachePath(
  key: MindMapCacheKeyInput,
  baseDir?: string,
) {
  return joinPath(
    getMindMapCacheDir(baseDir),
    getMindMapCacheFileName(normalizeCacheKey(key)),
  );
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
    async read(key: MindMapCacheKeyInput) {
      const path = getMindMapCachePath(key, deps.baseDir);
      if (!(await io.exists(path))) {
        return null;
      }

      try {
        return await io.readJSON(path);
      } catch {
        return null;
      }
    },

    async write(key: MindMapCacheKeyInput, entry: MindMapCacheEntry) {
      const dir = getMindMapCacheDir(deps.baseDir);
      await io.ensureDir(dir);
      const path = getMindMapCachePath(key, deps.baseDir);
      await io.writeJSON(path, entry);
    },

    async clear(key: MindMapCacheKeyInput) {
      const path = getMindMapCachePath(key, deps.baseDir);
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

export async function readMindMapCache(
  key: MindMapCacheKeyInput,
  attachmentItemID?: number,
) {
  return getDefaultCache().read(
    typeof key === "number" && attachmentItemID != null
      ? { zoteroItemID: key, attachmentItemID }
      : key,
  );
}

export async function writeMindMapCache(
  key: MindMapCacheKeyInput,
  entry: MindMapCacheEntry,
  attachmentItemID?: number,
) {
  return getDefaultCache().write(
    typeof key === "number" && attachmentItemID != null
      ? { zoteroItemID: key, attachmentItemID }
      : key,
    entry,
  );
}

export async function clearMindMapCache(
  key: MindMapCacheKeyInput,
  attachmentItemID?: number,
) {
  return getDefaultCache().clear(
    typeof key === "number" && attachmentItemID != null
      ? { zoteroItemID: key, attachmentItemID }
      : key,
  );
}
