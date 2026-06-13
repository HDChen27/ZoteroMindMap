import { validateMindMapTree } from "../domain/mindmap-tree-schema";
import { MindMapPipelineError } from "../domain/pipeline-error";
import type { MindMapTree } from "../domain/types";

export interface MindMapTreeShapeStats {
  rootChildrenCount: number;
  categoryCount: number;
  leafCount: number;
}

export function getMindMapTreeShapeStats(tree: MindMapTree): MindMapTreeShapeStats {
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

  if (hasMindMapLeafNodes(tree)) {
    return tree;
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
