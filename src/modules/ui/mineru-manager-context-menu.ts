const HTML_NS = "http://www.w3.org/1999/xhtml";

export interface ManagerContextAction {
  label: string;
  onSelect: () => void;
}

export interface ManagerContextMenuController {
  hide: () => void;
  show: (x: number, y: number, actions: ManagerContextAction[]) => void;
}

export interface ManagerContextTarget {
  itemID: number;
  attachmentItemID?: number;
}

function createNode<K extends keyof HTMLElementTagNameMap>(
  window: Window,
  tag: K,
  className?: string,
) {
  const node = window.document.createElementNS(
    HTML_NS,
    tag,
  ) as HTMLElementTagNameMap[K];
  if (className) node.className = className;
  return node;
}

export function getManagerContextTarget(
  window: Window,
  event: MouseEvent,
): ManagerContextTarget | null {
  const rawTarget = event.target;
  if (!rawTarget || !(rawTarget instanceof window.Element)) {
    return null;
  }
  const context = (rawTarget as HTMLElement).closest(
    "[data-parse-context]",
  ) as HTMLElement | null;
  if (!context) {
    return null;
  }
  const itemID = Number(context.dataset.itemId);
  if (!Number.isFinite(itemID)) {
    return null;
  }
  const attachmentValue = context.dataset.attachmentItemId;
  const attachmentItemID =
    attachmentValue != null && attachmentValue !== ""
      ? Number(attachmentValue)
      : undefined;
  return {
    itemID,
    attachmentItemID:
      attachmentItemID != null && Number.isFinite(attachmentItemID)
        ? attachmentItemID
        : undefined,
  };
}

export function createManagerContextMenu(
  window: Window,
): ManagerContextMenuController {
  const doc = window.document;
  const menu = createNode(window, "div", "zmm-mgr-menu");
  menu.hidden = true;
  const root = doc.documentElement ?? doc.body;
  if (!root) {
    throw new Error("Preferences document root is unavailable");
  }
  root.appendChild(menu);

  const hide = () => {
    menu.hidden = true;
    while (menu.firstChild) menu.removeChild(menu.firstChild);
  };

  const closeOnEvent = () => hide();
  doc.addEventListener("click", closeOnEvent, true);
  doc.addEventListener("scroll", closeOnEvent, true);
  window.addEventListener("blur", closeOnEvent);
  window.addEventListener("resize", closeOnEvent);

  const show = (x: number, y: number, actions: ManagerContextAction[]) => {
    hide();
    if (!actions.length) return;

    for (const action of actions) {
      const button = createNode(window, "button", "zmm-mgr-menu-item");
      button.type = "button";
      button.textContent = action.label;
      button.addEventListener("click", () => {
        hide();
        action.onSelect();
      });
      menu.appendChild(button);
    }

    menu.hidden = false;
    const maxLeft = Math.max(8, window.innerWidth - 220);
    const maxTop = Math.max(
      8,
      window.innerHeight - Math.max(44, actions.length * 36),
    );
    menu.style.left = `${Math.min(x, maxLeft)}px`;
    menu.style.top = `${Math.min(y, maxTop)}px`;
  };

  return {
    hide,
    show,
  };
}
