import type { MindMapTree } from "../domain/types";
import {
  extractMindMapHighlights,
  summarizeMindMapText,
} from "../parser/mindmap-highlights";

function creatorName(creator: {
  name?: string;
  firstName?: string;
  lastName?: string;
}): string {
  return creator.name || [creator.firstName, creator.lastName].filter(Boolean).join(" ");
}

function cleanField(item: Zotero.Item, field: string): string {
  return String(item.getField(field) || "").trim();
}

export function buildMetadataMindMapTree(
  itemID: number,
  attachmentItemID?: number,
): MindMapTree {
  const item = Zotero.Items.get(itemID);
  if (!item) {
    throw new Error(`Zotero item ${itemID} not found`);
  }

  const title = cleanField(item, "title") || `Item ${itemID}`;
  const abstractNote = cleanField(item, "abstractNote");
  const publicationTitle = cleanField(item, "publicationTitle");
  const year = cleanField(item, "date").slice(0, 4);
  const doi = cleanField(item, "DOI");
  const creators = item.getCreators().map(creatorName).filter(Boolean);
  const tags = item.getTags().map((tag) => tag.tag).filter(Boolean);

  const metadataLines = [
    publicationTitle && `Journal: ${publicationTitle}`,
    year && `Year: ${year}`,
    doi && `DOI: ${doi}`,
    creators.length && `Authors: ${creators.join(", ")}`,
  ].filter(Boolean) as string[];

  const abstractHighlights = abstractNote
    ? extractMindMapHighlights(abstractNote, 3)
    : [];
  const metadataHighlights = metadataLines.slice(0, 3);

  return {
    version: "1.0",
    generatedAt: new Date().toISOString(),
    source: {
      zoteroItemID: itemID,
      attachmentItemID,
      contentSource: "metadata",
    },
    root: {
      id: "paper-root",
      type: "paper",
      title,
      summary:
        summarizeMindMapText(abstractNote, 200) ||
        "Metadata-based fallback mind map",
      highlights: abstractHighlights,
      keywords: tags.slice(0, 8),
      children: [
        {
          id: "section-abstract",
          type: "section",
          title: "Abstract",
          summary: summarizeMindMapText(abstractNote, 180),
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
