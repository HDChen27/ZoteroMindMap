import type {
  CollectionPathNode,
  ManagerRow,
} from "./mineru-manager-model";
import {
  getAttachmentFilePath,
  isPdfAttachmentLike,
} from "../zotero/item-resolver";

function getCollectionPathSegments(collectionID: number): CollectionPathNode[] {
  const path: CollectionPathNode[] = [];
  let current = Zotero.Collections.get(collectionID) as any;

  while (current) {
    path.unshift({
      id: current.id,
      name: current.name || `Collection ${current.id}`,
    });
    const parentID = current.parentID;
    current = parentID ? Zotero.Collections.get(parentID) : null;
  }

  return path;
}

function getCollectionScopeIDs(collectionIDs: number[]) {
  const scope = new Set<number>();

  for (const collectionID of collectionIDs) {
    const path = getCollectionPathSegments(collectionID);
    for (const segment of path) {
      scope.add(segment.id);
    }
  }

  return Array.from(scope);
}

function getTags(item: Zotero.Item) {
  return item
    .getTags()
    .map((tag) => tag.tag)
    .filter((tag): tag is string => Boolean(tag))
    .sort((left, right) => left.localeCompare(right, "zh-CN"));
}

function getAttachmentTitle(attachment: Zotero.Item, attachmentItemID: number) {
  return (
    attachment.getDisplayTitle?.() ||
    attachment.getField?.("title") ||
    `PDF ${attachmentItemID}`
  );
}

export async function listManagerRows(): Promise<ManagerRow[]> {
  const items = await Zotero.Items.getAll(
    Zotero.Libraries.userLibraryID,
    true,
    false,
    false,
  );
  const rows: ManagerRow[] = [];

  for (const item of items) {
    if (!item?.isRegularItem?.()) {
      continue;
    }

    const attachmentIDs = item.getAttachments();
    const pdfAttachments = attachmentIDs
      .map((attachmentItemID) => {
        const attachment = Zotero.Items.get(attachmentItemID);
        return attachment && isPdfAttachmentLike(attachment)
          ? {
              attachmentItemID,
              attachment,
            }
          : null;
      })
      .filter(
        (
          attachment,
        ): attachment is {
          attachmentItemID: number;
          attachment: Zotero.Item;
        } => attachment != null,
      );

    if (!pdfAttachments.length) {
      continue;
    }

    const firstReadable = pdfAttachments.find(({ attachment }) =>
      Boolean(attachment.getFilePath?.() || attachment.attachmentPath),
    );
    const collectionIDs = item.getCollections();
    const firstCollectionPath = collectionIDs.length
      ? getCollectionPathSegments(collectionIDs[0])
      : [];
    const collectionScopeIDs = getCollectionScopeIDs(collectionIDs);
    const tags = getTags(item);

    for (const { attachmentItemID, attachment } of pdfAttachments) {
      const pdfPath = (await getAttachmentFilePath(attachment)) || undefined;
      rows.push({
        itemID: item.id,
        attachmentItemID,
        title: item.getDisplayTitle() || `Item ${item.id}`,
        attachmentTitle: getAttachmentTitle(attachment, attachmentItemID),
        author: item.firstCreator || "-",
        year: String(item.getField("year") || ""),
        collectionScopeIDs,
        collectionPath: firstCollectionPath,
        tags,
        pdfPath,
        isPrimary: firstReadable?.attachmentItemID === attachmentItemID,
        isReadable: Boolean(pdfPath),
        hasCache: false,
        status: pdfPath ? "ready" : "failed",
        errorMessage: pdfPath ? undefined : "PDF 附件没有可读文件路径",
      });
    }
  }

  rows.sort((left, right) => {
    const titleCompare = left.title.localeCompare(right.title, "zh-CN");
    if (titleCompare !== 0) {
      return titleCompare;
    }
    return left.attachmentTitle.localeCompare(right.attachmentTitle, "zh-CN");
  });
  return rows;
}
