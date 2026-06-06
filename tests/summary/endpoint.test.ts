import { describe, expect, it, vi, afterEach } from "vitest";

import {
  getSummaryChatCompletionsURL,
  getSummaryModelsURL,
  testSummaryEndpointConnection,
} from "../../src/modules/summary/endpoint";

describe("summary endpoint", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds the models url without duplicate trailing slash", () => {
    expect(getSummaryModelsURL("https://api.deepseek.com")).toBe(
      "https://api.deepseek.com/models",
    );
    expect(getSummaryModelsURL("https://api.deepseek.com/")).toBe(
      "https://api.deepseek.com/models",
    );
    expect(getSummaryChatCompletionsURL("https://api.deepseek.com/")).toBe(
      "https://api.deepseek.com/chat/completions",
    );
  });

  it("rejects missing endpoint config before any network call", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      testSummaryEndpointConnection({
        apiUrl: "",
        apiKey: "",
        model: "",
      }),
    ).rejects.toThrow("请先填写 API URL");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a successful models response as a valid connection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      }),
    );

    await expect(
      testSummaryEndpointConnection({
        apiUrl: "https://api.deepseek.com",
        apiKey: "sk-test",
        model: "deepseek-chat",
      }),
    ).resolves.toBe(true);
  });
});
