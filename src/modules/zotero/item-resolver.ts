export async function resolveItemPDF(itemID: number) {
  const item = Zotero.Items.get(itemID);
  if (!item) {
    throw new Error(`Zotero item ${itemID} not found`);
  }

  const attachments = item.getAttachments();
  const attachmentItemID = attachments.find((attachmentID) => {
    const attachment = Zotero.Items.get(attachmentID);
    return attachment?.isPDFAttachment?.();
  });
  if (!attachmentItemID) {
    throw new Error("Selected item has no PDF attachment");
  }

  const attachment = Zotero.Items.get(attachmentItemID);
  const pdfPath = attachment.getFilePath();
  if (!pdfPath) {
    throw new Error("Selected PDF attachment has no readable file path");
  }

  return {
    zoteroItemID: itemID,
    attachmentItemID,
    pdfPath,
  };
}
