import { resolveItemPDFs } from "../zotero/item-resolver";

function getReaderPageIndex(page?: number) {
  return typeof page === "number" && Number.isFinite(page) && page > 0
    ? Math.max(0, page - 1)
    : undefined;
}

async function openAttachmentInReader(attachmentItemID: number, page?: number) {
  const reader = (globalThis as any).Zotero?.Reader;
  const pageIndex = getReaderPageIndex(page);

  if (typeof reader?.open === "function") {
    try {
      await reader.open(
        attachmentItemID,
        undefined,
        pageIndex != null ? { pageIndex } : undefined,
      );
      return true;
    } catch {
      // Fall through to pane-based attachment opening.
    }
  }

  const pane = (globalThis as any).Zotero?.getActiveZoteroPane?.();
  if (typeof pane?.viewAttachment === "function") {
    try {
      await pane.viewAttachment(
        attachmentItemID,
        undefined,
        pageIndex != null ? { location: { pageIndex } } : undefined,
      );
      return true;
    } catch {
      // Fall through to later library-item selection.
    }
  }

  return false;
}

function selectLibraryItem(itemID: number) {
  const pane = (globalThis as any).Zotero?.getActiveZoteroPane?.();
  if (typeof pane?.selectItem === "function") {
    pane.selectItem(itemID);
    return true;
  }
  return false;
}

export async function openAttachmentOrSelectItem(options: {
  zoteroItemID: number;
  attachmentItemID?: number;
  page?: number;
}) {
  if (options.attachmentItemID != null) {
    const opened = await openAttachmentInReader(
      options.attachmentItemID,
      options.page,
    );
    if (opened) {
      return "attachment";
    }
  }

  if (options.attachmentItemID == null) {
    try {
      const [attachment] = await resolveItemPDFs(options.zoteroItemID);
      const opened = await openAttachmentInReader(
        attachment.attachmentItemID,
        options.page,
      );
      if (opened) {
        return "attachment";
      }
    } catch {
      // Fall through to selecting the library item when PDF resolution fails.
    }
  }

  selectLibraryItem(options.zoteroItemID);
  return "item";
}
