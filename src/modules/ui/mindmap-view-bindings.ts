import { closestElementWithAttribute } from "./mindmap-view-helpers";

interface BindMindMapRootEventsOptions {
  onAction: (action: string, element: Element | null) => void;
  onBlankCanvasClick: () => void;
  onBlankCanvasContextMenu: (x: number, y: number) => void;
  onEscape: () => void;
  onNodeSelect: (nodeId: string) => void;
  onPan: (deltaX: number, deltaY: number) => void;
  onWheelZoom: (mouseX: number, mouseY: number, zoomIn: boolean) => void;
  root: HTMLElement;
}

export function bindMindMapRootEvents(options: BindMindMapRootEventsOptions) {
  if (options.root.dataset.mindmapBound === "true") {
    return;
  }

  let dragState: { startX: number; startY: number } | null = null;

  options.root.dataset.mindmapBound = "true";
  options.root.addEventListener("click", (event: MouseEvent) => {
    const actionElement = closestElementWithAttribute(
      options.root,
      event.target,
      "data-action",
    );
    const action = actionElement?.getAttribute("data-action");
    if (action) {
      event.preventDefault();
      options.onAction(action, actionElement);
      return;
    }

    const nodeElement = closestElementWithAttribute(
      options.root,
      event.target,
      "data-node-id",
    );
    const nodeId = nodeElement?.getAttribute("data-node-id");
    if (nodeId) {
      options.onNodeSelect(nodeId);
      return;
    }

    const shell = (event.target as Element | null)?.closest(
      ".zmm-canvas-shell",
    );
    if (shell) {
      options.onBlankCanvasClick();
    }
  });

  options.root.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      options.onEscape();
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    const nodeElement = closestElementWithAttribute(
      options.root,
      event.target,
      "data-node-id",
    );
    const nodeId = nodeElement?.getAttribute("data-node-id");
    if (!nodeId) {
      return;
    }
    event.preventDefault();
    options.onNodeSelect(nodeId);
  });

  options.root.addEventListener("wheel", (event: WheelEvent) => {
    const shell = (event.target as Element | null)?.closest(
      ".zmm-canvas-shell",
    );
    if (!shell) {
      return;
    }

    event.preventDefault();
    const stage = options.root.querySelector(
      ".zmm-canvas-stage",
    ) as HTMLElement | null;
    const rect = stage?.getBoundingClientRect();
    const mouseX = rect ? event.clientX - rect.left : 0;
    const mouseY = rect ? event.clientY - rect.top : 0;
    options.onWheelZoom(mouseX, mouseY, event.deltaY < 0);
  });

  options.root.addEventListener("contextmenu", (event: MouseEvent) => {
    const shell = (event.target as Element | null)?.closest(
      ".zmm-canvas-shell",
    ) as HTMLElement | null;
    const node = (event.target as Element | null)?.closest("[data-node-id]");
    const actionElement = closestElementWithAttribute(
      options.root,
      event.target,
      "data-action",
    );
    if (!shell || node || actionElement) {
      return;
    }

    event.preventDefault();
    const rect = shell.getBoundingClientRect();
    options.onBlankCanvasContextMenu(
      event.clientX - rect.left,
      event.clientY - rect.top,
    );
  });

  options.root.addEventListener("pointerdown", (event: PointerEvent) => {
    const shell = (event.target as Element | null)?.closest(
      ".zmm-canvas-shell",
    );
    const node = (event.target as Element | null)?.closest("[data-node-id]");
    if (!shell || node) {
      return;
    }

    dragState = {
      startX: event.clientX,
      startY: event.clientY,
    };
  });

  options.root.addEventListener("pointermove", (event: PointerEvent) => {
    if (!dragState) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;
    dragState = {
      startX: event.clientX,
      startY: event.clientY,
    };
    options.onPan(deltaX, deltaY);
  });

  options.root.addEventListener("pointerup", () => {
    dragState = null;
  });
  options.root.addEventListener("pointerleave", () => {
    dragState = null;
  });
}
