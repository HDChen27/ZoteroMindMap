import {
  FLOATING_TOOLBAR_TOP,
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

    .zmm-paper-drawer-trigger {
      position: absolute;
      top: ${FLOATING_TOOLBAR_TOP}px;
      left: 24px;
      z-index: 8;
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 46px;
      padding: 0 16px 0 14px;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
      color: #334155;
      cursor: pointer;
      user-select: none;
    }

    .zmm-paper-drawer-trigger[data-active="true"] {
      border-color: #dbeafe;
      background: #eef4ff;
      color: #1d4ed8;
    }

    .zmm-paper-drawer-trigger-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
    }

    .zmm-paper-drawer-trigger-label {
      font-size: 14px;
      font-weight: 700;
      line-height: 1;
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
      background-color: #ffffff;
      background-image:
        radial-gradient(
          circle at var(--zmm-grid-dot-offset, 1px) var(--zmm-grid-dot-offset, 1px),
          rgba(148, 163, 184, 0.32) var(--zmm-grid-dot-size, 1.15px),
          transparent 0
        );
      background-position: var(--zmm-grid-offset-x, 0px) var(--zmm-grid-offset-y, 0px);
      background-size: var(--zmm-grid-size, 22px) var(--zmm-grid-size, 22px);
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
      white-space: nowrap;
    }

    .zmm-canvas-node-title {
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 18px;
      line-height: 1.22;
      font-weight: 700;
    }

    .zmm-canvas-root-title {
      white-space: normal;
      text-overflow: clip;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 5;
      line-height: 1.28;
      text-align: center;
    }

    .zmm-canvas-point-title {
      width: 100%;
      font-size: 17px;
      line-height: 1.28;
      font-weight: 700;
      text-align: left;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .zmm-canvas-node-root {
      border-radius: 22px;
      background: rgba(255, 255, 255, 0.98);
      white-space: normal;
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
      width: 180px;
      padding: 0;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.08);
      transition: left 160ms ease;
      overflow: visible;
    }

    .zmm-canvas-minimap[data-paper-drawer-open="false"] {
      left: 32px;
    }

    .zmm-canvas-minimap-map {
      display: block;
      width: 180px;
      height: 94px;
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
      height: 40px;
      padding: 0 10px;
      border-top: 1px solid #e8eef6;
    }

    .zmm-canvas-minimap-zoom {
      color: #0f172a;
      font-size: 12px;
      font-weight: 700;
    }

    .zmm-canvas-minimap-menu-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border: 1px solid #dbe3ee;
      border-radius: 10px;
      background: #fff;
      color: #334155;
      font-size: 16px;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-minimap-menu {
      position: absolute;
      right: 0;
      bottom: 48px;
      width: 180px;
      padding: 8px 0;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 16px 32px rgba(15, 23, 42, 0.1);
      opacity: 0;
      pointer-events: none;
      transform: translateY(8px);
      transition: opacity 180ms ease, transform 180ms ease;
    }

    .zmm-canvas-minimap-menu[data-open="true"] {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
    }

    .zmm-canvas-minimap-menu-item {
      padding: 10px 16px;
      color: #0f172a;
      font-size: 14px;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-minimap-menu-item:hover {
      background: #f8fafc;
    }

    .zmm-canvas-context-menu {
      position: absolute;
      z-index: 7;
      min-width: 188px;
      padding: 8px 0;
      border: 1px solid rgba(226, 232, 240, 0.96);
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 16px 32px rgba(15, 23, 42, 0.12);
      opacity: 0;
      pointer-events: none;
      transform: translate(10px, 10px);
      transition: opacity 160ms ease, transform 160ms ease;
    }

    .zmm-canvas-context-menu[data-open="true"] {
      opacity: 1;
      pointer-events: auto;
      transform: translate(0, 0);
    }

    .zmm-canvas-context-menu-item {
      padding: 10px 16px;
      color: #0f172a;
      font-size: 14px;
      cursor: pointer;
      user-select: none;
      white-space: nowrap;
    }

    .zmm-canvas-context-menu-item:hover {
      background: #f8fafc;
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
      opacity: 0;
      transform: translateX(calc(100% + 24px));
      pointer-events: none;
      transition: opacity 220ms ease-out, transform 220ms ease-out;
    }

    .zmm-node-detail-panel[data-open="true"] {
      opacity: 1;
      transform: translateX(0);
      pointer-events: auto;
    }

    .zmm-canvas-detail-title {
      font-size: 22px;
      font-weight: 800;
      line-height: 1.25;
      color: #0f172a;
      word-break: break-word;
    }

    .zmm-canvas-detail-block {
      margin-top: 24px;
    }

    .zmm-canvas-detail-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
    }

    .zmm-canvas-detail-section-title {
      color: #334155;
      font-size: 13px;
      font-weight: 700;
    }

    .zmm-canvas-detail-text {
      color: #0f172a;
      font-size: 14px;
      line-height: 1.8;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .zmm-canvas-detail-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      background: #f8fafc;
    }

    .zmm-canvas-detail-toggle-item {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid transparent;
      background: transparent;
      color: #64748b;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      user-select: none;
    }

    .zmm-canvas-detail-toggle-item[data-active="true"] {
      background: #ffffff;
      color: #2563eb;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
    }

  `;
}
