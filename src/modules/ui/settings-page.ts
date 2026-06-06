import {
  getMinerUAPIKey,
  getSummaryPrefs,
  isMinerUEnabled,
  setMinerUAPIKey,
  setMinerUEnabled,
  setSummaryBooleanPref,
  setSummaryStringPref,
} from "../prefs";
import { testSummaryEndpointConnection } from "../summary/endpoint";
import { initMinerUManageFiles } from "./mineru-manage-files";
import { renderMinerUSettingsPanel } from "./mineru-settings-render";
import { mountMinerUControls, mountSummaryControls } from "./settings-controls";
import { renderSettingsPage } from "./settings-render";
import { renderSettingsStyles } from "./settings-styles";

const TAB_BUTTON_SELECTOR = "[data-tab]";
const PANEL_SELECTOR = "[data-panel]";
const HTML_NS = "http://www.w3.org/1999/xhtml";

function getRoot(window: Window) {
  return window.document.getElementById("zmm-settings-root");
}

function getSummaryStatus(window: Window) {
  return window.document.getElementById("zmm-summary-test-status");
}

function setSummaryStatus(
  window: Window,
  text: string,
  tone: "idle" | "success" | "error" | "pending",
) {
  const status = getSummaryStatus(window);
  if (!status) return;
  const color =
    tone === "success" ? "#16a34a" : tone === "error" ? "#dc2626" : "#6b7280";
  status.textContent = text;
  status.setAttribute("style", `color:${color};`);
}

function setTabVisual(button: Element, active: boolean) {
  const htmlButton = button as HTMLElement;
  htmlButton.style.color = active ? "FieldText" : "var(--fill-secondary, #666)";
  htmlButton.style.background = active ? "Field" : "transparent";
  htmlButton.style.fontWeight = active ? "700" : "500";
  htmlButton.style.boxShadow = active ? "0 1px 4px rgba(0,0,0,0.12)" : "none";
}

function switchTab(window: Window, tab: "summary-endpoint" | "mineru") {
  const doc = window.document;
  for (const button of doc.querySelectorAll(TAB_BUTTON_SELECTOR)) {
    const active = button.getAttribute("data-tab") === tab;
    button.classList.toggle("is-active", active);
    setTabVisual(button, active);
  }
  for (const panel of doc.querySelectorAll(PANEL_SELECTOR)) {
    const active = panel.getAttribute("data-panel") === tab;
    if (active) {
      panel.removeAttribute("hidden");
    } else {
      panel.setAttribute("hidden", "hidden");
    }
  }
}

async function bindSummaryEvents(window: Window) {
  const doc = window.document;
  const apiUrl = doc.getElementById(
    "zmm-summary-api-url",
  ) as HTMLInputElement | null;
  const apiKey = doc.getElementById(
    "zmm-summary-api-key",
  ) as HTMLInputElement | null;
  const model = doc.getElementById(
    "zmm-summary-model",
  ) as HTMLInputElement | null;
  const language = doc.getElementById(
    "zmm-summary-language",
  ) as HTMLSelectElement | null;
  const testButton = doc.getElementById("zmm-summary-test");
  const llmEnabled = doc.getElementById(
    "zmm-summary-llm-enabled",
  ) as HTMLInputElement | null;
  const fallback = doc.getElementById(
    "zmm-summary-fallback-enabled",
  ) as HTMLInputElement | null;
  const temperature = doc.getElementById(
    "zmm-summary-temperature",
  ) as HTMLInputElement | null;
  const maxOutputTokens = doc.getElementById(
    "zmm-summary-max-output-tokens",
  ) as HTMLInputElement | null;
  const maxInputChars = doc.getElementById(
    "zmm-summary-max-input-chars",
  ) as HTMLInputElement | null;
  const maxPoints = doc.getElementById(
    "zmm-summary-max-points",
  ) as HTMLInputElement | null;
  const maxEvidence = doc.getElementById(
    "zmm-summary-max-evidence",
  ) as HTMLInputElement | null;

  apiUrl?.addEventListener("change", () => {
    setSummaryStringPref("summaryAPIUrl", apiUrl.value.trim());
  });
  apiKey?.addEventListener("change", () => {
    setSummaryStringPref("summaryAPIKey", apiKey.value.trim());
  });
  model?.addEventListener("change", () => {
    setSummaryStringPref("summaryModel", model.value.trim());
  });
  language?.addEventListener("change", () => {
    setSummaryStringPref("summaryLanguage", language.value);
  });
  llmEnabled?.addEventListener("change", () => {
    setSummaryBooleanPref("summaryLLMEnabled", llmEnabled.checked);
  });
  fallback?.addEventListener("change", () => {
    setSummaryBooleanPref("summaryFallbackToRule", fallback.checked);
  });
  temperature?.addEventListener("change", () => {
    setSummaryStringPref("summaryTemperature", temperature.value.trim());
  });
  maxOutputTokens?.addEventListener("change", () => {
    setSummaryStringPref(
      "summaryMaxOutputTokens",
      maxOutputTokens.value.trim(),
    );
  });
  maxInputChars?.addEventListener("change", () => {
    setSummaryStringPref("summaryMaxInputChars", maxInputChars.value.trim());
  });
  maxPoints?.addEventListener("change", () => {
    setSummaryStringPref("summaryMaxPointsPerCategory", maxPoints.value.trim());
  });
  maxEvidence?.addEventListener("change", () => {
    setSummaryStringPref(
      "summaryMaxEvidencePerCategory",
      maxEvidence.value.trim(),
    );
  });

  testButton?.addEventListener("click", async () => {
    if (!apiUrl || !apiKey || !model) return;
    setSummaryStatus(window, "正在测试...", "pending");
    try {
      await testSummaryEndpointConnection({
        apiUrl: apiUrl.value,
        apiKey: apiKey.value,
        model: model.value,
      });
      setSummaryStatus(window, "✓ 连接成功", "success");
    } catch (error) {
      setSummaryStatus(
        window,
        error instanceof Error ? `连接失败：${error.message}` : "连接失败",
        "error",
      );
    }
  });
}

