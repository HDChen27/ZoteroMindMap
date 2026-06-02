import { describe, expect, it } from "vitest";
import JSZip from "jszip";

import { extractMarkdownFromMinerUZip } from "../../src/modules/mineru/zip";

describe("extractMarkdownFromMinerUZip", () => {
  it("includes zip file names when full.md is missing", async () => {
    const zip = new JSZip();
    zip.file("auto/report.md", "# Alternative Markdown");
    zip.file("images/figure.png", new Uint8Array([1, 2, 3]));
    const bytes = await zip.generateAsync({ type: "uint8array" });

    await expect(extractMarkdownFromMinerUZip(bytes)).rejects.toThrow(
      "MinerU ZIP result does not contain full.md. Files: auto/report.md, images/figure.png",
    );
  });
});
