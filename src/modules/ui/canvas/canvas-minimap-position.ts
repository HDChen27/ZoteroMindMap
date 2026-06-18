import {
  LEFT_DRAWER_WIDTH,
  OVERLAY_SIDE_MARGIN,
  SIDE_PANEL_TOP,
} from "./canvas-overlay";

const MINIMAP_HEIGHT = 135;
const MINIMAP_BOTTOM = 76;
const MINIMAP_VERTICAL_CLEARANCE = 16;

export const MINIMAP_DEFAULT_LEFT = 32;
export const MINIMAP_DRAWER_AVOID_LEFT =
  LEFT_DRAWER_WIDTH + OVERLAY_SIDE_MARGIN * 2 + 12;

export function getMinimapLeft(options: {
  paperDrawerOpen: boolean;
  stageHeight: number;
  drawerTop: number;
  drawerHeight: number;
}) {
  if (!options.paperDrawerOpen) {
    return MINIMAP_DEFAULT_LEFT;
  }

  const minimapTop = options.stageHeight - MINIMAP_BOTTOM - MINIMAP_HEIGHT;
  const drawerBottom = options.drawerTop + options.drawerHeight;

  return drawerBottom + MINIMAP_VERTICAL_CLEARANCE > minimapTop
    ? MINIMAP_DRAWER_AVOID_LEFT
    : MINIMAP_DEFAULT_LEFT;
}

function getElementHeight(
  element:
    | (HTMLElement & {
        getBoundingClientRect?: () => { height?: number };
      })
    | null,
) {
  if (!element) {
    return 0;
  }

  const rectHeight = element.getBoundingClientRect?.().height;
  if (typeof rectHeight === "number" && rectHeight > 0) {
    return rectHeight;
  }

  return element.offsetHeight || element.clientHeight || 0;
}

function getElementTop(
  element:
    | (HTMLElement & {
        getBoundingClientRect?: () => { top?: number };
      })
    | null,
  relativeTo:
    | (HTMLElement & {
        getBoundingClientRect?: () => { top?: number };
      })
    | null,
) {
  const elementRect = element?.getBoundingClientRect?.();
  const relativeRect = relativeTo?.getBoundingClientRect?.();
  if (
    typeof elementRect?.top === "number" &&
    typeof relativeRect?.top === "number"
  ) {
    return elementRect.top - relativeRect.top;
  }

  return element?.offsetTop || SIDE_PANEL_TOP;
}

export function syncMinimapLeft(root: HTMLElement | null) {
  const left = getMinimapLeftForRoot(
    root,
    Boolean(root?.querySelector('.zmm-left-paper-drawer[data-open="true"]')),
  );
  const minimap = root?.querySelector(".zmm-canvas-minimap") as
    | (HTMLElement & { style: CSSStyleDeclaration })
    | null;
  if (!minimap) {
    return;
  }
  minimap.style.left = `${left}px`;
}

export function getMinimapLeftForRoot(
  root: HTMLElement | null,
  paperDrawerOpen: boolean,
) {
  const minimap = root?.querySelector(".zmm-canvas-minimap") as
    | (HTMLElement & { style: CSSStyleDeclaration })
    | null;
  if (!minimap) {
    return MINIMAP_DEFAULT_LEFT;
  }

  const stage = root?.querySelector(".zmm-canvas-stage") as HTMLElement | null;
  const drawer = root?.querySelector(
    ".zmm-left-paper-drawer",
  ) as HTMLElement | null;

  return getMinimapLeft({
    paperDrawerOpen,
    stageHeight: stage?.clientHeight || getElementHeight(stage),
    drawerTop: getElementTop(drawer, stage),
    drawerHeight: getElementHeight(drawer),
  });
}
