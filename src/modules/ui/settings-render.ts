type Tone = "idle" | "success" | "error" | "pending";

export interface SettingsPageState {
  apiKey: string;
  apiUrl: string;
  model: string;
  hybridEnabled: boolean;
  fallbackToRule: boolean;
  temperature: string;
  maxOutputTokens: string;
  maxInputChars: string;
  maxPointsPerCategory: string;
  maxEvidencePerCategory: string;
  connectionStatusText: string;
  connectionStatusTone: Tone;
}

function boolAttr(name: string, value: boolean) {
  return value ? `${name}="${name}"` : "";
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toneColor(tone: Tone) {
  if (tone === "success") return "#16a34a";
  if (tone === "error") return "#dc2626";
  if (tone === "pending") return "#6b7280";
  return "#6b7280";
}

function renderField(label: string, control: string) {
  return `
    <div class="zmm-settings-field">
      <label class="zmm-settings-label">${label}</label>
      ${control}
    </div>
  `;
}

export function renderSettingsPage(state: SettingsPageState) {
  return `
    <div class="zmm-settings-shell">
      <div class="zmm-settings-tabs">
        <button class="zmm-settings-tab is-active" type="button" data-tab="summary-endpoint">API 接入点</button>
        <button class="zmm-settings-tab" type="button" data-tab="mineru">MinerU</button>
      </div>

      <section class="zmm-settings-panel" data-panel="summary-endpoint">
        <div class="zmm-settings-provider-card">
          <div class="zmm-settings-provider-title">DeepSeek</div>
          <div class="zmm-settings-provider-body">
            ${renderField(
              "认证模式",
              '<div class="zmm-settings-static">API 密钥</div>',
            )}
            ${renderField(
              "服务商",
              '<div class="zmm-settings-static">DeepSeek</div>',
            )}
            ${renderField(
              "API URL",
              `<input class="zmm-settings-input" id="zmm-summary-api-url" type="text" value="${escapeHtml(
                state.apiUrl,
              )}" />`,
            )}
            ${renderField(
              "API 密钥",
              `
              <div class="zmm-settings-secret-row">
                <input class="zmm-settings-input" id="zmm-summary-api-key" type="password" value="${escapeHtml(
                  state.apiKey,
                )}" />
                <button class="zmm-settings-icon-btn" type="button" id="zmm-summary-toggle-key" aria-label="显示或隐藏 API 密钥">◉</button>
              </div>`,
            )}
            ${renderField(
              "模型名称",
              `<input class="zmm-settings-input" id="zmm-summary-model" type="text" value="${escapeHtml(
                state.model,
              )}" />`,
            )}

            <div class="zmm-settings-actions">
              <button class="zmm-settings-btn" type="button" id="zmm-summary-test">测试</button>
              <span id="zmm-summary-test-status" class="zmm-settings-status" style="color:${toneColor(
                state.connectionStatusTone,
              )};">${escapeHtml(state.connectionStatusText)}</span>
            </div>

            <div class="zmm-settings-grid">
              <label class="zmm-settings-checkbox"><input id="zmm-summary-hybrid-enabled" type="checkbox" ${boolAttr(
                "checked",
                state.hybridEnabled,
              )} />启用 Hybrid 总结增强</label>
              <label class="zmm-settings-checkbox"><input id="zmm-summary-fallback-enabled" type="checkbox" ${boolAttr(
                "checked",
                state.fallbackToRule,
              )} />失败时回退到规则版</label>
            </div>

            <div class="zmm-settings-grid zmm-settings-grid-fields">
              ${renderField(
                "温度",
                `<input class="zmm-settings-input" id="zmm-summary-temperature" type="text" value="${escapeHtml(
                  state.temperature,
                )}" />`,
              )}
              ${renderField(
                "最大 Token 数",
                `<input class="zmm-settings-input" id="zmm-summary-max-output-tokens" type="text" value="${escapeHtml(
                  state.maxOutputTokens,
                )}" />`,
              )}
              ${renderField(
                "最大送模字符数",
                `<input class="zmm-settings-input" id="zmm-summary-max-input-chars" type="text" value="${escapeHtml(
                  state.maxInputChars,
                )}" />`,
              )}
              ${renderField(
                "每类最多输出几点",
                `<input class="zmm-settings-input" id="zmm-summary-max-points" type="text" value="${escapeHtml(
                  state.maxPointsPerCategory,
                )}" />`,
              )}
              ${renderField(
                "每类最多送入证据数",
                `<input class="zmm-settings-input" id="zmm-summary-max-evidence" type="text" value="${escapeHtml(
                  state.maxEvidencePerCategory,
                )}" />`,
              )}
            </div>
          </div>
        </div>
      </section>

      <section class="zmm-settings-panel" data-panel="mineru" hidden="hidden">
        <div id="zmm-mineru-settings-mount"></div>
      </section>
    </div>
  `;
}
