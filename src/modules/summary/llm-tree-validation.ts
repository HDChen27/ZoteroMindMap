import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import { MindMapPipelineError } from "../domain/pipeline-error";
import type { MindMapTree } from "../domain/types";

export interface MindMapTreeShapeStats {
  rootChildrenCount: number;
  categoryCount: number;
  leafCount: number;
}

function hasEllipsis(text?: string) {
  if (!text) {
    return false;
  }
  return /(\.\.\.|……|…)/u.test(text);
}

export function getMindMapTreeShapeStats(
  tree: MindMapTree,
): MindMapTreeShapeStats {
  const categoryCount = tree.root.children.length;
  const leafCount = tree.root.children.reduce(
    (total, category) => total + category.children.length,
    0,
  );
  return {
    rootChildrenCount: categoryCount,
    categoryCount,
    leafCount,
  };
}

export function hasMindMapLeafNodes(tree: MindMapTree) {
  return getMindMapTreeShapeStats(tree).leafCount > 0;
}

function getMissingRequiredResearchCategories(tree: MindMapTree) {
  if (tree.source.documentType !== "research") {
    return [];
  }
  return tree.root.children
    .filter((category) => !category.children.length)
    .map((category) => category.title?.trim() || category.id)
    .filter(Boolean);
}

export function getMindMapLeafEvidenceIssue(tree: MindMapTree) {
  for (const category of tree.root.children) {
    for (const leaf of category.children) {
      const original = leaf.detail?.sourceTextOriginal?.trim() || "";
      const translated = leaf.detail?.sourceTextCn?.trim() || "";
      if (!original && !translated) {
        return `节点 ${leaf.id} 缺少完整原文句子`;
      }
      if (hasEllipsis(original) || hasEllipsis(translated)) {
        return `节点 ${leaf.id} 的原文句子仍包含省略号`;
      }
    }
  }
  return null;
}

export function validateBuiltTree(tree: MindMapTree) {
  const issues = validateMindMapTree(tree);
  if (issues.length) {
    throw new MindMapPipelineError(
      "LLM_SCHEMA_INVALID",
      "LLM 生成失败，请检查模型配置或网络连接",
      {
        detail: issues.join("；"),
      },
    );
  }

  const missingResearchCategories = getMissingRequiredResearchCategories(tree);
  if (missingResearchCategories.length) {
    throw new MindMapPipelineError(
      "LLM_TREE_INCOMPLETE",
      "LLM 生成失败，请检查模型配置或网络连接",
      {
        detail: `研究论文分类 ${missingResearchCategories.join("、")} 缺少三级节点`,
        retryable: true,
      },
    );
  }

  if (hasMindMapLeafNodes(tree)) {
    const evidenceIssue = getMindMapLeafEvidenceIssue(tree);
    if (!evidenceIssue) {
      return tree;
    }
    throw new MindMapPipelineError(
      "LLM_TREE_INCOMPLETE",
      "LLM 生成失败，请检查模型配置或网络连接",
      {
        detail: evidenceIssue,
        retryable: true,
      },
    );
  }

  throw new MindMapPipelineError(
    "LLM_TREE_INCOMPLETE",
    "LLM 生成失败，请检查模型配置或网络连接",
    {
      detail: "所有分类节点均缺少叶子节点",
      retryable: true,
    },
  );
}
