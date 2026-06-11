import { describe, expect, it } from "vitest";
import JSZip from "jszip";

import { extractMarkdownFromMinerUZip } from "../../src/modules/mineru/zip";

describe("extractMarkdownFromMinerUZip", () => {
  it("extracts full.md when the host runtime has no setImmediate", async () => {
    const zip = new JSZip();
    zip.file("full.md", "# Parsed Markdown");
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const originalSetImmediate = (globalThis as any).setImmediate;

    try {
      delete (globalThis as any).setImmediate;

      await expect(extractMarkdownFromMinerUZip(bytes)).resolves.toBe(
        "# Parsed Markdown",
      );
    } finally {
      if (originalSetImmediate) {
        (globalThis as any).setImmediate = originalSetImmediate;
      }
    }
  });

  it("includes zip file names when full.md is missing", async () => {
    const zip = new JSZip();
    zip.file("auto/report.md", "# Alternative Markdown");
    zip.file("images/figure.png", new Uint8Array([1, 2, 3]));
    const bytes = await zip.generateAsync({ type: "uint8array" });

    await expect(extractMarkdownFromMinerUZip(bytes)).rejects.toThrow(
      "MinerU ZIP result does not contain full.md. Files: auto/report.md, images/figure.png",
    );
  });

  it("inlines bundled MinerU images as data urls inside markdown", async () => {
    const zip = new JSZip();
    zip.file("full.md", "![Figure 1](images/figure.png)");
    zip.file("images/figure.png", new Uint8Array([137, 80, 78, 71]));
    const bytes = await zip.generateAsync({ type: "uint8array" });

    await expect(extractMarkdownFromMinerUZip(bytes)).resolves.toContain(
      "![Figure 1](data:image/png;base64,",
    );
  });
});
