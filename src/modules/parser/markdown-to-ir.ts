import { remark } from "remark";
import remarkParse from "remark-parse";
import { visit } from "unist-util-visit";

import { normalizeSectionType } from "../domain/section-normalizer";
import type { PaperIR } from "../domain/types";
import { extractKeywordsFromKeywordLine } from "./paper-keywords";

function nodeText(node: any): string {
  if (!node) return "";
  if (node.type === "image") {
    return String(node.alt || "").trim();
  }
  if (typeof node.value === "string") return node.value;
  if (!Array.isArray(node.children)) return "";
  return node.children.map((child: any) => nodeText(child)).join("");
}

function getImageNodes(node: any) {
  if (!node) {
    return [];
  }
  if (
    node.type === "image" &&
    typeof node.url === "string" &&
    node.url.trim()
  ) {
    return [node];
  }
  if (!Array.isArray(node.children)) {
    return [];
  }
  return node.children.flatMap((child: any) => getImageNodes(child));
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
  let figureCount = 0;
  let abstractText = "";
  let keywords: string[] = [];
  let pendingFigureBlockIndex: number | null = null;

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
      const images = getImageNodes(node);
      const text = images.length ? "" : nodeText(node).trim();
      if (images.length) {
        pendingFigureBlockIndex = null;
        images.forEach((image: any, index: number) => {
          figureCount += 1;
          blockCount += 1;
          blocks.push({
            id: `block-${blockCount}`,
            sectionId: currentSectionId,
            type: "figure",
            text: String(image.alt || `Figure ${figureCount}`).trim(),
            assetPath: String(image.url || "").trim() || undefined,
          });
          if (index === images.length - 1) {
            pendingFigureBlockIndex = blocks.length - 1;
          }
        });
      }
      if (!text) return;

      if (pendingFigureBlockIndex != null && /^figure\b|^fig\./iu.test(text)) {
        blocks[pendingFigureBlockIndex].text = text;
        pendingFigureBlockIndex = null;
        return;
      }
      pendingFigureBlockIndex = null;

      const keywordLine = extractKeywordsFromKeywordLine(text);
      if (keywordLine.length) {
        keywords = keywordLine;
        return;
      }

      blockCount += 1;
      blocks.push({
        id: `block-${blockCount}`,
        sectionId: currentSectionId,
        type: "paragraph",
        text,
      });
      const currentSection = sections.find(
        (section) => section.id === currentSectionId,
      );
      if (currentSection?.sectionType === "abstract") {
        abstractText = [abstractText, text].filter(Boolean).join(" ").trim();
      }
      return;
    }

    if (node.type === "list") {
      const text = node.children
        .map((child: any) => nodeText(child))
        .join(" ")
        .trim();
      if (!text) return;

      blockCount += 1;
      blocks.push({
        id: `block-${blockCount}`,
        sectionId: currentSectionId,
        type: "list",
        text,
      });
      const currentSection = sections.find(
        (section) => section.id === currentSectionId,
      );
      if (currentSection?.sectionType === "abstract") {
        abstractText = [abstractText, text].filter(Boolean).join(" ").trim();
      }
    }
  });

  return {
    frontmatter: {
      title,
      authors: [],
      abstract: abstractText || undefined,
      keywords,
    },
    sections,
    blocks,
  };
}
