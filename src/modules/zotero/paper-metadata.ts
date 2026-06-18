export interface PaperMetadata {
  title: string;
  authors: string[];
  year?: string;
  keywords: string[];
  tags: string[];
  publicationTitle?: string;
  abstractNote?: string;
}

function creatorName(creator: {
  name?: string;
  firstName?: string;
  lastName?: string;
}): string {
  return (
    creator.name ||
    [creator.firstName, creator.lastName].filter(Boolean).join(" ")
  );
}

function cleanField(item: Zotero.Item, field: string): string {
  return String(item.getField(field) || "").trim();
}

export function getPaperMetadata(itemID: number): PaperMetadata {
  if (typeof Zotero === "undefined") {
    return {
      title: `Item ${itemID}`,
      authors: [],
      keywords: [],
      tags: [],
    };
  }

  const item = Zotero.Items.get(itemID);
  if (!item) {
    return {
      title: `Item ${itemID}`,
      authors: [],
      keywords: [],
      tags: [],
    };
  }

  const title = cleanField(item, "title") || `Item ${itemID}`;
  const abstractNote = cleanField(item, "abstractNote") || undefined;
  const publicationTitle = cleanField(item, "publicationTitle") || undefined;
  const year = cleanField(item, "date").slice(0, 4) || undefined;
  const authors = item.getCreators().map(creatorName).filter(Boolean);
  const tags = item
    .getTags()
    .map((tag) => tag.tag)
    .filter(Boolean);

  return {
    title,
    authors,
    year,
    keywords: [],
    tags,
    publicationTitle,
    abstractNote,
  };
}
