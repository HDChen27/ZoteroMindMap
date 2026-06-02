import { extractMarkdownFromMinerUZip } from "./zip";

const MINERU_API_BASE = "https://mineru.net/api/v4";
const MAX_POLL_ATTEMPTS = 180;

interface MinerUFetchDeps {
  fetch: typeof fetch;
  readBinaryFile: (filePath: string) => Promise<Uint8Array>;
  sleep: (ms: number) => Promise<void>;
  uploadWithCurl?: (uploadURL: string, filePath: string) => Promise<boolean>;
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

export interface MinerUClient {
  parsePDF(
    filePath: string,
    apiKey: string,
    onProgress?: (event: MinerUParseProgress) => void,
  ): Promise<{ markdownText: string; taskId?: string }>;
}

export interface MinerUParseProgress {
  stage:
    | "create-task"
    | "read-binary"
    | "upload-pdf"
    | "poll-status"
    | "download-markdown"
    | "done";
  message: string;
  progress: number;
}

function getDefaultDeps(): MinerUFetchDeps {
  return {
    fetch: globalThis.fetch.bind(globalThis),
    readBinaryFile: async (filePath: string) => {
      return (globalThis as any).IOUtils.read(filePath);
    },
    sleep: (ms: number) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      }),
    uploadWithCurl: uploadWithCurlFallback,
  };
}

async function uploadWithCurlFallback(
  uploadURL: string,
  filePath: string,
): Promise<boolean> {
  const globalObject = globalThis as any;
  const services = globalObject.Services;
  const components = globalObject.Components;

  if (!services || !components || services.appinfo?.OS !== "WINNT") {
    return false;
  }

  const systemRoot = services.env.get("SystemRoot") || "C:\\Windows";
  const curlPath = `${systemRoot}\\System32\\curl.exe`;
  if (!(await IOUtils.exists(curlPath))) {
    return false;
  }

  const executable = components.classes[
    "@mozilla.org/file/local;1"
  ].createInstance(components.interfaces.nsIFile);
  executable.initWithPath(curlPath);

  const process = components.classes[
    "@mozilla.org/process/util;1"
  ].createInstance(components.interfaces.nsIProcess);
  process.init(executable);

  const args = ["-sS", "-o", "NUL", "-T", filePath, uploadURL];

  return new Promise((resolve, reject) => {
    const observer = {
      observe: (_subject: unknown, topic: string) => {
        if (topic === "process-finished") {
          resolve(process.exitValue === 0);
          return;
        }
        if (topic === "process-failed") {
          resolve(false);
        }
      },
    };

    try {
      if (typeof process.runwAsync === "function") {
        process.runwAsync(args, args.length, observer, false);
      } else {
        process.runAsync(args, args.length, observer, false);
      }
    } catch (error) {
      reject(error);
    }
  });
}

function getAuthHeaders(apiKey: string): Record<string, string> {
  if (!apiKey) {
    return {};
  }

  return {
    Authorization: `Bearer ${apiKey}`,
  };
}

function getSafeFileName(filePath: string) {
  const rawName = filePath.split(/[\\/]/).pop() || "document.pdf";
  return rawName.replace(/[^\x20-\x7E]/g, "_") || "document.pdf";
}

async function uploadPDF(
  deps: MinerUFetchDeps,
  fileURL: string,
  filePath: string,
  binary: Uint8Array,
) {
  const uploadedWithCurl = await deps.uploadWithCurl?.(fileURL, filePath);
  if (uploadedWithCurl) {
    return;
  }

  try {
    const uploadResponse = await deps.fetch(fileURL, {
      method: "PUT",
      body: binary,
    });

    if ([200, 201].includes(uploadResponse.status)) {
      return;
    }

    throw new Error(
      `MinerU file upload failed with HTTP ${uploadResponse.status}`,
    );
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("MinerU file upload failed");
  }
}

async function downloadMarkdownFromZip(
  deps: MinerUFetchDeps,
  zipURL: string,
  authHeaders: Record<string, string>,
) {
  const response = await deps.fetch(zipURL, {
    headers: {
      ...authHeaders,
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to download MinerU ZIP result: HTTP ${response.status}`);
  }

  return extractMarkdownFromMinerUZip(
    new Uint8Array(await response.arrayBuffer()),
  );
}

export function createMinerUClient(
  deps: MinerUFetchDeps = getDefaultDeps(),
): MinerUClient {
  return {
    async parsePDF(
      filePath: string,
      apiKey: string,
      onProgress?: (event: MinerUParseProgress) => void,
    ) {
      const fileName = getSafeFileName(filePath);
      const authHeaders = getAuthHeaders(apiKey);

      onProgress?.({
        stage: "read-binary",
        message: "正在读取本地 PDF",
        progress: 0.12,
      });
      const binary = await deps.readBinaryFile(filePath);

      onProgress?.({
        stage: "create-task",
        message: "正在创建 MinerU 解析任务",
        progress: 0.2,
      });

      const createResponse = await deps.fetch(
        `${MINERU_API_BASE}/file-urls/batch`,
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
        throw new Error(`Failed to create MinerU parse task: HTTP ${createResponse.status}`);
      }

      const createPayload =
        (await createResponse.json()) as unknown as MinerUCreateBatchResponse;
      if (createPayload.code !== 0) {
        throw new Error(createPayload.msg || "MinerU task creation failed");
      }

      const batchId = createPayload.data.batch_id as string;
      const fileURL = createPayload.data.file_urls?.[0] as string | undefined;
      if (!batchId || !fileURL) {
        throw new Error("MinerU task creation response is missing upload URL");
      }

      onProgress?.({
        stage: "upload-pdf",
        message: "正在上传 PDF 到 MinerU",
        progress: 0.45,
      });
      await uploadPDF(deps, fileURL, filePath, binary);

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
        onProgress?.({
          stage: "poll-status",
          message: `MinerU 正在解析文档（${attempt + 1}/${MAX_POLL_ATTEMPTS}）`,
          progress: 0.5 + (attempt / MAX_POLL_ATTEMPTS) * 0.35,
        });
        const statusResponse = await deps.fetch(
          `${MINERU_API_BASE}/extract-results/batch/${batchId}`,
          {
            headers: {
              ...authHeaders,
            },
          },
        );
        if (!statusResponse.ok) {
          throw new Error("Failed to poll MinerU task status");
        }

        const statusPayload =
          (await statusResponse.json()) as unknown as MinerUPollBatchResponse;
        if (statusPayload.code !== 0) {
          throw new Error(statusPayload.msg || "MinerU task polling failed");
        }

        const extractResult = statusPayload.data.extract_result?.[0];
        const state = String(extractResult?.state || "").toLowerCase();
        if (state === "done") {
          const zipURL = extractResult?.full_zip_url as string | undefined;
          if (!zipURL) {
            throw new Error("MinerU task completed without full_zip_url");
          }
          onProgress?.({
            stage: "download-markdown",
            message: "正在下载 MinerU ZIP 并提取 Markdown",
            progress: 0.9,
          });
          const markdownText = await downloadMarkdownFromZip(
            deps,
            zipURL,
            authHeaders,
          );

          onProgress?.({
            stage: "done",
            message: "MinerU 解析完成",
            progress: 1,
          });
          return {
            markdownText,
            taskId: batchId,
          };
        }

        if (state === "failed") {
          throw new Error(
            extractResult?.err_msg || "MinerU task failed",
          );
        }

        await deps.sleep(3000);
      }

      throw new Error("MinerU task polling timed out");
    },
  };
}
