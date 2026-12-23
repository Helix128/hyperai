// The moving version of the home page. The HTML is complete without it: this script fixes the
// scenes over a stage and draws water, glass blocks and the lines of the example behind them,
// all from one number, `u`, the place of the reader in screens of scroll.
import { createBlocks, DONE, IDEA, mix, PILE, sheets, withLoosePiece } from './blocks';
import { createLines, FLOOD, FOLD, type View } from './lines';
import { clamp, isPaused, lerp, onPause, reducedMotion, seg } from './motion';
import { createProgram, WATER, type Uniforms } from './shaders';
import { createTravel, REST } from './travel';

const root = document.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];

/** From where to where the words of each scene are on screen, and where the page rests on it. */
const WORDS = [[-9, 0.55], [0.6, 1.12], [1.14, 1.9], [1.92, 3.16], [3.12, 3.85], [4, 5.75], [5.8, 6.7], [6.72, 7.55]];
const HOME = [0, 1, 2, 3, 4, 5, 6, 8].map((i) => REST[i]);
const MINT = [0.1, 0.8, 0.62];
const [AIR, MURKY, CLEAR] = [0, 1, 2];

/** Writes a style only when it changes. */
const written = new WeakMap<HTMLElement, Record<string, string>>();
function css(node: HTMLElement, name: string, value: string) {
  let known = written.get(node);
  if (!known) written.set(node, (known = {}));
  if (known[name] !== value) node.style.setProperty(name, (known[name] = value));
}

/** The place and size of the cube through the first scenes: [u, x, y, size]. */
const PATH = {
  wide: [[0.5, 0.73, 0.63, 0.25], [0.85, 0.5, 0.72, 0.18], [1.12, 0.5, 0.72, 0.18], [1.45, 0.73, 0.55, 0.23]],
  narrow: [[0.5, 0.5, 0.65, 0.32], [0.85, 0.5, 0.66, 0.3], [1.12, 0.5, 0.7, 0.28], [1.45, 0.5, 0.6, 0.29]],
};
function along(path: readonly (readonly number[])[], u: number) {
  if (u <= path[0][0]) return path[0].slice(1);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (u <= b[0]) return [1, 2, 3].map((k) => lerp(a[k], b[k], seg(a[0], b[0], u)));
  }
  return path[path.length - 1].slice(1);
}

/** The three meanings of the request, each shown by how the same cube moves. `s` is the place in the scene. */
function example(i: number, s: number, time: number) {
  const phase = s * 2.6 + time * 0.3 + [0, 0.12, 0.3][i];
  const c = phase % 1;
  const back = Math.floor(phase) % 2 === 1;
  const after = s > 0.42; // first how it was, then how it could be
  const soft = (v: number) => v * v * (3 - 2 * v);
  const turn = (v: number) => (back ? 1 - v : v);
  if (i === 0) {
    const there = c < 0.5 ? c * 2 : 2 - c * 2;
    const n = after ? 12 : 3;
    return { x: after ? there : Math.round(there * 3) / 3, squash: 0, trail: Array.from({ length: n + 1 }, (_, k) => k / n) };
  }
  if (i === 1) {
    const glide = (v: number) => (v < 0.15 ? 0.18 * soft(v / 0.15) : 0.18 + 0.82 * (1 - (1 - (v - 0.15) / 0.85) ** 3));
    return {
      x: turn(glide(c)),
      squash: c < 0.25 ? Math.sin((c / 0.25) * Math.PI) * 0.18 : 0,
      trail: Array.from({ length: 7 }, (_, k) => turn(glide(0.15 + k * 0.12))),
    };
  }
  return {
    x: turn(after ? soft(clamp((c - 0.2) / 0.6)) : c < 0.5 ? 0 : 1),
    squash: 0,
    trail: after ? Array.from({ length: 9 }, (_, k) => soft(k / 8)) : [0, 1],
  };
}

function createWater(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false })!;
  return { gl, U: createProgram(gl, WATER), canvas };
}

