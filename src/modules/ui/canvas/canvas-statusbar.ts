import type { CanvasToolMode } from "./canvas-types";

export function renderCanvasStatusBar(toolMode: CanvasToolMode): string {
  const modeLabel = toolMode === "move" ? "拖动画布模式已开启" : "鼠标滚轮缩放";

  return `
    <div class="zmm-canvas-statusbar" aria-label="画布状态栏">
      <span class="zmm-canvas-status-item">${modeLabel}</span>
      <span class="zmm-canvas-status-item">拖拽空白处移动画布</span>
      <span class="zmm-canvas-status-item">单击卡片查看详情</span>
    </div>
  `;
}
