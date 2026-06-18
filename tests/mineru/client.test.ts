import { beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

import { createMinerUClient } from "../../src/modules/mineru/client";

const LARGE_PDF_SIZE = 10 * 1024 * 1024 + 1;

async function createMinerUZip(markdown = "# Parsed Markdown") {
  const zip = new JSZip();
  zip.file("full.md", markdown);
  return zip.generateAsync({ type: "uint8array" });
}

function mockV4Success(fetchMock: ReturnType<typeof vi.fn>, markdown: string) {
  return createMinerUZip(markdown).then((zipBytes) => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-1",
            file_urls: ["https://upload.example.com/v4.pdf"],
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
  });
}

describe("createMinerUClient", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses the MinerU agent API as the primary parser and polls until markdown is ready", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-1",
            file_url: "https://upload.example.com/file.pdf",
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { task_id: "task-1", state: "running" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-1",
            state: "done",
            markdown_url: "https://cdn.example.com/full.md",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "# Parsed Markdown",
      });

    const readMock = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4]));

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
      taskId: "task-1",
    });
    expect(readMock).toHaveBeenCalledWith("paper.pdf");
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(createRequest[0]).toBe("https://mineru.net/api/v1/agent/parse/file");
    expect(createBody).toMatchObject({
      file_name: "paper.pdf",
      enable_table: true,
      enable_formula: true,
      language: "ch",
      is_ocr: false,
    });
  });

  it("sends bearer auth when an API key is provided", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-2",
            file_url: "https://upload.example.com/file.pdf",
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-2",
            state: "done",
            markdown_url: "https://cdn.example.com/full.md",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "# Parsed Markdown",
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
    const zoteroRequest = vi.fn().mockResolvedValue({ status: 200 });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-3",
            file_url: "https://upload.example.com/file.pdf",
          },
        }),
      })
      .mockRejectedValueOnce(new Error("fetch upload failed"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-3",
            state: "done",
            markdown_url: "https://cdn.example.com/full.md",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "# Parsed Markdown",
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

    expect(result.taskId).toBe("task-3");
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

  it("treats any 2xx upload response as success", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-5",
            file_url: "https://upload.example.com/file.pdf",
          },
        }),
      })
      .mockResolvedValueOnce({ status: 204, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-5",
            state: "done",
            markdown_url: "https://cdn.example.com/full.md",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "# Parsed Markdown",
      });
    const zoteroRequest = vi.fn();
    vi.stubGlobal("Zotero", { HTTP: { request: zoteroRequest } });
    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("paper.pdf", "");

    expect(result.taskId).toBe("task-5");
    expect(zoteroRequest).not.toHaveBeenCalled();
  });

  it("reports MinerU progress stages while parsing", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-4",
            file_url: "https://upload.example.com/file.pdf",
          },
        }),
      })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { task_id: "task-4", state: "running" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-4",
            state: "done",
            markdown_url: "https://cdn.example.com/full.md",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "# Parsed Markdown",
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
      "create-task",
      "read-binary",
      "upload-pdf",
      "poll-status",
      "poll-status",
      "download-markdown",
      "done",
    ]);
  });

  it("uses MinerU v4 directly for pdfs larger than the agent size limit", async () => {
    const fetchMock = vi.fn();
    await mockV4Success(fetchMock, "# Parsed by v4");
    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      getFileSize: async () => LARGE_PDF_SIZE,
      readBinaryFile: async () => new Uint8Array(LARGE_PDF_SIZE),
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("large.pdf", "secret-key");
    const createRequest = fetchMock.mock.calls[0];
    const createBody = JSON.parse(String(createRequest[1]?.body));

    expect(result).toEqual({
      markdownText: "# Parsed by v4",
      taskId: "batch-1",
    });
    expect(createRequest[0]).toBe("https://mineru.net/api/v4/file-urls/batch");
    expect(createBody).toMatchObject({
      enable_table: true,
      enable_formula: true,
      language: "ch",
      model_version: "pipeline",
      files: [{ name: "large.pdf", is_ocr: false }],
    });
  });

  it("falls back to MinerU v4 when the agent API reports a size or page limit", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        code: 400,
        msg: "file size exceeds 10MB or page count exceeds 20 pages",
      }),
    });
    await mockV4Success(fetchMock, "# Parsed after fallback");
    const progress: string[] = [];
    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("long.pdf", "secret-key", (event) => {
      progress.push(event.message);
    });

    expect(result).toEqual({
      markdownText: "# Parsed after fallback",
      taskId: "batch-1",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://mineru.net/api/v1/agent/parse/file",
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://mineru.net/api/v4/file-urls/batch",
    );
    expect(progress).toContain("v1 超出限制，切换到 MinerU v4 精准解析");
  });

  it("keeps polling while MinerU v4 reports waiting or converting states", async () => {
    const zipBytes = await createMinerUZip("# Parsed after converting");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-converting",
            file_urls: ["https://upload.example.com/v4.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 204, ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { extract_result: [{ state: "waiting-file" }] },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { extract_result: [{ state: "converting" }] },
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
      getFileSize: async () => LARGE_PDF_SIZE,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("large.pdf", "secret-key", (event) => {
      progress.push(event.message);
    });

    expect(result).toEqual({
      markdownText: "# Parsed after converting",
      taskId: "batch-converting",
    });
    expect(progress).toContain("MinerU v4 等待上传确认");
    expect(progress).toContain("MinerU v4 正在转换文档");
  });

  it("reports MinerU v4 boundary diagnostics through progress messages", async () => {
    const zipBytes = await createMinerUZip("# Parsed with diagnostics");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-debug",
            file_urls: ["https://upload.example.com/v4.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 204, ok: true })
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
      getFileSize: async () => LARGE_PDF_SIZE,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    await client.parsePDF("large.pdf", "secret-key", (event) => {
      progress.push(event.message);
    });

    expect(progress).toContain("MinerU v4 创建任务成功：batch_id=batch-debug");
    expect(progress).toContain("MinerU v4 上传成功：fetch HTTP 204");
    expect(progress).toContain(
      `MinerU v4 ZIP 下载成功：fetch ${zipBytes.length} bytes`,
    );
  });

  it("keeps polling when MinerU v4 status is temporarily unavailable", async () => {
    const zipBytes = await createMinerUZip("# Parsed after status retry");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            batch_id: "batch-retry",
            file_urls: ["https://upload.example.com/v4.pdf"],
          },
        }),
      })
      .mockResolvedValueOnce({ status: 204, ok: true })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        clone: () => ({
          text: async () => "not ready",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {},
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
      getFileSize: async () => LARGE_PDF_SIZE,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
    });

    const result = await client.parsePDF("large.pdf", "secret-key", (event) => {
      progress.push(event.message);
    });

    expect(result).toEqual({
      markdownText: "# Parsed after status retry",
      taskId: "batch-retry",
    });
    expect(progress).toContain("MinerU v4 轮询暂不可用：HTTP 404 not ready");
    expect(progress).toContain("MinerU v4 等待状态返回 extract_result");
  });
});
