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
 *             It CAN RUN AGAIN (context restored, reduced motion toggled), so
 *             add listeners in the factory, or remove them in lost().
 *   (root gets `data-running`: the signal that the still picture steps aside.
 *             Key every running style on it: `[data-running] canvas { ... }`.
 *             The canvas needs a CSS size in that state, or nothing is drawn.)
 *   resize(s) the canvas' CSS size and pixel ratio. Set the backing store to
 *             width * dpr * quality. Always comes before the first draw, and
 *             again when the size, devicePixelRatio or quality changes. A
 *             scene with text may go back to width * dpr while it is at rest.
 *   draw(dt)  one frame, `dt` in seconds. Return false when at rest; the loop
 *             then stops until host.wake() or the next resize. A wake() called
 *             during draw counts, whatever draw returns.
 *   finish()  motion was paused: if an opening is playing, jump to its end.
 *             Also called right after init when the page loads paused, so it
 *             can come before the first resize.
 *   lost()    the context is gone, motion was reduced or the scene failed: undo
 *             every DOM change (inline styles, classes, text). `data-running`
 *             is already removed. It can follow an init that did not finish
 *             or that threw, so it must cope with a half built scene. Do not
 *             call loseContext() here: the scene could not start again.
 *
 * WHO DRAWS. Only the most visible scene animates, one draw per frame on the
 * whole page, never off screen or in a hidden tab. A resize clears a canvas, so
 * every other visible scene then gets a single draw(0), one per frame; the same
 * after a pause.
 *
 * PAUSE freezes scenes: draw gets dt = 0 and its return value is ignored. Input
 * still has to work, so a scene handles it, checks host.paused, jumps to the
 * result and calls host.wake(), which draws once.
 *
 * FAILURE. Anything thrown by these methods, or a rejected init, removes
 * `data-running` and drops that scene only. Errors in a scene's own event
 * listeners are its own to catch.
 *
 * Shared WebGL and text texture helpers are in gl.ts.
 *
 * TESTS. scripts/browser-check.mjs builds with PUBLIC_SCENE_TEST=stub, which
 * swaps the three scenes for test-scene.ts, and with PUBLIC_SCENE_TEST=real for
 * the checks of the real scenes in scripts/scene-checks/<name>.mjs. A hook in a
 * real scene, `window.sceneTest.<name>`, must sit behind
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
    if (!m.live) continue;
    m.awake = m.dirty = true;
    if (paused) guard(m, () => m.scene.finish());
  }
  idle();
  wake();
}

// ---------- the loop ----------
interface Mount {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  scene: Scene;
  visible: number;
  starting: boolean;
  live: boolean;
  /** The canvas has a size and the scene knows it. */
  sized: boolean;
  /** Animating: wants the next frame while it owns the loop. */
  awake: boolean;
  /** Its canvas was cleared or is stale: one draw(0) even if it does not own the loop. */
  dirty: boolean;
  contextGone: boolean;
  /** Counts context losses, to tell whether one happened during an init. */
  losses: number;
}

const mounts: Mount[] = [];
let frame = 0;
let last = 0;
let quality = 1;
let slow = 0;
let count = 0;

/** The next frame interval is not a frame: after a pause, a rest or a hidden tab. */
function idle() {
  last = slow = count = 0;
}

function drop(m: Mount) {
  m.live = m.sized = m.awake = m.dirty = false;
  m.root.removeAttribute('data-running');
  try {
    m.scene.lost();
  } catch (error) {
    console.error(error);
  }
}

function fail(m: Mount, error: unknown) {
  console.error(error);
  drop(m);
}

function guard(m: Mount, fn: () => void) {
  try {
    fn();
  } catch (error) {
    fail(m, error);
  }
}

const drawable = (m: Mount) => m.live && m.sized && m.visible > 0;
const owner = () =>
  mounts.reduce<Mount | null>((best, m) => (drawable(m) && m.visible > (best?.visible ?? 0) ? m : best), null);
const stale = () => mounts.find((m) => m.dirty && drawable(m) && m !== owner());

