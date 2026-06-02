import { beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

import { createMinerUClient } from "../../src/modules/mineru/client";

async function createMinerUZip(markdown = "# Parsed Markdown") {
  const zip = new JSZip();
  zip.file("full.md", markdown);
  return zip.generateAsync({ type: "uint8array" });
}

describe("createMinerUClient", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uploads a local pdf and polls until markdown is ready", async () => {
    const zipBytes = await createMinerUZip();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-1",
            file_urls: ["https://upload.example.com/file.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { extract_result: [{ state: "running" }] },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            extract_result: [
              {
                state: "done",
                full_zip_url: "https://cdn.example.com/result.zip",
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => zipBytes.buffer,
      });

    const readMock = vi
      .fn()
      .mockResolvedValue(new Uint8Array([1, 2, 3, 4]));

    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: readMock,
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("paper.pdf", "");
    const createRequest = fetchMock.mock.calls[0];
    const createBody = JSON.parse(String(createRequest[1]?.body));

    expect(result).toEqual({
      markdownText: "# Parsed Markdown",
      taskId: "batch-1",
    });
    expect(readMock).toHaveBeenCalledWith("paper.pdf");
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(createBody).toMatchObject({
      enable_table: true,
      enable_formula: true,
      language: "ch",
      model_version: "pipeline",
      files: [{ name: "paper.pdf", is_ocr: false }],
    });
  });

  it("sends bearer auth when an API key is provided", async () => {
    const zipBytes = await createMinerUZip();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-2",
            file_urls: ["https://upload.example.com/file.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            extract_result: [
              {
                state: "done",
                full_zip_url: "https://cdn.example.com/result.zip",
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => zipBytes.buffer,
      });

    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1]),
      sleep: async () => undefined,
    });

    await client.parsePDF("paper.pdf", "secret-key");

    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      Authorization: "Bearer secret-key",
    });
    expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({
      Authorization: "Bearer secret-key",
    });
    expect(fetchMock.mock.calls[3][1]?.headers).toBeUndefined();
  });

  it("falls back to Zotero.HTTP upload without launching curl", async () => {
    const zipBytes = await createMinerUZip();
    const zoteroRequest = vi.fn().mockResolvedValue({ status: 200 });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-3",
            file_urls: ["https://upload.example.com/file.pdf"],
          },
        }),
      })
      .mockRejectedValueOnce(new Error("fetch upload failed"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            extract_result: [
              {
                state: "done",
                full_zip_url: "https://cdn.example.com/result.zip",
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => zipBytes.buffer,
      });

    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });
    vi.stubGlobal("Zotero", {
      HTTP: {
        request: zoteroRequest,
      },
    });

    const result = await client.parsePDF("paper.pdf", "");

    expect(result.taskId).toBe("batch-3");
    expect(zoteroRequest).toHaveBeenCalledWith(
      "PUT",
      "https://upload.example.com/file.pdf",
      expect.objectContaining({
        body: new Uint8Array([1, 2, 3]),
        successCodes: false,
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("reports MinerU progress stages while parsing", async () => {
    const zipBytes = await createMinerUZip();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-4",
            file_urls: ["https://upload.example.com/file.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { extract_result: [{ state: "running" }] },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            extract_result: [
              {
                state: "done",
                full_zip_url: "https://cdn.example.com/result.zip",
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => zipBytes.buffer,
      });

    const progress: string[] = [];
    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    await client.parsePDF("paper.pdf", "", (event) => {
      progress.push(event.stage);
    });

    expect(progress).toEqual([
      "read-binary",
      "create-task",
      "upload-pdf",
      "poll-status",
      "poll-status",
      "download-markdown",
      "done",
    ]);
  });
});