function bindMinerUEvents(window: Window) {
  const doc = window.document;
  const enabled = doc.getElementById(
    "zmm-mineru-enabled",
  ) as HTMLInputElement | null;
  const apiKey = doc.getElementById(
    "zmm-mineru-api-key",
  ) as HTMLInputElement | null;
  const testButton = doc.getElementById("zmm-mineru-test-connection");

  if (enabled) {
    enabled.checked = isMinerUEnabled();
    enabled.addEventListener("change", () => {
      setMinerUEnabled(enabled.checked);
    });
  }

  if (apiKey) {
    apiKey.value = getMinerUAPIKey();
    apiKey.addEventListener("change", () => {
      setMinerUAPIKey(apiKey.value.trim());
    });
  }

  testButton?.addEventListener("click", async () => {
    const status = window.document.getElementById("zmm-mineru-test-status");
    const key = apiKey?.value.trim() || "";
    if (!status) return;
    if (!key) {
      status.textContent = "请先填写 API 密钥";
      status.setAttribute("style", "color:#dc2626;");
      return;
    }

    status.textContent = "正在测试...";
    status.setAttribute("style", "color:#6b7280;");
    try {
      const response = await fetch(
        "https://mineru.net/api/v4/extract-results/batch/_test",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${key}`,
          },
        },
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error("API 密钥无效");
      }
      if (!response.ok && response.status >= 500) {
        throw new Error(`HTTP ${response.status}`);
      }

      status.textContent = "✓ 连接成功";
      status.setAttribute("style", "color:#16a34a;");
    } catch (error) {
      status.textContent =
        error instanceof Error ? `连接失败：${error.message}` : "连接失败";
      status.setAttribute("style", "color:#dc2626;");
    }
  });
}

export function renderSettingsRootHTML(
  summary: ReturnType<typeof getSummaryPrefs>,
) {
  return `
    <html:div xmlns:html="${HTML_NS}" class="zmm-settings-root">
      ${renderSettingsStyles()}
      ${renderSettingsPage({
        ...summary,
        connectionStatusText: "",
        connectionStatusTone: "idle",
      })}
    </html:div>
  `;
}

export async function initSettingsPage(window: Window) {
  const root = getRoot(window);
  if (!root) return;

  const summary = getSummaryPrefs();
  root.innerHTML = renderSettingsRootHTML(summary);
  mountSummaryControls(window, summary);

  const mineruMount = window.document.getElementById(
    "zmm-mineru-settings-mount",
  );
  if (mineruMount) {
    mineruMount.innerHTML = renderMinerUSettingsPanel();
    mountMinerUControls(window);
  }

  for (const button of window.document.querySelectorAll(TAB_BUTTON_SELECTOR)) {
    button.addEventListener("click", () => {
      const tab = button.getAttribute("data-tab");
      if (tab === "summary-endpoint" || tab === "mineru") {
        switchTab(window, tab);
      }
    });
  }

  switchTab(window, "summary-endpoint");
  await bindSummaryEvents(window);
  bindMinerUEvents(window);
  await initMinerUManageFiles(window);
}
