import { beforeEach, describe, expect, it, vi } from "vitest";

import { createMinerUClient } from "../../src/modules/mineru/client";

describe("createMinerUClient", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("uploads a local pdf and polls until markdown is ready", async () => {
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
        json: async () => ({ code: 0, data: { task_id: "task-1", state: "running" } }),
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
      taskId: "task-1",
    });
    expect(readMock).toHaveBeenCalledWith("paper.pdf");
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(createBody).toMatchObject({
      file_name: "paper.pdf",
      enable_table: true,
      enable_formula: true,
      is_ocr: false,
      language: "ch",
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
  });

  it("falls back to curl upload when fetch PUT fails", async () => {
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
      .mockRejectedValueOnce(new Error("socket closed"))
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

    const uploadWithCurl = vi.fn().mockResolvedValue(true);

    const client = createMinerUClient({
      fetch: fetchMock as typeof fetch,
      readBinaryFile: async () => new Uint8Array([1, 2, 3]),
      sleep: async () => undefined,
      uploadWithCurl,
    });

    const result = await client.parsePDF("paper.pdf", "");

    expect(result.taskId).toBe("task-3");
    expect(uploadWithCurl).toHaveBeenCalledWith(
      "https://upload.example.com/file.pdf",
      "paper.pdf",
    );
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
        json: async () => ({ code: 0, data: { task_id: "task-4", state: "running" } }),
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
});
