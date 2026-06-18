import { afterEach, describe, expect, it, vi } from "vitest";

describe("buildMetadataMindMapTree", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("creates a metadata fallback tree from Zotero item fields", async () => {
    vi.stubGlobal("Zotero", {
      Items: {
        get: vi.fn().mockReturnValue({
          getField: (field: string) =>
            ({
              title: "Aqueous zinc electrolyte interface engineering",
              abstractNote:
                "This paper explains a useful zinc electrolyte interface method.",
              publicationTitle: "Energy Storage Materials",
              date: "2025-07-01",
              DOI: "10.1016/example",
            })[field] || "",
          getCreators: () => [
            { firstName: "Haodong", lastName: "Chen", name: "" },
          ],
          getTags: () => [{ tag: "zinc" }, { tag: "electrolyte" }],
        }),
      },
    });

    const { buildMetadataMindMapTree } =
      await import("../../src/modules/zotero/metadata-mindmap");

    const tree = buildMetadataMindMapTree(1, 2);

    expect(tree.root.title).toBe(
      "Aqueous zinc electrolyte interface engineering",
    );
    expect(tree.root.children.map((child) => child.title)).toEqual([
      "Abstract",
      "Metadata",
    ]);
    expect(tree.root.highlights?.length).toBeGreaterThan(0);
    expect(tree.root.children[0].highlights?.length).toBeGreaterThan(0);
    expect(tree.root.children[1].highlights?.length).toBeGreaterThan(0);
    expect(
      tree.root.keywords.some((keyword) =>
        keyword.includes("electrolyte interface"),
      ),
    ).toBe(true);
    expect(tree.root.keywords).not.toEqual(["zinc", "electrolyte"]);
    expect(tree.source.contentSource).toBe("metadata");
  });
});
