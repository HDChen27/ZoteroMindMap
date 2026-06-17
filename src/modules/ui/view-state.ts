import type { MindMapNode, MindMapTree } from "../domain/types";
import type {
  CanvasToolMode,
  CanvasViewport,
} from "./canvas/canvas-types";
import type { CanvasContextMenuState } from "./canvas/canvas-zoom-menu";

export interface MindMapViewState {
  tree: MindMapTree | null;
  selectedNodeId: string | null;
  viewport: CanvasViewport;
  toolMode: CanvasToolMode;
  paperDrawerOpen: boolean;
  nodeDetailOpen: boolean;
  // 打开右侧详情卡片时实际向左平移的位移量（负值或 0）。
  // 关闭卡片时反向施加同样位移让画布向右回平移；null 表示无需回退。
  detailPanDeltaX: number | null;
  minimapMenuOpen: boolean;
  contextMenu: CanvasContextMenuState;
  stageSize: {
    width: number;
    height: number;
  };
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
  paperDrawerOpen: true,
  nodeDetailOpen: false,
  detailPanDeltaX: null,
  minimapMenuOpen: false,
  contextMenu: {
    open: false,
    x: 0,
    y: 0,
  },
  stageSize: {
    width: 1280,
    height: 820,
  },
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

export function setPaperDrawerOpen(open: boolean) {
  viewState.paperDrawerOpen = open;
}

export function isPaperDrawerOpen(): boolean {
  return viewState.paperDrawerOpen;
}

export function setNodeDetailOpen(open: boolean) {
  viewState.nodeDetailOpen = open;
}

export function isNodeDetailOpen(): boolean {
  return viewState.nodeDetailOpen;
}

export function setDetailPanDeltaX(delta: number | null) {
  viewState.detailPanDeltaX = delta;
}

export function getDetailPanDeltaX(): number | null {
  return viewState.detailPanDeltaX;
}

export function setMinimapMenuOpen(open: boolean) {
  viewState.minimapMenuOpen = open;
}

export function isMinimapMenuOpen() {
  return viewState.minimapMenuOpen;
}

export function setCanvasContextMenu(menuState: CanvasContextMenuState) {
  viewState.contextMenu = menuState;
}

export function closeCanvasContextMenu() {
  viewState.contextMenu = {
    ...viewState.contextMenu,
    open: false,
  };
}

export function getCanvasContextMenu() {
  return viewState.contextMenu;
}

export function setCanvasStageSize(size: { width: number; height: number }) {
  viewState.stageSize = size;
}

export function getCanvasStageSize() {
  return viewState.stageSize;
}

export function shouldOpenNodeDetail(node: MindMapNode): boolean {
  return node.type === "insight" && node.children.length === 0;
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
