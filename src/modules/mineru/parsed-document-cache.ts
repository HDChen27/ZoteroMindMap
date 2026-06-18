import type {
  ParsedDocument,
  ParsedDocumentCacheKey,
  ParsedDocumentRecord,
} from "./parsed-document-types";

interface CacheIO {
  ensureDir(dir: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  readText(path: string): Promise<string>;
  readJSON<T>(path: string): Promise<T>;
  writeTextAtomic(path: string, content: string): Promise<void>;
  writeJSONAtomic(path: string, content: unknown): Promise<void>;
  remove(path: string): Promise<void>;
}

interface CacheDeps {
  baseDir?: string;
  io?: Partial<CacheIO>;
}

export interface ParsedDocumentCache {
  read(key: ParsedDocumentCacheKey): Promise<ParsedDocument | null>;
  write(document: ParsedDocument): Promise<void>;
  clear(key: ParsedDocumentCacheKey): Promise<void>;
  exists(key: ParsedDocumentCacheKey): Promise<boolean>;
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

export function getParsedDocumentRootDir(baseDir?: string) {
  return joinPath(getBaseDir(baseDir), "parsed");
}

export function getParsedDocumentDir(
  key: ParsedDocumentCacheKey,
  baseDir?: string,
) {
  return joinPath(
    getParsedDocumentRootDir(baseDir),
    `${key.zoteroItemID}-${key.attachmentItemID}`,
  );
}

export function getParsedDocumentPaths(
  key: ParsedDocumentCacheKey,
  baseDir?: string,
) {
  const dir = getParsedDocumentDir(key, baseDir);
  return {
    dir,
    json: joinPath(dir, "parsed-document.json"),
    markdown: joinPath(dir, "markdown.md"),
    metadata: joinPath(dir, "metadata.json"),
    figuresDir: joinPath(dir, "figures"),
  };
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

function resolveIO(io?: Partial<CacheIO>): CacheIO {
  return {
    ...defaultIO(),
    ...io,
  } as CacheIO;
}

function toRecord(document: ParsedDocument): ParsedDocumentRecord {
  const { markdown: _markdown, ...record } = document;
  return record;
}

function buildMetadata(document: ParsedDocument) {
  return {
    schemaVersion: document.schemaVersion,
    itemId: document.itemId,
    attachmentItemId: document.attachmentItemId,
    pdfPath: document.pdfPath,
    pdfFileName: document.pdfFileName,
    parsedAt: document.parsedAt,
    sourceHash: document.sourceHash,
    taskId: document.taskId,
    sectionCount: document.sections.length,
    blockCount: document.blocks.length,
    figureCount: document.figures.length,
    pageCount: document.pages.length,
    provider: document.metadata?.provider,
  };
}

export function createParsedDocumentCache(
  deps: CacheDeps = {},
): ParsedDocumentCache {
  const io = resolveIO(deps.io);
  return {
    async read(key) {
      const paths = getParsedDocumentPaths(key, deps.baseDir);
      if (
        !(await io.exists(paths.json)) ||
        !(await io.exists(paths.markdown))
      ) {
        return null;
      }
      try {
        const record = await io.readJSON<ParsedDocumentRecord>(paths.json);
        const markdown = await io.readText(paths.markdown);
        return {
          ...record,
          markdown,
        };
      } catch {
        return null;
      }
    },

    async write(document) {
      const key = {
        zoteroItemID: document.itemId,
        attachmentItemID: document.attachmentItemId,
      };
      const paths = getParsedDocumentPaths(key, deps.baseDir);
      await io.ensureDir(paths.dir);
      await io.ensureDir(paths.figuresDir);
      await io.writeTextAtomic(paths.markdown, document.markdown);
      await io.writeJSONAtomic(paths.json, toRecord(document));
      await io.writeJSONAtomic(paths.metadata, buildMetadata(document));
    },

    async clear(key) {
      const paths = getParsedDocumentPaths(key, deps.baseDir);
      await io.remove(paths.dir);
    },

    async exists(key) {
      const paths = getParsedDocumentPaths(key, deps.baseDir);
      return (await io.exists(paths.json)) && (await io.exists(paths.markdown));
    },
  };
}

let sharedCache: ParsedDocumentCache | null = null;

function getDefaultCache() {
  if (!sharedCache) {
    sharedCache = createParsedDocumentCache();
  }
  return sharedCache;
}

export async function loadParsedDocumentCache(key: ParsedDocumentCacheKey) {
  return getDefaultCache().read(key);
}

export async function saveParsedDocumentCache(document: ParsedDocument) {
  return getDefaultCache().write(document);
}

export async function clearParsedDocumentCache(key: ParsedDocumentCacheKey) {
  return getDefaultCache().clear(key);
}

export async function hasParsedDocumentCache(key: ParsedDocumentCacheKey) {
  return getDefaultCache().exists(key);
}
