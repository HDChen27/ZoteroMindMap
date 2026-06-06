export interface ResolvedPDFAttachment {
  zoteroItemID: number;
  attachmentItemID: number;
  pdfPath: string;
  attachmentTitle: string;
}

function getParentItemID(item: Zotero.Item) {
  const parentID = Number(item?.parentID);
  return Number.isFinite(parentID) && parentID > 0 ? parentID : null;
}

export function isPdfAttachmentLike(attachment: Zotero.Item) {
  const contentType = String(attachment?.attachmentContentType || "")
    .trim()
    .toLowerCase();
  const filename = String(attachment?.attachmentFilename || "")
    .trim()
    .toLowerCase();
  return (
    attachment?.isPDFAttachment?.() ||
    contentType === "application/pdf" ||
    filename.endsWith(".pdf")
  );
}

function getAttachmentTitle(attachment: Zotero.Item, attachmentID: number) {
  return (
    attachment.getDisplayTitle?.() ||
    attachment.getField?.("title") ||
    `PDF ${attachmentID}`
  );
}

export async function getAttachmentFilePath(attachment: Zotero.Item) {
  const asyncPath = await attachment?.getFilePathAsync?.();
  if (typeof asyncPath === "string" && asyncPath.trim()) {
    return asyncPath.trim();
  }

  const syncPath = attachment?.getFilePath?.();
  if (typeof syncPath === "string" && syncPath.trim()) {
    return syncPath.trim();
  }

  const rawPath = attachment?.attachmentPath;
  if (typeof rawPath === "string" && rawPath.trim()) {
    return rawPath.trim();
  }

  return null;
}

export async function resolveItemPDFs(
  itemID: number,
): Promise<ResolvedPDFAttachment[]> {
  const item = Zotero.Items.get(itemID);
  if (!item) {
    throw new Error(`Zotero item ${itemID} not found`);
  }

  if (isPdfAttachmentLike(item)) {
    const pdfPath = await getAttachmentFilePath(item);
    if (!pdfPath) {
      throw new Error("Selected PDF attachment has no readable file path");
    }
    const parentItemID = getParentItemID(item);

    return [
      {
        zoteroItemID: parentItemID ?? itemID,
        attachmentItemID: itemID,
        pdfPath,
        attachmentTitle: getAttachmentTitle(item, itemID),
      },
    ];
  }

  const attachments = item.getAttachments?.() || [];
  const pdfAttachments = attachments.filter((attachmentID) => {
    const attachment = Zotero.Items.get(attachmentID);
    return attachment ? isPdfAttachmentLike(attachment) : false;
  });
  if (!pdfAttachments.length) {
    throw new Error("Selected item has no PDF attachment");
  }

  const readablePDFs: ResolvedPDFAttachment[] = [];

  for (const attachmentItemID of pdfAttachments) {
    const attachment = Zotero.Items.get(attachmentItemID);
    if (!attachment) {
      continue;
    }
    const pdfPath = await getAttachmentFilePath(attachment);
    if (!pdfPath) {
      continue;
    }

    readablePDFs.push({
      zoteroItemID: itemID,
      attachmentItemID,
      pdfPath,
      attachmentTitle: getAttachmentTitle(attachment, attachmentItemID),
    });
  }

  if (!readablePDFs.length) {
    throw new Error("Selected PDF attachment has no readable file path");
  }

  return readablePDFs;
}

export async function resolveItemPDF(itemID: number) {
  const [attachment] = await resolveItemPDFs(itemID);

  return {
    zoteroItemID: attachment.zoteroItemID,
    attachmentItemID: attachment.attachmentItemID,
    pdfPath: attachment.pdfPath,
  };
}
