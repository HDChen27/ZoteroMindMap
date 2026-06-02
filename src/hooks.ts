import { registerMindMapContextMenu } from "./modules/ui/context-menu";
import { registerMindMapItemPaneSection } from "./modules/ui/item-pane";
import { getMinerUAPIKey } from "./modules/prefs";
import { initMinerUManageFiles } from "./modules/ui/mineru-manage-files";
import { initLocale } from "./utils/locale";

let initialized = false;
const registrations = {
  locale: false,
  preferences: false,
  itemPane: false,
  contextMenu: false,
};

function setStartupMarker(name: string, value: string) {
  try {
    Zotero.Prefs.set(
      `${addon.data.config.prefsPrefix}.debug.${name}`,
      value,
      true,
    );
  } catch (error) {
    ztoolkit.log(`ZoteroMindMap failed to set debug marker ${name}`, error);
  }
}

function logRegistrationError(name: string, error: unknown) {
  setStartupMarker(`${name}.error`, String(error));
  ztoolkit.log(`ZoteroMindMap failed to register ${name}`, error);
}

function registerPreferencesPane() {
  Zotero.PreferencePanes.register({
    pluginID: addon.data.config.addonID,
    src: `${rootURI}content/preferences.xhtml`,
    label: "ZoteroMindMap",
    image: `chrome://${addon.data.config.addonRef}/content/icons/favicon.png`,
  });
}

function ensureLocale() {
  if (registrations.locale) return;

  initLocale();
  registrations.locale = true;
  setStartupMarker("locale", new Date().toISOString());
}

function ensureUIRegistered() {
  ensureLocale();

  if (!registrations.preferences) {
    try {
      registerPreferencesPane();
      registrations.preferences = true;
      setStartupMarker("preferences", new Date().toISOString());
    } catch (error) {
      logRegistrationError("preferences pane", error);
    }
  }

  if (!registrations.itemPane) {
    try {
      registerMindMapItemPaneSection();
      registrations.itemPane = true;
      setStartupMarker("itemPane", new Date().toISOString());
    } catch (error) {
      logRegistrationError("item pane", error);
    }
  }

  if (!registrations.contextMenu) {
    try {
      registerMindMapContextMenu();
      registrations.contextMenu = true;
      setStartupMarker("contextMenu", new Date().toISOString());
    } catch (error) {
      logRegistrationError("context menu", error);
    }
  }
}

async function onStartup() {
  setStartupMarker("onStartup.begin", new Date().toISOString());
  await Zotero.initializationPromise;
  await Zotero.unlockPromise;

  ensureUIRegistered();

  initialized = true;
  addon.data.initialized = true;
  setStartupMarker("onStartup.finish", new Date().toISOString());
}

async function onMainWindowLoad(_win: Window): Promise<void> {
  setStartupMarker("mainWindowLoad", new Date().toISOString());
  ensureUIRegistered();
}

async function onMainWindowUnload(_win: Window): Promise<void> {
  return;
}

function onShutdown(): void {
  addon.data.alive = false;
  initialized = false;
  registrations.locale = false;
  registrations.preferences = false;
  registrations.itemPane = false;
  registrations.contextMenu = false;
  // @ts-expect-error Plugin instance is attached dynamically
  delete Zotero[addon.data.config.addonInstance];
}

async function onNotify(
  _event: string,
  _type: string,
  _ids: Array<string | number>,
  _extraData: { [key: string]: any },
) {
  return;
}

async function onPrefsEvent(_type: string, _data: { [key: string]: any }) {
  if (_type === "load") {
    const win = _data.window as Window | undefined;
    if (win) {
      void initMinerUManageFiles(win);
    }
    return;
  }

  if (_type !== "test-connection") {
    return;
  }

  const win = _data.window as Window | undefined;
  const setConnectionStatus = (
    text: string,
    color: string,
  ) => {
    if (!win) return;
    const status = win.document.getElementById("zmm-mineru-test-status");
    if (!status) return;
    status.textContent = text;
    status.setAttribute("style", `color:${color};`);
  };

  const apiKey = getMinerUAPIKey().trim();
  if (!apiKey) {
    setConnectionStatus("请先填写 API 密钥", "#dc2626");
    return;
  }

  setConnectionStatus("正在测试...", "#6b7280");

  try {
    const response = await fetch("https://mineru.net/api/v1/agent/parse/file", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        file_name: "connection-test.pdf",
        enable_table: false,
        enable_formula: false,
        is_ocr: false,
        language: "ch",
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = (await response.json()) as unknown as {
      code: number;
      msg?: string;
    };
    if (payload.code !== 0) {
      throw new Error(payload.msg || "MinerU returned an error");
    }

    setConnectionStatus("✓ 连接成功", "#16a34a");
  } catch (error) {
    setConnectionStatus(
      error instanceof Error
        ? `连接失败：${error.message}`
        : "连接失败",
      "#dc2626",
    );
  }

  return;
}

function onShortcuts(_type: string) {
  return;
}

function onDialogEvents(_type: string) {
  return;
}

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  onNotify,
  onPrefsEvent,
  onShortcuts,
  onDialogEvents,
};