function resize(m: Mount) {
  const { clientWidth: width, clientHeight: height } = m.canvas;
  if (!m.live) return;
  if (!width || !height) return void (m.sized = false);
  m.sized = true;
  guard(m, () => m.scene.resize({ width, height, dpr: Math.min(devicePixelRatio || 1, 1.5), quality }));
  if (m.live) m.awake = m.dirty = true;
}

function wake() {
  if (!frame && !document.hidden && (owner()?.awake || stale())) frame = requestAnimationFrame(tick);
}

/** One draw. A wake() from inside it keeps the scene awake, except while paused. */
function draw(m: Mount, dt: number) {
  m.awake = m.dirty = false;
  guard(m, () => {
    const more = m.scene.draw(dt);
    m.awake = m.live && !paused && (m.awake || more);
    m.dirty = false;
  });
}

function tick(now: number) {
  frame = 0;
  if (document.hidden) return idle();
  checkRatio();
  // A cleared canvas goes first and takes the frame, so one scene draws at a time.
  const other = stale();
  if (other) {
    draw(other, 0);
    return wake();
  }
  const m = owner();
  if (!m?.awake) return idle();
  const elapsed = last ? now - last : 16;
  // The first frame after a rest has no known length, so it is not counted.
  const known = last > 0;
  last = now;
  if (!paused && known) {
    // A single stall counts no more than 100 ms.
    slow += Math.min(elapsed, 100);
    if (++count === 30) {
      // ponytail: steps down only; a way back up would need a load estimate to not oscillate.
      if (slow / count > 22 && quality > 0.5) {
        quality = Math.max(0.5, quality * 0.9);
        mounts.forEach(resize);
      }
      slow = count = 0;
    }
  }
  if (m.live && m.sized) draw(m, paused ? 0 : Math.min(0.1, elapsed / 1000));
  // At rest the next interval is not a frame, but the frames counted so far were.
  if (!m.awake) last = 0;
  wake();
}

async function start(m: Mount) {
  if (m.live || m.starting || m.contextGone || reducedMotion.matches || !window.WebGL2RenderingContext) return;
  const losses = m.losses;
  let ok = false;
  m.starting = true;
  try {
    ok = await m.scene.init();
  } catch (error) {
    fail(m, error);
  }
  m.starting = false;
  // Things may have changed while an async init was pending.
  if (losses !== m.losses || (ok && reducedMotion.matches)) {
    drop(m);
    // A context that came back meanwhile gets a fresh init.
    return void start(m);
  }
  if (!ok) return;
  m.live = true;
  m.root.setAttribute('data-running', '');
  if (paused) guard(m, () => m.scene.finish());
  resize(m);
  wake();
}

function resizeAll() {
  mounts.forEach(resize);
  wake();
}

// A new pixel ratio does not change any CSS size, so no observer reports it. The
// media query covers scenes at rest; the loop also checks, for browsers that change
// the ratio without firing it (device emulation).
let ratio = devicePixelRatio;
function checkRatio() {
  if (devicePixelRatio === ratio) return;
  ratio = devicePixelRatio;
  resizeAll();
  watchRatio();
}
function watchRatio() {
  matchMedia(`(resolution: ${ratio}dppx)`).addEventListener('change', checkRatio, { once: true });
}
watchRatio();

export function mount(root: HTMLElement, factory: SceneFactory) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]');
  if (!canvas) return;
  const m = { root, canvas, visible: 0, starting: false, live: false, sized: false, awake: false, dirty: false, contextGone: false, losses: 0 } as Mount;
  try {
    m.scene = factory({
      root,
      canvas,
      get paused() {
        return paused;
      },
      wake() {
        m.awake = true;
        if (paused) m.dirty = true;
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
        idle();
      }
      wake();
    },
    // A strip behind the sticky header is not in view.
    { threshold: Array.from({ length: 41 }, (_, i) => i / 40), rootMargin: `-${document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 0}px 0px 0px` },
  ).observe(root);
  new ResizeObserver(() => {
    resize(m);
    wake();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    m.contextGone = true;
    m.losses++;
    if (m.live) drop(m);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    m.contextGone = false;
    start(m);
  });
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) start(m);
    else if (m.live) drop(m);
  });
  start(m);
}

document.addEventListener('visibilitychange', () => {
  idle();
  wake();
});
