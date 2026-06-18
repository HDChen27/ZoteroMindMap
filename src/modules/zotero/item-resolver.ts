export interface ResolvedPDFAttachment {
  zoteroItemID: number;
  attachmentItemID: number;
  pdfPath: string;
  attachmentTitle: string;
}

export interface PrimaryPDFAttachmentSelection {
  attachment: ResolvedPDFAttachment;
  otherAttachmentCount: number;
  reason: string;
  ignoredAttachments: IgnoredPDFAttachment[];
}

export interface IgnoredPDFAttachment {
  attachmentItemID: number;
  attachmentTitle: string;
  pdfPath: string;
  reason: string;
}

const PREFERRED_ATTACHMENT_PATTERNS = [
  /full[\s-_]*text/i,
  /main[\s-_]*article/i,
  /\barticle\b/i,
  /正文/u,
  /全文/u,
];

const DEPRIORITIZED_ATTACHMENT_PATTERNS = [
  /supporting/i,
  /supplementary/i,
  /supplement/i,
  /\bsi\b/i,
  /\besi\b/i,
  /appendix/i,
  /snapshot/i,
  /html/i,
  /cover/i,
];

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

function tokenizeValue(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9\u3400-\u9fff]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3 || /[\u3400-\u9fff]/u.test(token));
}

function computeTitleOverlapScore(
  attachment: ResolvedPDFAttachment,
  item: Zotero.Item | null,
) {
  const itemTitle = String(item?.getField?.("title") || "").trim();
  if (!itemTitle) {
    return 0;
  }
  const itemTokens = new Set(tokenizeValue(itemTitle));
  if (!itemTokens.size) {
    return 0;
  }
  const attachmentTokens = new Set(
    tokenizeValue(`${attachment.attachmentTitle} ${attachment.pdfPath}`),
  );
  let overlap = 0;
  itemTokens.forEach((token) => {
    if (attachmentTokens.has(token)) {
      overlap += 1;
    }
  });
  return Math.min(overlap * 5, 30);
}

function computeAttachmentScore(
  attachment: ResolvedPDFAttachment,
  item: Zotero.Item | null,
) {
  const haystack = `${attachment.attachmentTitle} ${attachment.pdfPath}`;
  let score = computeTitleOverlapScore(attachment, item);

  if (PREFERRED_ATTACHMENT_PATTERNS.some((pattern) => pattern.test(haystack))) {
    score += 100;
  }
  if (
    DEPRIORITIZED_ATTACHMENT_PATTERNS.some((pattern) => pattern.test(haystack))
  ) {
    score -= 100;
  }

  return score;
}

function describeAttachmentReason(
  attachment: ResolvedPDFAttachment,
  item: Zotero.Item | null,
) {
  const haystack = `${attachment.attachmentTitle} ${attachment.pdfPath}`;
  const preferred = PREFERRED_ATTACHMENT_PATTERNS.some((pattern) =>
    pattern.test(haystack),
  );
  if (preferred) {
    return "matched full text attachment heuristics";
  }

  const deprioritized = DEPRIORITIZED_ATTACHMENT_PATTERNS.some((pattern) =>
    pattern.test(haystack),
  );
  if (deprioritized) {
    return "deprioritized supporting or supplementary attachment";
  }

  if (computeTitleOverlapScore(attachment, item) > 0) {
    return "matched parent item title most closely";
  }

  return "defaulted to highest ranked readable pdf";
}

export function selectPrimaryFullTextAttachment(
  attachments: ResolvedPDFAttachment[],
  item?: Zotero.Item | null,
): PrimaryPDFAttachmentSelection {
  if (!attachments.length) {
    throw new Error("No readable PDF attachments available");
  }
  if (attachments.length === 1) {
    return {
      attachment: attachments[0],
      otherAttachmentCount: 0,
      reason: "single readable pdf",
      ignoredAttachments: [],
    };
  }

  const scored = attachments.map((attachment, index) => ({
    attachment,
    score: computeAttachmentScore(attachment, item || null),
    reason: describeAttachmentReason(attachment, item || null),
    index,
  }));
  scored.sort(
    (left, right) => right.score - left.score || left.index - right.index,
  );
  const selected = scored[0];

  return {
    attachment: selected.attachment,
    otherAttachmentCount: attachments.length - 1,
    reason: selected.reason,
    ignoredAttachments: scored.slice(1).map(({ attachment, reason }) => ({
      attachmentItemID: attachment.attachmentItemID,
      attachmentTitle: attachment.attachmentTitle,
      pdfPath: attachment.pdfPath,
      reason,
    })),
  };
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
  const { attachment } = await resolvePrimaryItemPDF(itemID);

  return {
    zoteroItemID: attachment.zoteroItemID,
    attachmentItemID: attachment.attachmentItemID,
    pdfPath: attachment.pdfPath,
  };
}

export async function resolvePrimaryItemPDF(itemID: number) {
  const attachments = await resolveItemPDFs(itemID);
  const item = Zotero.Items.get(itemID);
  return selectPrimaryFullTextAttachment(attachments, item);
}
