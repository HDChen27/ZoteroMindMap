import { remark } from "remark";
import remarkParse from "remark-parse";
import { visit } from "unist-util-visit";

import { normalizeSectionType } from "../domain/section-normalizer";
import type { PaperIR } from "../domain/types";

function nodeText(node: any): string {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  if (!Array.isArray(node.children)) return "";
  return node.children.map((child: any) => nodeText(child)).join("");
}

export async function markdownToPaperIR(
  markdown: string,
  _source: { zoteroItemID: number },
): Promise<PaperIR> {
  const tree = remark().use(remarkParse).parse(markdown);
  const sections: PaperIR["sections"] = [];
  const blocks: PaperIR["blocks"] = [];
  let title = "Untitled Paper";
  let currentSectionId = "root";
  let sectionCount = 0;
  let blockCount = 0;

  visit(tree, (node: any) => {
    if (node.type === "heading") {
      const text = nodeText(node).trim();
      if (!text) return;

      if (node.depth === 1) {
        title = text;
        return;
      }

      sectionCount += 1;
      currentSectionId = `section-${sectionCount}`;
      sections.push({
        id: currentSectionId,
        title: text,
        level: node.depth,
        sectionType: normalizeSectionType(text),
      });
      return;
    }

    if (node.type === "paragraph") {
      const text = nodeText(node).trim();
      if (!text) return;

      blockCount += 1;
      blocks.push({
        id: `block-${blockCount}`,
        sectionId: currentSectionId,
        type: "paragraph",
        text,
      });
      return;
    }

    if (node.type === "list") {
      const text = node.children.map((child: any) => nodeText(child)).join(" ").trim();
      if (!text) return;

      blockCount += 1;
      blocks.push({
        id: `block-${blockCount}`,
        sectionId: currentSectionId,
        type: "list",
        text,
      });
    }
  });

  return {
    frontmatter: {
      title,
      authors: [],
      keywords: [],
    },
    sections,
    blocks,
  };
}
