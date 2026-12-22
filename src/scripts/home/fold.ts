// The fold: the 251 lines of the illustrative run on one sheet. Lines 2 to 249 pleat like
// an accordion until four readable lines are left, then drop apart as four packs of 62.
// Geometry is rebuilt on the CPU each frame (a few dozen quads) and depth is drawn with an
// oblique projection, so every flat, front-facing line stays pixel sharp.
import { clamp, follow, smoother, type SceneFactory } from './motion';
import { FULLSCREEN_VS, fontsReady, program, texture, textCanvas, upload } from './gl';

const PANELS = 32, PACKS = 4, LEAVES = PANELS / PACKS, PER = 248 / PACKS; // 8 leaves make one pack of 62 lines
const GAP = 14, DEPTH = 62, STRIDE = 13;
const EDGES = 4; // sheet edges behind each pack at most: few enough to stay apart
const CORAL = '#ff8a75';

const VS = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec2 uv; layout(location=2) in vec3 nrm;
layout(location=3) in vec4 extra; layout(location=4) in float deep;
uniform vec2 size;
out vec2 vuv, vp; out vec3 vn; out vec4 ve; out float vd;
void main(){
  vec2 p = vec2(pos.x - pos.z*.42, pos.y + pos.z*.34); // what lies behind shows up and to the right
  gl_Position = vec4(p.x/size.x*2.-1., 1.-p.y/size.y*2., -pos.z/600., 1.);
  vuv = uv; vp = p; vn = nrm; ve = extra; vd = deep;
}`;
// light focused by the same kind of water as the hero's
const COMMON = `
uniform float t; uniform vec2 size;
float caustic(vec2 p){
  float lap = 0.;
  p += 22.*vec2(sin(p.y*.012+t*.23), sin(p.x*.010-t*.19));
  for (int i=0;i<5;i++){ float f=float(i), a=f*2.39996+.4, k=.019*pow(1.27,f);
    lap -= .045*k*sin(dot(vec2(cos(a),sin(a))*k,p) + t*sqrt(k)*3.6 + f*1.7); }
  return 1./max(abs(1.+lap*31.), .25);
}
float box(vec2 p, vec4 r){
  vec2 d = abs(p - (r.xy+r.zw)*.5) - (r.zw-r.xy)*.5;
  return length(max(d,0.)) + min(max(d.x,d.y),0.);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vuv, vp; in vec3 vn; in vec4 ve; in float vd;
uniform sampler2D tex; uniform float alpha, band, open, noteA; uniform vec4 note; uniform vec2 sweep;
out vec4 o;
${COMMON}
void main(){
  vec3 n = normalize(vn);
  float lit = max(dot(n, normalize(vec3(-.28,-.72,.64))), 0.);
  vec2 lamp = size*vec2(.18,.05);
  float fall = 1./(1.+dot(vp-lamp,vp-lamp)/(size.x*size.x*.42));
  float c = caustic(vp);
  vec3 paper = mix(vec3(.050,.076,.116), vec3(.140,.212,.310), fall);
  paper = mix(paper, vec3(.10,.17,.25), band);
  paper *= .5 + .8*lit;
  float fold = ve.y, v = ve.z, ridge = smoothstep(.2,0.,min(v,1.-v));
  // creases: the valley darkens, the ridge catches the lamp, the leaf above casts onto this one
  paper *= 1. - .62*fold*smoothstep(.6,0.,min(v,1.-v))*step(n.y,0.);
  paper *= 1. - .5*fold*exp(-v*6.);
  paper += vec3(.16,.27,.38)*fold*ridge*step(0.,n.y);
  paper += vec3(.095,.200,.255)*min(pow(max(c-.80,0.),1.2), 1.05)*(.3+fall);
  // kept dim enough for every ink colour to stay readable on it
  paper = min(paper, vec3(.158,.244,.360));
  // leaves further back sit in the shade of the ones in front
  paper *= 1. - vd;
  // one band of light runs down the creases while the paper moves
  float run = exp(-pow((vp.y-sweep.x)/70., 2.))*sweep.y;
  paper += vec3(.10,.24,.32)*run*(.25 + .75*max(ridge, ve.w));
  // each leaf of a pack has its own edge, lit from above
  float px = v/max(fwidth(v),1e-5);
  // behind a pack's front leaf every edge is a thin lit line over a dark gap
  paper *= 1. - .35*step(.001, vd)*smoothstep(1.2, 2.4, px);
  paper += vec3(.13,.36,.38)*ve.w*(1.-smoothstep(.9, 2.1, px));
  // the note floats over the stack and shades it
  paper *= 1. - .55*noteA*(1.-band)*(1.-smoothstep(-6., 26., box(vp - vec2(4.,12.), note)));
  vec4 ink = texture(tex, vuv);
  vec3 col = mix(paper, ink.rgb*(1.+.04*min(c,1.6)), ink.a*ve.x);
  // the far end of the open sheet sinks into the dark
  float sink = smoothstep(size.y-150., size.y-6., vp.y)*(1.-band)*open;
  col = mix(col, vec3(.0196,.0235,.0314), sink);
  o = vec4(col*alpha, alpha);
}`;
const FLOOR_FS = `#version 300 es
precision highp float;
uniform vec4 area, solid[6]; uniform float scale;
out vec4 o;
${COMMON}
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y*scale-gl_FragCoord.y)/scale;
  vec3 g = vec3(.0196,.0235,.0314);
  // a pool of light on the floor under the paper, so that shadows have something to fall on
  float pool = 1.-smoothstep(-20., 130., box(p, area));
  vec3 c = g + vec3(.018,.040,.060)*pool + vec3(.022,.050,.074)*pow(max(caustic(p*.8)-.8,0.),1.2)*(.25+pool);
  float shade = 1.;
  for (int i=0;i<6;i++){
    shade *= 1. - .62*(1.-smoothstep(-10., 34., box(p - vec2(14.,20.), solid[i]))); // cast
    shade *= 1. - .55*(1.-smoothstep(-3., 9., box(p - vec2(2.,5.), solid[i])));     // contact
  }
  c *= shade;
  vec2 edge = smoothstep(vec2(0.), vec2(48.,60.), min(p, size-p));
  o = vec4(mix(g, c, edge.x*edge.y), 1);
}`;

const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Target = { p: number; k: number };
// The three resting places on one line the hand can pull along: 0 one closed stack, 1 packs, 2 the open sheet.
const at = (u: number): Target => (u <= 1 ? { p: 1, k: u } : { p: 2 - u, k: 2 - u });
const rest = (t: Target) => (t.p < 0.5 ? 2 : t.k > 0.5 ? 1 : 0);
/** Where the reader is: a part of the story (0 to 1), or an element below it and where it stood. */
type Place = { at: number } | { el: Element; top: number } | null;
// Without the pin, r runs from 0 (sheet enters) to 1 (packs apart); these map it to the pinned story and back.
const storyOf = (r: number) => (r < 0.7 ? 0.14 + 0.3 * clamp(r / 0.75) : 0.53 + 0.14 * clamp((r - 0.7) / 0.3));
const risenOf = (at: number) => (at < 0.14 || at > 0.9 ? 0 : at < 0.5 ? Math.min(0.72, ((at - 0.14) / 0.3) * 0.75) : 0.7 + 0.3 * clamp((at - 0.53) / 0.14));

const scene: SceneFactory = (host) => {
  const { canvas } = host;
  const root = host.root as HTMLElement & { fitPin(): void }; // from the component's inline script
  const html = document.documentElement;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const track = $('.track'), pin = $('.pin'), reel = $('.reel'), stage = $('.fold-stage');
  const grab = $('.grab'), button = $<HTMLButtonElement>('.foldbtn'), header = document.querySelector<HTMLElement>('.site-header');
  const steps = [...root.querySelectorAll('.steps > li')];
  const after = root.nextElementSibling!;
  const still = button.textContent;

  let gl: WebGL2RenderingContext | null = null;
  let sheetP: ReturnType<typeof program>, floorP: ReturnType<typeof program>;
  let vao: WebGLVertexArrayObject | null, buffer: WebGLBuffer | null;
  let tex: Record<string, WebGLTexture> = {};
  let watcher: ResizeObserver | null = null;
  let live = false; // between init and lost
  let fresh = false; // the next resize is the first after init
  // scale is full resolution, for layout, text and rest; low is what a slow machine gets while the paper moves
  let W = 0, H = 0, scale = 1, low = 1, built = '';
  let calm = 1; // seconds since the paper last moved
  let was: Target = { p: 0, k: 0 };
  let renders = 0, forced = 0; // for the test hook
  // sizes derived from the canvas, all in CSS px
  let m = { sw: 0, pad: 0, fs: 0, lh: 0, x: 0, head: 0, tail: 0, bandH: 0, h: 0, folded: 0, leaf: 0, edges: EDGES, peek: 0, gap: 0, pitch: 0 };

  // motion state: P folds, K spreads the packs; sp and sk trail them loosely, for weight
  const P = { x: 0, v: 0 }, K = { x: 0, v: 0 }, sp = { x: 0, v: 0 }, sk = { x: 0, v: 0 };
  let target: Target = { p: 0, k: 0 };
  let manual: number | null = null; // the scroll position at which a hand took over
  let drag: { y: number; u: number; to: number; lastY: number; t: number; v: number; moved: boolean } | null = null;
  let clock = 7, idle = 0, since = 0, step = -1, label = '';
  // read on scroll and resize only, never while drawing
  let sy = 0, vh = innerHeight;
  const geo = { top: 0, travel: 1, stageTop: 0, head: 64, tall: false };
  let place: Place = null; // kept up to date, because after a resize the old layout is gone
  // where the last move put the reader and which part of the story that was, so going back is exact
  let told = { y: -9, at: 0 };
  const pinned = () => root.dataset.pin !== undefined;
  const progress = () => clamp((sy - geo.top) / geo.travel);

  // ---------- page layout ----------
  function measure() {
    sy = scrollY;
    vh = html.clientHeight; // the small viewport, which a phone's address bar does not change
    geo.head = header && !header.hasAttribute('data-loose') ? header.offsetHeight : 0;
    geo.tall = getComputedStyle(pin).position !== 'sticky';
    const outer = geo.tall ? reel : track, inner = geo.tall ? stage : pin;
    geo.top = outer.getBoundingClientRect().top + sy - geo.head;
    geo.travel = Math.max(1, outer.offsetHeight - inner.offsetHeight);
    geo.stageTop = canvas.getBoundingClientRect().top + sy;
  }
  function locate(): Place {
    measure();
    const top = (el: Element) => el.getBoundingClientRect().top;
    if (Math.abs(sy - told.y) < 2) return { at: told.at };
    if (root.dataset.motion === undefined) {
      if (top(root) > geo.head + 2) return null;
      if (top(root.querySelector('details')!) > vh * 0.6) {
        const step = steps.filter((li) => top(li) <= geo.head + vh * 0.35).length;
        return { at: [0, 0, 0.48, 0.74][step] };
      }
    } else if (pinned()) {
      const into = sy - geo.top;
      if (into < -2) return null;
      if (into <= geo.travel + vh * 0.4) return { at: clamp(into / geo.travel) };
    } else {
      const r = risen();
      if (r <= 0) return null;
      if (canvas.getBoundingClientRect().bottom > vh * 0.4) return { at: storyOf(r) };
    }
    const el = [steps[2].parentElement!, root.querySelector('details')!].find((e) => e.getBoundingClientRect().bottom > geo.head) ?? after;
    return { el, top: top(el) };
  }
  function restore(was: Place) {
    measure();
    if (!was) return;
    let to: number;
    if ('el' in was) to = sy + was.el.getBoundingClientRect().top - was.top;
    else if (root.dataset.motion === undefined) {
      const step = was.at < 0.18 || was.at > 0.9 ? 0 : was.at < 0.53 ? 1 : 2;
      to = sy + (step ? steps[step] : root).getBoundingClientRect().top - geo.head - 8;
    } else if (pinned()) to = geo.top + was.at * geo.travel;
    else to = geo.stageTop - (vh * 0.85 - risenOf(was.at) * (vh * 0.85 - geo.head));
    manual = null;
    scrollTo({ top: to, behavior: 'instant' });
    measure();
    if ('at' in was) told = { y: sy, at: was.at };
  }
  /** Lets `change` resize the section, then puts the reader back where `was` says. */
  function keep(was: Place, change: () => void) {
    html.style.overflowAnchor = 'none';
    change();
    restore(was);
    place = locate();
    setTimeout(() => (html.style.overflowAnchor = ''));
  }
  /** Back to the plain page: the still sheet at its own height. */
  const unlay = () =>
    keep(locate(), () => {
      delete root.dataset.motion;
      delete root.dataset.pin;
    });
  function resized() {
    if (!live || fresh) return;
    const was = place, { top, travel, tall } = geo, pin0 = root.dataset.pin;
    root.fitPin();
    measure();
    if (pin0 !== root.dataset.pin || tall !== geo.tall || Math.abs(top - geo.top) > 1 || Math.abs(travel - geo.travel) > 1) keep(was, () => {});
    else place = locate();
    if (rebuild()) render();
    host.wake();
  }

  // ---------- what scroll asks for ----------
  const risen = () => (vh * 0.85 - (geo.stageTop - sy)) / Math.max(1, vh * 0.85 - geo.head);
  function script(): Target & { step: number } {
    if (pinned()) {
      // fold, hold the four lines, spread the packs, hold, open them again
      const s = progress(), back = 1 - smoother((s - 0.81) / 0.16);
      return {
        p: s < 0.6 ? smoother((s - 0.14) / 0.3) : back,
        k: smoother((s - 0.53) / 0.14) * back,
        step: geo.tall ? 0 : s < 0.18 ? 1 : s < 0.53 ? 2 : 3,
      };
    }
    // unpinned: it closes as it rises through the window, and the packs are apart when its top reaches the header
    const r = risen();
    return { p: smoother(r / 0.75), k: smoother((r - 0.7) / 0.3), step: 0 };
  }
  /** Button label and the emphasized step. */
  function words(scripted: number) {
    const l = [button.dataset.showSaved, button.dataset.show, button.dataset.refold][rest(target)]!;
    if (l !== label) button.textContent = label = l;
    let now = scripted;
    if (manual !== null && now) now = [2, 3, progress() < 0.45 ? 1 : 3][rest(target)];
    if (now === step) return;
    step = now;
    steps.forEach((li, i) => li.classList.toggle('quiet', now > 0 && i !== now - 1));
  }

  // ---------- text ----------
  function textures() {
    const lines = root.querySelector('[data-raw]')!.textContent!.split('\n');
    const css = getComputedStyle(html);
    const mono = css.getPropertyValue('--font-mono'), sans = css.getPropertyValue('--font-sans');
    const { sw, pad, fs, lh, head, tail, bandH, leaf } = m;
    type Part = [string, string];
    const paint = (name: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
      const x = textCanvas(w, h, scale);
      x.textBaseline = 'middle';
      x.font = `450 ${fs}px ${mono}`;
      draw(x);
      upload(gl!, tex[name], x.canvas);
    };
    const row = (x: CanvasRenderingContext2D, y: number, parts: Part[]) => {
      let cx = 0;
      for (const [s, color] of parts) {
        x.fillStyle = color;
        x.fillText(s, Math.round(cx + pad), y);
        cx += x.measureText(s).width;
      }
    };
    const num = (n: number): Part => [String(n).padStart(3, ' ') + '  ', '#b6c5da'];
    const passed = (n: number): Part[] => [num(n), [lines[n - 1].slice(0, -6), '#dce7f5'], ['PASSED', '#6cc4ff']];
    const edge = Math.round(lh * 0.55);
    // the 248 middle lines, 62 to a column
    paint('body', sw * 4, PER * lh, (x) => {
      for (let i = 0; i < 248; i++) {
        x.save();
        x.translate(Math.floor(i / PER) * sw, 0);
        row(x, ((i % PER) + 0.5) * lh, passed(i + 2));
        x.restore();
      }
    });
    paint('head', sw, head, (x) => row(x, edge + lh / 2, passed(1)));
    paint('tail', sw, tail, (x) => {
      row(x, edge + lh * 0.5, passed(250));
      const [, mark, path, why] = lines[250].match(/^(\S+ )(.*::)(.*)$/)!;
      const [name, reason] = why.split(' - ');
      row(x, edge + lh * 1.5, [num(251), [mark, CORAL], [path, '#ffc4b8']]);
      row(x, edge + lh * 2.5, [['     ' + name + ' -', '#ffc4b8']]);
      row(x, edge + lh * 3.5, [['     ' + reason, CORAL]]);
    });
    // the note, wrapped to the sheet; the command keeps a line of its own
    const note = $('.band'), command = note.querySelector('em')!.textContent!;
    const [lead, close] = note.textContent!.trim().split(command);
    const wrapped = lead.trim().match(/.{1,46}(?=\s|$)/g)!.map((s) => s.trim());
    paint('band', sw, bandH, (x) => {
      const top = (bandH - (wrapped.length + 1) * lh) / 2 + lh / 2;
      wrapped.forEach((s, i) => row(x, top + lh * i, [[(i ? ' ' : '') + s, '#e4f2ff']]));
      row(x, top + lh * wrapped.length, [[' ' + command, '#8fd2ff'], [close, '#e4f2ff']]);
    });
    paint('packs', sw, PACKS * leaf, (x) => {
      for (let i = 0; i < PACKS; i++) {
        const from = 2 + PER * i, y = i * leaf, top = y + (leaf - 2 * lh) / 2 + lh / 2;
        x.font = `600 ${fs}px ${sans}`;
        x.fillStyle = '#4ff0c0';
        x.fillText(root.dataset.range!.replace('{from}', String(from)).replace('{to}', String(from + PER - 1)), pad, top);
        if (!i) {
          x.textAlign = 'right';
          x.fillStyle = '#e4f2ff';
          x.fillText(root.dataset.saved!, sw - pad, top);
          x.textAlign = 'left';
        }
        x.font = `450 ${fs}px ${mono}`;
        row(x, top + lh, passed(from));
      }
    });
    gl!.bindTexture(gl!.TEXTURE_2D, tex.body);
    gl!.generateMipmap(gl!.TEXTURE_2D); // foreshortened lines stay calm
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
  }

  const snap = (v: number) => Math.round(v * scale) / scale;
  // a canvas taller than the window: pack the drawer tightly, so the four packs are in view together
  const isShort = () => H > vh - geo.head + 40;
  /** Rebuilds the sheet when something it depends on changed: the canvas, the text size, or a window height that makes it short. */
  function rebuild() {
    const key = `${W} ${H} ${scale} ${getComputedStyle(html).fontSize} ${isShort()}`;
    if (key === built) return false;
    sizes();
    textures();
    built = key;
    return true;
  }
  function sizes() {
    const narrow = W < 500;
    const peekMax = narrow ? 5 : 7;
    const short = isShort();
    // room to the right for the sheet edges behind each pack
    const sw = Math.floor(Math.min(580, W - 12 - EDGES * peekMax * 1.24 - (narrow ? 0 : 24)));
    const pad = narrow ? 8 : sw < 500 ? 12 : 22;
    const rem = parseFloat(getComputedStyle(html).fontSize) / 16;
    // as large as the width allows (49 columns), and small enough for the packs to fit the height
    const fs = Math.min(17 * rem, (sw - 2 * pad) / 49 / 0.6, short ? 11 : Math.max(11, (H - 96) / 24 / 1.55));
    const lh = Math.round(fs * 1.55);
    const head = snap(lh + 2 * Math.round(lh * 0.55)), tail = snap(4 * lh + 2 * Math.round(lh * 0.55));
    const bandH = snap(3 * lh + Math.round(lh * 0.7)), leaf = snap(2 * lh + 6);
    // what is left of the height goes to the packs: deeper edges first, then more air
    const room = short ? lh : (H - head - bandH - tail - lh - 16) / PACKS - leaf;
    // edges closer than 5px read as stripes, so a tight drawer shows one fewer
    const edges = (room - lh) / EDGES >= 5 ? EDGES : EDGES - 1;
    const peek = Math.max(5, snap(Math.min(peekMax, (room - lh) / edges)));
    const gap = snap(Math.max(lh, Math.min(lh * 1.7, room - edges * peek)));
    const h = (248 * lh) / PANELS;
    m = {
      sw, pad, fs, lh, head, tail, bandH, leaf, edges, peek, gap, h,
      pitch: leaf + edges * peek + gap,
      x: snap((W - sw - edges * peek * 1.24) / 2),
      folded: head + PANELS * 5 + PACKS * GAP + tail,
    };
  }

  // ---------- geometry ----------
  type V = [number, number, number];
  const data = new Float32Array((PANELS * 3 + 16) * 6 * STRIDE); // leaves and their two edges, labels, ends, note
  let n = 0;
  function quad(c: V[], uv: number[], nrm: V, ink: number, fold: number, rim = 0, deep = 0) {
    for (const k of [0, 1, 2, 2, 1, 3]) {
      data.set([...c[k], k % 2 ? uv[2] : uv[0], k < 2 ? uv[1] : uv[3], ...nrm, ink, fold, k < 2 ? 0 : 1, rim, deep], n);
      n += STRIDE;
    }
  }
  const flat: V = [0, 0, 1];
  const sheet = (y0: number, y1: number, z0: number, z1: number, uv: number[], nrm = flat, ink = 1, fold = 0, rim = 0, deep = 0) =>
    quad([[m.x, y0, z0], [m.x + m.sw, y0, z0], [m.x, y1, z1], [m.x + m.sw, y1, z1]], uv, nrm, ink, fold, rim, deep);
  const solid = new Float32Array(24);
  const rect = (i: number, y0: number, y1: number, right = 0, up = 0) => solid.set([m.x, y0 - up, m.x + m.sw + right, y1], i * 4);
  let spread = [0, 0, 0, 0];
  let faces: number[][] = [], bottom = 0; // for the test hook

  /** Sizes the backing store. It clears the canvas, so a render() must follow at once. */
  function fit(ratio: number) {
    const w = Math.round(W * ratio), h = Math.round(H * ratio);
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w;
    canvas.height = h;
    return true;
  }

  function render() {
    if (!gl || gl.isContextLost() || !built) return;
    renders++;
    n = 0;
    faces = [];
    const p = clamp(P.x), k = clamp(K.x);
    const lagP = sp.x - P.x, lagK = sk.x - K.x;
    // the drawer opens from the bottom: the last pack leaves first, each after the one below
    spread = spread.map((_, i) => smooth(k * 1.9 - (0.9 * (PACKS - 1 - i)) / (PACKS - 1)));
    const lead = smooth(k * 1.8); // the head and the note get out of the way first
    const solids: [string, number, number][] = [], over: [string, number, number, number, number][] = [];
    const part = (name: string, make: () => void) => {
      const from = n / STRIDE;
      make();
      solids.push([name, from, n / STRIDE - from]);
    };
    const fade = (name: string, make: () => void, alpha: number, band: number) => {
      const from = n / STRIDE;
      make();
      over.push([name, from, n / STRIDE - from, alpha, band]);
    };
    // the whole object rides to the middle as it closes
    const closedTop = mix(30, (H - m.folded) / 2, smoother(p));
    const spreadH = m.head + m.bandH + PACKS * m.pitch + m.gap + m.tail;
    const top = snap(mix(closedTop, Math.max(4, (H - spreadH) / 2), lead));
    part('head', () => sheet(top, top + m.head, 0, 0, [0, 0, 1, 1]));
    rect(0, top, top + m.head);
    const first = top + m.head, drawer = first + m.bandH;
    // the stack closes a little past its height and settles back
    const th = Math.max(3, Math.min(7.5, 5 - lagP * 16));
    const theta = Math.acos(5 / m.h), S = 0.85, Z = m.peek / 0.34;
    const labels: [number, number, number][] = [];
    let y = closedTop + m.head, z = 0;
    for (let i = 0; i < PANELS; i++) {
      const pk = Math.floor(i / LEAVES), j = i % LEAVES, s = spread[pk];
      // pleats close one after another, top first, and the lower ones trail while it moves
      const pi = clamp(p + (lagP * i) / PANELS);
      const q = smoother(pi * (1 + S) - (S * i) / (PANELS - 1));
      const a = q * theta, dy = q >= 1 ? th : m.h * Math.cos(a), d = Math.min(m.h * Math.sin(a), DEPTH);
      const z1 = i % 2 ? z + d : z - d, col = Math.floor(i / LEAVES), u0 = col / 4;
      // where this leaf goes in the drawer: leaf j of pack pk, front leaf first
      const ly = snap(drawer + pk * m.pitch + m.gap + m.edges * m.peek);
      const drop = lagK * (26 + 8 * pk);
      let y0 = mix(y, ly, s) + drop, y1 = mix(y + dy, ly + m.leaf, s) + drop;
      // in the drawer two leaves share one edge
      const edge = Math.round((j * m.edges) / (LEAVES - 1));
      const za = mix(z, -edge * Z, s), zb = mix(z1, -edge * Z, s);
      let v0 = j / LEAVES, dv = m.h / (PER * m.lh);
      // at rest the open sheet sits on whole pixels, and the text moves with it
      if (q <= 0 && s <= 0) {
        // both ends snap, so neighbours still meet and the texture maps one to one
        const a = snap(y0), b = snap(y1);
        v0 += (a - y0) / (PER * m.lh);
        dv = (b - a) / (PER * m.lh);
        y0 = a;
        y1 = b;
      }
      const len = Math.hypot(y1 - y0, zb - za), nrm: V = [0, (za - zb) / len, (y1 - y0) / len];
      const ink = smoother(((y1 - y0) / m.h - 0.06) / 0.2) * (1 - smoother((s - 0.35) / 0.4)); // text rides the leaf while it can still be read
      const rim = Math.max(s * (1 - edge * 0.12), smoother((q - 0.7) / 0.3) * (j ? 0.45 : 0.9));
      part('body', () => sheet(y0, y1, za, zb, [u0, v0, u0 + 0.25, v0 + dv], nrm, ink, q * (1 - s), rim, s * edge * 0.09));
      // the paper's own thickness along both edges
      if (s < 0.5)
        part('body', () => {
          for (const [x0, x1, shade] of [[m.x + m.sw, m.x + m.sw + 3, -0.2], [m.x - 2, m.x, 0.5]])
            quad([[x0, y0, za - 1], [x1, y0, za - 3], [x0, y1, zb - 1], [x1, y1, zb - 3]], [0, 0, 0, 0], [shade, nrm[1], nrm[2]], 0, q);
        });
      if (j === 0) {
        solid.set([m.x, y0, m.x + m.sw, y0], (pk + 1) * 4);
        if (s > 0.42) labels.push([pk, y0, za]); // the label keeps its own height, so it is never stretched
      }
      if (j === LEAVES - 1) {
        solid[(pk + 1) * 4 + 3] = Math.max(y0, y1) + 2;
        solid[(pk + 1) * 4 + 2] += m.edges * m.peek * 1.24 * s;
        faces[pk] = [m.x, snap(ly + drop), m.sw, m.leaf, m.edges * m.peek, m.edges];
      }
      y += dy + (j === LEAVES - 1 ? GAP * q : 0);
      z = z1;
      if (y > H + 60 && p <= 0 && k <= 0) break; // nothing below the edge to draw
    }
    const last = spread[PACKS - 1];
    const end = mix(y, drawer + PACKS * m.pitch + m.gap, last) + lagK * 56;
    const tz = z * (1 - last);
    part('tail', () => sheet(snap(end), snap(end) + m.tail, tz, tz, [0, 0, 1, 1]));
    rect(5, end, end + m.tail);
    bottom = end + m.tail;
    // the note wraps the stack as it closes, and steps up out of the way as the packs spread
    const wrap = smoother((p - 0.72) / 0.28);
    const bh = m.bandH * (0.72 + 0.28 * wrap), by = snap(mix((first + end) / 2 - bh / 2, first + 4, lead));
    const bz = 12 * (1 - lead), bx = m.x - 9 * (1 - lead), bw = m.sw + 18 * (1 - lead), low = by + bh - 6 * lead;
    for (const [pk, y0, za] of labels)
      // a hair in front of its pack, with the oblique shift of that hair undone so it lands on whole pixels
      fade('packs', () => {
        const x0 = m.x + 0.42, x1 = x0 + m.sw, a = y0 - 0.34, b = a + m.leaf, z = za + 1;
        quad([[x0, a, z], [x1, a, z], [x0, b, z], [x1, b, z]], [0, pk / PACKS, 1, (pk + 1) / PACKS], flat, 1, 0, spread[pk]);
      }, smoother((spread[pk] - 0.42) / 0.36), 0);
    if (wrap > 0) {
      const u = (bx - m.x) / m.sw;
      const crop = (3 * lead) / bh; // it gets shorter by cutting its margins, so the text is never squeezed
      const corner = (x: number, cy: number): V => [x + bz * 0.42, cy - bz * 0.34, bz];
      fade('band', () => quad([corner(bx, by), corner(bx + bw, by), corner(bx, low), corner(bx + bw, low)], [u, crop, u + bw / m.sw, 1 - crop], flat, 1, 0), wrap, 1);
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(floorP!.p);
    gl.uniform2f(floorP!.u('size'), W, H);
    gl.uniform1f(floorP!.u('scale'), canvas.height / H);
    gl.uniform1f(floorP!.u('t'), clock);
    gl.uniform4f(floorP!.u('area'), m.x, top, m.x + m.sw, end + m.tail);
    gl.uniform4fv(floorP!.u('solid[0]'), solid);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sheetP!.p);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.uniform2f(sheetP!.u('size'), W, H);
    gl.uniform1f(sheetP!.u('t'), clock);
    gl.uniform1f(sheetP!.u('alpha'), 1);
    gl.uniform1f(sheetP!.u('band'), 0);
    gl.uniform1f(sheetP!.u('open'), (1 - p) * (1 - k));
    gl.uniform4f(sheetP!.u('note'), bx, by, bx + bw, low);
    gl.uniform1f(sheetP!.u('noteA'), wrap * (1 - lead));
    // the running light follows whichever movement is half way
    const moving = k > 0.001 && k < 0.999 ? k : p;
    gl.uniform2f(sheetP!.u('sweep'), mix(-80, H + 80, moving), 4 * moving * (1 - moving));
    for (const [name, from, count] of solids) {
      gl.bindTexture(gl.TEXTURE_2D, tex[name]);
      gl.drawArrays(gl.TRIANGLES, from, count);
    }
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [name, from, count, alpha, band] of over) {
      gl.uniform1f(sheetP!.u('alpha'), alpha);
      gl.uniform1f(sheetP!.u('band'), band);
      gl.bindTexture(gl.TEXTURE_2D, tex[name]);
      gl.drawArrays(gl.TRIANGLES, from, count);
    }
    gl.bindVertexArray(null);
    // the handle covers what can be pulled, without reaching past the canvas and the page
    const left = Math.max(0, m.x - 12);
    const s = grab.style, height = Math.max(54, Math.min(end + m.tail, H - 4) - first);
    s.transform = `translate(${left}px, ${first}px)`;
    s.width = `${Math.min(m.sw + 24, W - left)}px`;
    s.height = `${Math.min(height, H - first)}px`;
  }

  // ---------- hand ----------
  function set(u: number) {
    manual = sy;
    target = at(u);
    idle = 0;
    words(step);
    host.wake();
  }
  const next = () => set((rest(target) + 1) % 3);
  let touch = false;
  button.addEventListener('click', () => live && next());
  grab.addEventListener('pointerdown', (e) => {
    touch = e.pointerType === 'touch';
    // a finger only taps: a swipe belongs to the page
    if (!live || touch || !e.isPrimary || e.button > 0) return;
    grab.setPointerCapture(e.pointerId);
    const u = P.x < 0.999 ? 2 - clamp(P.x) : clamp(K.x);
    drag = { y: e.clientY, u, to: u, lastY: e.clientY, t: e.timeStamp, v: 0, moved: false };
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
    if (!drag.moved) return;
    drag.v = (((e.clientY - drag.lastY) / Math.max(8, e.timeStamp - drag.t)) * 1000) / 200;
    drag.lastY = e.clientY;
    drag.t = e.timeStamp;
    set((drag.to = Math.min(2, Math.max(0, drag.u + (e.clientY - drag.y) / 200))));
  });
  const release = (e: PointerEvent) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) return e.type === 'pointerup' ? next() : undefined;
    // a pull goes where it was heading
    set(Math.round(Math.min(2, Math.max(0, d.to + (e.timeStamp - d.t < 90 ? d.v * 0.18 : 0)))));
  };
  grab.addEventListener('pointerup', release);
  grab.addEventListener('pointercancel', release);
  grab.addEventListener('lostpointercapture', release);
  grab.addEventListener('click', () => live && touch && next());

  addEventListener('scroll', () => {
    sy = scrollY;
    if (!live) return;
    place = locate();
    idle = 0;
    host.wake();
  }, { passive: true });
  addEventListener('resize', resized);

  if (import.meta.env.PUBLIC_SCENE_TEST)
    ((window as any).sceneTest ??= {}).fold = {
      quality: (q: number) => {
        forced = q;
        low = scale * Math.max(0.75, q);
        host.wake();
      },
      state: () => ({ renders, backing: [canvas.width, canvas.height], dpr: scale, p: P.x, k: K.x, vp: P.v, vk: K.v, target, rest: rest(target), manual: manual !== null, step, size: { W, H, ...m }, faces, bottom, spread, progress: progress(), geo: { ...geo } }),
    };

  return {
    async init() {
      root.dataset.started = '';
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
      if (gl) {
        sheetP = program(gl, VS, FS);
        floorP = program(gl, FULLSCREEN_VS, FLOOR_FS);
      }
      if (!gl || !sheetP || !floorP) {
        unlay();
        return false;
      }
      // only after reduced motion or a lost context: at load the inline script has done it
      if (root.dataset.motion === undefined)
        keep(locate(), () => {
          root.dataset.motion = '';
          root.fitPin();
        });
      vao = gl.createVertexArray();
      buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      [3, 2, 3, 4, 1].reduce((offset, size, i) => {
        gl!.enableVertexAttribArray(i);
        gl!.vertexAttribPointer(i, size, gl!.FLOAT, false, STRIDE * 4, offset * 4);
        return offset + size;
      }, 0);
      gl.bindVertexArray(null);
      tex = Object.fromEntries(['body', 'head', 'tail', 'band', 'packs'].map((name) => [name, texture(gl!)!]));
      await fontsReady(["450 16px 'Spline Sans Mono'", "600 16px 'Hanken Grotesk'"]);
      live = fresh = true;
      built = '';
      sy = scrollY;
      return true;
    },
    resize(size) {
      W = size.width;
      H = size.height;
      scale = size.dpr;
      // below three quarters the text turns to mush, so this scene stops there
      low = scale * Math.max(0.75, (import.meta.env.PUBLIC_SCENE_TEST && forced) || size.quality);
      const first = fresh;
      if (first) {
        fresh = false;
        watcher = new ResizeObserver(() => {
          place = locate();
          host.wake();
        });
        watcher.observe(document.body);
        // the window may have changed since the page was laid out
        root.fitPin();
        calm = 1;
      }
      measure();
      rebuild();
      if (first) {
        // no opening movement: it is already where the page is
        target = was = script();
        P.x = sp.x = target.p;
        K.x = sk.x = target.k;
        P.v = K.v = sp.v = sk.v = 0;
        words(script().step);
        place = locate();
      }
      idle = 0;
      // drawn in the same call, so a change of resolution never shows an empty canvas
      fit(calm < 0.3 ? low : scale);
      render();
    },
    draw(dt) {
      const s = script();
      if (manual !== null && !drag && Math.abs(sy - manual) > (pinned() ? 90 : 220)) manual = null;
      // paused, scroll picks a resting state instead of scrubbing
      if (manual === null) target = host.paused ? at(rest(s)) : { p: s.p, k: s.k };
      let moving = !!drag;
      const w = drag ? 16 : 7.2;
      for (const [o, loose, to] of [[P, sp, target.p], [K, sk, target.k]] as const) {
        if (host.paused) {
          o.x = loose.x = to;
          o.v = loose.v = 0;
          continue;
        }
        follow(o, to, w, dt);
        if (Math.abs(o.x - to) < 0.002 && Math.abs(o.v) < 0.02) {
          o.x = to;
          o.v = 0;
        } else moving = true;
        // under-damped, so it trails, overshoots once and settles
        for (let left = dt; left > 0; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120);
          loose.v += ((o.x - loose.x) * 200 - loose.v * 16) * h;
          loose.x += loose.v * h;
        }
        if (Math.abs(loose.x - o.x) < 0.0015 && Math.abs(loose.v - o.v) < 0.02) {
          loose.x = o.x;
          loose.v = o.v;
        } else moving = true;
      }
      idle = moving ? 0 : idle + dt;
      clock += dt;
      words(s.step);
      // a slow scroll changes the target by less than the springs notice, so that counts as movement too
      const moved = moving || target.p !== was.p || target.k !== was.k;
      was = target;
      calm = moved ? 0 : calm + dt;
      if (low < scale) {
        // a slow machine: less detail while it moves, then one sharp frame and no resting light
        if (dt === 0 || moved) {
          fit(dt === 0 ? scale : low);
          render();
          return moving;
        }
        // wait a moment, so that a slow scroll does not switch back and forth
        if (calm < 0.3) return true;
        if (fit(scale)) render();
        return false;
      }
      since += dt;
      // still paper: only the light moves, and 30 frames a second are enough for it
      if (fit(scale) || moving || dt === 0 || since > 0.03) {
        since = 0;
        render();
      }
      return moving || idle < 10;
    },
    finish() {},
    lost() {
      live = fresh = false;
      unlay();
      button.textContent = still;
      label = '';
      step = -1;
      steps.forEach((li) => li.classList.remove('quiet'));
      grab.removeAttribute('style');
      watcher?.disconnect();
      watcher = null;
      drag = manual = null;
      if (!gl) return;
      for (const t of Object.values(tex)) gl.deleteTexture(t);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      if (sheetP) gl.deleteProgram(sheetP.p);
      if (floorP) gl.deleteProgram(floorP.p);
      tex = {};
    },
  };
};

export default scene;
