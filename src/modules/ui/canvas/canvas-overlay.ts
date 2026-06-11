export const FLOATING_TOOLBAR_TOP = 24;
export const SIDE_PANEL_TOP = 104;
export const LEFT_DRAWER_WIDTH = 320;
export const RIGHT_DETAIL_WIDTH = 390;
export const OVERLAY_SIDE_MARGIN = 24;
export const COLLAPSED_DRAWER_WIDTH = 54;
export const CANVAS_TOP_PADDING = 132;
export const CANVAS_BOTTOM_PADDING = 88;

export function getCanvasFrameBounds(options: {
  stageWidth: number;
  stageHeight: number;
  paperDrawerOpen: boolean;
  nodeDetailOpen: boolean;
}) {
  const leftInset = options.paperDrawerOpen
    ? OVERLAY_SIDE_MARGIN * 2 + LEFT_DRAWER_WIDTH
    : OVERLAY_SIDE_MARGIN * 2 + COLLAPSED_DRAWER_WIDTH;
  const rightInset = options.nodeDetailOpen
    ? OVERLAY_SIDE_MARGIN * 2 + RIGHT_DETAIL_WIDTH
    : OVERLAY_SIDE_MARGIN;

  return {
    x: leftInset,
    y: CANVAS_TOP_PADDING,
    width: Math.max(280, options.stageWidth - leftInset - rightInset),
    height: Math.max(
      240,
      options.stageHeight - CANVAS_TOP_PADDING - CANVAS_BOTTOM_PADDING,
    ),
  };
}
