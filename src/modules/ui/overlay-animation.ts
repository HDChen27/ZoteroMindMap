export const OVERLAY_ANIMATION_MS = 220;

export interface PanelOpenTransition {
  fromOpen: boolean;
  toOpen: boolean;
  startedAtMs: number;
}

export interface TimedNumberTransition {
  fromValue: number;
  toValue: number;
  startedAtMs: number;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

function getTransitionProgress(startedAtMs: number, nowMs: number) {
  return easeOutCubic(
    clamp01((nowMs - startedAtMs) / OVERLAY_ANIMATION_MS),
  );
}

export function isTimedAnimationActive(options: {
  nowMs: number;
  startedAtMs: number;
}) {
  return options.nowMs - options.startedAtMs < OVERLAY_ANIMATION_MS;
}

export function buildHorizontalPanelMotionStyle(options: {
  side: "left" | "right";
  hiddenOffsetPx: number;
  nowMs: number;
  transition: PanelOpenTransition;
}) {
  const progress = getTransitionProgress(
    options.transition.startedAtMs,
    options.nowMs,
  );
  const visibility = options.transition.fromOpen
    ? 1 - progress
    : progress;
  const direction = options.side === "left" ? -1 : 1;
  const translateX = Math.round(
    direction * options.hiddenOffsetPx * (1 - visibility),
  );

  return [
    `opacity:${Number(visibility.toFixed(3))}`,
    `transform:translateX(${translateX}px)`,
    "pointer-events:none",
  ].join(";");
}

export function getAnimatedNumberValue(options: {
  fallbackValue: number;
  nowMs: number;
  transition: TimedNumberTransition | null;
}) {
  if (!options.transition) {
    return options.fallbackValue;
  }

  const progress = getTransitionProgress(
    options.transition.startedAtMs,
    options.nowMs,
  );
  return Math.round(
    options.transition.fromValue +
      (options.transition.toValue - options.transition.fromValue) * progress,
  );
}
