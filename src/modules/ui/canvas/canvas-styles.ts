import {
  FLOATING_TOOLBAR_TOP,
  LEFT_DRAWER_WIDTH,
  OVERLAY_SIDE_MARGIN,
  RIGHT_DETAIL_WIDTH,
  SIDE_PANEL_TOP,
} from "./canvas-overlay";

export function renderCanvasStyles(): string {
  return `
    .zmm-canvas-shell {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }

    .zmm-floating-toolbar,
    .zmm-canvas-toolbar {
      position: absolute;
      top: ${FLOATING_TOOLBAR_TOP}px;
      left: 50%;
      z-index: 8;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.08);
      transform: translateX(-50%);
    }

    .zmm-canvas-tool {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      min-width: 72px;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 12px;
      background: transparent;
      color: #475569;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-tool[data-active="true"] {
      border-color: #dbeafe;
      background: #eef4ff;
      color: #2563eb;
    }

    .zmm-canvas-tool[data-disabled="true"] {
      opacity: 0.45;
      cursor: default;
    }

    .zmm-canvas-tool-icon {
      font-size: 17px;
      line-height: 1;
    }

    .zmm-canvas-tool-label {
      font-size: 12px;
      line-height: 1.2;
      white-space: nowrap;
    }

    .zmm-canvas-viewport-shell,
    .zmm-canvas-stage {
      position: absolute;
      inset: 0;
      min-height: 0;
      height: 100%;
      overflow: hidden;
      border: none;
      border-radius: 0;
      background: transparent;
    }

    .zmm-canvas-viewport {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }

    .zmm-canvas-world {
      position: absolute;
      inset: 0 auto auto 0;
      transform-origin: top left;
    }

    .zmm-svg-edges-layer {
      position: absolute;
      inset: 0;
      z-index: 1;
    }

    .zmm-html-nodes-layer {
      position: absolute;
      inset: 0;
      z-index: 2;
    }

    .zmm-svg-edges-layer,
    .zmm-canvas-edges {
      width: 100%;
      height: 100%;
      overflow: visible;
      pointer-events: none;
    }

    .zmm-canvas-path {
      fill: none;
      stroke-width: 2.5;
      stroke-linecap: round;
      opacity: 0.92;
    }

    .zmm-canvas-tone-blue.zmm-canvas-path { stroke: #7da8ff; }
    .zmm-canvas-tone-green.zmm-canvas-path { stroke: #7ac08f; }
    .zmm-canvas-tone-amber.zmm-canvas-path { stroke: #e8b04b; }
    .zmm-canvas-tone-violet.zmm-canvas-path { stroke: #a78bfa; }
    .zmm-canvas-tone-slate.zmm-canvas-path { stroke: #94a3b8; }

    .zmm-canvas-node {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      padding: 14px 16px;
      border: 1px solid;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.98);
      color: #0f172a;
      text-align: center;
      cursor: pointer;
      opacity: 1;
      visibility: visible;
      user-select: none;
      z-index: 3;
      overflow: hidden;
      white-space: normal;
    }

    .zmm-canvas-node-title {
      display: -webkit-box;
      font-size: 15px;
      line-height: 1.55;
      font-weight: 700;
      word-break: break-word;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
    }

    .zmm-canvas-point-title {
      width: 100%;
      font-size: 14px;
      line-height: 1.5;
      font-weight: 700;
      text-align: left;
      word-break: break-word;
      overflow-wrap: anywhere;
    }

    .zmm-canvas-node-root {
      border-radius: 22px;
      background: rgba(255, 255, 255, 0.98);
    }

    .zmm-canvas-node-category {
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.98);
    }

    .zmm-canvas-node-point {
      justify-content: flex-start;
      text-align: left;
      border-radius: 16px;
    }

    .zmm-canvas-minimap {
      position: absolute;
      left: 380px;
      bottom: 76px;
      z-index: 6;
      width: 168px;
      padding: 8px;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.08);
      transition: left 160ms ease;
    }

    .zmm-canvas-minimap[data-paper-drawer-open="false"] {
      left: 32px;
    }

    .zmm-canvas-minimap-map {
      display: block;
      width: 148px;
      height: 92px;
    }

    .zmm-canvas-minimap-bg {
      fill: rgba(248, 250, 252, 0.96);
      stroke: #dbe3ee;
    }

    .zmm-canvas-minimap-node {
      stroke-width: 1;
      fill-opacity: 0.18;
    }

    .zmm-canvas-minimap-edge {
      fill: none;
      stroke-width: 1.4;
      opacity: 0.72;
    }

    .zmm-canvas-tone-blue.zmm-canvas-minimap-node { fill: #7da8ff; stroke: #7da8ff; }
    .zmm-canvas-tone-green.zmm-canvas-minimap-node { fill: #7ac08f; stroke: #7ac08f; }
    .zmm-canvas-tone-amber.zmm-canvas-minimap-node { fill: #e8b04b; stroke: #e8b04b; }
    .zmm-canvas-tone-violet.zmm-canvas-minimap-node { fill: #a78bfa; stroke: #a78bfa; }
    .zmm-canvas-tone-slate.zmm-canvas-minimap-node { fill: #94a3b8; stroke: #94a3b8; }

    .zmm-canvas-minimap-viewport {
      fill: rgba(59, 130, 246, 0.12);
      stroke: #2563eb;
      stroke-width: 1.4;
    }

    .zmm-canvas-minimap-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 6px;
      padding: 0 2px;
    }

    .zmm-canvas-minimap-zoom {
      color: #0f172a;
      font-size: 11px;
      font-weight: 700;
    }

    .zmm-canvas-minimap-fit {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 3px 8px;
      border: 1px solid #dbe3ee;
      border-radius: 999px;
      background: #fff;
      color: #334155;
      font-size: 11px;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-hint-bar,
    .zmm-canvas-statusbar {
      position: absolute;
      left: 50%;
      bottom: 24px;
      z-index: 6;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.08);
      transform: translateX(-50%);
    }

    .zmm-canvas-status-item {
      color: #475569;
      font-size: 12px;
      line-height: 1.4;
      white-space: nowrap;
    }

    .zmm-node-detail-panel,
    .zmm-canvas-detail {
      position: absolute;
      top: ${SIDE_PANEL_TOP}px;
      right: 24px;
      z-index: 5;
      width: ${RIGHT_DETAIL_WIDTH}px;
      max-height: calc(100% - 96px);
      box-sizing: border-box;
      min-width: 0;
      min-height: 0;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.06);
      padding: 24px;
      overflow: auto;
    }

    .zmm-canvas-detail-header {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      align-items: flex-start;
    }

    .zmm-canvas-detail-title {
      font-size: 18px;
      font-weight: 800;
      line-height: 1.4;
      color: #0f172a;
      word-break: break-word;
    }

    .zmm-canvas-detail-chip {
      flex: 0 0 auto;
      padding: 4px 10px;
      border-radius: 999px;
      background: #eff6ff;
      color: #1d4ed8;
      font-size: 12px;
      line-height: 1.2;
    }

    .zmm-canvas-detail-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border: 1px solid rgba(203, 213, 225, 0.9);
      border-radius: 999px;
      background: #f8fafc;
      color: #64748b;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-detail-path {
      margin-top: 10px;
      color: #64748b;
      font-size: 12px;
      line-height: 1.6;
    }

    .zmm-canvas-detail-block {
      margin-top: 18px;
    }

    .zmm-canvas-detail-label {
      margin-bottom: 8px;
      color: #334155;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .zmm-canvas-detail-text,
    .zmm-canvas-detail-list {
      color: #0f172a;
      font-size: 13px;
      line-height: 1.75;
    }

    .zmm-canvas-detail-list {
      margin: 0;
      padding-left: 18px;
    }

    .zmm-canvas-detail-gallery {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .zmm-canvas-detail-gallery-item,
    .zmm-canvas-detail-gallery-empty {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      background: #f8fafc;
      padding: 8px;
    }

    .zmm-canvas-detail-gallery-thumb {
      height: 56px;
      border-radius: 8px;
      background: linear-gradient(135deg, #dbeafe 0%, #eef2ff 100%);
      border: 1px solid #dbe3ee;
    }

    .zmm-canvas-detail-gallery-caption,
    .zmm-canvas-detail-gallery-empty {
      color: #64748b;
      font-size: 12px;
      line-height: 1.4;
    }

    .zmm-canvas-detail-gallery-caption {
      margin-top: 6px;
    }
  `;
}
