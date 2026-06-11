import type { CanvasToolMode } from "./canvas-types";

export function renderCanvasStatusBar(_toolMode: CanvasToolMode): string {
  return `
    <div class="zmm-canvas-hint-bar zmm-canvas-statusbar" aria-label="画布状态栏">
      <span class="zmm-canvas-status-item">鼠标滚轮缩放</span>
      <span class="zmm-canvas-status-item">拖拽空白处移动画布</span>
      <span class="zmm-canvas-status-item">单击卡片查看详情</span>
    </div>
  `;
}
