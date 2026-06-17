import type { MindMapLoadingState } from "./mindmap-window-types";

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
        box-sizing: border-box;
        border: 7px solid rgba(32, 33, 36, 0.14);
        border-top-color: #202124;
        border-radius: 50%;
        animation: zmm-loading-spin 1s linear infinite;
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
        background: rgba(32, 33, 36, 0.18);
        animation: zmm-loading-dot 1.2s ease-in-out infinite;
      }

      .zmm-loading-dot:nth-child(1) {
        animation-delay: 0ms;
      }

      .zmm-loading-dot:nth-child(2) {
        animation-delay: 160ms;
      }

      .zmm-loading-dot:nth-child(3) {
        animation-delay: 320ms;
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

      @keyframes zmm-loading-spin {
        to { transform: rotate(360deg); }
      }

      @keyframes zmm-loading-dot {
        0%, 80%, 100% {
          background: rgba(32, 33, 36, 0.18);
          transform: scale(1);
        }
        40% {
          background: #202124;
          transform: scale(1.08);
        }
      }
    </style>
    <div class="zmm-loading-shell">
      ${
        state.errorMessage
          ? `<div class="zmm-loading-error">${escapeHtml(state.errorMessage)}</div>`
          : `<div class="zmm-loading-content" aria-label="正在生成思维导图">
              <div class="zmm-loading-spinner" aria-hidden="true"></div>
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
