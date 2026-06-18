/**
 * Most of this code is from Zotero team's official Make It Red example[1]
 * or the Zotero 7 documentation[2].
 * [1] https://github.com/zotero/make-it-red
 * [2] https://www.zotero.org/support/dev/zotero_7_for_developers
 */

var chromeHandle;

function setBootstrapMarker(name, value) {
  try {
    Services.prefs.setStringPref(
      `extensions.zotero.__addonRef__.debug.${name}`,
      value,
    );
  } catch (e) {
    // Ignore debug marker failures during bootstrap.
  }
}

function install(data, reason) {}

async function startup({ id, version, resourceURI, rootURI }, reason) {
  setBootstrapMarker("bootstrap.begin", new Date().toISOString());
  try {
    setBootstrapMarker("bootstrap.rootURI", rootURI);
    var aomStartup = Components.classes[
      "@mozilla.org/addons/addon-manager-startup;1"
    ].getService(Components.interfaces.amIAddonManagerStartup);
    setBootstrapMarker("bootstrap.aomStartup", "ok");
    var manifestURI = Services.io.newURI(rootURI + "manifest.json");
    chromeHandle = aomStartup.registerChrome(manifestURI, [
      ["content", "__addonRef__", rootURI + "content/"],
    ]);
    setBootstrapMarker("bootstrap.chromeRegistered", "ok");

    /**
     * Global variables for plugin code.
     * The `_globalThis` is the global root variable of the plugin sandbox environment
     * and all child variables assigned to it is globally accessible.
     * See `src/index.ts` for details.
     */
    const mainWindow = Zotero.getMainWindow();
    const ctx = {
      rootURI,
      window: mainWindow,
      document: mainWindow?.document,
    };
    ctx._globalThis = ctx;

    setBootstrapMarker(
      "bootstrap.scriptURI",
      `${rootURI}/content/scripts/__addonRef__.js`,
    );
    Services.scriptloader.loadSubScript(
      `${rootURI}/content/scripts/__addonRef__.js`,
      ctx,
    );
    setBootstrapMarker("bootstrap.scriptLoaded", new Date().toISOString());
    await Zotero.__addonInstance__.hooks.onStartup();
    setBootstrapMarker("bootstrap.finish", new Date().toISOString());
  } catch (error) {
    setBootstrapMarker("bootstrap.error", error?.stack || String(error));
    throw error;
  }
}

async function onMainWindowLoad({ window }, reason) {
  await Zotero.__addonInstance__?.hooks.onMainWindowLoad(window);
}

async function onMainWindowUnload({ window }, reason) {
  await Zotero.__addonInstance__?.hooks.onMainWindowUnload(window);
}

async function shutdown({ id, version, resourceURI, rootURI }, reason) {
  if (reason === APP_SHUTDOWN) {
    return;
  }

  await Zotero.__addonInstance__?.hooks.onShutdown();

  if (chromeHandle) {
    chromeHandle.destruct();
    chromeHandle = null;
  }
}

async function uninstall(data, reason) {}
