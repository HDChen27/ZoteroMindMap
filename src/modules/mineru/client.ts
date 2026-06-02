const AGENT_API_BASE = "https://mineru.net/api/v1/agent";
const MAX_POLL_ATTEMPTS = 180;

interface MinerUFetchDeps {
  fetch: typeof fetch;
  readBinaryFile: (filePath: string) => Promise<Uint8Array>;
  sleep: (ms: number) => Promise<void>;
}

interface MinerUCreateTaskResponse {
  code: number;
  msg?: string;
  data: {
    task_id: string;
    file_url: string;
  };
}

interface MinerUStatusResponse {
  code: number;
  msg?: string;
  data: {
    task_id: string;
    state: string;
    markdown_url?: string;
    err_msg?: string;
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
  };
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
  binary: Uint8Array,
) {
  let uploadError: unknown;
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
    uploadError = error;
  }

  if (await uploadPDFWithZoteroHTTP(fileURL, binary)) {
    return;
  }

  throw uploadError instanceof Error
    ? uploadError
    : new Error("MinerU file upload failed");
}

async function uploadPDFWithZoteroHTTP(fileURL: string, binary: Uint8Array) {
  const request = (globalThis as any).Zotero?.HTTP?.request;
  if (typeof request !== "function") {
    return false;
  }

  try {
    const response = await request("PUT", fileURL, {
      body: binary,
      successCodes: false,
      timeout: 120000,
      errorDelayMax: 0,
    });
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
}

async function downloadMarkdownText(
  deps: MinerUFetchDeps,
  markdownURL: string,
  authHeaders: Record<string, string>,
) {
  const response = await deps.fetch(markdownURL);
  if (response.ok) {
    return response.text();
  }

  if (authHeaders.Authorization) {
    const authedResponse = await deps.fetch(markdownURL, {
      headers: authHeaders,
    });
    if (authedResponse.ok) {
      return authedResponse.text();
    }
  }

  throw new Error("Failed to download MinerU markdown");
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
        stage: "create-task",
        message: "正在创建 MinerU 解析任务",
        progress: 0.2,
      });

      const createResponse = await deps.fetch(
        `${AGENT_API_BASE}/parse/file`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          body: JSON.stringify({
            file_name: fileName,
            enable_formula: true,
            enable_table: true,
            language: "ch",
            is_ocr: false,
          }),
        },
      );

      if (!createResponse.ok) {
        throw new Error(`Failed to create MinerU parse task: HTTP ${createResponse.status}`);
      }

      const createPayload =
        (await createResponse.json()) as unknown as MinerUCreateTaskResponse;
      if (createPayload.code !== 0) {
        throw new Error(createPayload.msg || "MinerU task creation failed");
      }

      const taskId = createPayload.data.task_id as string;
      const fileURL = createPayload.data.file_url as string | undefined;
      if (!taskId || !fileURL) {
        throw new Error("MinerU task creation response is missing upload URL");
      }

      onProgress?.({
        stage: "read-binary",
        message: "正在读取本地 PDF",
        progress: 0.3,
      });
      const binary = await deps.readBinaryFile(filePath);

      onProgress?.({
        stage: "upload-pdf",
        message: "正在上传 PDF 到 MinerU",
        progress: 0.45,
      });
      await uploadPDF(deps, fileURL, binary);

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
        onProgress?.({
          stage: "poll-status",
          message: `MinerU 正在解析文档（${attempt + 1}/${MAX_POLL_ATTEMPTS}）`,
          progress: 0.5 + (attempt / MAX_POLL_ATTEMPTS) * 0.35,
        });
        const statusResponse = await deps.fetch(
          `${AGENT_API_BASE}/parse/${taskId}`,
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
          (await statusResponse.json()) as unknown as MinerUStatusResponse;
        if (statusPayload.code !== 0) {
          throw new Error(statusPayload.msg || "MinerU task polling failed");
        }

        const state = String(statusPayload.data.state || "").toLowerCase();
        if (state === "done") {
          const markdownURL = statusPayload.data.markdown_url as string | undefined;
          if (!markdownURL) {
            throw new Error("MinerU task completed without markdown_url");
          }
          onProgress?.({
            stage: "download-markdown",
            message: "正在下载 MinerU Markdown",
            progress: 0.9,
          });
          const markdownText = await downloadMarkdownText(
            deps,
            markdownURL,
            authHeaders,
          );

          onProgress?.({
            stage: "done",
            message: "MinerU 解析完成",
            progress: 1,
          });
          return {
            markdownText,
            taskId,
          };
        }

        if (state === "failed") {
          throw new Error(
            statusPayload.data.err_msg || "MinerU task failed",
          );
        }

        await deps.sleep(3000);
      }

      throw new Error("MinerU task polling timed out");
    },
  };
}
