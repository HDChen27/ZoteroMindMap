import { describe, expect, it } from "vitest";

import { renderSettingsPage } from "../../src/modules/ui/settings-render";

describe("renderSettingsPage", () => {
  it("renders exactly two tabs for api endpoints and mineru", () => {
    const html = renderSettingsPage({
      apiKey: "",
      apiUrl: "https://api.deepseek.com",
      model: "",
      language: "zh-CN",
      temperature: "0.7",
      maxOutputTokens: "2048",
      maxInputChars: "12000",
      maxPointsPerCategory: "4",
      maxEvidencePerCategory: "5",
      connectionStatusText: "",
      connectionStatusTone: "idle",
    });

    expect(html).toContain('id="zmm-settings-tabs-mount"');
    expect(html).not.toContain("<html:button");
    expect(html).not.toContain("自定义");
    expect(html).not.toContain(">Agent<");
  });

  it("renders a fixed deepseek endpoint card without subtitle copy", () => {
    const html = renderSettingsPage({
      apiKey: "",
      apiUrl: "https://api.deepseek.com",
      model: "",
      language: "zh-CN",
      temperature: "0.7",
      maxOutputTokens: "2048",
      maxInputChars: "12000",
      maxPointsPerCategory: "4",
      maxEvidencePerCategory: "5",
      connectionStatusText: "未测试",
      connectionStatusTone: "idle",
    });

    expect(html).toContain(">DeepSeek<");
    expect(html).toContain("认证模式");
    expect(html).toContain("API URL");
    expect(html).toContain("API 密钥");
    expect(html).toContain("模型名称");
    expect(html).toContain('id="zmm-summary-api-url-mount"');
    expect(html).toContain('id="zmm-summary-api-key-mount"');
    expect(html).not.toContain("生成语言");
    expect(html).not.toContain('id="zmm-summary-language-mount"');
    expect(html).toContain('id="zmm-summary-test-button-mount"');
    expect(html).toContain('id="zmm-summary-test-status-mount"');
    expect(html).not.toContain('id="zmm-summary-llm-mount"');
    expect(html).not.toContain('id="zmm-summary-fallback-mount"');
    expect(html).not.toContain("<html:input");
    expect(html).not.toContain("zmm-summary-toggle-key");
    expect(html).not.toContain("启用 LLM 总结生成");
    expect(html).not.toContain("失败时回退到规则版");
    expect(html).not.toContain("每个服务商有一个认证模式");
    expect(html).toContain('hidden="hidden"');
    expect(html).not.toContain(' type="checkbox" checked />');
    expect(html).not.toContain(' data-panel="mineru" hidden>');
  });
});
