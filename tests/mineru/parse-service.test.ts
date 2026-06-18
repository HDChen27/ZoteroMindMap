import { describe, expect, it, vi } from "vitest";

import { MindMapPipelineError } from "../../src/modules/domain/pipeline-error";
import type { ParsedDocument } from "../../src/modules/mineru/parsed-document-types";
import {
  parseAttachmentWithMinerU,
  validateParsedDocument,
} from "../../src/modules/mineru/parse-service";

function buildParsedMarkdown() {
  return [
    "# Parsed Title",
    "",
    "## Abstract",
    "",
    "This paper proposes a new zinc strategy.",
    "",
    "## Results",
    "",
    "The cycling performance improved significantly.",
  ].join("\n");
}

describe("parseAttachmentWithMinerU", () => {
  it("only parses and caches MinerU document without invoking any llm stage", async () => {
    const saveParsedDocument = vi.fn();
    const readBinaryFile = vi
      .fn()
      .mockResolvedValue(new Uint8Array([1, 2, 3, 4]));
    const parsePDFWithMinerU = vi.fn().mockResolvedValue({
      markdownText: buildParsedMarkdown(),
      taskId: "task-1",
    });

    const parsed = await parseAttachmentWithMinerU(
      {
        zoteroItemID: 10,
        attachmentItemID: 101,
        pdfPath: "paper.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        readBinaryFile,
        parsePDFWithMinerU,
        saveParsedDocument,
      },
    );

    expect(parsePDFWithMinerU).toHaveBeenCalledTimes(1);
    expect(saveParsedDocument).toHaveBeenCalledTimes(1);
    expect(parsed.itemId).toBe(10);
    expect(parsed.attachmentItemId).toBe(101);
    expect(parsed.markdown).toContain("Parsed Title");
    expect(parsed.sections.map((section) => section.title)).toEqual([
      "Abstract",
      "Results",
    ]);
  });

  it("reports mineruParseMs when parse telemetry is requested", async () => {
    const metrics: Record<string, number> = {};
    vi.spyOn(Date, "now")
      .mockImplementationOnce(() => 1000)
      .mockImplementationOnce(() => 1015);

    await parseAttachmentWithMinerU(
      {
        zoteroItemID: 10,
        attachmentItemID: 101,
        pdfPath: "paper.pdf",
        attachmentTitle: "Full Text PDF",
      },
      {
        readBinaryFile: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4])),
        parsePDFWithMinerU: vi.fn().mockResolvedValue({
          markdownText: buildParsedMarkdown(),
          taskId: "task-1",
        }),
        saveParsedDocument: vi.fn(),
        onMetric: (name, value) => {
          metrics[name] = value;
        },
      },
    );

    expect(metrics.mineruParseMs).toBe(15);
  });
});

describe("validateParsedDocument", () => {
  it("rejects empty markdown payloads", () => {
    const invalid = {
      schemaVersion: "parsed-document-v1",
      itemId: 1,
      attachmentItemId: 2,
      pdfPath: "paper.pdf",
      pdfFileName: "paper.pdf",
      markdown: "",
      sections: [],
      blocks: [],
      figures: [],
      pages: [],
      parsedAt: "2026-06-12T00:00:00.000Z",
      sourceHash: "hash",
    } satisfies ParsedDocument;

    expect(() => validateParsedDocument(invalid)).toThrowError(
      expect.objectContaining<Partial<MindMapPipelineError>>({
        code: "MINERU_RESULT_EMPTY",
      }),
    );
  });
});
