import type { MindMapNode, MindMapTree } from "../../domain/types";
import { getNodeDisplayTitle } from "../../domain/mindmap-node-display";
import type {
  CanvasEdge,
  CanvasLayout,
  CanvasNode,
  CanvasTone,
} from "./canvas-types";

const ROOT_X = 72;
const CATEGORY_X = 440;
const POINT_X = 792;
const ROOT_WIDTH = 280;
const CATEGORY_WIDTH = 188;
const POINT_WIDTH = 308;
const ROOT_MIN_HEIGHT = 112;
const CATEGORY_HEIGHT = 56;
const POINT_HEIGHT = 56;
const LAYOUT_TOP = 120;
const CATEGORY_GAP = 110;
const POINT_GAP = 28;
const ROOT_LINE_HEIGHT = 22;
const ROOT_VERTICAL_PADDING = 28;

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
  const heights = category.children.map(() => POINT_HEIGHT);
  const stackHeight =
    heights.reduce((total, height) => total + height, 0) +
    Math.max(0, heights.length - 1) * POINT_GAP;
  let cursorY = groupTop + Math.max(0, (groupHeight - stackHeight) / 2);
  const orderedChildren = [...category.children];
  const nodes = orderedChildren.map((child, index) => {
    const node = {
      id: child.id,
      treeNodeId: child.id,
      type: "point" as const,
      title: child.title,
      label: getNodeDisplayTitle(child),
      x: POINT_X,
      y: cursorY,
      width: POINT_WIDTH,
      height: heights[index],
      tone,
    };
    cursorY += heights[index] + POINT_GAP;
    return node;
  });
  const edges = orderedChildren.map((child) => ({
    id: `${category.id}->${child.id}`,
    fromNodeId: category.id,
    toNodeId: child.id,
    tone,
  }));
  return { nodes, edges };
}

function getCategoryGroupHeight(category: MindMapNode) {
  if (category.children.length === 0) {
    return CATEGORY_HEIGHT;
  }

  const pointHeights = category.children.map(() => POINT_HEIGHT);
  const pointsHeight =
    pointHeights.reduce((total, height) => total + height, 0) +
    Math.max(0, pointHeights.length - 1) * POINT_GAP;

  return Math.max(CATEGORY_HEIGHT, pointsHeight);
}

function estimateRootLineCount(title: string) {
  const normalized = title.trim();
  if (!normalized) {
    return 3;
  }
  if (/\s/u.test(normalized)) {
    const words = normalized.split(/\s+/u);
    let lineLength = 0;
    let lines = 1;
    for (const word of words) {
      const nextLength =
        lineLength === 0 ? word.length : lineLength + 1 + word.length;
      if (nextLength > 22) {
        lines += 1;
        lineLength = word.length;
      } else {
        lineLength = nextLength;
      }
    }
    return Math.min(5, Math.max(3, lines));
  }
  return Math.min(
    5,
    Math.max(3, Math.ceil(Array.from(normalized).length / 12)),
  );
}

function getRootHeight(title: string) {
  return Math.max(
    ROOT_MIN_HEIGHT,
    estimateRootLineCount(title) * ROOT_LINE_HEIGHT + ROOT_VERTICAL_PADDING,
  );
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
  const rootLabel = getNodeDisplayTitle(tree.root);
  const rootHeight = getRootHeight(rootLabel);
  const groupHeights = rootChildren.map((category) =>
    getCategoryGroupHeight(category),
  );
  const groupsHeight =
    groupHeights.reduce((total, height) => total + height, 0) +
    Math.max(0, rootChildren.length - 1) * CATEGORY_GAP;
  const rootCenterY = LAYOUT_TOP + groupsHeight / 2;
  const rootNode: CanvasNode = {
    id: tree.root.id,
    treeNodeId: tree.root.id,
    type: "root",
    title: tree.root.title,
    label: rootLabel,
    x: ROOT_X,
    y: rootCenterY - rootHeight / 2,
    width: ROOT_WIDTH,
    height: rootHeight,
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
      label: getNodeDisplayTitle(category),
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

    const pointLayout = buildPointNodes(
      category,
      tone,
      currentTop,
      groupHeight,
    );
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
