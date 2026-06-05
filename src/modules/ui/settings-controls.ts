import { getMinerUAPIKey, getSummaryPrefs, isMinerUEnabled } from "../prefs";

const HTML_NS = "http://www.w3.org/1999/xhtml";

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
    placeholder?: string;
    readOnly?: boolean;
  } = {},
) {
  const node = window.document.createElementNS(
    HTML_NS,
    tag,
  ) as HTMLElementTagNameMap[K];
  if (options.id) node.id = options.id;
  if (options.className) node.className = options.className;
  if (options.text != null) node.textContent = options.text;
  if (options.type) node.setAttribute("type", options.type);
  if (options.placeholder)
    node.setAttribute("placeholder", options.placeholder);
  if (options.readOnly) node.setAttribute("readonly", "readonly");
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

function mountInput(
  window: Window,
  mountID: string,
  id: string,
  value: string,
  type = "text",
) {
  const input = createHtml(window, "input", {
    id,
    className: "zmm-settings-input",
    type,
    value,
  });
  replaceChildren(window.document.getElementById(mountID), input);
}

function mountButton(
  window: Window,
  mountID: string,
  id: string,
  text: string,
  className: string,
) {
  const button = createHtml(window, "button", {
    id,
    className,
    text,
    type: "button",
  });
  replaceChildren(window.document.getElementById(mountID), button);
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

export function mountSummaryControls(
  window: Window,
  summary: ReturnType<typeof getSummaryPrefs>,
) {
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
  replaceChildren(
    window.document.getElementById("zmm-settings-tabs-mount"),
    apiTab,
    mineruTab,
  );

  mountInput(
    window,
    "zmm-summary-api-url-mount",
    "zmm-summary-api-url",
    summary.apiUrl,
  );
  mountInput(
    window,
    "zmm-summary-api-key-mount",
    "zmm-summary-api-key",
    summary.apiKey,
    "password",
  );
  mountInput(
    window,
    "zmm-summary-model-mount",
    "zmm-summary-model",
    summary.model,
  );
  mountButton(
    window,
    "zmm-summary-test-button-mount",
    "zmm-summary-test",
    "测试",
    "zmm-settings-btn",
  );

  const status = createHtml(window, "span", {
    id: "zmm-summary-test-status",
    className: "zmm-settings-status",
  });
  replaceChildren(
    window.document.getElementById("zmm-summary-test-status-mount"),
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
}

export function mountMinerUControls(window: Window) {
  mountCheckbox(
    window,
    "zmm-mineru-enabled-mount",
    "zmm-mineru-enabled",
    "启用 MinerU 解析",
    isMinerUEnabled(),
  );
  mountInput(
    window,
    "zmm-mineru-api-key-mount",
    "zmm-mineru-api-key",
    getMinerUAPIKey(),
    "password",
  );
  mountButton(
    window,
    "zmm-mineru-test-button-mount",
    "zmm-mineru-test-connection",
    "测试连接",
    "zmm-pref-btn",
  );

  const status = createHtml(window, "span", {
    id: "zmm-mineru-test-status",
    className: "zmm-pref-conn-status",
  });
  replaceChildren(
    window.document.getElementById("zmm-mineru-test-status-mount"),
    status,
  );

  mountButton(
    window,
    "zmm-mineru-mgr-start-mount",
    "zmm-mineru-mgr-start",
    "全部开始",
    "zmm-pref-btn",
  );
  mountButton(
    window,
    "zmm-mineru-mgr-repair-mount",
    "zmm-mineru-mgr-repair",
    "修复缓存",
    "zmm-pref-btn secondary",
  );
  mountButton(
    window,
    "zmm-mineru-mgr-clear-mount",
    "zmm-mineru-mgr-clear",
    "删除所有缓存",
    "zmm-pref-btn danger",
  );
  mountButton(
    window,
    "zmm-mineru-mgr-copy-log-mount",
    "zmm-mineru-mgr-copy-log",
    "复制调试日志",
    "zmm-pref-btn secondary",
  );
  mountButton(
    window,
    "zmm-mineru-mgr-clear-log-mount",
    "zmm-mineru-mgr-clear-log",
    "清空日志",
    "zmm-pref-btn secondary",
  );

  const tagSearch = createHtml(window, "input", {
    id: "zmm-mineru-mgr-tag-query",
    className: "zmm-mgr-tag-search",
    type: "text",
    placeholder: "筛选标签",
  });
  replaceChildren(
    window.document.getElementById("zmm-mineru-mgr-tag-query-mount"),
    tagSearch,
  );

  const debugLog = createHtml(window, "textarea", {
    id: "zmm-mineru-mgr-debug-log",
    className: "zmm-debug-log",
    placeholder: "解析时会在这里输出 MinerU 调试日志。",
    readOnly: true,
  });
  replaceChildren(
    window.document.getElementById("zmm-mineru-mgr-debug-log-mount"),
    debugLog,
  );
}
