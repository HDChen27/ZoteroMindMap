import { afterEach, describe, expect, it, vi } from "vitest";

import { buildPanelDetail } from "../../src/modules/ui/mindmap-shell-panels";
import type { MindMapNode } from "../../src/modules/domain/types";

function buildLeafNode(detail: MindMapNode["detail"]): MindMapNode {
  return {
    id: "leaf-1",
    type: "insight",
    title: "Leaf Node",
    children: [],
    detail,
    anchor: {
      zoteroItemID: 1,
      attachmentItemID: 2,
      pageStart: 3,
    },
  };
}

describe("buildPanelDetail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows original and chinese toggle for non-chinese source text", () => {
    vi.stubGlobal("Zotero", {
      Prefs: {
        get: vi.fn(() => "zh"),
      },
    });

    const detail = buildPanelDetail(
      buildLeafNode({
        sourceTextOriginal:
          "The cyano-rich SEI can reduce desolvation energy and improve stability.",
        sourceTextCn: "富氰基 SEI 可降低去溶剂化能垒并提升稳定性。",
      }),
    );

    expect(detail.sourceTextOriginal).toContain("The cyano-rich SEI");
    expect(detail.sourceTextCn).toContain("富氰基 SEI");
    expect(detail.sourceLanguageMode).toBe("zh");
    expect(detail.showSourceLanguageToggle).toBe(true);
    expect(detail.canLocateSource).toBe(true);
  });

  it("hides the language toggle when the source text is already chinese", () => {
    vi.stubGlobal("Zotero", {
      Prefs: {
        get: vi.fn(() => "original"),
      },
    });

    const detail = buildPanelDetail(
      buildLeafNode({
        sourceTextOriginal: "富氰基 SEI 设计改善了去溶剂化过程。",
        sourceTextCn: "富氰基 SEI 设计改善了去溶剂化过程。",
      }),
    );

    expect(detail.showSourceLanguageToggle).toBe(false);
    expect(detail.sourceLanguageMode).toBe("original");
  });
});
