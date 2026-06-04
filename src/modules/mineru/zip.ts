import JSZip from "jszip";

function ensureSetImmediate() {
  const global = globalThis as any;
  if (typeof global.setImmediate === "function") {
    return;
  }
  global.setImmediate = (
    callback: (...args: unknown[]) => void,
    ...args: unknown[]
  ) =>
    Number(setTimeout(() => callback(...args), 0));
}

export async function extractMarkdownFromMinerUZip(bytes: Uint8Array) {
  ensureSetImmediate();
  const archive = await JSZip.loadAsync(bytes);
  const fullMarkdown = archive.file("full.md");
  if (!fullMarkdown) {
    const names = Object.keys(archive.files)
      .filter((name) => !archive.files[name].dir)
      .slice(0, 20);
    throw new Error(
      `MinerU ZIP result does not contain full.md. Files: ${names.join(", ") || "none"}`,
    );
  }

  return fullMarkdown.async("text");
}
