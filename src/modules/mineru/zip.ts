import JSZip from "jszip";

function ensureSetImmediate() {
  const global = globalThis as any;
  if (typeof global.setImmediate === "function") {
    return;
  }
  global.setImmediate = (
    callback: (...args: unknown[]) => void,
    ...args: unknown[]
  ) => Number(setTimeout(() => callback(...args), 0));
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

  const markdown = await fullMarkdown.async("text");
  const imageEntries = Object.keys(archive.files).filter((name) => {
    if (archive.files[name].dir) {
      return false;
    }
    return /^images\/.+\.(png|jpe?g|gif|webp|bmp|svg)$/iu.test(name);
  });

  if (!imageEntries.length) {
    return markdown;
  }

  const replacements = await Promise.all(
    imageEntries.map(async (name) => {
      const file = archive.file(name);
      if (!file) {
        return null;
      }
      const base64 = await file.async("base64");
      const mime = name.endsWith(".png")
        ? "image/png"
        : name.endsWith(".svg")
          ? "image/svg+xml"
          : name.endsWith(".gif")
            ? "image/gif"
            : name.endsWith(".webp")
              ? "image/webp"
              : name.endsWith(".bmp")
                ? "image/bmp"
                : "image/jpeg";
      return {
        name,
        dataUrl: `data:${mime};base64,${base64}`,
      };
    }),
  );

  return replacements.reduce((output, item) => {
    if (!item) {
      return output;
    }
    return output.replaceAll(`(${item.name})`, `(${item.dataUrl})`);
  }, markdown);
}
