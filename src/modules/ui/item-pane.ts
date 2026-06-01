import { openMindMapForItem, regenerateMindMapForItem } from "./commands";
import { getLocaleID } from "../../utils/locale";

function renderActionButton(
  doc: Document,
  label: string,
  onClick: () => void | Promise<void>,
) {
  const button = doc.createElement("button");
  button.textContent = label;
  button.style.marginRight = "8px";
  button.addEventListener("click", () => {
    void onClick();
  });
  return button;
}

export function registerMindMapItemPaneSection() {
  const icon = `chrome://${addon.data.config.addonRef}/content/icons/favicon@0.5x.png`;
  Zotero.ItemPaneManager.registerSection({
    paneID: "zoteromindmap",
    pluginID: addon.data.config.addonID,
    header: {
      l10nID: getLocaleID("item-section-mindmap-head-text"),
      icon,
    },
    sidenav: {
      l10nID: getLocaleID("item-section-mindmap-sidenav-tooltip"),
      icon,
    },
    onRender: ({ body, item }) => {
      if (!item) return;
      const doc = body.ownerDocument;
      if (!doc) return;

      body.replaceChildren();
      const wrapper = doc.createElement("div");
      wrapper.style.display = "flex";
      wrapper.style.flexDirection = "column";
      wrapper.style.gap = "8px";

      const status = doc.createElement("div");
      status.textContent = "从当前文献打开或重新生成思维导图。";
      wrapper.appendChild(status);

      const buttons = doc.createElement("div");
      buttons.appendChild(
        renderActionButton(doc, "打开思维导图", () =>
          openMindMapForItem(item.id),
        ),
      );
      buttons.appendChild(
        renderActionButton(doc, "重新生成", () =>
          regenerateMindMapForItem(item.id),
        ),
      );
      wrapper.appendChild(buttons);

      body.appendChild(wrapper);
    },
  });
}
