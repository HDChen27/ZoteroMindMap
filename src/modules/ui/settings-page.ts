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

function createHtml<K extends keyof HTMLElementTagNameMap>(
  window: Window,
  tag: K,
  options: {
    id?: string;
    className?: string;
    text?: string;
    type?: string;
    value?: string;
    checked?: boolean;
    ariaLabel?: string;
  } = {},
) {
  const node = window.document.createElementNS(HTML_NS, tag) as HTMLElementTagNameMap[K];
  if (options.id) node.id = options.id;
  if (options.className) node.className = options.className;
  if (options.text != null) node.textContent = options.text;
  if (options.ariaLabel) node.setAttribute("aria-label", options.ariaLabel);
  if (options.type) node.setAttribute("type", options.type);
  if (tag === "input" && options.value != null) {
    (node as HTMLInputElement).value = options.value;
  }
  if (tag === "input" && options.checked != null) {
    (node as HTMLInputElement).checked = options.checked;
  }
  return node;
}

function replaceChildren(parent: Element | null, ...children: Node[]) {
  if (!parent) return;
  while (parent.firstChild) parent.removeChild(parent.firstChild);
  parent.append(...children);
}

function mountInput(window: Window, mountID: string, id: string, value: string) {
  const input = createHtml(window, "input", {
    id,
    className: "zmm-settings-input",
    type: "text",
    value,
  });
  replaceChildren(window.document.getElementById(mountID), input);
}

function mountCheckbox(
  window: Window,
  mountID: string,
  id: string,
  labelText: string,
  checked: boolean,
) {
  const label = createHtml(window, "label", {
    className: "zmm-settings-checkbox",
  });
  const input = createHtml(window, "input", { id, type: "checkbox", checked });
  label.append(input, labelText);
  replaceChildren(window.document.getElementById(mountID), label);
}

function mountSummaryControls(
  window: Window,
  summary: ReturnType<typeof getSummaryPrefs>,
) {
  const tabMount = window.document.getElementById("zmm-settings-tabs-mount");
  const apiTab = createHtml(window, "button", {
    className: "zmm-settings-tab is-active",
    text: "API 接入点",
    type: "button",
  });
  const mineruTab = createHtml(window, "button", {
    className: "zmm-settings-tab",
    text: "MinerU",
    type: "button",
  });
  apiTab.dataset.tab = "summary-endpoint";
  mineruTab.dataset.tab = "mineru";
  replaceChildren(tabMount, apiTab, mineruTab);

  mountInput(window, "zmm-summary-api-url-mount", "zmm-summary-api-url", summary.apiUrl);
  mountInput(window, "zmm-summary-model-mount", "zmm-summary-model", summary.model);
  mountInput(
    window,
    "zmm-summary-temperature-mount",
    "zmm-summary-temperature",
    summary.temperature,
  );
  mountInput(
    window,
    "zmm-summary-max-output-tokens-mount",
    "zmm-summary-max-output-tokens",
    summary.maxOutputTokens,
  );
  mountInput(
    window,
    "zmm-summary-max-input-chars-mount",
    "zmm-summary-max-input-chars",
    summary.maxInputChars,
  );
  mountInput(
    window,
    "zmm-summary-max-points-mount",
    "zmm-summary-max-points",
    summary.maxPointsPerCategory,
  );
  mountInput(
    window,
    "zmm-summary-max-evidence-mount",
    "zmm-summary-max-evidence",
    summary.maxEvidencePerCategory,
  );

  const secretRow = createHtml(window, "div", { className: "zmm-settings-secret-row" });
  const apiKey = createHtml(window, "input", {
    id: "zmm-summary-api-key",
    className: "zmm-settings-input",
    type: "password",
    value: summary.apiKey,
  });
  const toggle = createHtml(window, "button", {
    id: "zmm-summary-toggle-key",
    className: "zmm-settings-icon-btn",
    text: "◉",
    type: "button",
    ariaLabel: "显示或隐藏 API 密钥",
  });
  secretRow.append(apiKey, toggle);
  replaceChildren(window.document.getElementById("zmm-summary-api-key-mount"), secretRow);

  const testButton = createHtml(window, "button", {
    id: "zmm-summary-test",
    className: "zmm-settings-btn",
    text: "测试",
    type: "button",
  });
  const status = createHtml(window, "span", {
    id: "zmm-summary-test-status",
    className: "zmm-settings-status",
  });
  replaceChildren(
    window.document.getElementById("zmm-summary-actions-mount"),
    testButton,
    status,
  );

  mountCheckbox(
    window,
    "zmm-summary-hybrid-mount",
    "zmm-summary-hybrid-enabled",
    "启用 Hybrid 总结增强",
    summary.hybridEnabled,
  );
  mountCheckbox(
    window,
    "zmm-summary-fallback-mount",
    "zmm-summary-fallback-enabled",
    "失败时回退到规则版",
    summary.fallbackToRule,
  );
}

function setSummaryStatus(
  window: Window,
  text: string,
  tone: "idle" | "success" | "error" | "pending",
) {
  const status = getSummaryStatus(window);
  if (!status) return;
  const color =
    tone === "success"
      ? "#16a34a"
      : tone === "error"
        ? "#dc2626"
        : "#6b7280";
  status.textContent = text;
  status.setAttribute("style", `color:${color};`);
}

function switchTab(window: Window, tab: "summary-endpoint" | "mineru") {
  const doc = window.document;
  for (const button of doc.querySelectorAll(TAB_BUTTON_SELECTOR)) {
    const active = button.getAttribute("data-tab") === tab;
    button.classList.toggle("is-active", active);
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
  const apiUrl = doc.getElementById("zmm-summary-api-url") as HTMLInputElement | null;
  const apiKey = doc.getElementById("zmm-summary-api-key") as HTMLInputElement | null;
  const model = doc.getElementById("zmm-summary-model") as HTMLInputElement | null;
  const toggleKey = doc.getElementById("zmm-summary-toggle-key");
  const testButton = doc.getElementById("zmm-summary-test");
  const hybrid = doc.getElementById(
    "zmm-summary-hybrid-enabled",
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
  hybrid?.addEventListener("change", () => {
    setSummaryBooleanPref("summaryHybridEnabled", hybrid.checked);
  });
  fallback?.addEventListener("change", () => {
    setSummaryBooleanPref("summaryFallbackToRule", fallback.checked);
  });
  temperature?.addEventListener("change", () => {
    setSummaryStringPref("summaryTemperature", temperature.value.trim());
  });
  maxOutputTokens?.addEventListener("change", () => {
    setSummaryStringPref("summaryMaxOutputTokens", maxOutputTokens.value.trim());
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

  toggleKey?.addEventListener("click", () => {
    if (!apiKey) return;
    apiKey.type = apiKey.type === "password" ? "text" : "password";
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
  const enabled = doc.getElementById("zmm-mineru-enabled") as HTMLInputElement | null;
  const apiKey = doc.getElementById("zmm-mineru-api-key") as HTMLInputElement | null;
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

export function renderSettingsRootHTML(summary: ReturnType<typeof getSummaryPrefs>) {
  return `
    <html:div xmlns:html="${HTML_NS}" class="zmm-settings-root">
      ${renderSettingsStyles()}
      <html:h2 class="zmm-settings-head">ZoteroMindMap</html:h2>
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

  const mineruMount = window.document.getElementById("zmm-mineru-settings-mount");
  if (mineruMount) {
    mineruMount.innerHTML = renderMinerUSettingsPanel();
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
