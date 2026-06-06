export function renderSettingsStyles() {
  return `
    <html:style>
      .zmm-settings-root {
        display:block;
        width:100%;
        max-width:none;
        margin:0;
        padding:8px 20px 18px;
        box-sizing:border-box;
      }

      .zmm-settings-shell {
        display:flex;
        flex-direction:column;
        gap:14px;
        width:100%;
      }

      .zmm-settings-tabs {
        margin:0 0 18px;
        padding:3px;
        border-radius:8px;
        background:color-mix(in srgb, currentColor 12%, Field);
        position:sticky;
        top:0;
        z-index:100;
        width:100%;
        box-sizing:border-box;
      }

      .zmm-settings-tabs-inner {
        display:flex;
        flex-direction:row;
        align-items:stretch;
        justify-content:stretch;
        gap:4px;
        width:100%;
      }

      .zmm-settings-tab {
        display:flex;
        align-items:center;
        justify-content:center;
        flex:1 1 0;
        width:auto;
        min-width:0;
        min-height:30px;
        margin:0;
        padding:6px 0;
        border:none;
        border-radius:6px;
        background:transparent;
        color:var(--fill-secondary, #666);
        font-size:12px;
        font-weight:500;
        cursor:pointer;
        box-sizing:border-box;
      }

      .zmm-settings-tab.is-active {
        background:Field;
        color:FieldText;
        font-weight:700;
        box-shadow:0 1px 4px rgba(0,0,0,0.12);
      }

      .zmm-settings-panel {
        display:flex;
        flex-direction:column;
        gap:14px;
      }

      .zmm-settings-panel[hidden] {
        display:none !important;
      }

      .zmm-settings-provider-card,
      .zmm-pref-card {
        display:block;
        width:100%;
        border:1px solid var(--stroke-secondary, #c8c8c8);
        border-radius:8px;
        padding:0;
        box-sizing:border-box;
        background:Field;
        overflow:hidden;
      }

      .zmm-pref-card {
        padding:12px;
      }

      .zmm-pref-section {
        display:flex;
        flex-direction:column;
        gap:12px;
      }

      .zmm-pref-section + .zmm-pref-section {
        margin-top:14px;
        padding-top:14px;
        border-top:1px solid #e5e7eb;
      }

      .zmm-pref-divider {
        height:1px;
        margin:14px 0;
        background:#e5e7eb;
      }

      .zmm-settings-provider-title {
        margin:0;
        padding:8px 12px;
        border-bottom:1px solid var(--stroke-secondary, #c8c8c8);
        font-size:13px;
        font-weight:700;
        color:FieldText;
      }

      .zmm-settings-provider-body {
        display:flex;
        flex-direction:column;
        gap:14px;
        padding:14px;
      }

      .zmm-settings-field {
        display:flex;
        flex-direction:column;
        gap:4px;
      }

      .zmm-control-mount,
      [id$="-mount"] {
        display:block;
        min-width:0;
      }

      .zmm-settings-label,
      .zmm-pref-label {
        display:block;
        font-size:12px;
        font-weight:600;
        color:var(--fill-primary, inherit);
      }

      .zmm-settings-input,
      .zmm-pref-input,
      .zmm-mgr-tag-search,
      .zmm-debug-log {
        width:100%;
        box-sizing:border-box;
        border:1px solid #d1d5db;
        border-radius:6px;
        background:Field;
        color:FieldText;
      }

      .zmm-settings-input,
      .zmm-pref-input,
      .zmm-mgr-tag-search {
        height:28px;
        min-height:28px;
        margin:0;
        padding:4px 8px;
        font-size:12px;
        line-height:18px;
      }

      .zmm-settings-static {
        min-height:28px;
        display:flex;
        align-items:center;
        padding:0 8px;
        border:1px solid #d1d5db;
        border-radius:6px;
        color:FieldText;
        background:Field;
        font-size:12px;
        box-sizing:border-box;
      }

      .zmm-settings-secret-row,
      .zmm-pref-actions,
      .zmm-settings-actions {
        display:flex;
        gap:8px;
        align-items:center;
        flex-wrap:wrap;
      }

      .zmm-settings-icon-btn,
      .zmm-settings-btn,
      .zmm-pref-btn {
        min-height:30px;
        border-radius:5px;
        cursor:pointer;
        font-size:12px;
        font-weight:500;
      }

      .zmm-settings-icon-btn {
        width:32px;
        border:1px solid #d1d5db;
        background:Field;
        color:#374151;
        flex:0 0 auto;
      }

      .zmm-settings-btn,
      .zmm-pref-btn {
        border:1px solid #2563eb;
        padding:0 10px;
        background:transparent;
        color:#1d4ed8;
      }

      .zmm-pref-btn.secondary {
        border-color:#d1d5db;
        background:#ffffff;
        color:#374151;
      }

      .zmm-pref-btn.danger {
        border-color:#ef4444;
        background:#fef2f2;
        color:#dc2626;
      }

      .zmm-settings-status,
      .zmm-pref-conn-status,
      .zmm-pref-sub {
        font-size:11.5px;
        line-height:1.4;
      }

      .zmm-settings-grid {
        display:grid;
        gap:10px 12px;
      }

      .zmm-settings-grid-fields {
        grid-template-columns:repeat(2, minmax(0, 1fr));
      }

      .zmm-settings-checkbox {
        display:inline-flex;
        align-items:center;
        gap:8px;
        font-size:12px;
        font-weight:600;
        color:var(--fill-primary, inherit);
      }

      .zmm-pref-progress-line {
        display:flex;
        align-items:center;
        gap:10px;
        margin-top:6px;
      }

      .zmm-pref-progress-track {
        position:relative;
        flex:1;
        height:8px;
        background:#e5e7eb;
        border-radius:999px;
        overflow:hidden;
      }

      .zmm-pref-progress-fill {
        position:absolute;
        inset:0;
        width:0%;
        background:#16a34a;
      }

      .zmm-pref-progress-num {
        min-width:66px;
        text-align:right;
        color:#6b7280;
        font-size:12px;
        font-weight:600;
      }

      .zmm-pref-collapse summary {
        cursor:pointer;
        font-size:14px;
        font-weight:600;
      }

      .zmm-pref-collapse p {
        margin:8px 0 0;
        color:#6b7280;
        line-height:1.6;
      }

      .zmm-mgr-shell {
        border:1px solid #d1d5db;
        border-radius:8px;
        height:520px;
        display:flex;
        overflow:hidden;
        background:#fff;
      }

      .zmm-mgr-sidebar {
        width:242px;
        border-right:1px solid #e5e7eb;
        overflow:auto;
        flex-shrink:0;
        padding:8px;
        box-sizing:border-box;
        background:#fafafa;
        display:flex;
        flex-direction:column;
        gap:10px;
      }

      .zmm-mgr-side-card {
        border:1px solid #e5e7eb;
        border-radius:10px;
        background:#ffffff;
        padding:8px;
        display:flex;
        flex-direction:column;
        gap:6px;
        min-height:0;
      }

      .zmm-mgr-side-title {
        font-size:13px;
        font-weight:700;
        color:#111827;
      }

      .zmm-mgr-tags {
        display:flex;
        flex-wrap:wrap;
        gap:6px;
      }

      .zmm-mgr-main {
        flex:1;
        min-width:0;
        display:flex;
        flex-direction:column;
      }

      .zmm-mgr-headers {
        display:grid;
        grid-template-columns:12px minmax(0,1fr) 64px 52px;
        gap:8px;
        align-items:center;
        padding:5px 8px;
        border-bottom:1px solid #e5e7eb;
        font-size:11px;
        color:#6b7280;
        font-weight:600;
      }

      .zmm-mgr-list {
        flex:1;
        min-height:0;
        overflow:auto;
      }

      .zmm-debug-log {
        min-height:120px;
        margin-top:8px;
        padding:8px;
        font-size:11px;
        line-height:1.45;
        color:#334155;
        background:#f8fafc;
        resize:vertical;
        font-family:ui-monospace, SFMono-Regular, Consolas, monospace;
      }

      .zmm-mgr-menu {
        position:fixed;
        z-index:9999;
        min-width:188px;
        padding:6px;
        border:1px solid #d1d5db;
        border-radius:10px;
        background:#ffffff;
        box-shadow:0 14px 32px rgba(15,23,42,0.18);
        box-sizing:border-box;
      }

      .zmm-mgr-menu-item {
        display:block;
        width:100%;
        min-height:30px;
        border:none;
        border-radius:8px;
        background:transparent;
        color:#111827;
        text-align:left;
        padding:0 10px;
        font-size:12px;
        cursor:pointer;
      }

      .zmm-mgr-menu-item:hover {
        background:#eff6ff;
        color:#1d4ed8;
      }
    </html:style>
  `;
}
