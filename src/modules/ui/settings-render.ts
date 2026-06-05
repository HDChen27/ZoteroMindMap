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
    <html:div class="zmm-settings-field">
      <html:label class="zmm-settings-label">${label}</html:label>
      ${control}
    </html:div>
  `;
}

export function renderSettingsPage(state: SettingsPageState) {
  return `
    <html:div class="zmm-settings-shell">
      <html:div class="zmm-settings-tabs">
        <html:button class="zmm-settings-tab is-active" type="button" data-tab="summary-endpoint">API 接入点</html:button>
        <html:button class="zmm-settings-tab" type="button" data-tab="mineru">MinerU</html:button>
      </html:div>

      <html:section class="zmm-settings-panel" data-panel="summary-endpoint">
        <html:div class="zmm-settings-provider-card">
          <html:div class="zmm-settings-provider-title">DeepSeek</html:div>
          <html:div class="zmm-settings-provider-body">
            ${renderField(
              "认证模式",
              '<html:div class="zmm-settings-static">API 密钥</html:div>',
            )}
            ${renderField(
              "服务商",
              '<html:div class="zmm-settings-static">DeepSeek</html:div>',
            )}
            ${renderField(
              "API URL",
              `<html:input class="zmm-settings-input" id="zmm-summary-api-url" type="text" value="${escapeHtml(
                state.apiUrl,
              )}"></html:input>`,
            )}
            ${renderField(
              "API 密钥",
              `
              <html:div class="zmm-settings-secret-row">
                <html:input class="zmm-settings-input" id="zmm-summary-api-key" type="password" value="${escapeHtml(
                  state.apiKey,
                )}"></html:input>
                <html:button class="zmm-settings-icon-btn" type="button" id="zmm-summary-toggle-key" aria-label="显示或隐藏 API 密钥">◉</html:button>
              </html:div>`,
            )}
            ${renderField(
              "模型名称",
              `<html:input class="zmm-settings-input" id="zmm-summary-model" type="text" value="${escapeHtml(
                state.model,
              )}"></html:input>`,
            )}

            <html:div class="zmm-settings-actions">
              <html:button class="zmm-settings-btn" type="button" id="zmm-summary-test">测试</html:button>
              <html:span id="zmm-summary-test-status" class="zmm-settings-status" style="color:${toneColor(
                state.connectionStatusTone,
              )};">${escapeHtml(state.connectionStatusText)}</html:span>
            </html:div>

            <html:div class="zmm-settings-grid">
              <html:label class="zmm-settings-checkbox"><html:input id="zmm-summary-hybrid-enabled" type="checkbox" ${boolAttr(
                "checked",
                state.hybridEnabled,
              )}></html:input>启用 Hybrid 总结增强</html:label>
              <html:label class="zmm-settings-checkbox"><html:input id="zmm-summary-fallback-enabled" type="checkbox" ${boolAttr(
                "checked",
                state.fallbackToRule,
              )}></html:input>失败时回退到规则版</html:label>
            </html:div>

            <html:div class="zmm-settings-grid zmm-settings-grid-fields">
              ${renderField(
                "温度",
                `<html:input class="zmm-settings-input" id="zmm-summary-temperature" type="text" value="${escapeHtml(
                  state.temperature,
                )}"></html:input>`,
              )}
              ${renderField(
                "最大 Token 数",
                `<html:input class="zmm-settings-input" id="zmm-summary-max-output-tokens" type="text" value="${escapeHtml(
                  state.maxOutputTokens,
                )}"></html:input>`,
              )}
              ${renderField(
                "最大送模字符数",
                `<html:input class="zmm-settings-input" id="zmm-summary-max-input-chars" type="text" value="${escapeHtml(
                  state.maxInputChars,
                )}"></html:input>`,
              )}
              ${renderField(
                "每类最多输出几点",
                `<html:input class="zmm-settings-input" id="zmm-summary-max-points" type="text" value="${escapeHtml(
                  state.maxPointsPerCategory,
                )}"></html:input>`,
              )}
              ${renderField(
                "每类最多送入证据数",
                `<html:input class="zmm-settings-input" id="zmm-summary-max-evidence" type="text" value="${escapeHtml(
                  state.maxEvidencePerCategory,
                )}"></html:input>`,
              )}
            </html:div>
          </html:div>
        </html:div>
      </html:section>

      <html:section class="zmm-settings-panel" data-panel="mineru" hidden="hidden">
        <html:div id="zmm-mineru-settings-mount"></html:div>
      </html:section>
    </html:div>
  `;
}
