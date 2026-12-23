// Shared by the scripts of the home page: small curves, and the pause choice of the reader.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `a`, 1 after `b`, and a soft way between them. */
export const seg = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const KEY = 'hyperai-paused';
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
try {
  paused = localStorage.getItem(KEY) === '1';
} catch {
  // Storage can be blocked; the choice then lasts for this page only.
}
const listeners: ((paused: boolean) => void)[] = [];
export const isPaused = () => paused;
/** Runs now and after every change. */
export function onPause(fn: (paused: boolean) => void) {
  listeners.push(fn);
  fn(paused);
}
export function setPaused(next: boolean) {
  paused = next;
  try {
    localStorage.setItem(KEY, next ? '1' : '0');
  } catch {
    // As above.
  }
  for (const fn of listeners) fn(paused);
}
