import type { MindMapNode } from "./types";

export const MAX_NODE_SHORT_TITLE_CHARS = 20;

function normalizeWhitespace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function stripTrailingPunctuation(text: string) {
  return text.replace(/[，。；、,.;:!?！？\s]+$/u, "").trim();
}

export function clampNodeShortTitle(
  text: string,
  limit = MAX_NODE_SHORT_TITLE_CHARS,
) {
  const normalized = stripTrailingPunctuation(normalizeWhitespace(text));
  if (!normalized) {
    return "";
  }
  const chars = Array.from(normalized);
  if (chars.length <= limit) {
    return normalized;
  }
  return `${chars
    .slice(0, Math.max(1, limit - 1))
    .join("")
    .trim()}…`;
}

function normalizeNodeTitle(text?: string) {
  return normalizeWhitespace(text || "");
}

export function getNodeDisplayTitle(
  node: Pick<MindMapNode, "type" | "shortTitle" | "title">,
) {
  if (node.type === "insight") {
    return clampNodeShortTitle(node.shortTitle || node.title);
  }
  return normalizeNodeTitle(node.title || node.shortTitle);
}
