import { afterEach, describe, expect, it, vi } from "vitest";

import type { SummaryPrefsState } from "../../src/modules/prefs";
import { requestModelContent } from "../../src/modules/summary/llm-request";

const prefs: SummaryPrefsState = {
  apiKey: "sk",
  apiUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
  language: "zh-CN",
  temperature: "0.7",
  maxOutputTokens: "4096",
  maxInputChars: "12000",
  maxPointsPerCategory: "4",
  maxEvidencePerCategory: "5",
};

describe("requestModelContent", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not treat reasoning_content as the final JSON answer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "length",
              message: {
                content: "",
                reasoning_content:
                  "我们被要求修复JSON。原始raw JSON是截断的，需要输出完整JSON。",
              },
            },
          ],
          usage: {
            prompt_tokens: 7307,
            completion_tokens: 4096,
            total_tokens: 11403,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: '{"paper_type":"research_article"}',
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(requestModelContent(prefs, "prompt", true)).resolves.toBe(
      '{"paper_type":"research_article"}',
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries with a larger token budget after an empty length-truncated response", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "length",
              message: {
                content: "",
              },
            },
          ],
          usage: {
            prompt_tokens: 7307,
            completion_tokens: 4096,
            total_tokens: 11403,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: '{"ok":true}',
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(requestModelContent(prefs, "prompt", true)).resolves.toBe(
      '{"ok":true}',
    );

    const firstBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    const secondBody = JSON.parse(fetchMock.mock.calls[1][1].body);

    expect(firstBody.max_tokens).toBe(4096);
    expect(secondBody.max_tokens).toBe(8192);
  });
});
