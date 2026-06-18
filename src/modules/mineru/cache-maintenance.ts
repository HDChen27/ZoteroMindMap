import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import { LLM_SUMMARY_PROMPT_VERSION } from "../summary/llm-tree";
import {
  createMindMapCache,
  getMindMapCacheDir as getLLMMindMapCacheDir,
} from "../summary/mindmap-cache";
import {
  createParsedDocumentCache,
  getParsedDocumentRootDir,
} from "./parsed-document-cache";
import { validateParsedDocument } from "./parse-service";
import { getMindMapCacheDir as getLegacyMindMapCacheDir } from "./cache";
import type { ParsedDocumentCacheKey } from "./parsed-document-types";

interface MaintenanceIO {
  ensureDir(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  getChildren(path: string): Promise<string[]>;
  readText(path: string): Promise<string>;
  readJSON<T>(path: string): Promise<T>;
  writeTextAtomic(path: string, content: string): Promise<void>;
  writeJSONAtomic(path: string, content: unknown): Promise<void>;
  remove(path: string): Promise<void>;
}

interface MaintenanceDeps {
  baseDir?: string;
  io?: Partial<MaintenanceIO>;
}

export interface CacheMaintenanceResult {
  total: number;
  repaired: number;
  removed: number;
  skipped: number;
}

function buildDefaultIO(): Partial<MaintenanceIO> {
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
      return [];
    },
    readText: async (path: string) => IOUtils.readUTF8(path),
    readJSON: async <T>(path: string) => (await IOUtils.readJSON(path)) as T,
    writeTextAtomic: async (path: string, content: string) => {
      const tmp = `${path}.tmp`;
      await IOUtils.writeUTF8(tmp, content);
      await IOUtils.move(tmp, path);
    },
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

function resolveIO(io?: Partial<MaintenanceIO>): MaintenanceIO {
  return {
    ...buildDefaultIO(),
    ...io,
  } as MaintenanceIO;
}

function toParsedCacheIO(io: MaintenanceIO) {
  return {
    ensureDir: io.ensureDir,
    exists: io.exists,
    readText: io.readText,
    readJSON: io.readJSON,
    writeTextAtomic: io.writeTextAtomic,
    writeJSONAtomic: io.writeJSONAtomic,
    remove: io.remove,
  };
}

function toMindMapCacheIO(io: MaintenanceIO) {
  return {
    ensureDir: io.ensureDir,
    exists: io.exists,
    readJSON: io.readJSON,
    writeJSONAtomic: io.writeJSONAtomic,
    remove: io.remove,
  };
}

function parseCacheKey(path: string): ParsedDocumentCacheKey | null {
  const name = path.split(/[\\/]/).pop() || "";
  const match = /^(\d+)-(\d+)$/u.exec(name);
  if (!match) {
    return null;
  }
  return {
    zoteroItemID: Number(match[1]),
    attachmentItemID: Number(match[2]),
  };
}

async function listCacheKeys(rootDir: string, io: MaintenanceIO) {
  if (!(await io.exists(rootDir))) {
    return [] as ParsedDocumentCacheKey[];
  }
  const children = await io.getChildren(rootDir);
  return children
    .map(parseCacheKey)
    .filter((key): key is ParsedDocumentCacheKey => key != null);
}

async function removeLegacyCacheDir(
  baseDir: string | undefined,
  io: MaintenanceIO,
) {
  const legacyDir = getLegacyMindMapCacheDir(baseDir);
  if (!(await io.exists(legacyDir))) {
    return 0;
  }
  const children = await io.getChildren(legacyDir);
  await io.remove(legacyDir);
  return children.length || 1;
}

export async function repairAllCaches(deps: MaintenanceDeps = {}) {
  const io = resolveIO(deps.io);
  const parsedCache = createParsedDocumentCache({
    baseDir: deps.baseDir,
    io: toParsedCacheIO(io),
  });
  const mindMapCache = createMindMapCache({
    baseDir: deps.baseDir,
    io: toMindMapCacheIO(io),
  });
  const parsedKeys = await listCacheKeys(
    getParsedDocumentRootDir(deps.baseDir),
    io,
  );
  const mindMapKeys = await listCacheKeys(
    getLLMMindMapCacheDir(deps.baseDir),
    io,
  );
  const result: CacheMaintenanceResult = {
    total: parsedKeys.length + mindMapKeys.length,
    repaired: 0,
    removed: 0,
    skipped: 0,
  };

  for (const key of parsedKeys) {
    try {
      const document = await parsedCache.read(key);
      if (!document) {
        await parsedCache.clear(key);
        result.removed += 1;
        continue;
      }
      validateParsedDocument(document);
      result.skipped += 1;
    } catch {
      await parsedCache.clear(key);
      await mindMapCache.clear(key);
      result.removed += 1;
    }
  }

  for (const key of mindMapKeys) {
    try {
      const parsedDocument = await parsedCache.read(key);
      const cached = await mindMapCache.read(key);
      if (!parsedDocument || !cached) {
        await mindMapCache.clear(key);
        result.removed += 1;
        continue;
      }
      const sourceHashMatches = cached.sourceHash === parsedDocument.sourceHash;
      const promptMatches = cached.promptVersion === LLM_SUMMARY_PROMPT_VERSION;
      const schemaValid = !validateMindMapTree(cached.tree).length;
      if (sourceHashMatches && promptMatches && schemaValid) {
        result.skipped += 1;
        continue;
      }
      await mindMapCache.clear(key);
      result.repaired += 1;
    } catch {
      await mindMapCache.clear(key);
      result.removed += 1;
    }
  }

  result.removed += await removeLegacyCacheDir(deps.baseDir, io);
  return result;
}

export async function clearAllCaches(deps: MaintenanceDeps = {}) {
  const io = resolveIO(deps.io);
  const parsedRoot = getParsedDocumentRootDir(deps.baseDir);
  const mindMapRoot = getLLMMindMapCacheDir(deps.baseDir);
  const legacyRoot = getLegacyMindMapCacheDir(deps.baseDir);

  const parsedCount = (await listCacheKeys(parsedRoot, io)).length;
  const mindMapCount = (await listCacheKeys(mindMapRoot, io)).length;
  const legacyCount = (await io.exists(legacyRoot))
    ? (await io.getChildren(legacyRoot)).length || 1
    : 0;

  await io.remove(parsedRoot);
  await io.remove(mindMapRoot);
  if (legacyCount) {
    await io.remove(legacyRoot);
  }

  return {
    total: parsedCount + mindMapCount + legacyCount,
    removed: parsedCount + mindMapCount + legacyCount,
  };
}
