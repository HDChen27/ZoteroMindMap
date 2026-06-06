export interface SummaryEndpointConfig {
  apiUrl: string;
  apiKey: string;
  model: string;
}

function trimTrailingSlash(url: string) {
  return url.replace(/\/+$/u, "");
}

export function getSummaryModelsURL(apiUrl: string) {
  return `${trimTrailingSlash(apiUrl)}/models`;
}

export function getSummaryChatCompletionsURL(apiUrl: string) {
  return `${trimTrailingSlash(apiUrl)}/chat/completions`;
}

export async function testSummaryEndpointConnection(
  config: SummaryEndpointConfig,
) {
  const apiUrl = config.apiUrl.trim();
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();

  if (!apiUrl) {
    throw new Error("请先填写 API URL");
  }
  if (!apiKey) {
    throw new Error("请先填写 API 密钥");
  }
  if (!model) {
    throw new Error("请先填写模型名称");
  }

  const response = await fetch(getSummaryModelsURL(apiUrl), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("API 密钥无效");
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return true;
}
