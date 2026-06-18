import { MindMapPipelineError } from "../domain/pipeline-error";
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import type { ResolvedPDFAttachment } from "../zotero/item-resolver";
import { saveParsedDocumentCache } from "./parsed-document-cache";
import type { ParsedDocument } from "./parsed-document-types";

interface ParseDeps {
  readBinaryFile: (filePath: string) => Promise<Uint8Array>;
  parsePDFWithMinerU: (
    pdfPath: string,
    onProgress?: (event: { message: string; progress: number }) => void,
  ) => Promise<{ markdownText: string; taskId?: string }>;
  saveParsedDocument?: (document: ParsedDocument) => Promise<void>;
  onProgress?: (event: { message: string; progress: number }) => void;
  onMetric?: (name: "mineruParseMs", value: number) => void;
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function fallbackHash(bytes: Uint8Array) {
  let hash = 2166136261;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

async function sha256(bytes: Uint8Array) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return fallbackHash(bytes);
  }
  const digest = await subtle.digest("SHA-256", bytes);
  return bytesToHex(new Uint8Array(digest));
}

function buildPages(markdownPages: Array<number | undefined>) {
  return Array.from(
    new Set(
      markdownPages.filter((page): page is number => Number.isFinite(page)),
    ),
  ).sort((a, b) => a - b);
}

function ensureNonEmptyMarkdown(markdown: string) {
  if (markdown.trim()) {
    return markdown;
  }
  throw new MindMapPipelineError(
    "MINERU_RESULT_EMPTY",
    "MinerU 解析结果为空，请重新解析",
    { detail: "markdown 为空" },
  );
}

export function validateParsedDocument(document: ParsedDocument) {
  if (!document.markdown.trim()) {
    throw new MindMapPipelineError(
      "MINERU_RESULT_EMPTY",
      "MinerU 解析结果为空，请重新解析",
      { detail: "markdown 为空" },
    );
  }
  if (!document.sections.length && !document.blocks.length) {
    throw new MindMapPipelineError(
      "MINERU_SCHEMA_INVALID",
      "MinerU 解析结果无效，请重新解析",
      { detail: "sections 和 blocks 同时为空" },
    );
  }
  if (!document.sourceHash) {
    throw new MindMapPipelineError(
      "MINERU_SCHEMA_INVALID",
      "MinerU 解析结果无效，请重新解析",
      { detail: "sourceHash 缺失" },
    );
  }
  if (!Array.isArray(document.figures) || !Array.isArray(document.pages)) {
    throw new MindMapPipelineError(
      "MINERU_SCHEMA_INVALID",
      "MinerU 解析结果无效，请重新解析",
      { detail: "figures/pages 字段缺失" },
    );
  }
}

export async function parseAttachmentWithMinerU(
  attachment: ResolvedPDFAttachment,
  deps: ParseDeps,
) {
  if (!attachment.pdfPath) {
    throw new MindMapPipelineError(
      "PDF_FILE_NOT_FOUND",
      "未找到可读取的 PDF 文件",
      {
        detail: `item=${attachment.zoteroItemID} attachment=${attachment.attachmentItemID}`,
      },
    );
  }

  deps.onProgress?.({
    message: "正在读取本地 PDF",
    progress: 0.08,
  });
  const pdfBinary = await deps.readBinaryFile(attachment.pdfPath);
  if (!pdfBinary?.length) {
    throw new MindMapPipelineError("PDF_INVALID", "PDF 文件无效或为空", {
      detail: attachment.pdfPath,
    });
  }

  const mineruStartedAt = Date.now();
  const parsed = await deps.parsePDFWithMinerU(
    attachment.pdfPath,
    deps.onProgress,
  );
  deps.onMetric?.("mineruParseMs", Math.max(0, Date.now() - mineruStartedAt));
  const markdown = ensureNonEmptyMarkdown(parsed.markdownText);
  deps.onProgress?.({
    message: "正在整理文章结构",
    progress: 0.82,
  });
  const ir = await markdownToPaperIR(markdown, {
    zoteroItemID: attachment.zoteroItemID,
  });
  const document: ParsedDocument = {
    schemaVersion: "parsed-document-v1",
    itemId: attachment.zoteroItemID,
    attachmentItemId: attachment.attachmentItemID,
    pdfPath: attachment.pdfPath,
    pdfFileName: attachment.pdfPath.split(/[\\/]/).pop() || "document.pdf",
    sourceHash: await sha256(pdfBinary),
    parsedAt: new Date().toISOString(),
    taskId: parsed.taskId,
    frontmatter: ir.frontmatter,
    sections: ir.sections,
    blocks: ir.blocks,
    figures: ir.blocks
      .filter((block) => block.type === "figure")
      .map((block) => ({
        id: block.id,
        caption: block.text,
        assetPath: block.assetPath,
        page: block.page,
        bbox: block.bbox,
      })),
    pages: buildPages(ir.blocks.map((block) => block.page)),
    markdown,
    metadata: {
      provider: parsed.taskId?.includes("-") ? "mineru-v4" : "mineru-v1",
    },
  };

  validateParsedDocument(document);
  deps.onProgress?.({
    message: "正在写入解析缓存",
    progress: 0.94,
  });
  try {
    await (deps.saveParsedDocument || saveParsedDocumentCache)(document);
  } catch (error) {
    throw new MindMapPipelineError(
      "CACHE_WRITE_FAILED",
      "解析结果写入缓存失败",
      {
        detail: `${attachment.pdfPath}: ${error instanceof Error ? error.message : String(error)}`,
      },
    );
  }
  return document;
}
