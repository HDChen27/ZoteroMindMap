import { registerMindMapContextMenu } from "./modules/ui/context-menu";
import { registerMindMapItemPaneSection } from "./modules/ui/item-pane";
import { getMinerUAPIKey } from "./modules/prefs";
import {
  clearAllMindMapCache,
  repairAllMindMapCache,
  syncAllMindMapCache,
} from "./modules/mineru/cache-admin";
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
    return;
  }

  if (_type === "cache-sync") {
    try {
      const result = await syncAllMindMapCache();
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "success",
          text:
            result.total === 0
              ? "没有找到可同步的缓存文件"
              : `缓存同步完成：${result.synced}/${result.total}`,
        })
        .show();
    } catch (error) {
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "error",
          text:
            error instanceof Error
              ? `缓存同步失败：${error.message}`
              : "缓存同步失败",
        })
        .show();
    }
    return;
  }

  if (_type === "cache-repair") {
    try {
      const result = await repairAllMindMapCache();
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "success",
          text:
            result.total === 0
              ? "没有找到需要修复的缓存文件"
              : `缓存修复完成：修复 ${result.repaired}，删除 ${result.removed}`,
        })
        .show();
    } catch (error) {
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "error",
          text:
            error instanceof Error
              ? `缓存修复失败：${error.message}`
              : "缓存修复失败",
        })
        .show();
    }
    return;
  }

  if (_type === "cache-clear") {
    try {
      const result = await clearAllMindMapCache();
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "success",
          text:
            result.total === 0
              ? "没有找到可删除的缓存文件"
              : `已删除 ${result.removed} 个缓存文件`,
        })
        .show();
    } catch (error) {
      new ztoolkit.ProgressWindow("ZoteroMindMap")
        .createLine({
          type: "error",
          text:
            error instanceof Error
              ? `删除缓存失败：${error.message}`
              : "删除缓存失败",
        })
        .show();
    }
    return;
  }

  if (_type !== "test-connection") {
    return;
  }

  const apiKey = getMinerUAPIKey().trim();
  if (!apiKey) {
    new ztoolkit.ProgressWindow("ZoteroMindMap")
      .createLine({
        type: "error",
        text: "请先填写 MinerU API 密钥",
      })
      .show();
    return;
  }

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
        language: "en",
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

    new ztoolkit.ProgressWindow("ZoteroMindMap")
      .createLine({
        type: "success",
        text: "MinerU 连接成功",
      })
      .show();
  } catch (error) {
    new ztoolkit.ProgressWindow("ZoteroMindMap")
      .createLine({
        type: "error",
        text:
          error instanceof Error
            ? `MinerU 连接失败：${error.message}`
            : "MinerU 连接失败",
      })
      .show();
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
