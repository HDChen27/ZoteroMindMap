import { MindMapPipelineError } from "../domain/pipeline-error";
import type { SummaryPrefsState } from "../prefs";
import { getSummaryChatCompletionsURL } from "./endpoint";

function normalizeInteger(
  value: string,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function normalizeTemperature(value: string, fallback: number) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(2, Math.max(0, parsed));
}

function getMessageContent(payload: unknown): string {
  const content = (payload as { choices?: Array<{ message?: { content?: unknown } }> })
    ?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === "string"
          ? part
          : typeof part?.text === "string"
            ? part.text
            : "",
      )
      .join("");
  }
  throw new MindMapPipelineError(
    "LLM_RESPONSE_EMPTY",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: "模型返回 choices[0].message.content 为空",
      retryable: true,
    },
  );
}

async function getResponseSummary(response: Response) {
  try {
    const text = await response.clone().text();
    return text.replace(/\s+/g, " ").trim().slice(0, 240);
  } catch {
    return "";
  }
}

export async function requestModelContent(
  prefs: SummaryPrefsState,
  prompt: string,
  retryOnFailure: boolean,
  minimumMaxTokens = 4096,
) {
  const doRequest = async () => {
    const configuredMaxTokens = normalizeInteger(
      prefs.maxOutputTokens,
      4096,
      256,
      8192,
    );
    let response: Response;
    try {
      response = await fetch(getSummaryChatCompletionsURL(prefs.apiUrl), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${prefs.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: prefs.model.trim(),
          temperature: normalizeTemperature(prefs.temperature, 0.7),
          max_tokens: Math.max(configuredMaxTokens, minimumMaxTokens),
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: "You are a strict JSON-only academic summary generator.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });
    } catch (error) {
      throw new MindMapPipelineError(
        "LLM_REQUEST_FAILED",
        "LLM 生成失败，请检查模型配置或网络连接",
        {
          detail: error instanceof Error ? error.message : "请求发送失败",
          retryable: true,
        },
      );
    }

    if (!response.ok) {
      const body = await getResponseSummary(response);
      throw new MindMapPipelineError(
        "LLM_REQUEST_FAILED",
        "LLM 生成失败，请检查模型配置或网络连接",
        {
          detail: `HTTP ${response.status}${body ? ` ${body}` : ""}`,
          retryable: response.status >= 500,
        },
      );
    }
    return getMessageContent(await response.json());
  };

  try {
    return await doRequest();
  } catch (error) {
    if (
      retryOnFailure &&
      error instanceof MindMapPipelineError &&
      error.code === "LLM_REQUEST_FAILED" &&
      error.retryable
    ) {
      return doRequest();
    }
    throw error;
  }
}
