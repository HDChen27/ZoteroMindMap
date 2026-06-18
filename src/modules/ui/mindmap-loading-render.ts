import type { MindMapLoadingState } from "./mindmap-window-types";

// 圆环进度条几何参数：74×74 SVG，半径 31，周长 = 2π×31 ≈ 194.78。
export const SPINNER_RADIUS = 31;
export const SPINNER_CIRCUMFERENCE = 2 * Math.PI * SPINNER_RADIUS;

// 把 0~1 的进度转成 stroke-dashoffset（progress=0 → 周长=空环，progress=1 → 0=满环）。
export function progressToDashOffset(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress ?? 0));
  return SPINNER_CIRCUMFERENCE * (1 - clamped);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderMindMapLoadingShell(
  state: MindMapLoadingState,
): string {
  return `
    <style>
      #mindmap-root {
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        background: #ffffff;
      }

      .zmm-loading-shell {
        width: 100%;
        height: 100%;
        display: grid;
        place-items: center;
        box-sizing: border-box;
        background: #ffffff;
        color: #202124;
        font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }

      .zmm-loading-content {
        display: grid;
        justify-items: center;
        gap: 24px;
        transform: translateY(-3vh);
      }

      .zmm-loading-spinner {
        width: 74px;
        height: 74px;
        display: block;
      }

      .zmm-loading-spinner .zmm-loading-track {
        fill: none;
        stroke: rgba(32, 33, 36, 0.14);
        stroke-width: 8;
      }

      .zmm-loading-spinner .zmm-loading-progress {
        fill: none;
        stroke: #202124;
        stroke-width: 8;
        stroke-linecap: round;
        stroke-dasharray: 194.78;
        stroke-dashoffset: 194.78;
        transition: stroke-dashoffset 0.4s ease;
        transform: rotate(-90deg);
        transform-origin: 50% 50%;
      }

      .zmm-loading-title {
        color: #202124;
        font-size: 23px;
        font-weight: 500;
        letter-spacing: 0.01em;
      }

      .zmm-loading-dots {
        display: flex;
        align-items: center;
        gap: 18px;
      }

      .zmm-loading-dot {
        width: 12px;
        height: 12px;
        border-radius: 999px;
        background: #202124;
        opacity: 0.22;
        animation-duration: 1.2s;
        animation-timing-function: ease-in-out;
        animation-iteration-count: infinite;
      }

      .zmm-loading-dot:nth-child(1) {
        animation-name: zmm-loading-dot-1;
      }

      .zmm-loading-dot:nth-child(2) {
        animation-name: zmm-loading-dot-2;
      }

      .zmm-loading-dot:nth-child(3) {
        animation-name: zmm-loading-dot-3;
      }

      .zmm-loading-error {
        max-width: min(680px, calc(100% - 64px));
        padding: 22px 24px;
        border: 1px solid #fecaca;
        border-radius: 18px;
        background: #fef2f2;
        color: #991b1b;
        line-height: 1.7;
        word-break: break-word;
      }

      @keyframes zmm-loading-dot-1 {
        0%, 20%, 86.67%, 100% {
          opacity: 0.92;
        }
        33.33%, 53.33% {
          opacity: 0.22;
        }
        66.67% {
          opacity: 0.92;
        }
      }

      @keyframes zmm-loading-dot-2 {
        0%, 53.33% {
          opacity: 0.92;
        }
        66.67%, 86.67% {
          opacity: 0.22;
        }
        100% {
          opacity: 0.92;
        }
      }

      @keyframes zmm-loading-dot-3 {
        0%, 20% {
          opacity: 0.22;
        }
        33.33%, 86.67% {
          opacity: 0.92;
        }
        100% {
          opacity: 0.22;
        }
      }
    </style>
    <div class="zmm-loading-shell">
      ${
        state.errorMessage
          ? `<div class="zmm-loading-error">${escapeHtml(state.errorMessage)}</div>`
          : `<div class="zmm-loading-content" aria-label="正在生成思维导图">
              <svg class="zmm-loading-spinner" viewBox="0 0 74 74" aria-hidden="true">
                <circle class="zmm-loading-track" cx="37" cy="37" r="${SPINNER_RADIUS}"></circle>
                <circle class="zmm-loading-progress" data-zmm-progress-ring cx="37" cy="37" r="${SPINNER_RADIUS}"></circle>
              </svg>
              <div class="zmm-loading-title">正在生成思维导图</div>
              <div class="zmm-loading-dots" aria-hidden="true">
                <span class="zmm-loading-dot"></span>
                <span class="zmm-loading-dot"></span>
                <span class="zmm-loading-dot"></span>
              </div>
            </div>`
      }
    </div>
  `;
}
