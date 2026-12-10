/**
 * Home's two pieces that move on their own (the fan and the background candles) never move at the same time. The
 * fan's store reports whether one of its views is on screen; the candles hold still while it is.
 */

let fanOnScreen = false;
const listeners = new Set<() => void>();

export function setFanOnScreen(on: boolean) {
  if (on === fanOnScreen) return;
  fanOnScreen = on;
  listeners.forEach((fn) => fn());
}

export function isFanOnScreen() {
  return fanOnScreen;
}

export function onFanOnScreen(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
