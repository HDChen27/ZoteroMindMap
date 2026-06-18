import type { MindMapNode, MindMapTree, PaperIR } from "../domain/types";
import type { SummaryPrefsState } from "../prefs";
import { summarizeMindMapText } from "../parser/mindmap-highlights";
import { getSummaryChatCompletionsURL } from "./endpoint";

type CategoryId = "innovation" | "method" | "conclusion";

interface HybridPointPayload {
  title: string;
  summary: string;
  evidenceRefIds?: string[];
}

interface HybridResponsePayload {
  innovation?: HybridPointPayload[];
  method?: HybridPointPayload[];
  conclusion?: HybridPointPayload[];
}

const CATEGORY_ORDER: CategoryId[] = ["innovation", "method", "conclusion"];
const CATEGORY_TITLES: Record<
  SummaryPrefsState["language"],
  Record<CategoryId, string>
> = {
  "zh-CN": {
    innovation: "创新点",
    method: "实验方法",
    conclusion: "主要结论",
  },
  en: {
    innovation: "Key Innovations",
    method: "Experimental Methods",
    conclusion: "Main Conclusions",
  },
};

function normalizeInteger(
  value: string,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function normalizeTemperature(value: string, fallback: number) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(2, Math.max(0, parsed));
}

function parseJsonContent(text: string): HybridResponsePayload {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/iu, "")
    .replace(/^```\s*/u, "")
    .replace(/\s*```$/u, "");
  return JSON.parse(cleaned) as HybridResponsePayload;
}

function getMessageContent(payload: unknown): string {
  const content = (
    payload as { choices?: Array<{ message?: { content?: unknown } }> }
  )?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === "string"
          ? part
          : typeof part?.text === "string"
            ? part.text
            : "",
      )
      .join("");
  }
  throw new Error("模型返回为空");
}

function cloneNode(node: MindMapNode): MindMapNode {
  return {
    ...node,
    highlights: node.highlights ? [...node.highlights] : undefined,
    keywords: node.keywords ? [...node.keywords] : undefined,
    meta: node.meta ? { ...node.meta } : undefined,
    anchor: node.anchor ? { ...node.anchor } : undefined,
    children: node.children.map(cloneNode),
  };
}

function cloneTree(tree: MindMapTree): MindMapTree {
  return {
    ...tree,
    source: {
      ...tree.source,
      paperMeta: tree.source.paperMeta
        ? { ...tree.source.paperMeta }
        : undefined,
    },
    root: cloneNode(tree.root),
  };
}

function buildPrompt(tree: MindMapTree, ir: PaperIR, prefs: SummaryPrefsState) {
  const maxPoints = normalizeInteger(prefs.maxPointsPerCategory, 4, 1, 8);
  const maxEvidence = normalizeInteger(prefs.maxEvidencePerCategory, 5, 1, 8);
  const maxInputChars = normalizeInteger(
    prefs.maxInputChars,
    12000,
    2000,
    24000,
  );
  const languageInstruction =
    prefs.language === "en"
      ? "所有 title 和 summary 都必须使用英文输出。"
      : "所有 title 和 summary 都必须使用简体中文输出。";
  const categoryTitles =
    CATEGORY_TITLES[prefs.language] || CATEGORY_TITLES["zh-CN"];
  const categoryBundle = CATEGORY_ORDER.map((categoryId) => {
    const category = tree.root.children.find(
      (node) => node.title === categoryTitles[categoryId],
    );
    return {
      id: categoryId,
      title: categoryTitles[categoryId],
      summary: category?.summary || "",
      evidence: (category?.children || [])
        .slice(0, maxEvidence)
        .map((child) => ({
          id: child.id,
          title: child.title,
          summary: child.summary || "",
          highlights: child.highlights || [],
          anchor: child.anchor || null,
        })),
    };
  });
  const input = JSON.stringify(
    {
      paper: {
        title: tree.source.paperMeta?.title || tree.root.title,
        abstract:
          tree.source.paperMeta?.abstractNote || ir.frontmatter.abstract || "",
        keywords: tree.source.paperMeta?.keywords || tree.root.keywords || [],
      },
      categories: categoryBundle,
    },
    null,
    2,
  ).slice(0, maxInputChars);

  return [
    "你是 Zotero 论文导图摘要整理器。",
    "请基于给定的规则抽取候选证据，输出更紧凑、更像人写的结构化要点。",
    languageInstruction,
    `每个类别最多输出 ${maxPoints} 条。`,
    "禁止编造证据，禁止新增类别，必须只返回 JSON。",
    'JSON 结构固定为 {"innovation":[],"method":[],"conclusion":[] }。',
    "每个要点必须包含 title 和 summary，可选 evidenceRefIds 数组。",
    input,
  ].join("\n\n");
}

