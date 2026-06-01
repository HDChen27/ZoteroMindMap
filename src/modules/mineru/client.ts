const AGENT_API_BASE = "https://mineru.net/api/v1/agent";

interface MinerUFetchDeps {
  fetch: typeof fetch;
  readBinaryFile: (filePath: string) => Promise<Uint8Array>;
  sleep: (ms: number) => Promise<void>;
  uploadWithCurl?: (uploadURL: string, filePath: string) => Promise<boolean>;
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

async function uploadPDF(
  deps: MinerUFetchDeps,
  fileURL: string,
  filePath: string,
  binary: Uint8Array,
) {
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
    const uploadedWithCurl = await deps.uploadWithCurl?.(fileURL, filePath);
    if (uploadedWithCurl) {
      return;
    }

    throw error instanceof Error
      ? error
      : new Error("MinerU file upload failed");
  }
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
      await uploadPDF(deps, fileURL, filePath, binary);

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
