import type { MindMapTree } from "../domain/types";
import type { ParsedDocumentCacheKey } from "../mineru/parsed-document-types";

export interface MindMapCacheEntry {
  schemaVersion: "mindmap-cache-v1";
  itemId: number;
  attachmentItemId: number;
  sourceHash: string;
  promptVersion: string;
  model?: string;
  provider?: string;
  generatedAt: string;
  tree: MindMapTree;
}

interface CacheIO {
  ensureDir(dir: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  readJSON<T>(path: string): Promise<T>;
  writeJSONAtomic(path: string, content: unknown): Promise<void>;
  remove(path: string): Promise<void>;
}

interface CacheDeps {
  baseDir?: string;
  io?: Partial<CacheIO>;
}

function joinPath(...parts: string[]) {
  const filtered = parts.filter(Boolean);
  const separator = filtered.some((part) => part.includes("\\")) ? "\\" : "/";
  return filtered
    .map((part, index) => {
      const trimmed = part.replace(/[\\/]+$/g, "");
      return index === 0 ? trimmed : trimmed.replace(/^[\\/]+/g, "");
    })
    .join(separator)
    .replace(new RegExp(`\\${separator}{2,}`, "g"), separator);
}

function getBaseDir(baseDir?: string) {
  return baseDir || joinPath(Zotero.DataDirectory.dir, "zoteromindmap");
}

export function getMindMapCacheDir(baseDir?: string) {
  return joinPath(getBaseDir(baseDir), "mindmap");
}

export function getMindMapCachePath(
  key: ParsedDocumentCacheKey,
  baseDir?: string,
) {
  return joinPath(
    getMindMapCacheDir(baseDir),
    `${key.zoteroItemID}-${key.attachmentItemID}`,
    "mindmap.json",
  );
}

function defaultIO(): Partial<CacheIO> {
  if (typeof Zotero === "undefined") {
    return {};
  }
  return {
    ensureDir: async (dir: string) => {
      await Zotero.File.createDirectoryIfMissingAsync(dir);
    },
    exists: async (path: string) => IOUtils.exists(path),
    readJSON: async <T>(path: string) => (await IOUtils.readJSON(path)) as T,
    writeJSONAtomic: async (path: string, content: unknown) => {
      const tmp = `${path}.tmp`;
      await IOUtils.writeUTF8(tmp, JSON.stringify(content, null, 2));
      await IOUtils.move(tmp, path);
    },
    remove: async (path: string) => {
      await IOUtils.remove(path, { recursive: true, ignoreAbsent: true });
    },
  };
}

function resolveIO(io?: Partial<CacheIO>): CacheIO {
  return {
    ...defaultIO(),
    ...io,
  } as CacheIO;
}

export function createMindMapCache(deps: CacheDeps = {}) {
  const io = resolveIO(deps.io);
  return {
    async read(key: ParsedDocumentCacheKey) {
      const path = getMindMapCachePath(key, deps.baseDir);
      if (!(await io.exists(path))) {
        return null;
      }
      try {
        return await io.readJSON<MindMapCacheEntry>(path);
      } catch {
        return null;
      }
    },
    async write(entry: MindMapCacheEntry) {
      const dir = joinPath(
        getMindMapCacheDir(deps.baseDir),
        `${entry.itemId}-${entry.attachmentItemId}`,
      );
      await io.ensureDir(dir);
      await io.writeJSONAtomic(
        getMindMapCachePath(
          {
            zoteroItemID: entry.itemId,
            attachmentItemID: entry.attachmentItemId,
          },
          deps.baseDir,
        ),
        entry,
      );
    },
    async clear(key: ParsedDocumentCacheKey) {
      const dir = joinPath(
        getMindMapCacheDir(deps.baseDir),
        `${key.zoteroItemID}-${key.attachmentItemID}`,
      );
      await io.remove(dir);
    },
  };
}

let sharedCache: ReturnType<typeof createMindMapCache> | null = null;

function getDefaultCache() {
  if (!sharedCache) {
    sharedCache = createMindMapCache();
  }
  return sharedCache;
}

export async function loadMindMapCache(key: ParsedDocumentCacheKey) {
  return getDefaultCache().read(key);
}

export async function saveMindMapCache(entry: MindMapCacheEntry) {
  return getDefaultCache().write(entry);
}

export async function clearMindMapCacheEntry(key: ParsedDocumentCacheKey) {
  return getDefaultCache().clear(key);
}
