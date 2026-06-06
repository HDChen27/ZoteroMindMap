import type { MindMapNode, MindMapTree } from "../../domain/types";
import type { CanvasEdge, CanvasLayout, CanvasNode, CanvasTone } from "./canvas-types";

const ROOT_X = 80;
const CATEGORY_X = 460;
const POINT_X = 760;
const ROOT_Y = 260;
const ROOT_WIDTH = 260;
const CATEGORY_WIDTH = 170;
const POINT_WIDTH = 280;
const ROOT_HEIGHT = 140;
const CATEGORY_HEIGHT = 52;
const POINT_HEIGHT = 48;
const CATEGORY_GAP = 160;
const POINT_GAP = 72;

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
  categoryY: number,
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const baseY = categoryY - ((category.children.length - 1) * POINT_GAP) / 2;
  const nodes = category.children.map((child, index) => ({
    id: child.id,
    treeNodeId: child.id,
    type: "point" as const,
    title: child.title,
    x: POINT_X,
    y: baseY + index * POINT_GAP,
    width: POINT_WIDTH,
    height: POINT_HEIGHT,
    tone,
  }));
  const edges = category.children.map((child) => ({
    id: `${category.id}->${child.id}`,
    fromNodeId: category.id,
    toNodeId: child.id,
    tone,
  }));
  return { nodes, edges };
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
  const rootNode: CanvasNode = {
    id: tree.root.id,
    treeNodeId: tree.root.id,
    type: "root",
    title: tree.root.title,
    x: ROOT_X,
    y: ROOT_Y,
    width: ROOT_WIDTH,
    height: ROOT_HEIGHT,
    tone: "blue",
  };

  const nodes: CanvasNode[] = [rootNode];
  const edges: CanvasEdge[] = [];
  const rootChildren = tree.root.children;
  const baseCategoryY = ROOT_Y - ((rootChildren.length - 1) * CATEGORY_GAP) / 2;

  rootChildren.forEach((category, index) => {
    const tone = getCategoryTone(category.title, tree.source.documentType);
    const categoryNode: CanvasNode = {
      id: category.id,
      treeNodeId: category.id,
      type: "category",
      title: category.title,
      x: CATEGORY_X,
      y: baseCategoryY + index * CATEGORY_GAP,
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

    const pointLayout = buildPointNodes(category, tone, categoryNode.y);
    nodes.push(...pointLayout.nodes);
    edges.push(...pointLayout.edges);
  });

  return {
    nodes,
    edges,
    bounds: computeBounds(nodes),
  };
}
