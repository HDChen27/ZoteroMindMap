import { renderDebugLogPanel } from "./mindmap-debug-render";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface MindMapLoadingState {
  title: string;
  stage: string;
  message: string;
  progress: number;
  logs: string[];
  showDebug: boolean;
  errorMessage?: string;
}

function renderProgressBar(progress: number) {
  const safeProgress = Math.max(0, Math.min(1, progress));
  const percent = Math.round(safeProgress * 100);

  return `
    <div style="display:grid;gap:8px;">
      <div style="height:10px;border-radius:999px;background:#e5e7eb;overflow:hidden;">
        <div style="height:100%;width:${percent}%;border-radius:999px;background:linear-gradient(90deg,#2563eb 0%,#0ea5e9 100%);transition:width 160ms ease;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#64748b;">
        <span>${escapeHtml(percent.toString())}%</span>
        <span>${escapeHtml(loadingStageLabel(safeProgress))}</span>
      </div>
    </div>
  `;
}

function loadingStageLabel(progress: number) {
  if (progress >= 1) return "完成";
  if (progress >= 0.9) return "生成导图";
  if (progress >= 0.45) return "MinerU 解析";
  if (progress >= 0.16) return "准备 PDF";
  return "读取缓存";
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
        overflow: auto;
        background:
          radial-gradient(circle at top left, rgba(37, 99, 235, 0.10), transparent 28%),
          linear-gradient(180deg, #f8fbff 0%, #ffffff 65%);
      }
    </style>
    <div style="display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr);gap:18px;height:100%;min-height:100%;padding:18px;box-sizing:border-box;">
      <aside style="border:1px solid #dbe3ee;border-radius:18px;padding:18px;background:#ffffff;box-shadow:0 10px 30px rgba(15,23,42,0.05);display:grid;align-content:start;gap:16px;">
        <div>
          <div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Open Mind Map</div>
          <div style="margin-top:8px;font-size:24px;font-weight:700;line-height:1.25;color:#0f172a;overflow-wrap:anywhere;">${escapeHtml(state.title)}</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <span style="padding:4px 10px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:12px;">${escapeHtml(state.stage)}</span>
          ${
            state.errorMessage
              ? `<span style="padding:4px 10px;border-radius:999px;background:#fef2f2;color:#b91c1c;font-size:12px;">发生错误</span>`
              : `<span style="padding:4px 10px;border-radius:999px;background:#ecfeff;color:#0f766e;font-size:12px;">窗口已打开</span>`
          }
        </div>
        ${renderProgressBar(state.progress)}
      </aside>

      <main style="border:1px solid #dbe3ee;border-radius:18px;padding:24px;background:#ffffff;box-shadow:0 10px 30px rgba(15,23,42,0.05);overflow:auto;">
        <div style="display:grid;gap:14px;max-width:840px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Status</div>
            <div style="margin-top:8px;font-size:28px;font-weight:700;line-height:1.25;color:#0f172a;">
              ${escapeHtml(state.message)}
            </div>
          </div>

          ${
            state.errorMessage
              ? `<div style="padding:14px 16px;border-radius:14px;background:#fef2f2;color:#991b1b;line-height:1.65;">${escapeHtml(state.errorMessage)}</div>`
              : `<div style="padding:14px 16px;border-radius:14px;background:#f8fafc;color:#334155;line-height:1.7;">窗口已经先打开了，当前正在后台准备思维导图内容。完成后会自动切换到正式视图。</div>`
          }

          <div style="display:grid;gap:10px;">
            <div style="font-size:13px;font-weight:700;color:#334155;">当前阶段</div>
            <div style="display:grid;gap:8px;">
              <div style="display:flex;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:12px;background:#f8fafc;color:#0f172a;">
                <span>${escapeHtml(state.stage)}</span>
                <span style="color:#64748b;">${Math.round(state.progress * 100)}%</span>
              </div>
            </div>
          </div>

          ${state.showDebug ? renderDebugLogPanel(state.logs) : ""}
        </div>
      </main>
    </div>
  `;
}
