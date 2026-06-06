import type { CanvasToolMode } from "./canvas-types";

interface ToolbarTool {
  action: string;
  label: string;
  icon: string;
  disabled?: boolean;
}

const TOOLS: ToolbarTool[] = [
  { action: "select", label: "选择", icon: "↖" },
  { action: "move", label: "移动", icon: "✥" },
  { action: "connect", label: "连接", icon: "↝", disabled: true },
  { action: "text", label: "文本", icon: "T", disabled: true },
  { action: "note", label: "便签", icon: "▣", disabled: true },
  { action: "image", label: "图片", icon: "▤", disabled: true },
  { action: "undo", label: "撤销", icon: "↶", disabled: true },
  { action: "redo", label: "重做", icon: "↷", disabled: true },
  { action: "export", label: "导出", icon: "⇪", disabled: true },
];

function renderTool(tool: ToolbarTool, toolMode: CanvasToolMode): string {
  const active = tool.action === toolMode;
  const disabled = tool.disabled ? "true" : "false";
  const activeAttr = active ? "true" : "false";

  return `
    <button
      type="button"
      class="zmm-canvas-tool"
      data-action="${tool.action}"
      data-active="${activeAttr}"
      data-disabled="${disabled}"
      aria-label="${tool.label}"
      title="${tool.label}"
      ${tool.disabled ? "disabled" : ""}
    >
      <span class="zmm-canvas-tool-icon">${tool.icon}</span>
      <span class="zmm-canvas-tool-label">${tool.label}</span>
    </button>
  `;
}

export function renderCanvasToolbar(toolMode: CanvasToolMode): string {
  return `
    <div class="zmm-canvas-toolbar" aria-label="画布工具栏" data-tool-mode="${toolMode}">
      ${TOOLS.map((tool) => renderTool(tool, toolMode)).join("")}
    </div>
  `;
}
