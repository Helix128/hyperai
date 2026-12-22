/*
 * Motion shared by the home page, and the contract of its three scenes.
 *
 * A SCENE is one module (water.ts, fold.ts, streams.ts) whose default export is
 * a factory `(host) => Scene`. It owns the pixels of one canvas. The static HTML
 * is complete without it: a finished still picture stands where the canvas goes.
 *
 * HTML HOOKS. `host.root` is the element with `data-scene="<name>"` and
 * `host.canvas` is its `[data-canvas]`. A scene reads every word and size from
 * the HTML inside root (and the 251 lines from `[data-raw]`, one per line), so
 * the markup stays the only source of text. Labels that change sit in `data-`
 * attributes. The hooks of each scene are listed at the top of its component.
 *
 * LIFE CYCLE, driven by this file. The scene never calls requestAnimationFrame.
 *   init()    build programs and textures. Return false to keep the still picture.
 *             May be async. Not called with reduced motion or without WebGL2.
 *   (root gets `data-running`: the signal that the still picture steps aside.
 *             Key every running style on it: `[data-running] canvas { ... }`.)
 *   resize(s) the canvas' CSS size and pixel ratio. Set the backing store to
 *             width * dpr * quality. Called after init and whenever either changes.
 *   draw(dt)  one frame, `dt` in seconds. Return false when at rest; the loop
 *             then stops until host.wake() or the next resize.
 *   finish()  motion was paused: if an opening is playing, jump to its end.
 *             A draw(0) follows. Called also right after init when paused.
 *   lost()    the context is gone or the scene failed: undo every DOM change
 *             (inline styles, classes, text). `data-running` is already removed.
 *             init() runs again if the context comes back.
 *
 * PAUSE freezes scenes: no more frames. Input still has to work, so a scene
 * handles it, checks host.paused, jumps to the result and calls host.wake(),
 * which draws once with dt = 0. Only the most visible scene draws, and nothing
 * draws off screen or in a hidden tab. Scenes attach their own input and scroll
 * listeners and call host.wake() from them.
 *
 * FAILURE. Anything thrown by these methods, or a rejected init, removes
 * `data-running` and drops that scene only. Errors in a scene's own event
 * listeners are its own to catch.
 *
 * TESTS. A hook that draws a given moment must sit behind
 * `if (import.meta.env.PUBLIC_SCENE_TEST)`, so it does not ship.
 */

export interface SceneHost {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  readonly paused: boolean;
  wake(): void;
}

export interface Size {
  width: number;
  height: number;
  /** devicePixelRatio, at most 1.5. */
  dpr: number;
  /** 1, lowered in steps of 10% down to 0.5 when frames are slow. */
  quality: number;
}

export interface Scene {
  init(): boolean | Promise<boolean>;
  resize(size: Size): void;
  draw(dt: number): boolean;
  finish(): void;
  lost(): void;
}

export type SceneFactory = (host: SceneHost) => Scene;

// ---------- eases and springs ----------
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smoother = (x: number) => {
  x = clamp(x);
  return x * x * x * (x * (6 * x - 15) + 10);
};
/** Critically damped step response at `a` seconds: starts at rest, long soft tail. */
export const settle = (a: number, w: number) => (a <= 0 ? 0 : 1 - (1 + w * a) * Math.exp(-w * a));
/** One exact, frame-rate independent step of a critically damped spring. */
export function follow(s: { x: number; v: number }, target: number, w: number, dt: number) {
  const x = s.x - target;
  const e = Math.exp(-w * dt);
  const k = (s.v + w * x) * dt;
  s.v = (s.v - w * k) * e;
  s.x = target + (x + k) * e;
}

// ---------- pause ----------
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
  for (const m of mounts) {
    m.awake = true;
    if (m.live && paused) guard(m, () => m.scene.finish());
  }
  wake();
}

// ---------- the loop ----------
interface Mount {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  scene: Scene;
  visible: number;
  live: boolean;
  /** Has something to draw. */
  awake: boolean;
}

const mounts: Mount[] = [];
let frame = 0;
let last = 0;
let quality = 1;
let slow = 0;
let count = 0;

function fail(m: Mount, error?: unknown) {
  if (error !== undefined) console.error(error);
  m.live = false;
  m.root.removeAttribute('data-running');
  try {
    m.scene.lost();
  } catch (again) {
    console.error(again);
  }
}

function guard(m: Mount, fn: () => void) {
  try {
    fn();
  } catch (error) {
    fail(m, error);
  }
}

const owner = () =>
  mounts.reduce<Mount | null>((best, m) => (m.live && m.visible > (best?.visible ?? 0) ? m : best), null);

function resize(m: Mount) {
  const { clientWidth: width, clientHeight: height } = m.canvas;
  if (!m.live || !width || !height) return;
  guard(m, () => m.scene.resize({ width, height, dpr: Math.min(devicePixelRatio || 1, 1.5), quality }));
  m.awake = true;
}

function wake() {
  if (!frame && !document.hidden && owner()?.awake) frame = requestAnimationFrame(tick);
}

function tick(now: number) {
  frame = 0;
  const m = owner();
  if (!m || document.hidden) return void (last = 0);
  const elapsed = last ? now - last : 16;
  last = now;
  if (!paused && elapsed < 100) {
    slow += elapsed;
    if (++count === 30) {
      if (slow / count > 22 && quality > 0.5) {
        quality = Math.max(0.5, quality * 0.9);
        mounts.forEach(resize);
      }
      slow = count = 0;
    }
  }
  guard(m, () => (m.awake = m.scene.draw(paused ? 0 : Math.min(0.1, elapsed / 1000)) && !paused));
  if (!m.awake) last = 0;
  wake();
}

async function start(m: Mount) {
  if (m.live || reducedMotion.matches || !window.WebGL2RenderingContext) return;
  try {
    if (!(await m.scene.init())) return;
  } catch (error) {
    return fail(m, error);
  }
  m.live = true;
  m.root.setAttribute('data-running', '');
  if (paused) guard(m, () => m.scene.finish());
  resize(m);
  wake();
}

export function mount(root: HTMLElement, factory: SceneFactory) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]');
  if (!canvas) return;
  const m = { root, canvas, visible: 0, live: false, awake: false } as Mount;
  try {
    m.scene = factory({
      root,
      canvas,
      get paused() {
        return paused;
      },
      wake() {
        m.awake = true;
        wake();
      },
    });
  } catch (error) {
    return void console.error(error);
  }
  mounts.push(m);

  new IntersectionObserver(
    ([entry]) => {
      const was = owner();
      m.visible = entry.intersectionRect.height;
      const next = owner();
      if (next !== was && next) {
        next.awake = true;
        last = 0;
      }
      wake();
    },
    { threshold: Array.from({ length: 41 }, (_, i) => i / 40) },
  ).observe(root);
  new ResizeObserver(() => {
    resize(m);
    wake();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (m.live) fail(m);
  });
  canvas.addEventListener('webglcontextrestored', () => start(m));
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) start(m);
    else if (m.live) fail(m);
  });
  start(m);
}

document.addEventListener('visibilitychange', () => {
  last = 0;
  wake();
});
