import type { CollectionPathNode, ManagerRow } from "./mineru-manager-model";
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
  return (item.getTags?.() || [])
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

function getParentItemForPDF(attachment: Zotero.Item) {
  const parentID = Number(attachment.parentID);
  if (!Number.isFinite(parentID) || parentID <= 0) {
    return null;
  }

  const parent = Zotero.Items.get(Math.floor(parentID));
  return parent?.isRegularItem?.() ? parent : null;
}

function getPDFChildren(item: Zotero.Item) {
  return (item.getAttachments?.() || [])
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
}

function getCandidateTags(
  parentItem: Zotero.Item | null,
  attachment: Zotero.Item,
) {
  const parentTags = parentItem ? getTags(parentItem) : [];
  return parentTags.length ? parentTags : getTags(attachment);
}

export async function listManagerRows(): Promise<ManagerRow[]> {
  const items = await Zotero.Items.getAll(
    Zotero.Libraries.userLibraryID,
    true,
    false,
    false,
  );
  const rows: ManagerRow[] = [];
  const seenAttachmentIDs = new Set<number>();

  async function addPDFRow(
    parentItem: Zotero.Item | null,
    attachmentItemID: number,
    attachment: Zotero.Item,
    siblingPDFs: Array<{ attachmentItemID: number; attachment: Zotero.Item }>,
  ) {
    if (seenAttachmentIDs.has(attachmentItemID)) {
      return;
    }
    seenAttachmentIDs.add(attachmentItemID);

    const sourceItem = parentItem || attachment;
    const collectionIDs = sourceItem.getCollections?.() || [];
    const firstCollectionPath = collectionIDs.length
      ? getCollectionPathSegments(collectionIDs[0])
      : [];
    const collectionScopeIDs = getCollectionScopeIDs(collectionIDs);
    const firstReadable = siblingPDFs.find(({ attachment: candidate }) =>
      Boolean(candidate.getFilePath?.() || candidate.attachmentPath),
    );
    const pdfPath = (await getAttachmentFilePath(attachment)) || undefined;
    const itemID = parentItem?.id || attachmentItemID;

    rows.push({
      itemID,
      attachmentItemID,
      title: sourceItem.getDisplayTitle?.() || `Item ${itemID}`,
      attachmentTitle: getAttachmentTitle(attachment, attachmentItemID),
      author: parentItem?.firstCreator || "-",
      year: String(parentItem?.getField?.("year") || ""),
      collectionScopeIDs,
      collectionPath: firstCollectionPath,
      tags: getCandidateTags(parentItem, attachment),
      pdfPath,
      isPrimary: firstReadable?.attachmentItemID === attachmentItemID,
      isReadable: Boolean(pdfPath),
      hasCache: false,
      status: pdfPath ? "ready" : "failed",
      errorMessage: pdfPath ? undefined : "PDF 附件没有可读文件路径",
    });
  }

  for (const item of items) {
    if (item?.isRegularItem?.()) {
      const pdfAttachments = getPDFChildren(item);
      for (const { attachmentItemID, attachment } of pdfAttachments) {
        await addPDFRow(item, attachmentItemID, attachment, pdfAttachments);
      }
      continue;
    }

    if (item && isPdfAttachmentLike(item)) {
      const parentItem = getParentItemForPDF(item);
      const siblingPDFs = parentItem
        ? getPDFChildren(parentItem)
        : [{ attachmentItemID: item.id, attachment: item }];
      await addPDFRow(parentItem, item.id, item, siblingPDFs);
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
