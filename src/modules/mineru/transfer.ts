export interface MinerUTransferDeps {
  fetch: typeof fetch;
}

export async function uploadPDF(
  deps: MinerUTransferDeps,
  fileURL: string,
  binary: Uint8Array,
) {
  let uploadError: unknown;
  try {
    const uploadResponse = await deps.fetch(fileURL, {
      method: "PUT",
      body: binary,
    });

    if (uploadResponse.status >= 200 && uploadResponse.status < 300) {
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
