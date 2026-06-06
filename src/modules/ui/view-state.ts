import type { MindMapNode, MindMapTree } from "../domain/types";
import type { CanvasToolMode, CanvasViewport } from "./canvas/canvas-types";

export interface MindMapViewState {
  tree: MindMapTree | null;
  selectedNodeId: string | null;
  viewport: CanvasViewport;
  toolMode: CanvasToolMode;
}

export const viewState: MindMapViewState = {
  tree: null,
  selectedNodeId: null,
  viewport: {
    x: 0,
    y: 0,
    scale: 1,
  },
  toolMode: "select",
};

export function selectMindMapNode(nodeId: string | null) {
  viewState.selectedNodeId = nodeId;
}

export function getSelectedMindMapNode(): MindMapNode | null {
  if (!viewState.tree || !viewState.selectedNodeId) return null;

  return findMindMapNode(viewState.tree.root, viewState.selectedNodeId);
}

export function setMindMapViewport(viewport: CanvasViewport) {
  viewState.viewport = viewport;
}

export function getMindMapViewport(): CanvasViewport {
  return viewState.viewport;
}

export function setMindMapToolMode(toolMode: CanvasToolMode) {
  viewState.toolMode = toolMode;
}

export function getMindMapToolMode(): CanvasToolMode {
  return viewState.toolMode;
}

export function findMindMapNode(
  node: MindMapNode,
  nodeId: string,
): MindMapNode | null {
  if (node.id === nodeId) {
    return node;
  }

  for (const child of node.children) {
    const found = findMindMapNode(child, nodeId);
    if (found) return found;
  }

  return null;
}

export function collectSectionNodes(node: MindMapNode): MindMapNode[] {
  const sections: MindMapNode[] = [];

  function walk(current: MindMapNode) {
    if (current.type === "section") {
      sections.push(current);
    }
    for (const child of current.children) {
      walk(child);
    }
  }

  walk(node);
  return sections;
}
