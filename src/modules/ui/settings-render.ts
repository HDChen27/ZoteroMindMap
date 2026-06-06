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

function renderField(label: string, control: string) {
  return `
    <html:div class="zmm-settings-field">
      <html:label class="zmm-settings-label">${label}</html:label>
      ${control}
    </html:div>
  `;
}

export function renderSettingsPage(_state: SettingsPageState) {
  return `
    <html:div class="zmm-settings-shell">
      <html:div class="zmm-settings-tabs" id="zmm-settings-tabs-mount">
        <html:button class="zmm-settings-tab" data-tab="summary-endpoint" type="button">API 接入点</html:button>
        <html:button class="zmm-settings-tab" data-tab="mineru" type="button">MinerU</html:button>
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
              '<html:span class="zmm-control-mount" id="zmm-summary-api-url-mount"></html:span>',
            )}
            ${renderField(
              "API 密钥",
              '<html:span class="zmm-control-mount" id="zmm-summary-api-key-mount"></html:span>',
            )}
            ${renderField(
              "模型名称",
              '<html:span class="zmm-control-mount" id="zmm-summary-model-mount"></html:span>',
            )}

            <html:div class="zmm-settings-actions">
              <html:span id="zmm-summary-test-button-mount"></html:span>
              <html:span id="zmm-summary-test-status-mount"></html:span>
            </html:div>

            <html:div class="zmm-settings-grid">
              <html:span class="zmm-control-mount" id="zmm-summary-hybrid-mount"></html:span>
              <html:span class="zmm-control-mount" id="zmm-summary-fallback-mount"></html:span>
            </html:div>

            <html:div class="zmm-settings-grid zmm-settings-grid-fields">
              ${renderField(
                "温度",
                '<html:span class="zmm-control-mount" id="zmm-summary-temperature-mount"></html:span>',
              )}
              ${renderField(
                "最大 Token 数",
                '<html:span class="zmm-control-mount" id="zmm-summary-max-output-tokens-mount"></html:span>',
              )}
              ${renderField(
                "最大送模字符数",
                '<html:span class="zmm-control-mount" id="zmm-summary-max-input-chars-mount"></html:span>',
              )}
              ${renderField(
                "每类最多输出几点",
                '<html:span class="zmm-control-mount" id="zmm-summary-max-points-mount"></html:span>',
              )}
              ${renderField(
                "每类最多送入证据数",
                '<html:span class="zmm-control-mount" id="zmm-summary-max-evidence-mount"></html:span>',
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