export function startStory() {
  const story = $('#story');
  const scenes = $$('#story .scene');
  const water = createWater($<HTMLCanvasElement>('#water'));
  const blocks = createBlocks($<HTMLCanvasElement>('#blocks'));
  const lines = createLines($<HTMLCanvasElement>('#lines'));
  const stage = $('#stage');
  const header = $('.site-header');
  const light = $('#light');
  const labels = $$('#stage .label');
  const tracks = $$('.pick .track');
  const nodes = $$('.node i, .buddy');
  const second = $('.second');
  const links = $$<HTMLAnchorElement>('.site-nav a[href^="#"]');
  const listening = new AbortController();
  const signal = listening.signal;

  const view: View = { W: 1, H: 1, wide: true, left: 0, top: 0 };
  const travel = createTravel(story, $$('.closing'), wake);
  const TOP = Math.min(devicePixelRatio || 1, 1.5);
  let u = 0;
  let time = 2;
  let frame = 0;
  let last = 0;
  let lastU = -1;
  let movedAt = 0;
  let slow = 0;
  /** For the checks: the clock stands still and nothing eases. */
  let held = false;

  // ---------- what the reader can do ----------
  const picks = $$<HTMLButtonElement>('.pick button');
  /** The option chosen; page.ts keeps it in the buttons. */
  let choice = 0;
  const chosen = () => {
    choice = picks.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    wake();
  };
  $('.pick').addEventListener('click', chosen, { signal });
  chosen();

  // The stack: dragged, clicked, or opened with the keys. `pull` moves the lines, `stretch` the glass.
  const stack = $<HTMLButtonElement>('[data-pull]');
  const stackLabel = stack.querySelector('span')!;
  const restLabel = stackLabel.textContent!;
  let pull = 0;
  let pullTo = 0;
  let stretch = 0;
  let speed = 0;
  let dragging = false;
  let dragged = false;
  let from = [0, 0];
  const setPull = (to: number) => {
    pullTo = to;
    wake();
  };
  stack.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragged = false;
    from = [e.clientY, pull];
    stack.setPointerCapture(e.pointerId);
  }, { signal });
  stack.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (Math.abs(e.clientY - from[0]) > 6) dragged = true;
    if (!dragged) return;
    pull = pullTo = clamp(from[1] + (e.clientY - from[0]) / (view.H * 0.22));
    wake();
  }, { signal });
  for (const type of ['pointerup', 'pointercancel'] as const)
    stack.addEventListener(type, () => {
      if (!dragging) return;
      dragging = false;
      if (dragged) setPull(pull > 0.4 ? 1 : 0);
    }, { signal });
  stack.addEventListener('click', () => {
    if (!dragged) setPull(pullTo > 0.5 ? 0 : 1);
    dragged = false;
  }, { signal });
  stack.addEventListener('keydown', (e) => {
    const by = ({ ArrowDown: 0.25, ArrowRight: 0.25, ArrowUp: -0.25, ArrowLeft: -0.25 } as Record<string, number>)[e.key];
    // Once it is fully open or closed, the arrows move the page again.
    if (!by || clamp(pullTo + by) === pullTo) return;
    e.preventDefault();
    setPull(clamp(pullTo + by));
  }, { signal });

  const undo = $<HTMLButtonElement>('[data-undo]');
  const undoLabel = undo.textContent!;
  let undone = 0;
  let undoneTo = 0;
  const setUndo = (to: number) => {
    undoneTo = to;
    undo.textContent = to ? undo.dataset.undo! : undoLabel;
  };
  undo.addEventListener('click', () => {
    setUndo(undoneTo ? 0 : 1);
    wake();
  }, { signal });

  // ---------- the waterline ----------
  const SWELL = 9;
  function tide() {
    if (u < 1.8) {
      const low = view.wide ? 0.34 : 0.3;
      return { above: AIR, below: MURKY, sideways: 0, p: lerp(low, 1, seg(0.45, 0.75, u)) };
    }
    if (u < 3.6) return { above: MURKY, below: CLEAR, sideways: 1, p: seg(1.86, 2.2, u) };
    if (u < 4.1) return { above: CLEAR, below: MURKY, sideways: 0, p: seg(3.68, 4.02, u) };
    return { above: MURKY, below: CLEAR, sideways: 0, p: seg(FOLD[0], FOLD[1], u) };
  }
  type Tide = ReturnType<typeof tide>;
  const edge = (t: Tide) => (t.sideways ? -view.W * 0.06 + t.p * view.W * 1.12 : view.H * 1.07 - t.p * view.H * 1.16);
  /** The same waves as in the shader. */
  const wave = (s: number) =>
    SWELL * (Math.sin(s * 0.011 + time * 0.9 + u * 5) + 0.5 * Math.sin(s * 0.027 - time * 1.3 - u * 3) + 0.25 * Math.sin(s * 0.061 + time * 2.1));
  function tideUniforms(gl: WebGLRenderingContext, U: Uniforms, t: Tide) {
    gl.uniform2f(U('size'), view.W, view.H);
    gl.uniform1f(U('t'), time);
    gl.uniform1f(U('e'), edge(t));
    gl.uniform1f(U('A'), SWELL);
    gl.uniform1f(U('ph'), u);
    gl.uniform1f(U('mode'), t.sideways);
    gl.uniform1f(U('ma'), t.p >= 1 ? t.below : t.above);
    gl.uniform1f(U('mb'), t.p <= 0 ? t.above : t.below);
    gl.uniform1f(U('calm'), seg(7.5, 8.2, u));
  }
  function drawWater(t: Tide) {
    const { gl, U, canvas } = water;
    gl.viewport(0, 0, canvas.width, canvas.height);
    tideUniforms(gl, U, t);
    gl.uniform1f(U('ratio'), 0.5);
    gl.uniform1f(U('on'), t.p > 0 && t.p < 1 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // The request as a picture, so the glass can mirror the words that hang above it.
  {
    const { gl } = blocks;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const words = $('.say').textContent!.trim().split(' ');
    const text = [words.slice(0, -1).join(' '), words[words.length - 1]];
    const write = () => {
      const g = canvas.getContext('2d')!;
      g.clearRect(0, 0, 512, 256);
      g.font = '800 46px Unbounded, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      text.forEach((l, i) => g.fillText(l, 256, 100 + i * 60));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      wake();
    };
    write();
    document.fonts.load('800 46px Unbounded').then(write);
  }

  // ---------- the scenes ----------
  /** A size in px from a fraction of the window: of its height when wide, of its width when narrow. */
  const size = (wide: number, narrow: number) => (view.wide ? view.H * wide : view.W * narrow);
  const at = (wide: [number, number], narrow: [number, number]) => {
    const [x, y] = view.wide ? wide : narrow;
    return { x: x * view.W, y: y * view.H };
  };
  function label(node: HTMLElement, on: boolean, x: number, y: number) {
    css(node, 'visibility', on ? 'visible' : 'hidden');
    if (on) css(node, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`);
  }

  /** On a small phone the first words are longer: the cube then starts right below them. */
  let path: number[][] = PATH.wide;
  function request() {
    if (u >= 1.95) return;
    const [x, y, r] = along(path, u);
    const grown = seg(1.14, 1.55, u);
    blocks.draw({
      parts: mix(IDEA, PILE, grown),
      x: x * view.W,
      y: y * view.H,
      r: r * (view.wide ? view.H : view.W) * (1 - 0.1 * grown),
      cut: lerp(0.04, 2.2, seg(0.95, 1.2, u)),
      alpha: 1 - seg(1.86, 1.95, u),
    });
  }

  function question() {
    if (u < 1.95 || u >= 3.3) return;
    const { wide } = view;
    const { g } = lines;
    const show = seg(1.98, 2.14, u);
    const gather = seg(3.08, 3.26, u);
    const to = at([0.73, 0.55], [0.5, 0.7]);
    tracks.forEach((track, k) => {
      const box = track.getBoundingClientRect();
      const m = example(k, clamp(u - 2.05), time);
      const r = Math.min(box.height * (wide ? 0.42 : 0.34), box.width * (wide ? 0.16 : 0.12));
      const place = (v: number) => lerp(box.left + r * 1.15, box.right - r * 1.15, v);
      const y = box.top + box.height / 2;
      const mine = k === choice;
      // Where it has been: the spacing is what tells the three apart.
      g.fillStyle = mine ? 'rgba(196,167,255,.8)' : 'rgba(185,228,255,.6)';
      g.globalAlpha = show * (1 - gather);
      for (const v of m.trail) {
        g.beginPath();
        g.arc(place(v), y + r * (wide ? 1.3 : 1.12), wide ? 6 : 3, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      // The chosen one goes on to the next scene.
      const go = mine ? gather : 0;
      blocks.draw({
        parts: IDEA,
        x: lerp(place(m.x), to.x, go),
        y: lerp(y, to.y, go),
        r: lerp(r, size(0.2, 0.25), go),
        squash: [1 + m.squash, 1 - m.squash * 0.6],
        alpha: mine ? show : show * (1 - gather),
        dim: mine ? 0 : 0.25,
      });
    });
  }

  function copy() {
    const on = u >= 3.3 && u < 3.95;
    const split = seg(3.32, 3.52, u);
    const gone = 1 - seg(3.82, 3.95, u);
    const start = at([0.73, 0.55], [0.5, 0.7]);
    const mine = at([0.58, 0.5], [0.24, 0.72]);
    const theirs = at([0.81, 0.62], [0.68, 0.72]);
    const between = (to: { x: number; y: number }) => ({ x: lerp(start.x, to.x, split), y: lerp(start.y, to.y, split) });
    const a = { ...between(mine), r: size(lerp(0.2, 0.13, split), lerp(0.25, 0.15, split)) };
    const b = { ...between(theirs), r: size(lerp(0.2, 0.21, split), lerp(0.25, 0.23, split)) };
    if (on) {
      blocks.draw({ parts: IDEA, ...a, dim: 0.65 * split, alpha: split * gone });
      blocks.draw({ parts: mix(IDEA, DONE, seg(3.45, 3.72, u)), ...b, alpha: gone });
    }
    const named = on && split > 0.8 && gone > 0.5;
    label(labels[0], named, a.x, a.y + a.r * 1.25);
    label(labels[1], named, b.x, b.y + b.r * 1.05);
  }

  /** Where the stack is, for the lines that come out of it. */
  function stackAt(): [number, number] {
    const p = at([0.83, 0.55], [0.5, 0.765]);
    return [p.x, p.y + stretch * size(0.16, 0.15) * 0.55];
  }
  function failure() {
    const come = seg(4.6, 4.95, u);
    const stay = 1 - seg(5.68, 5.83, u);
    const on = come > 0.9 && stay > 0.9;
    // Out of sight it can still get the focus, and that brings its scene.
    css(stack, 'opacity', on ? '1' : '0');
    css(stack, 'pointer-events', on ? 'auto' : 'none');
    if (u < 4.6 || u >= 5.85) return;
    const r = size(0.16, 0.15);
    const [x, y] = stackAt();
    const open = Math.max(0, stretch);
    const flat = Math.max(0, -stretch);
    blocks.draw({ parts: sheets(open), squash: [1 + 0.3 * flat, 1 - 0.3 * flat], x, y, r: r * (0.9 + 0.1 * come), tint: MINT, alpha: come * stay });
    css(stack, 'width', `${2 * r}px`);
    css(stack, 'height', `${2 * r}px`);
    css(stack, 'transform', `translate(${(x - r).toFixed(1)}px,${(y - r).toFixed(1)}px)`);
    css(stackLabel, 'margin-top', `${(6 + open * r * 0.3).toFixed(1)}px`);
  }

  function review() {
    if (u < 5.75 || u >= 6.72) return css(light, 'opacity', '0');
    const show = seg(5.76, 5.9, u);
    const back = seg(6.38, 6.6, u);
    const c = at([0.72, 0.55], [0.47, 0.76]);
    const r = Math.min(size(0.23, 0.22), view.W * (view.wide ? 0.15 : 1));
    const { parts, at: loose } = withLoosePiece(seg(6.15, 6.35, u) * (1 - back), 1 - back);
    blocks.draw({ parts, ...c, r, alpha: show });
    // A light looks for the piece and stays on it.
    const [px, py] = blocks.seen(loose);
    const found = seg(5.95, 6.15, u);
    const x = lerp(c.x - r * 1.4, c.x + px * r, found);
    const y = lerp(c.y + r * 0.6, c.y - py * r, found);
    css(light, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
    css(light, 'opacity', (show * (1 - 0.75 * back)).toFixed(2));
  }

  function yours() {
    if (u < 6.72 || u >= 7.8) return;
    const grown = seg(6.72, 7, u);
    const c = at([0.72, 0.55], [lerp(0.47, 0.5, grown), lerp(0.76, 0.755, grown)]);
    const r = Math.min(size(lerp(0.23, 0.26, grown), lerp(0.22, 0.23, grown)), view.W * (view.wide ? lerp(0.15, 0.17, grown) : 1));
    blocks.draw({ parts: mix(DONE, IDEA, undone), ...c, r, alpha: 1 - seg(7.42, 7.62, u) });
  }

  /** The closing sections scroll as a page, and their small cubes go with them. */
  function closing() {
    if (u < 7.3) return;
    for (const node of nodes) {
      const box = node.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > view.H) continue;
      const whole = node.classList.contains('buddy') || node.dataset.shape === 'done';
      blocks.draw({
        parts: whole ? DONE : IDEA,
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        r: box.width / 2,
        tint: node.dataset.shape === 'ai' ? [0.62, 0.66, 0.95] : undefined,
      });
    }
  }

  // ---------- the words ----------
  function words() {
    let tool = '';
    scenes.forEach((scene, k) => {
      const [a, b] = WORDS[k];
      const come = k ? seg(a, a + (k === 5 ? 0.12 : 0.09), u) : 1;
      const stay = 1 - seg(b - 0.09, b, u);
      const alpha = come * stay;
      css(scene, 'opacity', alpha.toFixed(3));
      css(scene, 'transform', `translateY(${((1 - come) * 30 - (1 - stay) * 30).toFixed(1)}px)`);
      const on = alpha > 0.5;
      if (scene.hasAttribute('data-on') !== on) {
        scene.toggleAttribute('data-on', on);
        // A control out of sight must not take the keys, nor call its scene back.
        if (!on && scene.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      }
      if (on) tool = scene.dataset.tool ?? '';
    });
    css(second, 'opacity', seg(1.45, 1.58, u).toFixed(3));
    for (const link of links) {
      const on = link.hash === `#${tool}`;
      if (link.hasAttribute('aria-current') === on) continue;
      if (on) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }

  // ---------- one loop ----------
  function paint() {
    const t = tide();
    words();
    drawWater(t);
    lines.draw(view, u, pull, (x) => edge(t) - wave(x), stackAt());
    blocks.begin(time);
    tideUniforms(blocks.gl, blocks.U, t);
    blocks.gl.uniform1f(blocks.U('words'), seg(0.62, 0.75, u) * (1 - seg(1, 1.12, u)));
    request();
    question();
    copy();
    failure();
    review();
    yours();
    closing();
  }
  const ease = (v: number, to: number, dt: number) => {
    const next = held ? to : v + (to - v) * Math.min(1, dt * 10);
    return Math.abs(to - next) < 0.006 ? to : next;
  };
  function step(now: number) {
    frame = 0;
    const gap = last ? now - last : 0;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    if (!isPaused() && !held) time += dt;
    let busy = travel.advance(now, Math.min(0.15, gap / 1000), dragging);
    u = travel.u;

    // A slow machine gets coarser glass while it moves, and the sharp one as soon as it rests.
    if (Math.abs(u - lastU) > 1e-4) movedAt = now;
    lastU = u;
    const travelling = now - movedAt < 160;
    if (travelling && gap > 45) slow = Math.min(8, slow + 1);
    else if (travelling && gap && gap < 24) slow = Math.max(0, slow - 0.2);
    const scale = travelling && slow > 3 && !held ? Math.min(TOP, slow > 6 ? 0.5 : 0.7) : TOP;
    if (scale !== blocks.scale) blocks.resize(view.W, view.H, scale);
    if (scale !== TOP) busy = true;

    // Leaving a scene puts back what the reader did there, so a place always gives one picture.
    if ((u < 4.6 || u > 5.82) && !dragging) pull = pullTo = 0;
    if ((u < 6.6 || u > 7.7) && undoneTo) {
      undone = 0;
      setUndo(0);
    }
    const goal = dragging ? pull : pullTo;
    if (held) stretch = pullTo;
    else if (goal !== stretch || speed) {
      // A soft spring, so the stack gives a little when it opens and closes.
      const [stiff, damp] = dragging ? [300, 30] : [70, 8];
      for (let i = 0; i < 3; i++) {
        speed += (((goal - stretch) * stiff - speed * damp) * dt) / 3;
        stretch += (speed * dt) / 3;
      }
      if (Math.abs(goal - stretch) + Math.abs(speed) * 0.1 < 0.002) {
        stretch = goal;
        speed = 0;
      }
      busy = true;
    }
    if (!dragging && pull !== pullTo) {
      pull = ease(pull, pullTo, dt * (pullTo ? 0.55 : 0.8));
      busy = true;
    }
    if (undone !== undoneTo) {
      undone = ease(undone, undoneTo, dt);
      busy = true;
    }
    const open = pull > 0.5;
    stack.setAttribute('aria-pressed', String(open));
    const text = open ? (dragging ? stack.dataset.drag! : stack.dataset.open!) : restLabel;
    if (stackLabel.textContent !== text) stackLabel.textContent = text;

    paint();
    if (!document.hidden && !signal.aborted && ((!isPaused() && !held) || busy || travelling)) wake();
    else last = 0;
  }
  function wake() {
    if (!frame && !document.hidden && !signal.aborted) frame = requestAnimationFrame(step);
  }

  // ---------- size ----------
  function resize() {
    view.W = stage.clientWidth;
    view.H = stage.clientHeight;
    view.wide = view.W / view.H > 0.9;
    view.top = header.offsetHeight - 18;
    view.left = parseFloat(getComputedStyle(scenes[5].querySelector('.col')!).paddingLeft);
    const { offsetTop, offsetHeight } = scenes[0].querySelector<HTMLElement>('.col')!;
    path = view.wide
      ? PATH.wide
      : PATH.narrow.map(([at, x, y, r], i) => [at, x, i ? y : Math.max(y, (offsetTop + offsetHeight + r * view.W) / view.H), r]);
    travel.resize();
    water.canvas.width = Math.round(view.W / 2);
    water.canvas.height = Math.round(view.H / 2);
    lines.resize(view);
    blocks.resize(view.W, view.H, TOP);
  }
  /** Whether the words of every scene leave room for its picture; large text or a short window may not. */
  function fits() {
    return scenes.every((scene, k) => {
      const col = scene.querySelector<HTMLElement>('.col')!;
      const pick = scene.querySelector<HTMLElement>('.pick');
      const end = col.offsetTop + col.offsetHeight;
      if ([...scene.querySelectorAll('.col > *, .pick > *')].some((n) => n.scrollWidth > n.clientWidth + 1)) return false;
      if (pick) return end <= pick.offsetTop && pick.offsetTop + pick.offsetHeight <= view.H;
      if (k === 5) return end <= lines.start(view) + 8;
      return end <= view.H * (view.wide ? 0.98 : 0.64);
    });
  }

  // ---------- leaving for the still version ----------
  function stop() {
    if (signal.aborted) return;
    const here = u < 7.6 ? scenes[HOME.findLastIndex((r) => u >= r - 0.4)] : null;
    listening.abort();
    sizes.disconnect();
    travel.stop();
    cancelAnimationFrame(frame);
    for (const scene of scenes) scene.removeAttribute('style');
    second.removeAttribute('style');
    for (const link of links) link.removeAttribute('aria-current');
    root.classList.remove('live');
    if (here && here !== scenes[0]) here.scrollIntoView();
  }

  // ---------- links and focus: fixed scenes cannot be scrolled to by the browser ----------
  function follow(hash: string, focus: boolean) {
    const k = scenes.findIndex((s) => s.id && `#${s.id}` === hash);
    if (k < 0) return false;
    travel.jump(HOME[k]);
    if (focus) scenes[k].focus({ preventScroll: true });
    wake();
    return true;
  }

  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !follow(link.hash, true)) return;
    e.preventDefault();
    history.pushState(null, '', link.hash);
  }, { signal });
  addEventListener('hashchange', () => follow(location.hash, false), { signal });
  document.addEventListener('focusin', (e) => {
    const k = scenes.findIndex((s) => s !== e.target && s.contains(e.target as Node));
    if (k >= 0 && !scenes[k].hasAttribute('data-on')) {
      travel.jump(HOME[k]);
      wake();
    }
  }, { signal });
  function measure() {
    if (signal.aborted) return;
    resize();
    if (fits()) wake();
    else stop();
  }
  addEventListener('resize', measure, { signal });
  // Larger text or a late font changes the words without resizing the window.
  const sizes = new ResizeObserver(measure);
  for (const col of $$('.scene .col')) sizes.observe(col);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    wake();
  }, { signal });
  reducedMotion.addEventListener('change', stop, { signal });
  water.canvas.addEventListener('webglcontextlost', stop, { signal });
  blocks.canvas.addEventListener('webglcontextlost', stop, { signal });
  onPause(wake);
  if (import.meta.env.PUBLIC_SCENE_TEST)
    Object.assign(window, {
      /** Shows one place at one moment, at once. */
      sceneTest(place: number, { opened = 0, back = 0, clock = 2 } = {}) {
        held = travel.held = true;
        time = clock;
        travel.jump(place);
        pull = pullTo = opened;
        undone = back;
        setUndo(back);
        cancelAnimationFrame(frame);
        step(performance.now());
      },
    });

  measure();
  if (signal.aborted) return;
  u = travel.u;
  paint();
  root.dataset.started = '';
  // On a reload or on the way back the browser puts the reader where they were.
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (!visit || visit.type === 'navigate') follow(location.hash, false);
  wake();
}
