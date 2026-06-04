import type { MindMapTree } from "../domain/types";
import {
  extractMindMapHighlights,
  summarizeMindMapText,
} from "../parser/mindmap-highlights";
import { resolvePaperKeywords } from "../parser/paper-keywords";
import { getPaperMetadata } from "./paper-metadata";

export function buildMetadataMindMapTree(
  itemID: number,
  attachmentItemID?: number,
): MindMapTree {
  const metadata = getPaperMetadata(itemID);
  const doi = String((Zotero.Items.get(itemID)?.getField?.("DOI") || "")).trim();
  const keywords = resolvePaperKeywords({
    title: metadata.title,
    explicitKeywords: metadata.keywords,
    abstractText: metadata.abstractNote,
    tags: metadata.tags,
    max: 6,
  });

  const metadataLines = [
    metadata.publicationTitle && `Journal: ${metadata.publicationTitle}`,
    metadata.year && `Year: ${metadata.year}`,
    doi && `DOI: ${doi}`,
    metadata.authors.length && `Authors: ${metadata.authors.join(", ")}`,
  ].filter(Boolean) as string[];

  const abstractHighlights = metadata.abstractNote
    ? extractMindMapHighlights(metadata.abstractNote, 3)
    : [];
  const metadataHighlights = metadataLines.slice(0, 3);

  return {
    version: "1.0",
    generatedAt: new Date().toISOString(),
    source: {
      zoteroItemID: itemID,
      attachmentItemID,
      contentSource: "metadata",
      paperMeta: metadata,
    },
    root: {
      id: "paper-root",
      type: "paper",
      title: metadata.title,
      summary:
        summarizeMindMapText(metadata.abstractNote || "", 200) ||
        "Metadata-based fallback mind map",
      highlights: abstractHighlights,
      keywords,
      children: [
        {
          id: "section-abstract",
          type: "section",
          title: "Abstract",
          summary: summarizeMindMapText(metadata.abstractNote || "", 180),
          highlights: abstractHighlights,
          children: abstractHighlights.map((highlight, index) => ({
            id: `insight-abstract-${index}`,
            type: "insight",
            title: highlight,
            summary: highlight,
            highlights: [highlight],
            children: [],
            anchor: { zoteroItemID: itemID, attachmentItemID },
          })),
          anchor: { zoteroItemID: itemID, attachmentItemID },
          meta: { level: 1, sectionType: "abstract", generatedBy: "rule" },
        },
        {
          id: "section-metadata",
          type: "section",
          title: "Metadata",
          summary: metadataHighlights.join(" · "),
          highlights: metadataHighlights,
          children: metadataHighlights.map((line, index) => ({
            id: `insight-metadata-${index}`,
            type: "insight",
            title: line,
            summary: line,
            highlights: [line],
            children: [],
            anchor: { zoteroItemID: itemID, attachmentItemID },
          })),
          anchor: { zoteroItemID: itemID, attachmentItemID },
          meta: { level: 1, sectionType: "other", generatedBy: "rule" },
        },
      ],
      anchor: { zoteroItemID: itemID, attachmentItemID },
      meta: { generatedBy: "rule" },
    },
  };
}
