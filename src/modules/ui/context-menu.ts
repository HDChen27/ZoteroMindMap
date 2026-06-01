import { openMindMapForItem } from "./commands";

async function openSelectedItemMindMap(items?: Zotero.Item[]) {
  const item =
    items?.[0] || Zotero.getActiveZoteroPane()?.getSelectedItems?.()[0];
  if (item) {
    await openMindMapForItem(item.id);
  }
}

export function registerMindMapContextMenu() {
  if (typeof ztoolkit === "undefined" || !ztoolkit.Menu?.register) return;

  ztoolkit.Menu.register("item", {
    tag: "menuitem",
    id: "zoteromindmap-open",
    label: "Open Mind Map",
    commandListener: openSelectedItemMindMap,
    icon: `chrome://${addon.data.config.addonRef}/content/icons/favicon@0.5x.png`,
  });

  ztoolkit.Menu.register("menuTools", {
    tag: "menuitem",
    id: "zoteromindmap-tools-open",
    label: "Open Mind Map",
    commandListener: openSelectedItemMindMap,
    icon: `chrome://${addon.data.config.addonRef}/content/icons/favicon@0.5x.png`,
  });
}
