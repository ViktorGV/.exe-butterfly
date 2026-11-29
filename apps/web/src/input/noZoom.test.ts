import { describe, expect, test } from 'bun:test';
import { DOUBLE_TAP_MS, preventZoom, type NoZoomTarget } from './noZoom.ts';

type Listener = (e: Event) => void;

function fakeTarget() {
  const listeners = new Map<string, Set<Listener>>();
  const target: NoZoomTarget = {
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
  };
  const fire = (type: string, extra: Record<string, unknown> = {}) => {
    let prevented = false;
    const e = { type, target: null, preventDefault: () => (prevented = true), ...extra } as unknown as Event;
    for (const fn of listeners.get(type) ?? []) fn(e);
    return prevented;
  };
  const count = () => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { target, fire, count };
}

const el = (matches: boolean) => ({ closest: () => (matches ? {} : null) });

describe('preventZoom', () => {
  test('blocks the second tap of a quick double tap, not a single tap', () => {
    let now = 0;
    const { target, fire } = fakeTarget();
    preventZoom(target, () => now);
    expect(fire('touchend', { target: el(false) })).toBe(false);
    now += DOUBLE_TAP_MS - 50;
    expect(fire('touchend', { target: el(false) })).toBe(true);
    now += DOUBLE_TAP_MS + 50;
    expect(fire('touchend', { target: el(false) })).toBe(false);
  });

  test('leaves quick taps on buttons and text fields alone', () => {
    let now = 0;
    const { target, fire } = fakeTarget();
    preventZoom(target, () => now);
    fire('touchend', { target: el(false) });
    now += 100;
    expect(fire('touchend', { target: el(true) })).toBe(false);
  });

  test('blocks pinch: two-finger moves and Safari gesture events', () => {
    const { target, fire } = fakeTarget();
    preventZoom(target, () => 0);
    expect(fire('touchmove', { touches: { length: 1 } })).toBe(false);
    expect(fire('touchmove', { touches: { length: 2 } })).toBe(true);
    expect(fire('gesturestart')).toBe(true);
    expect(fire('dblclick')).toBe(true);
  });

  test('the returned function removes every listener', () => {
    const { target, count } = fakeTarget();
    const off = preventZoom(target, () => 0);
    expect(count()).toBeGreaterThan(0);
    off();
    expect(count()).toBe(0);
  });
});
