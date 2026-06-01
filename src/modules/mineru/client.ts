const AGENT_API_BASE = "https://mineru.net/api/v1/agent";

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
  ): Promise<{ markdownText: string; taskId?: string }>;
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

export function createMinerUClient(
  deps: MinerUFetchDeps = getDefaultDeps(),
): MinerUClient {
  return {
    async parsePDF(filePath: string, apiKey: string) {
      const fileName =
        filePath.split(/[\\/]/).pop() || "document.pdf";
      const authHeaders: Record<string, string> = apiKey
        ? {
            Authorization: `Bearer ${apiKey}`,
          }
        : {};

      const createResponse = await deps.fetch(`${AGENT_API_BASE}/parse/file`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          file_name: fileName,
          enable_table: true,
          enable_formula: true,
          is_ocr: false,
          language: "en",
        }),
      });

      if (!createResponse.ok) {
        throw new Error("Failed to create MinerU parse task");
      }

      const createPayload =
        (await createResponse.json()) as unknown as MinerUCreateTaskResponse;
      if (createPayload.code !== 0) {
        throw new Error(createPayload.msg || "MinerU task creation failed");
      }

      const taskId = createPayload.data.task_id as string;
      const fileURL = createPayload.data.file_url as string;

      const binary = await deps.readBinaryFile(filePath);
      const uploadResponse = await deps.fetch(fileURL, {
        method: "PUT",
        body: binary,
      });

      if (![200, 201].includes(uploadResponse.status)) {
        throw new Error(`MinerU file upload failed with HTTP ${uploadResponse.status}`);
      }

      for (let attempt = 0; attempt < 30; attempt += 1) {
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

        const state = statusPayload.data.state as string;
        if (state === "done") {
          const markdownURL = statusPayload.data.markdown_url as string;
          const markdownResponse = await deps.fetch(markdownURL, {
            headers: {
              ...authHeaders,
            },
          });
          if (!markdownResponse.ok) {
            throw new Error("Failed to download MinerU markdown");
          }

          return {
            markdownText: await markdownResponse.text(),
            taskId,
          };
        }

        if (state === "failed") {
          throw new Error(
            statusPayload.data.err_msg || "MinerU task failed",
          );
        }

        await deps.sleep(1500);
      }

      throw new Error("MinerU task polling timed out");
    },
  };
}
