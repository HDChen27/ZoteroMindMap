import { openMindMapForItem } from "./commands";

const TOOLBAR_ID = "zotero-items-toolbar";
const BUTTON_ID = "zoteromindmap-tb-open";
const STYLE_ID = "zoteromindmap-toolbar-button-style";
const ICON_URI =
  "chrome://zoteromindmap/content/icons/favicon@0.5x.png";

function getSelectedItem(win: Window) {
  return (
    win.ZoteroPane?.getSelectedItems?.()?.[0] ||
    Zotero.getActiveZoteroPane()?.getSelectedItems?.()?.[0]
  );
}

async function openSelectedItemMindMap(win: Window) {
  const item = getSelectedItem(win);
  if (item) {
    await openMindMapForItem(item.id);
  }
}

function buildToolbarButton(doc: Document, win: Window) {
  const button = doc.createXULElement("toolbarbutton");
  button.id = BUTTON_ID;
  button.className = "zotero-tb-button";
  button.setAttribute("tabindex", "-1");
  button.setAttribute("tooltiptext", "Open Mind Map");
  button.setAttribute("aria-label", "Open Mind Map");
  button.setAttribute("image", ICON_URI);
  button.addEventListener("command", () => {
    void openSelectedItemMindMap(win);
  });
  return button;
}

function ensureToolbarButtonStyles(doc: Document) {
  if (doc.getElementById(STYLE_ID)) {
    return;
  }

  const style = doc.createElement("link");
  style.id = STYLE_ID;
  style.setAttribute("rel", "stylesheet");
  style.setAttribute("type", "text/css");
  style.setAttribute(
    "href",
    "chrome://zoteromindmap/content/zoteroPane.css",
  );
  doc.documentElement?.appendChild(style);
}

export function mountMindMapToolbarButton(win: Window) {
  const doc = win.document;
  ensureToolbarButtonStyles(doc);
  if (doc.getElementById(BUTTON_ID)) {
    return;
  }

  const toolbar = doc.getElementById(TOOLBAR_ID);
  if (!toolbar) {
    return;
  }

  const spacer = toolbar.querySelector('spacer[flex="1"]');
  const button = buildToolbarButton(doc, win);
  toolbar.insertBefore(button, spacer);
}

export function unmountMindMapToolbarButton(win: Window) {
  win.document.getElementById(BUTTON_ID)?.remove();
}
