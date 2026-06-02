import type { MinerUParseProgress } from "./client";
import { uploadPDF } from "./transfer";
import { extractMarkdownFromMinerUZip } from "./zip";

const MINERU_V4_API_BASE = "https://mineru.net/api/v4";
const MAX_V4_POLL_ATTEMPTS = 180;

interface MinerUV4Deps {
  fetch: typeof fetch;
  readBinaryFile: (filePath: string) => Promise<Uint8Array>;
  sleep: (ms: number) => Promise<void>;
}

interface MinerUCreateBatchResponse {
  code: number;
  msg?: string;
  data: {
    batch_id: string;
    file_urls: string[];
  };
}

interface MinerUExtractResult {
  state?: string;
  full_zip_url?: string;
  err_msg?: string;
}

interface MinerUPollBatchResponse {
  code: number;
  msg?: string;
  data: {
    extract_result?: MinerUExtractResult[];
  };
}

function getAuthHeaders(apiKey: string): Record<string, string> {
  return apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
}

function v4StateMessage(state: string) {
  if (state === "waiting-file") return "MinerU v4 等待上传确认";
  if (state === "converting") return "MinerU v4 正在转换文档";
  if (state === "pending") return "MinerU v4 等待开始解析";
  if (state === "running") return "MinerU v4 正在解析文档";
  return `MinerU v4 状态：${state || "unknown"}`;
}

async function responseSummary(response: Response) {
  try {
    const text = await response.clone().text();
    return text.replace(/\s+/g, " ").trim().slice(0, 240);
  } catch {
    return "";
  }
}

async function downloadBinary(deps: MinerUV4Deps, url: string) {
  let fetchStatus = 0;
  let fetchSummary = "";
  try {
    const response = await deps.fetch(url);
    fetchStatus = response.status;
    if (response.ok) {
      return new Uint8Array(await response.arrayBuffer());
    }
    fetchSummary = await responseSummary(response);
  } catch {
  }

  const request = (globalThis as any).Zotero?.HTTP?.request;
  if (typeof request !== "function") {
    throw new Error("Failed to download MinerU ZIP result");
  }

  const response = await request("GET", url, {
    responseType: "arraybuffer",
    successCodes: false,
    timeout: 120000,
    errorDelayMax: 0,
  });
  if (response.status >= 200 && response.status < 300 && response.response) {
    return new Uint8Array(response.response);
  }

  const fetchPart = fetchStatus
    ? `fetch HTTP ${fetchStatus}${fetchSummary ? ` ${fetchSummary}` : ""}; `
    : "";
  throw new Error(
    `Failed to download MinerU ZIP result: ${fetchPart}Zotero.HTTP ${response.status}`,
  );
}

export async function parsePDFWithMinerUV4(
  deps: MinerUV4Deps,
  filePath: string,
  fileName: string,
  apiKey: string,
  onProgress?: (event: MinerUParseProgress) => void,
) {
  const authHeaders = getAuthHeaders(apiKey);

  onProgress?.({
    stage: "read-binary",
    message: "正在读取本地 PDF",
    progress: 0.18,
  });
  const binary = await deps.readBinaryFile(filePath);

  onProgress?.({
    stage: "create-task",
    message: "正在创建 MinerU v4 精准解析任务",
    progress: 0.24,
  });
  const createResponse = await deps.fetch(
    `${MINERU_V4_API_BASE}/file-urls/batch`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        enable_formula: true,
        enable_table: true,
        language: "ch",
        model_version: "pipeline",
        files: [{ name: fileName, is_ocr: false }],
      }),
    },
  );

  if (!createResponse.ok) {
    const body = await responseSummary(createResponse);
    throw new Error(
      `Failed to create MinerU v4 parse task: HTTP ${createResponse.status}${body ? ` ${body}` : ""}`,
    );
  }

  const createPayload =
    (await createResponse.json()) as unknown as MinerUCreateBatchResponse;
  if (createPayload.code !== 0) {
    throw new Error(createPayload.msg || "MinerU v4 task creation failed");
  }

  const batchId = createPayload.data.batch_id;
  const fileURL = createPayload.data.file_urls?.[0];
  if (!batchId || !fileURL) {
    throw new Error("MinerU v4 response is missing batch_id or upload URL");
  }

  onProgress?.({
    stage: "upload-pdf",
    message: "正在上传 PDF 到 MinerU v4",
    progress: 0.45,
  });
  await uploadPDF(deps, fileURL, binary);

  for (let attempt = 0; attempt < MAX_V4_POLL_ATTEMPTS; attempt += 1) {
    onProgress?.({
      stage: "poll-status",
      message: `MinerU v4 正在解析文档（${attempt + 1}/${MAX_V4_POLL_ATTEMPTS}）`,
      progress: 0.5 + (attempt / MAX_V4_POLL_ATTEMPTS) * 0.35,
    });
    const statusResponse = await deps.fetch(
      `${MINERU_V4_API_BASE}/extract-results/batch/${batchId}`,
      { headers: authHeaders },
    );
    if (!statusResponse.ok) {
      const body = await responseSummary(statusResponse);
      throw new Error(
        `Failed to poll MinerU v4 task status: HTTP ${statusResponse.status}${body ? ` ${body}` : ""}`,
      );
    }

    const statusPayload =
      (await statusResponse.json()) as unknown as MinerUPollBatchResponse;
    if (statusPayload.code !== 0) {
      throw new Error(statusPayload.msg || "MinerU v4 task polling failed");
    }

    const extractResult = statusPayload.data.extract_result?.[0];
    const state = String(extractResult?.state || "").toLowerCase();
    if (state && state !== "done" && state !== "failed") {
      onProgress?.({
        stage: "poll-status",
        message: v4StateMessage(state),
        progress: 0.5 + (attempt / MAX_V4_POLL_ATTEMPTS) * 0.35,
      });
    }

    if (state === "done") {
      const zipURL = extractResult?.full_zip_url;
      if (!zipURL) {
        throw new Error("MinerU v4 task completed without full_zip_url");
      }
      onProgress?.({
        stage: "download-markdown",
        message: "正在下载 MinerU v4 ZIP 并提取 Markdown",
        progress: 0.9,
      });
      const markdownText = await extractMarkdownFromMinerUZip(
        await downloadBinary(deps, zipURL),
      );
      onProgress?.({
        stage: "done",
        message: "MinerU v4 解析完成",
        progress: 1,
      });
      return { markdownText, taskId: batchId };
    }

    if (state === "failed") {
      throw new Error(extractResult?.err_msg || "MinerU v4 task failed");
    }

    await deps.sleep(3000);
  }

  throw new Error("MinerU v4 task polling timed out");
}
