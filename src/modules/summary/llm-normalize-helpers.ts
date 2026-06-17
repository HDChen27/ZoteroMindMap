import { MindMapPipelineError } from "../domain/pipeline-error";

export type LLMEvidenceType =
  | "abstract"
  | "introduction"
  | "method"
  | "result"
  | "discussion"
  | "conclusion"
  | "figure_caption"
  | "review_analysis"
  | "outlook";

export interface LLMRelatedFigure {
  figureId: string;
  caption?: string;
  reason?: string;
}

export interface LLMSummaryPoint {
  title: string;
  shortTitle?: string;
  summary: string;
  sourceTextOriginal: string;
  sourceTextCn?: string;
  sourceBlockIds?: string[];
  sourceQuote?: string;
  sourceSection?: string;
  sourceSectionId?: string;
  evidenceType?: LLMEvidenceType;
  relatedFigures: LLMRelatedFigure[];
  confidence?: number;
}

const LOW_VALUE_PATTERNS = [
  /\bcr2032\b/iu,
  /\bcoin cell\b/iu,
  /扣式电池|纽扣电池/iu,
  /基金|资助|grant|funding|acknowledg/iu,
  /doi|issn|received|accepted|published/iu,
  /作者单位|affiliation|corresponding author|通讯作者/iu,
];

const LOW_VALUE_TITLES = new Set([
  "background",
  "research background",
  "研究背景",
  "背景",
  "背景介绍",
]);

export function normalizeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function truncateTitle(text: string, limit = 48) {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit).trim()}...`;
}

export function clampPointTitle(text: string) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "";
  }
  const hasCJK = /[\u3400-\u9fff]/u.test(normalized);
  if (hasCJK) {
    const chars = Array.from(normalized);
    return chars.length <= 20
      ? normalized
      : `${chars.slice(0, 19).join("").trim()}…`;
  }
  const words = normalized.split(/\s+/u).filter(Boolean);
  return words.length <= 8 ? normalized : `${words.slice(0, 8).join(" ")}…`;
}

export function clampConfidence(value: unknown) {
  const parsed =
    typeof value === "number" ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  return Math.min(1, Math.max(0, parsed));
}

export function normalizeEvidenceType(
  value: unknown,
): LLMEvidenceType | undefined {
  const normalized = normalizeString(value).toLowerCase();
  const aliases: Record<string, LLMEvidenceType> = {
    abstract: "abstract",
    introduction: "introduction",
    method: "method",
    methods: "method",
    result: "result",
    results: "result",
    discussion: "discussion",
    conclusion: "conclusion",
    conclusions: "conclusion",
    figure_caption: "figure_caption",
    "figure caption": "figure_caption",
    review_analysis: "review_analysis",
    "review analysis": "review_analysis",
    outlook: "outlook",
  };
  return aliases[normalized];
}

export function normalizeRelatedFigures(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as LLMRelatedFigure[];
  }
  const seen = new Set<string>();
  const figures: LLMRelatedFigure[] = [];
  value.forEach((entry) => {
    if (!entry || typeof entry !== "object") {
      return;
    }
    const record = entry as Record<string, unknown>;
    const figureId = normalizeString(record.figure_id || record.figureId);
    if (!figureId || seen.has(figureId)) {
      return;
    }
    seen.add(figureId);
    figures.push({
      figureId,
      caption: normalizeString(record.caption) || undefined,
      reason: normalizeString(record.reason) || undefined,
    });
  });
  return figures;
}

export function normalizeSourceBlockIds(...values: unknown[]) {
  const ids = values.flatMap((value) => {
    if (Array.isArray(value)) {
      return value;
    }
    return value == null ? [] : [value];
  });
  return Array.from(
    new Set(ids.map((value) => normalizeString(value)).filter(Boolean)),
  );
}

export function isLowValuePoint(point: LLMSummaryPoint) {
  const title = point.title.trim();
  const combined =
    `${title} ${point.summary} ${point.sourceTextOriginal} ${point.sourceTextCn || ""}`.toLowerCase();
  if (!title) {
    return true;
  }
  if (LOW_VALUE_TITLES.has(title.toLowerCase())) {
    return true;
  }
  if (/^(figure|fig\.?|table)\s*\d+[a-z]?$/iu.test(title)) {
    return true;
  }
  if (LOW_VALUE_PATTERNS.some((pattern) => pattern.test(combined))) {
    return true;
  }
  if (
    /^(origin|vesta|materials studio|excel|powerpoint|photoshop)$/iu.test(title)
  ) {
    return true;
  }
  if (
    /\b(?:jeol|rigaku|bruker|thermo|hitachi|fei|chi)\b[\w\- ]*\d{2,}/iu.test(
      combined,
    )
  ) {
    return true;
  }
  return false;
}

function stripCodeFence(text: string) {
  return text
    .trim()
    .replace(/^```json\s*/iu, "")
    .replace(/^```\s*/u, "")
    .replace(/\s*```$/u, "")
    .trim();
}

function extractFirstJSONObject(text: string) {
  const start = text.indexOf("{");
  if (start < 0) {
    return "";
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return "";
}

export function parseLLMSummaryPayload(text: string) {
  const cleaned = stripCodeFence(text);
  const candidates = [cleaned, extractFirstJSONObject(cleaned)].filter(Boolean);
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      continue;
    }
  }
  throw new MindMapPipelineError(
    "LLM_JSON_PARSE_FAILED",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: `JSON 解析失败；raw=${cleaned.slice(0, 240)}`,
    },
  );
}
