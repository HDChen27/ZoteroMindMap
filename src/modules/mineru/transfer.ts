export interface MinerUTransferDeps {
  fetch: typeof fetch;
}

export interface MinerUTransferResult {
  status: number;
  transport: "fetch" | "zotero-http";
}

export async function uploadPDF(
  deps: MinerUTransferDeps,
  fileURL: string,
  binary: Uint8Array,
): Promise<MinerUTransferResult> {
  let uploadError: unknown;
  try {
    const uploadResponse = await deps.fetch(fileURL, {
      method: "PUT",
      body: binary,
    });

    if (uploadResponse.status >= 200 && uploadResponse.status < 300) {
      return {
        status: uploadResponse.status,
        transport: "fetch",
      };
    }

    throw new Error(
      `MinerU file upload failed with HTTP ${uploadResponse.status}`,
    );
  } catch (error) {
    uploadError = error;
  }

  const zoteroUpload = await uploadPDFWithZoteroHTTP(fileURL, binary);
  if (zoteroUpload) {
    return zoteroUpload;
  }

  throw uploadError instanceof Error
    ? uploadError
    : new Error("MinerU file upload failed");
}

async function uploadPDFWithZoteroHTTP(
  fileURL: string,
  binary: Uint8Array,
): Promise<MinerUTransferResult | null> {
  const request = (globalThis as any).Zotero?.HTTP?.request;
  if (typeof request !== "function") {
    return null;
  }

  try {
    const response = await request("PUT", fileURL, {
      body: binary,
      successCodes: false,
      timeout: 120000,
      errorDelayMax: 0,
    });
    if (response.status >= 200 && response.status < 300) {
      return {
        status: response.status,
        transport: "zotero-http",
      };
    }
    return null;
  } catch {
    return null;
  }
}