function createHybridPoint(
  point: HybridPointPayload,
  fallbackNode: MindMapNode | undefined,
  index: number,
  categoryId: CategoryId,
): MindMapNode {
  return {
    id: `hybrid-${categoryId}-${index}`,
    type: "insight",
    title: point.title.trim(),
    summary: point.summary.trim(),
    highlights:
      fallbackNode?.highlights?.slice(0, 3) ||
      (fallbackNode?.summary ? [fallbackNode.summary] : undefined),
    children: [],
    anchor: fallbackNode?.anchor ? { ...fallbackNode.anchor } : undefined,
    meta: { generatedBy: "hybrid", importance: index === 0 ? 1 : 2 },
  };
}

export function shouldUseHybridSummary(
  prefs: SummaryPrefsState | null | undefined,
) {
  return Boolean(
    prefs?.apiUrl.trim() && prefs.apiKey.trim() && prefs.model.trim(),
  );
}

export async function maybeBuildHybridMindMapTree(
  ruleTree: MindMapTree,
  ir: PaperIR,
  prefs: SummaryPrefsState | null | undefined,
) {
  if (!prefs || !shouldUseHybridSummary(prefs)) {
    return ruleTree;
  }

  const maxPoints = normalizeInteger(prefs.maxPointsPerCategory, 4, 1, 8);
  try {
    const response = await fetch(getSummaryChatCompletionsURL(prefs.apiUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${prefs.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: prefs.model.trim(),
        temperature: normalizeTemperature(prefs.temperature, 0.7),
        max_tokens: normalizeInteger(prefs.maxOutputTokens, 2048, 256, 8192),
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "你是一个严格输出 JSON 的论文摘要整理助手。",
          },
          {
            role: "user",
            content: buildPrompt(ruleTree, ir, prefs),
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Hybrid HTTP ${response.status}`);
    }

    const payload = parseJsonContent(getMessageContent(await response.json()));
    const hybridTree = cloneTree(ruleTree);
    hybridTree.root.meta = { ...hybridTree.root.meta, generatedBy: "hybrid" };
    const categoryTitles =
      CATEGORY_TITLES[prefs.language] || CATEGORY_TITLES["zh-CN"];

    hybridTree.root.children = CATEGORY_ORDER.map((categoryId) => {
      const ruleNode =
        hybridTree.root.children.find(
          (node) => node.title === categoryTitles[categoryId],
        ) ||
        ({
          id: `category-${categoryId}`,
          type: "section",
          title: categoryTitles[categoryId],
          children: [],
        } as MindMapNode);
      const points = (payload[categoryId] || [])
        .filter((point) => point?.title?.trim() && point?.summary?.trim())
        .slice(0, maxPoints);

      if (!points.length) {
        return {
          ...ruleNode,
          meta: { ...ruleNode.meta, generatedBy: "rule" },
        };
      }

      const fallbackMap = new Map(
        ruleNode.children.map((child) => [child.id, child]),
      );
      const children = points.map((point, index) =>
        createHybridPoint(
          point,
          point.evidenceRefIds
            ?.map((id) => fallbackMap.get(id))
            .find((node): node is MindMapNode => Boolean(node)),
          index,
          categoryId,
        ),
      );

      return {
        ...ruleNode,
        summary: summarizeMindMapText(
          children.map((child) => child.summary || child.title).join(" "),
          180,
        ),
        highlights: children
          .map((child) => child.summary || child.title)
          .slice(0, 3),
        children,
        meta: { ...ruleNode.meta, generatedBy: "hybrid" },
      };
    });

    hybridTree.root.summary = summarizeMindMapText(
      hybridTree.root.children
        .flatMap((node) => node.highlights || [])
        .join(" "),
      220,
    );
    hybridTree.root.highlights = hybridTree.root.children
      .flatMap((node) => node.highlights || [])
      .slice(0, 5);

    return hybridTree;
  } catch {
    return ruleTree;
  }
}
