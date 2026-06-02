import JSZip from "jszip";

export async function extractMarkdownFromMinerUZip(bytes: Uint8Array) {
  const archive = await JSZip.loadAsync(bytes);
  const fullMarkdown = archive.file("full.md");
  if (!fullMarkdown) {
    throw new Error("MinerU ZIP result does not contain full.md");
  }

  return fullMarkdown.async("text");
}
