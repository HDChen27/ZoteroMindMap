import type { MindMapNode, MindMapTree } from "../../domain/types";
import type { CanvasEdge, CanvasLayout, CanvasNode, CanvasTone } from "./canvas-types";

const ROOT_X = 72;
const CATEGORY_X = 348;
const POINT_X = 628;
const ROOT_WIDTH = 232;
const CATEGORY_WIDTH = 156;
const POINT_WIDTH = 280;
const ROOT_HEIGHT = 124;
const CATEGORY_HEIGHT = 56;
const POINT_MIN_HEIGHT = 52;
const LAYOUT_TOP = 120;
const CATEGORY_GAP = 76;
const POINT_GAP = 24;
const POINT_HORIZONTAL_PADDING = 30;

function getCategoryTone(
  title: string,
  documentType?: "research" | "review",
): CanvasTone {
  if (documentType === "review") {
    if (title === "主题") return "blue";
    if (title === "当前问题") return "amber";
    if (title === "展望") return "green";
  }

  if (title === "创新点") return "green";
  if (title === "实验方法") return "amber";
  if (title === "主要结论") return "violet";
  return "slate";
}

function buildPointNodes(
  category: MindMapNode,
  tone: CanvasTone,
  groupTop: number,
  groupHeight: number,
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const heights = category.children.map((child) =>
    estimateNodeHeight(child.title, POINT_WIDTH, POINT_HORIZONTAL_PADDING, 14, 1.5, POINT_MIN_HEIGHT),
  );
  const stackHeight =
    heights.reduce((total, height) => total + height, 0) +
    Math.max(0, heights.length - 1) * POINT_GAP;
  let cursorY = groupTop + Math.max(0, (groupHeight - stackHeight) / 2);
  const nodes = category.children.map((child, index) => {
    const node = {
      id: child.id,
      treeNodeId: child.id,
      type: "point" as const,
      title: child.title,
      x: POINT_X,
      y: cursorY,
      width: POINT_WIDTH,
      height: heights[index],
      tone,
    };
    cursorY += heights[index] + POINT_GAP;
    return node;
  });
  const edges = category.children.map((child) => ({
    id: `${category.id}->${child.id}`,
    fromNodeId: category.id,
    toNodeId: child.id,
    tone,
  }));
  return { nodes, edges };
}

function estimateNodeHeight(
  title: string,
  width: number,
  horizontalPadding: number,
  fontSize: number,
  lineHeight: number,
  minHeight: number,
) {
  const contentWidth = Math.max(72, width - horizontalPadding * 2);
  const units = Array.from(title).reduce((total, char) => {
    if (/\s/u.test(char)) return total + 0.35;
    if (/[A-Z0-9]/u.test(char)) return total + 0.85;
    if (/[a-z]/u.test(char)) return total + 0.7;
    return total + 1;
  }, 0);
  const charsPerLine = Math.max(8, Math.floor(contentWidth / fontSize));
  const lines = Math.max(1, Math.ceil(units / charsPerLine));
  const contentHeight = Math.ceil(lines * fontSize * lineHeight);

  return Math.max(minHeight, contentHeight + 28);
}

function getCategoryGroupHeight(category: MindMapNode) {
  if (category.children.length === 0) {
    return CATEGORY_HEIGHT;
  }

  const pointHeights = category.children.map((child) =>
    estimateNodeHeight(child.title, POINT_WIDTH, POINT_HORIZONTAL_PADDING, 14, 1.5, POINT_MIN_HEIGHT),
  );
  const pointsHeight =
    pointHeights.reduce((total, height) => total + height, 0) +
    Math.max(0, pointHeights.length - 1) * POINT_GAP;

  return Math.max(CATEGORY_HEIGHT, pointsHeight);
}

function computeBounds(nodes: CanvasNode[]) {
  const left = Math.min(...nodes.map((node) => node.x));
  const top = Math.min(...nodes.map((node) => node.y));
  const right = Math.max(...nodes.map((node) => node.x + node.width));
  const bottom = Math.max(...nodes.map((node) => node.y + node.height));

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}

export function treeToCanvasLayout(tree: MindMapTree): CanvasLayout {
  const rootChildren = tree.root.children;
  const groupHeights = rootChildren.map((category) => getCategoryGroupHeight(category));
  const groupsHeight =
    groupHeights.reduce((total, height) => total + height, 0) +
    Math.max(0, rootChildren.length - 1) * CATEGORY_GAP;
  const rootCenterY = LAYOUT_TOP + groupsHeight / 2;
  const rootNode: CanvasNode = {
    id: tree.root.id,
    treeNodeId: tree.root.id,
    type: "root",
    title: tree.root.title,
    x: ROOT_X,
    y: rootCenterY - ROOT_HEIGHT / 2,
    width: ROOT_WIDTH,
    height: ROOT_HEIGHT,
    tone: "blue",
  };

  const nodes: CanvasNode[] = [rootNode];
  const edges: CanvasEdge[] = [];
  let currentTop = LAYOUT_TOP;

  rootChildren.forEach((category, index) => {
    const tone = getCategoryTone(category.title, tree.source.documentType);
    const groupHeight = groupHeights[index];
    const categoryNode: CanvasNode = {
      id: category.id,
      treeNodeId: category.id,
      type: "category",
      title: category.title,
      x: CATEGORY_X,
      y: currentTop + groupHeight / 2 - CATEGORY_HEIGHT / 2,
      width: CATEGORY_WIDTH,
      height: CATEGORY_HEIGHT,
      tone,
    };

    nodes.push(categoryNode);
    edges.push({
      id: `${tree.root.id}->${category.id}`,
      fromNodeId: tree.root.id,
      toNodeId: category.id,
      tone,
    });

    const pointLayout = buildPointNodes(category, tone, currentTop, groupHeight);
    nodes.push(...pointLayout.nodes);
    edges.push(...pointLayout.edges);
    currentTop += groupHeight + CATEGORY_GAP;
  });

  return {
    nodes,
    edges,
    bounds: computeBounds(nodes),
  };
}
