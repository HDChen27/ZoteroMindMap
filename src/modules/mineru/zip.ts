import JSZip from "jszip";

export async function extractMarkdownFromMinerUZip(bytes: Uint8Array) {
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
