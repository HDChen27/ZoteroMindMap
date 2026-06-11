import type { MindMapNode, MindMapTree } from "./types";

function leafHasDetail(node: MindMapNode) {
  return Boolean(
    node.summary?.trim() ||
      node.detail?.sourceTextZh?.trim() ||
      node.highlights?.some((item) => item.trim()),
  );
}

function getMinimumLeafCount(
  tree: MindMapTree,
  category: MindMapNode,
  index: number,
) {
  if (tree.source.documentType === "review" && index === 0) {
    return 1;
  }
  return 2;
}

export function validateMindMapTree(tree: MindMapTree) {
  const issues: string[] = [];
  const root = tree.root;

  if (!root || root.type !== "paper") {
    issues.push("root 节点缺失或类型不是 paper");
    return issues;
  }
  if (!root.title?.trim()) {
    issues.push("root 节点缺少论文标题");
  }
  if (!root.children.length) {
    issues.push("root.children 为空");
    return issues;
  }

  root.children.forEach((category, index) => {
    if (category.type !== "section") {
      issues.push(`category ${category.id} 类型不是 section`);
      return;
    }
    if (!category.title?.trim()) {
      issues.push(`category ${category.id} 缺少标题`);
    }
    if (!category.children.length) {
      issues.push(`category ${category.title || category.id} 没有 leaf nodes`);
      return;
    }
    const minimumLeafCount = getMinimumLeafCount(tree, category, index);
    if (category.children.length < minimumLeafCount) {
      issues.push(
        `category ${category.title || category.id} leaf 数量不足（当前 ${category.children.length}，要求至少 ${minimumLeafCount}）`,
      );
    }

    category.children.forEach((leaf) => {
      if (!leaf.title?.trim() && !leaf.shortTitle?.trim()) {
        issues.push(`leaf ${leaf.id} 缺少 title/shortTitle`);
      }
      if (!leafHasDetail(leaf)) {
        issues.push(`leaf ${leaf.title || leaf.id} 缺少 detail/sourceTextZh/summary`);
      }
    });
  });

  return issues;
}
