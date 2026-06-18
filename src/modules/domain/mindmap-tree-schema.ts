import type { MindMapNode, MindMapTree } from "./types";

const EXPECTED_CATEGORY_TITLES = {
  research: ["创新点", "实验方法", "主要结论"],
  review: ["主题", "当前问题", "展望"],
} as const;

function leafHasDetail(node: MindMapNode) {
  return Boolean(
    node.summary?.trim() ||
    node.detail?.sourceTextOriginal?.trim() ||
    node.detail?.sourceTextCn?.trim() ||
    node.detail?.sourceTextZh?.trim() ||
    node.highlights?.some((item) => item.trim()),
  );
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
  const expectedTitles = tree.source.documentType
    ? EXPECTED_CATEGORY_TITLES[tree.source.documentType]
    : null;
  if (expectedTitles) {
    const actualTitles = root.children.map(
      (category) => category.title?.trim() || "",
    );
    if (actualTitles.length !== expectedTitles.length) {
      issues.push(
        `category 数量不正确（当前 ${actualTitles.length}，期望 ${expectedTitles.length}）`,
      );
    } else if (
      actualTitles.some((title, index) => title !== expectedTitles[index])
    ) {
      issues.push(
        `category 顺序或标题不正确（当前 ${actualTitles.join(" / ")}）`,
      );
    }
  }

  root.children.forEach((category) => {
    if (category.type !== "section") {
      issues.push(`category ${category.id} 类型不是 section`);
      return;
    }
    if (!category.title?.trim()) {
      issues.push(`category ${category.id} 缺少标题`);
    }

    category.children.forEach((leaf) => {
      if (!leaf.title?.trim() && !leaf.shortTitle?.trim()) {
        issues.push(`leaf ${leaf.id} 缺少 title/shortTitle`);
      }
      if (!leafHasDetail(leaf)) {
        issues.push(
          `leaf ${leaf.title || leaf.id} 缺少 detail/sourceText/summary`,
        );
      }
    });
  });

  return issues;
}
