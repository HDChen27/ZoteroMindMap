function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderDebugLogPanel(logs: string[]): string {
  if (!logs.length) {
    return `
      <details style="margin-top:12px;">
        <summary style="cursor:pointer;font-size:12px;color:#6b7280;">调试日志</summary>
        <div style="margin-top:8px;color:#6b7280;font-size:12px;">当前没有日志</div>
      </details>
    `;
  }

  return `
    <details style="margin-top:12px;">
      <summary style="cursor:pointer;font-size:12px;color:#6b7280;">调试日志（${logs.length}）</summary>
      <div style="margin-top:8px;padding:10px 12px;border:1px solid #e5e7eb;border-radius:12px;background:#f8fafc;max-height:180px;overflow:auto;font:12px/1.5 Consolas, 'SFMono-Regular', monospace;color:#334155;">
        ${logs
          .map(
            (log) =>
              `<div style="padding:2px 0;border-bottom:1px dashed #e5e7eb;">${escapeHtml(log)}</div>`,
          )
          .join("")}
      </div>
    </details>
  `;
}
