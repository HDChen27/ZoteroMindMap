import { describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

import { createMinerUClient } from "../../src/modules/mineru/client";

async function createMinerUZip(markdown: string) {
  const zip = new JSZip();
  zip.file("full.md", markdown);
  return zip.generateAsync({ type: "uint8array" });
}

describe("createMinerUClient v1 polling fallback", () => {
  it("falls back to MinerU v4 when v1 polling reports a page limit", async () => {
    const zipBytes = await createMinerUZip("# Parsed after poll fallback");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: {
            task_id: "task-page-limit",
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
            task_id: "task-page-limit",
            state: "failed",
            err_msg:
              "file page count exceeds API limit (20 pages), please input page_range",
          },
        }),
      })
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

    const result = await client.parsePDF("long.pdf", "secret-key", (event) => {
      progress.push(event.message);
    });

    expect(result).toEqual({
      markdownText: "# Parsed after poll fallback",
      taskId: "batch-1",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://mineru.net/api/v1/agent/parse/file",
    );
    expect(fetchMock.mock.calls[3][0]).toBe(
      "https://mineru.net/api/v4/file-urls/batch",
    );
    expect(progress).toContain("v1 轮询返回限制，切换到 MinerU v4 精准解析");
  });
});
