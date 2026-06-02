const DEFAULT_POINT_LIMIT = 3;

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function stripBulletPrefix(text: string): string {
  return text.replace(/^[\s•·\-\u2022\d.)、]+/, "").trim();
}

function splitCandidates(text: string): string[] {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  return normalized
    .split(/[\r\n]+/)
    .flatMap((line) =>
      line
        .split(/(?<=[。！？!?；;:.])\s+/)
        .map((fragment) => stripBulletPrefix(fragment)),
    )
    .map((fragment) => fragment.trim())
    .filter(Boolean);
}

function truncateAtWordBoundary(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }

  const clipped = text.slice(0, limit);
  const breakpoints = [
    clipped.lastIndexOf(" "),
    clipped.lastIndexOf("，"),
    clipped.lastIndexOf("。"),
    clipped.lastIndexOf("；"),
    clipped.lastIndexOf(";"),
    clipped.lastIndexOf(","),
    clipped.lastIndexOf("、"),
  ].filter((index) => index > Math.floor(limit * 0.5));

  const end = breakpoints.length ? Math.max(...breakpoints) : limit;
  return `${clipped.slice(0, end).replace(/[\s,，。；;、:.!?]+$/u, "")}…`;
}

function isUsefulPoint(text: string): boolean {
  return text.length >= 16;
}

export function extractMindMapHighlights(
  text: string,
  limit = DEFAULT_POINT_LIMIT,
): string[] {
  const points: string[] = [];
  const seen = new Set<string>();

  for (const candidate of splitCandidates(text)) {
    if (!isUsefulPoint(candidate)) {
      continue;
    }

    const normalized = candidate.toLowerCase();
    if (seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    points.push(truncateAtWordBoundary(candidate, 110));

    if (points.length >= limit) {
      break;
    }
  }

  if (!points.length) {
    const fallback = normalizeText(text);
    if (fallback) {
      points.push(truncateAtWordBoundary(fallback, 110));
    }
  }

  return points;
}

export function summarizeMindMapText(
  text: string,
  limit = 180,
): string | undefined {
  const points = extractMindMapHighlights(text, 2);
  if (!points.length) {
    return undefined;
  }

  return truncateAtWordBoundary(points.join("；"), limit);
}

