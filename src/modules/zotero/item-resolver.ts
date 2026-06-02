export interface ResolvedPDFAttachment {
  zoteroItemID: number;
  attachmentItemID: number;
  pdfPath: string;
  attachmentTitle: string;
}

function getAttachmentTitle(attachment: Zotero.Item, attachmentID: number) {
  return (
    attachment.getDisplayTitle?.() ||
    attachment.getField?.("title") ||
    `PDF ${attachmentID}`
  );
}

export async function resolveItemPDFs(
  itemID: number,
): Promise<ResolvedPDFAttachment[]> {
  const item = Zotero.Items.get(itemID);
  if (!item) {
    throw new Error(`Zotero item ${itemID} not found`);
  }

  const attachments = item.getAttachments();
  const pdfAttachments = attachments.filter((attachmentID) => {
    const attachment = Zotero.Items.get(attachmentID);
    return attachment?.isPDFAttachment?.();
  });
  if (!pdfAttachments.length) {
    throw new Error("Selected item has no PDF attachment");
  }

  const readablePDFs: ResolvedPDFAttachment[] = [];

  for (const attachmentItemID of pdfAttachments) {
    const attachment = Zotero.Items.get(attachmentItemID);
    const pdfPath = attachment?.getFilePath?.();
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
