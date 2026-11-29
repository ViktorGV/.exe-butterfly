// Blocks browser zoom on phones. iOS Safari ignores `user-scalable=no` in the viewport tag and can still zoom on a
// quick double tap (e.g. tapping Jump twice) or a pinch, so the page cancels those gestures itself.
// Text fields and buttons are left alone: a double tap still selects a word in the name box, and a quick second tap
// on a menu button (say Pause right after Jump) still clicks. Their `touch-action: manipulation` stops zoom there.

/** Two taps closer together than this count as a double tap. */
export const DOUBLE_TAP_MS = 350;

export interface NoZoomTarget {
  addEventListener(type: string, listener: (e: Event) => void, options?: AddEventListenerOptions): void;
  removeEventListener(type: string, listener: (e: Event) => void, options?: EventListenerOptions): void;
}

const KEEP = 'input, textarea, select, button, a, label';

function keepsTaps(target: EventTarget | null): boolean {
  const el = target as { closest?: (selector: string) => unknown } | null;
  return typeof el?.closest === 'function' && el.closest(KEEP) != null;
}

/** Installs the guards on `target` (normally `document`). Returns a function that removes them. */
export function preventZoom(target: NoZoomTarget, now: () => number = () => performance.now()): () => void {
  let lastTouchEnd = -Infinity;
  const onTouchEnd = (e: Event) => {
    const t = now();
    if (t - lastTouchEnd < DOUBLE_TAP_MS && !keepsTaps(e.target)) e.preventDefault();
    lastTouchEnd = t;
  };
  const onMultiTouch = (e: Event) => {
    if (((e as TouchEvent).touches?.length ?? 0) > 1) e.preventDefault();
  };
  const block = (e: Event) => e.preventDefault();
  const opts: AddEventListenerOptions = { passive: false };
  target.addEventListener('touchend', onTouchEnd, opts);
  target.addEventListener('touchmove', onMultiTouch, opts);
  // Safari's pinch gesture events, and the dblclick that a double tap turns into.
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) target.addEventListener(type, block, opts);
  return () => {
    target.removeEventListener('touchend', onTouchEnd);
    target.removeEventListener('touchmove', onMultiTouch);
    for (const type of ['gesturestart', 'gesturechange', 'dblclick']) target.removeEventListener(type, block);
  };
}
