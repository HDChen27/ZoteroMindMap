export interface ScrollPosition {
  top: number;
  left: number;
}

export function captureScrollPositions(root: HTMLElement): Record<string, ScrollPosition> {
  const positions: Record<string, ScrollPosition> = {};
  const elements = root.querySelectorAll<HTMLElement>("[data-scroll-id]");

  for (const element of elements) {
    const key = element.dataset.scrollId;
    if (!key) {
      continue;
    }

    positions[key] = {
      top: element.scrollTop,
      left: element.scrollLeft,
    };
  }

  return positions;
}

export function restoreScrollPositions(
  root: HTMLElement,
  positions: Record<string, ScrollPosition>,
) {
  const elements = root.querySelectorAll<HTMLElement>("[data-scroll-id]");

  for (const element of elements) {
    const key = element.dataset.scrollId;
    if (!key) {
      continue;
    }

    const position = positions[key];
    if (!position) {
      continue;
    }

    element.scrollTop = position.top;
    element.scrollLeft = position.left;
  }
}
