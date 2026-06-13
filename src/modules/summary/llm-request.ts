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

function buildResponseDiagnostics(payload: unknown) {
  const choice = (payload as {
    choices?: Array<{
      finish_reason?: unknown;
      message?: Record<string, unknown>;
    }>;
    usage?: {
      prompt_tokens?: unknown;
      completion_tokens?: unknown;
      total_tokens?: unknown;
    };
  })?.choices?.[0];
  const parts = [
    choice?.finish_reason ? `finish_reason=${String(choice.finish_reason)}` : "",
    choice?.message ? `messageKeys=${Object.keys(choice.message).join(",") || "none"}` : "",
    payload && typeof payload === "object" && "usage" in payload
      ? [
        `prompt_tokens=${String((payload as { usage?: { prompt_tokens?: unknown } }).usage?.prompt_tokens ?? "unknown")}`,
        `completion_tokens=${String((payload as { usage?: { completion_tokens?: unknown } }).usage?.completion_tokens ?? "unknown")}`,
        `total_tokens=${String((payload as { usage?: { total_tokens?: unknown } }).usage?.total_tokens ?? "unknown")}`,
      ].join(" ")
      : "",
  ].filter(Boolean);
  return parts.join(" ");
}

function createEmptyResponseError(payload?: unknown) {
  const diagnostics = buildResponseDiagnostics(payload);
  return new MindMapPipelineError(
    "LLM_RESPONSE_EMPTY",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: diagnostics
        ? `模型返回 choices[0].message.content 为空；${diagnostics}`
        : "模型返回 choices[0].message.content 为空",
      retryable: true,
    },
  );
}

function getMessageContent(payload: unknown): string {
  const content = (payload as { choices?: Array<{ message?: { content?: unknown } }> })
    ?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    const normalized = content.trim();
    if (normalized) {
      return normalized;
    }
    throw createEmptyResponseError(payload);
  }
  if (Array.isArray(content)) {
    const normalized = content
      .map((part) =>
        typeof part === "string"
          ? part
          : typeof part?.text === "string"
            ? part.text
            : "",
      )
      .join("")
      .trim();
    if (normalized) {
      return normalized;
    }
    throw createEmptyResponseError(payload);
  }
  throw createEmptyResponseError(payload);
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
  const doRequest = async (useResponseFormat: boolean) => {
    const configuredMaxTokens = normalizeInteger(
      prefs.maxOutputTokens,
      4096,
      256,
      8192,
    );
    const body: Record<string, unknown> = {
      model: prefs.model.trim(),
      temperature: normalizeTemperature(prefs.temperature, 0.7),
      max_tokens: Math.max(configuredMaxTokens, minimumMaxTokens),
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
    };
    if (useResponseFormat) {
      body.response_format = { type: "json_object" };
    }
    let response: Response;
    try {
      response = await fetch(getSummaryChatCompletionsURL(prefs.apiUrl), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${prefs.apiKey.trim()}`,
        },
        body: JSON.stringify(body),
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
    return await doRequest(true);
  } catch (error) {
    if (
      retryOnFailure &&
      error instanceof MindMapPipelineError &&
      (
        error.code === "LLM_REQUEST_FAILED" ||
        error.code === "LLM_RESPONSE_EMPTY"
      ) &&
      error.retryable
    ) {
      try {
        return await doRequest(true);
      } catch (retryError) {
        if (
          retryError instanceof MindMapPipelineError &&
          retryError.code === "LLM_RESPONSE_EMPTY" &&
          retryError.retryable
        ) {
          return doRequest(false);
        }
        throw retryError;
      }
    }
    throw error;
  }
}
