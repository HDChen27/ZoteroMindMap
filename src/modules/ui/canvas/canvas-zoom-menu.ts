export interface CanvasContextMenuState {
  open: boolean;
  x: number;
  y: number;
}

export function renderZoomMenuItems(menuClassName: string): string {
  return `
    <div role="button" tabindex="0" class="${menuClassName}" data-action="zoom-in">放大</div>
    <div role="button" tabindex="0" class="${menuClassName}" data-action="zoom-out">缩小</div>
    <div role="button" tabindex="0" class="${menuClassName}" data-action="fit">缩放以适合内容</div>
    <div role="button" tabindex="0" class="${menuClassName}" data-action="zoom-reset">缩放至 100%</div>
  `;
}

export function renderCanvasContextMenu(
  menuState: CanvasContextMenuState,
): string {
  return `
    <div
      class="zmm-canvas-context-menu"
      data-open="${menuState.open ? "true" : "false"}"
      style="left:${menuState.x}px;top:${menuState.y}px;"
    >
      ${renderZoomMenuItems("zmm-canvas-context-menu-item")}
    </div>
  `;
}
