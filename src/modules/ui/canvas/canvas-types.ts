export type CanvasTone = "blue" | "green" | "amber" | "violet" | "slate";

export interface CanvasNode {
  id: string;
  treeNodeId: string;
  type: "root" | "category" | "point";
  title: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: CanvasTone;
}

export interface CanvasEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  tone: CanvasTone;
}

export interface CanvasBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasLayout {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  bounds: CanvasBounds;
}

export interface CanvasViewport {
  x: number;
  y: number;
  scale: number;
}

export interface CanvasViewportFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CanvasToolMode = "select" | "move";
