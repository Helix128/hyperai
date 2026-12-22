// The water scene (contract: motion.ts). A lit body of water: the surface is a sum of
// linear waves (swell, ring packets from drops, ripples shed by the floating installer),
// so gradient and Laplacian are analytic: the gradient bends the floor, the Laplacian
// focuses the lamp into caustics. The ink is stateless strands, so every moment of the
// opening is a pure function of its time. Nothing moves at constant speed: the story
// uses curves and analytic springs, live input uses integrated springs that keep
// position and velocity, so an interruption continues from where it is.
import { fontsReady, FULLSCREEN_VS, program, texture, textCanvas, upload } from './gl';
import { clamp, follow, settle, smoother, type SceneFactory, type Size } from './motion';

const WATER_FS = `#version 300 es
precision highp float;
uniform vec2 size; uniform float scale, t, sum, light0, swell, zoom, inkOn;
uniform vec4 D[8];          // drop: x, y, age (s; negative while falling), strength
uniform vec4 front;         // story ring: centre, radius
uniform vec4 back, back2;   // recall rings: centre, radius
uniform vec4 wake;          // pointer: position, depth
uniform vec4 title;         // headline block: centre, half size
uniform vec4 reveal;        // opening: centre, radius (below 0: all open)
uniform vec4 box;           // installer: centre, half size
uniform vec4 calm;          // lede and command block: centre, half size
uniform vec4 V[5];          // text: headline, lede, command note, four lines, hint
uniform float Vk[5];        // how much each is meant to be read now
uniform float aside;        // 1 on wide screens: the reflections move off the text column
uniform float headInk, headStill; // the headline in the water: its strength, and refraction off
uniform sampler2D raw, head, ink;
out vec4 o;
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p)-b+8.; return length(max(d,0.))+min(max(d.x,d.y),0.)-8.; }
// wave packet radius: leaves fast, keeps slowing
float ringR(float a){ return 30. + 640.*(1.-exp(-a/1.15)) + 70.*a; }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec4 h = fract(sin(vec4(0,1,57,58)+dot(i,vec2(1,57)))*43758.5453);
  return mix(mix(h.x,h.y,f.x), mix(h.z,h.w,f.x), f.y); }
// gradient (xy) and laplacian (z) of the surface
vec3 surface(vec2 p){
  vec3 s = vec3(0);
  vec2 w = p + 26.*vec2(sin(p.y*.011+t*.23), sin(p.x*.009-t*.19));
  for (int i=0;i<7;i++){
    float f = float(i)*1.3, a = f*2.39996+.4, k = .016*pow(1.19,f);
    vec2 K = k*vec2(cos(a),sin(a));
    float ph = dot(K,w) + t*sqrt(k)*5.2 + f*1.7, A = .047/k;
    s.xy += A*K*cos(ph); s.z -= A*k*k*sin(ph);
  }
  for (int i=0;i<8;i++){
    vec4 d = D[i]; if (d.w <= 0.) continue;
    vec2 v = p-d.xy; float r = max(length(v),1.);
    if (d.z < 0.) {  // the surface gathers itself just before the drop lands
      float g = smoothstep(-.3, 0., d.z)*d.w, q2 = r*r/900.;
      if (q2 < 9.) { float A = 7.*g*exp(-q2); s.xy += A*2.*v/900.; s.z += A*4.*(1.-q2)/900.; }
      continue;
    }
    float x = r - ringR(d.z), wd = 26.+d.z*30.;
    if (abs(x) > wd*3.) continue;
    float k = .11, env = exp(-x*x/(wd*wd))*exp(-d.z*.85)*(1.-exp(-d.z*16.))*d.w/sqrt(1.+r/220.);
    float A = 5.2*env;
    s.xy += v/r * A*k*cos(k*x); s.z -= A*k*k*sin(k*x);
  }
  if (wake.z > 0.) { vec2 v = p-wake.xy; float q2 = dot(v,v)/1600.; if (q2 < 9.) { float A = 9.*wake.z*exp(-q2); s.xy += A*2.*v/1600.; s.z += A*4.*(1.-q2)/1600.; } }
  float b = sdBox(p-box.xy, box.zw);
  if (b > 0. && b < 190.){
    vec2 rq = p-box.xy, n = normalize(sign(rq)*max(abs(rq)-box.zw+8., 0.)+1e-5);
    float k = .12, A = 1.3*exp(-b/55.)*smoothstep(0.,14.,b)*(.6+.4*sin(p.x*.031+t*.8)*sin(p.y*.027-t*.6));
    b += 7.*sin(p.x*.023+t)+7.*sin(p.y*.029-t*1.3);
    s.xy += n*A*k*cos(k*b - t*2.4); s.z -= A*k*k*sin(k*b - t*2.4);
  }
  return s;
}
float inside(vec4 c, vec2 p, float soft){ return c.z <= 0. ? 0. : 1.-smoothstep(c.z-soft, c.z, length(p-c.xy)); }
float ringLine(vec4 c, vec2 p){ return c.z > 1. ? exp(-pow((length(p-c.xy)-c.z+18.)/2.6,2.))*.55*smoothstep(0.,60.,c.z) : 0.; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y*scale-gl_FragCoord.y)/scale;
  vec3 s = surface(p);
  vec3 n = normalize(vec3(-s.xy, 1.));
  vec2 bend = -s.xy*34.;                                  // Snell, small angle, depth in px
  float caus = 1./max(abs(1. + s.z*26.), .22);            // flux focusing
  // the lamp drifts to its place while it comes up; floor and surface are
  // pushed by different amounts, which reads as depth
  vec2 lamp = size*vec2(.3+.12*aside-.11*zoom,.12);
  vec2 mid = size*.5;
  float fall = 1./(1.+dot(p-lamp,p-lamp)/(size.x*size.x*.22+9e4));
  vec2 fp = mid + (p-mid)/(1.+.055*zoom) - vec2(0., 16.*zoom);
  float seen = reveal.z < 0. ? 1. : inside(reveal, p, 260.);
  float re = max(inside(back, p, 70.), inside(back2, p, 70.));
  // The headline steps back only well inside a recall ring; until then what the ring
  // brings is held off it, so it is never half faded over bright lines.
  float gone = smoothstep(.5, .95, re);
  float kept = 1. - (1.-smoothstep(-6.,46., sdBox(p-title.xy, title.zw)))*(1.-gone);
  // Under text the light is only turned down, never clipped, so every glint keeps its
  // shape and falloff. mirror: the lamp's reflections; glow: drop light and ink;
  // focus: the caustics, far the brightest thing a passing ring makes.
  const float MIRROR[5] = float[](.35, .56, .66, .62, .66);
  const float GLOW[5] = float[](.5, .88, .895, .8, .86);
  const float FOCUS[5] = float[](.82, .975, .975, .94, .96);
  float mirror = 0., glow = 0., focus = 0.;
  for (int i=0;i<5;i++){
    float m = Vk[i]*seen*(1.-smoothstep(-8.,110., sdBox(p-V[i].xy, V[i].zw)))*(i == 0 ? 1.-gone : i == 3 ? 1.-re : 1.);
    mirror = max(mirror, m*MIRROR[i]); glow = max(glow, m*GLOW[i]); focus = max(focus, m*FOCUS[i]);
  }
  // reflections are held harder while an impact swells the light
  mirror = 1.-min(1., mirror*(1.+1.2*swell)); glow = 1.-glow; focus = 1.-focus;
  // the floor
  // The floor and the original lines are lit by the focused light too: only its excess is held.
  float light = (.25+1.15*fall)*(.35+.65*(min(caus,1.)+max(caus-1.,0.)*focus))*light0;
  vec3 c = (vec3(.008,.012,.020) + vec3(.014,.030,.046)*light + vec3(.085,.17,.23)*pow(max(caus-.95,0.),1.35)*(.25+fall)*light0*focus)*(1.+swell*(.4+fall));
  // how far the dissolve front has passed: 0 untouched, 1 gone
  float fd = length(p-front.xy);
  float dis = front.z <= 0. ? 0. : smoothstep(-30., 230., front.z-fd);
  // the headline keeps a clearing: lines sink away before they reach it
  float hush = .03 + .97*kept;
  float quiet = 1. - .84*(1.-smoothstep(-20.,50., sdBox(p-calm.xy, calm.zw)));
  c = mix(c, c*.45, re);
  // inside a recall ring the lines come back exact: the water lies flat there
  vec2 rp = mix(fp + bend, p, re);
  float ra = texture(raw, rp/size).a*(1.-re);
  if (re > 0.) ra += texture(raw, p/size).a*re;
  c += ra*seen*hush*quiet*(1.-dis)*(1.-re)*vec3(.23,.34,.45)*(.4+.6*light);
  c += ra*re*quiet*vec3(.64,.79,.92)*glow*kept;
  if (dis > 0. && dis < 1. && re < 1.) {   // glyphs loosen and run before they are gone
    vec2 flow = vec2(noise(p*.018+t*.3), noise(p*.018+7.-t*.25))-.5;
    vec2 sm = rp + flow*dis*46. + (p-front.xy)/max(fd,1.)*dis*16.;
    float a = 0.; for (int i=0;i<5;i++){ vec2 o2 = vec2(cos(float(i)*1.2566), sin(float(i)*1.2566))*dis*7.; a += texture(raw, (sm+o2)/size).a; }
    c += vec3(.16,.55,.90)*a*.22*sin(3.14159*dis)*hush*quiet*(1.-re)*seen*focus;
  }
  // ink: a density field, read as dye in water (soft body, denser heart, halo)
  if (inkOn > 0.) {   // skipped once the water is clear: most of the page's life
    float loose = 1.-sum;
    vec2 warp = (vec2(noise(p*.028-t*.5), noise(p*.028+3.+t*.45))-.5)*20.*loose;
    vec2 ip = (p + bend*loose*.7 + warp)/size; vec2 px = 1./size;
    vec4 i0 = texture(ink, ip);
    float halo = 0.;
    for (int i=0;i<8;i++){ float a = float(i)*.785398; vec2 v = vec2(cos(a),sin(a)); halo += texture(ink, ip+v*px*(i<4?13.:13.*1.7)).r; }
    halo *= .125;
    float d0 = i0.r;
    vec3 dye = vec3(.016,.09,.19)*smoothstep(0.,.45,halo*1.8) + vec3(.07,.29,.50)*smoothstep(.02,.85,d0) + vec3(.34,.62,.82)*pow(d0,2.4)*.65 + vec3(-.02,.16,-.03)*i0.g;
    c += dye*(1.-re)*mix(1.,quiet*hush,.75*loose)*(1.+swell)*glow;
  }
  // shadow of the floating installer, cast away from the lamp
  vec2 off = (box.xy-lamp)*.07 + bend*.6;
  float shade = 1. - .78*(1.-smoothstep(-30.,70., sdBox(p-box.xy-off, box.zw)));
  // surface: Fresnel mirror of a dim softbox and the lamp's glint
  vec3 Vd = normalize(vec3((size*.5-p)/size.x, 1.3));
  vec3 R = reflect(-Vd, n);
  float softbox = smoothstep(.34,.06, length((R.xy/R.z - vec2(-.25+.09*aside,-.36))*vec2(.55,1.4)));
  vec3 H = normalize(normalize(vec3(lamp-p, 560.))+Vd);
  vec3 lampShine = vec3(.20,.29,.40)*softbox*.22*clamp(size.x/1400.,.35,1.) + vec3(.75,.88,1.)*pow(max(dot(n,H),0.), 420.)*.55;
  vec3 shine = vec3(0);
  // drops: the falling bead and its shadow; the bright crest of each ring
  float dim = 1.;
  for (int i=0;i<8;i++){
    vec4 d = D[i]; if (d.w < .5) continue;
    float r = length(p-d.xy);
    if (d.z < 0.){ float u = clamp(1.+d.z/.6,0.,1.), h = 1.-u*u; // falls under gravity
      dim *= 1.-.6*u*u*exp(-r*r/(400.+3000.*h));
      vec2 b = (p - d.xy + vec2(0, h*170.))*vec2(1., mix(.9,.38,u*u));
      shine += vec3(.8,.93,1.)*exp(-dot(b,b)/22.)*smoothstep(0.,.3,u); }
    else {
      float rr = ringR(d.z), on = 1.-exp(-d.z*22.);
      shine += vec3(.35,.68,1.)*exp(-pow((r-rr)/(3.5+d.z*5.),2.))*exp(-d.z*1.9)*.5*d.w*on;
      shine += vec3(.8,.93,1.)*exp(-r*r/(300.+d.z*4000.))*exp(-d.z*7.)*on;
    }
  }
  shine += vec3(.42,.77,1.)*(ringLine(back,p)+ringLine(back2,p))*glow*glow*kept;
  c = c*shade*dim + lampShine*mirror + shine*glow;
  // the headline, lit on the floor (r: glyphs, g: their blurred shadow)
  vec2 hb = bend*(1.-headStill);
  vec2 hp = mid + (p-mid)/(1.+.012*zoom) + hb*.28;
  float ha = texture(head, hp/size).r * seen * (1.-.86*gone) * headInk;
  float hsh = texture(head, (hp+hb*.22-vec2(10,18))/size).g;
  c *= 1.-.55*hsh*seen*(1.-ha);
  c = mix(c, vec3(.80,.87,.96)*(.80+.12*fall+.16*min(caus,2.)+.3*swell), ha);
  c *= 1.-.55*smoothstep(size.y-160., size.y, p.y)*(1.-re);
  c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;
  o = vec4(c,1);
}`;

const INK_VS = `#version 300 es
in vec4 a;  // start xy, end xy
in vec4 b;  // control xy, position along the strand, side
in vec2 c;  // departure (s after the second drop), random
uniform vec2 size; uniform float t, since, fade, zoom;
out vec2 v;  // side, density
out float mint;
// under-damped just enough to arrive with weight
float spr(float x){ if (x <= 0.) return 0.; float z=.8, w=3.3, wd=w*sqrt(1.-z*z); return 1.-exp(-z*w*x)*(cos(wd*x)+z*w/wd*sin(wd*x)); }
vec2 at(float u, float side, out float k, out float age){
  age = since - c.x - u*.42;                    // the tail drags behind the head
  k = spr(age);
  vec2 mid = size*.5;
  vec2 from = mid + (a.xy + vec2(u*side, 0.) - mid)*(1.+.055*zoom) + vec2(0, 16.*zoom);
  vec2 to = a.zw + vec2(u*side, 0.);
  float m = 1.-k;
  vec2 p = m*m*from + 2.*m*k*b.xy + k*k*to;
  float sw = sin(3.14159*clamp(k,0.,1.));
  vec2 n = p*.0105 + c.y*1.7;
  p += vec2(sin(n.y*1.9+t*1.1)+.5*sin(n.y*4.1-n.x*1.3), cos(n.x*1.7-t*.8)+.5*cos(n.x*3.1+n.y*1.9))*sw*30.;
  return p;
}
void main(){
  float u = b.z, side = b.w, k, age, k2, a2;
  float len = 70. + 90.*fract(c.y*7.3);          // text-line sized strand
  vec2 p = at(u, len, k, age), q = at(u+.03, len, k2, a2);
  vec2 tg = q-p; vec2 nr = vec2(-tg.y, tg.x)/max(length(tg), 1e-3);
  float sw = sin(3.14159*clamp(k,0.,1.));
  float w = (5. + 27.*sw*(.5+.5*sin(u*5.+c.y*31.)*sin(u*5.+c.y*31.))) * (.35+.65*sin(3.14159*clamp(u*.9+.05,0.,1.)));
  p += nr*side*w;
  gl_Position = vec4(p/size*2.-1., 0, 1);
  v = vec2(side, smoothstep(-.18,.35,age) * mix(.46,.21,sw) * fade * smoothstep(0.,.12,u) * smoothstep(1.,.82,u));
  mint = step(.86, fract(c.y*3.7))*sw;
}`;

const INK_FS = `#version 300 es
precision mediump float; in vec2 v; in float mint; out vec4 o;
void main(){ float d = v.y*exp(-v.x*v.x*3.2)*(1.-v.x*v.x); o = vec4(d, d*mint, 0., d); }`;

// ---------- the opening, in seconds ----------
//  0.00 - 0.55  still water, the lamp comes up, the view starts its slow push
//  0.35 - 0.95  the first drop falls; the surface gathers under it
//  0.95 - 2.10  impact: light swells, the page opens fast and settles slowly
//  1.20 - 2.20  slow: the 251 lines read through the water; second drop falls
//  2.20 - 4.15  impact: lines loosen, strands lift, gather, accelerate
//  4.10 - 5.50  the four lines resolve one after another as the ink thins
//  4.70 - 7.00  label, then button; everything comes to rest
const END = 7;
const T1 = 0.95;
const T2 = 2.2;
const pulse = (a: number) => (a <= 0 ? 0 : (1 - Math.exp(-a / 0.07)) * Math.exp(-a / 0.65));
const done = (x: number) => (x > 0.996 ? 1 : x);

function score(t: number) {
  const fin = t >= END;
  const step = (from: number, w: number) => (fin ? 1 : done(settle(t - from, w)));
  return {
    light: fin ? 1 : 0.3 + 0.7 * settle(t + 0.15, 2.3),
    swell: fin ? 0 : 0.75 * pulse(t - T1) + 0.55 * pulse(t - T2),
    zoom: fin ? 0 : 1 - settle(t, 0.95),
    reveal: settle(t - T1, 5) * 1.12, // of the farthest corner
    front: fin ? 1.2 : 1 - Math.exp(-Math.pow(Math.max(0, t - T2) / 1.15, 1.7)),
    sum: step(3.9, 2.6), // ink settling under the surface
    lines: [0, 1, 2, 3].map((i) => step(4.1 + i * 0.15, 4.2)),
    inkFade: fin ? 0 : 1 - settle(t - 4.5, 3.1),
    head: step(4.7, 4),
    foot: step(5, 4),
  };
}

type Box = [x: number, y: number, w: number, h: number];
type Point = { x: number; y: number };
type Spring = { x: number; v: number };
interface Ring extends Point {
  full: boolean;
  open: boolean;
  at: number;
  max: number;
  r: Spring;
}
const half = ([x, y, w, h]: Box) => [x + w / 2, y + h / 2, w / 2, h / 2] as const;
const NONE: Box = [-999, -999, 2, 2];

const scene: SceneFactory = (host) => {
  const { root, canvas } = host;
  const html = document.documentElement;
  const page = window as unknown as { openingStart?: number; openingBeat?: () => void; sceneTest?: Record<string, unknown> };
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const h1 = q('h1'), lede = q('.lede'), cta = q('[data-cta]'), summary = q('.summary'), term = q('[data-term]');
  const resultHead = q('.result-head'), foot = q('.result-foot'), recall = q<HTMLButtonElement>('[data-recall]'), hint = q('.hint');
  const lines = [...summary.children] as HTMLElement[];
  const masked = [document.querySelector<HTMLElement>('.site-header'), ...root.querySelectorAll<HTMLElement>(':scope > :not(canvas)')].filter(Boolean) as HTMLElement[];

  let gl: WebGL2RenderingContext | null = null;
  let water: NonNullable<ReturnType<typeof program>>, inkP: NonNullable<ReturnType<typeof program>>;
  let tex: { raw: WebGLTexture; head: WebGLTexture; ink: WebGLTexture };
  let fbo: WebGLFramebuffer, vao: WebGLVertexArrayObject, buffer: WebGLBuffer;
  let W = 0, H = 0, ratio = 1, scale = 1, maxSize = 4096, count = 0;
  let view: Size = { width: 0, height: 0, dpr: 1, quality: 1 };
  let box = { term: NONE, title: NONE, lede: NONE, cta: NONE, calm: NONE, head: NONE, hint: NONE, sum: NONE, om: NONE, read: [NONE, NONE, NONE, NONE, NONE] };
  let offsets: Point[] = [];
  let first = { x: 0, y: 0 }, second = { x: 0, y: 0 };

  let story = END, clock = 11, idle = 0, nextDrop = 0, last = 0, held = 0;
  let rush = false, opening = false, age = 0, bare = false, frozen = false, noLetters = false;
  const rate: Spring = { x: 1, v: 0 }, pace: Spring = { x: 1, v: 0 }, swap: Spring = { x: 0, v: 0 };
  /** 1 when the page's own headline should stand in for the one in the water. */
  const low = () => (view.quality < 1 && story >= END && !rings.length ? 1 : 0);
  let drops: (Point & { at: number; w: number })[] = [];
  let rings: Ring[] = [];
  const stir = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, a: { x: 0, v: 0 }, to: null as Point | null };

  const far = ({ x, y }: Point) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
  const frontMax = () => far(second) * 1.06 + 120;
  const endOpening = () => {
    opening = false;
    html.classList.remove('opening');
  };

  // ---------- layout: text textures and strands, read from the page ----------
  const rel = (el: Element, base = root.getBoundingClientRect()): Box => {
    const r = el.getBoundingClientRect();
    return [r.left - base.left, r.top - base.top, r.width, r.height];
  };
  const sheet = () => {
    const x = textCanvas(W, H, ratio);
    x.fillStyle = '#fff';
    return x;
  };

  /** Draws an element's text where layout put it, one glyph at a time. */
  function drawText(x: CanvasRenderingContext2D, el: Element) {
    const base = root.getBoundingClientRect(), r = document.createRange();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n: Text; (n = walk.nextNode() as Text); ) {
      const cs = getComputedStyle(n.parentElement!);
      x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = x.measureText('Hg'), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      for (let i = 0; i < n.length; i++) {
        r.setStart(n, i);
        r.setEnd(n, i + 1);
        const b = r.getBoundingClientRect();
        if (b.width) x.fillText(n.data[i], b.left - base.left, b.top - base.top + (b.height + asc - desc) / 2);
      }
    }
  }

  /** The box around the text of some elements, not around the blocks that hold it. */
  function bounds(...els: Element[]): Box {
    const base = root.getBoundingClientRect(), r = document.createRange();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of els) {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n: Node | null; (n = walk.nextNode()); ) {
        r.selectNodeContents(n);
        for (const b of r.getClientRects()) {
          if (!b.width) continue;
          [x0, y0, x1, y1] = [Math.min(x0, b.left), Math.min(y0, b.top), Math.max(x1, b.right), Math.max(y1, b.bottom)];
        }
      }
    }
    return x1 < x0 ? NONE : [x0 - base.left, y0 - base.top, x1 - x0, y1 - y0];
  }

  /** The visual lines of the summary, as boxes. */
  function textRows(el: Element) {
    const base = root.getBoundingClientRect(), rows: { x: number; y: number; w: number }[] = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    for (let n: Node | null; (n = walk.nextNode()); ) {
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.width < 2) continue;
        const y = b.top + b.height / 2 - base.top, x = b.left - base.left;
        const row = rows.find((o) => Math.abs(o.y - y) < 6);
        if (row) {
          const right = Math.max(row.x + row.w, x + b.width);
          row.x = Math.min(row.x, x);
          row.w = right - row.x;
        } else rows.push({ x, y, w: b.width });
      }
    }
    return rows;
  }

  function layout() {
    ratio = Math.min(view.dpr, maxSize / Math.max(W, H));
    for (const li of lines) li.style.transform = '';
    const base = root.getBoundingClientRect();
    const l = rel(lede, base), c = rel(cta, base);
    box = {
      term: rel(term, base),
      title: rel(h1, base),
      lede: l,
      cta: c,
      calm: [Math.min(l[0], c[0]), l[1], Math.max(l[2], c[2]), c[1] + c[3] - l[1]],
      head: rel(resultHead, base),
      hint: rel(hint, base),
      sum: rel(summary, base),
      om: rel(q('.om'), base),
      read: [bounds(h1), bounds(lede), bounds(q('.note'), q('.os')), bounds(resultHead, summary), bounds(hint)],
    };
    offsets = masked.map((el) => {
      const [x, y] = rel(el, base);
      return { x, y };
    });
    // The first drop lands in the first view, above the four lines; the second among them.
    const result = rel(q('.result'), base);
    first = { x: W * (W > 990 ? 0.42 : 0.62), y: Math.min(result[1] - 30, innerHeight * 0.66) };
    second = { x: box.sum[0] + Math.min(box.sum[2] * 0.34, 420), y: Math.min(box.sum[1] + box.sum[3] / 2, innerHeight * 0.82) };

    // All the original lines, in columns across the floor.
    const raw = document.querySelector('[data-raw]')!.textContent!.trimEnd().split('\n');
    const cols = W > 1100 ? 4 : W > 760 ? 3 : 2, rows = Math.ceil((raw.length - 1) / cols);
    const colW = (W - 24) / cols, lh = (H - 24) / (rows + 1), fs = Math.min(lh * 0.86, colW / 45 / 0.6, 13);
    const rx = sheet();
    const mono = getComputedStyle(summary).fontFamily;
    rx.font = `400 ${fs}px ${mono}`;
    rx.textBaseline = 'middle';
    const slots = raw.slice(0, -1).map((_, i) => ({ x: 16 + Math.floor(i / rows) * colW, y: 12 + ((i % rows) + 0.5) * lh }));
    slots.forEach((o, i) => rx.fillText(raw[i], o.x, o.y, colW - 14));
    rx.font = `700 ${fs}px ${mono}`;
    rx.fillText(raw[raw.length - 1], 16, 12 + (rows + 0.5) * lh, W - 32);
    upload(gl!, tex.raw, bare ? document.createElement('canvas') : rx.canvas);

    // Headline: glyphs in red, a pre-blurred copy for its shadow in green.
    const hx = sheet(), tx = sheet();
    if (!bare) drawText(tx, h1);
    hx.fillStyle = '#000';
    hx.fillRect(0, 0, W, H);
    hx.globalCompositeOperation = 'lighter';
    for (const [color, blur] of [['#f00', 'none'], ['#0f0', 'blur(12px)']]) {
      const x = sheet();
      x.drawImage(tx.canvas, 0, 0, W, H);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = color;
      x.fillRect(0, 0, W, H);
      hx.filter = blur;
      hx.drawImage(x.canvas, 0, 0, W, H);
    }
    upload(gl!, tex.head, hx.canvas);
    strands(slots, textRows(summary), fs * 0.6 * 43);
    for (const r of rings) if (r.full) r.max = far(r) + 90;
  }

  /** Ink: each strand lifts off a line of the original and lands on a line of the summary. */
  function strands(slots: Point[], rows: { x: number; y: number; w: number }[], lineW: number) {
    const n = bare || !rows.length ? 0 : W < 700 ? 64 : 150, NODES = 30;
    let state = 7;
    const rand = () => (state = (state * 48271) % 2147483647) / 2147483647;
    const total = rows.reduce((a, r) => a + r.w, 0);
    const dst = rows.flatMap((r, j) => {
      const m = n && Math.max(3, Math.round((n * r.w) / total));
      return Array.from({ length: m }, (_, i) => ({ x: r.x - 40 + ((r.w - 60) * i) / (m - 1), y: r.y + (rand() - 0.5) * 7, j, r }));
    });
    dst.sort((a, b) => a.x - b.x);
    const src = dst.map((_, i) => slots[Math.floor(((i + rand()) * slots.length) / dst.length)]).sort((a, b) => a.x - b.x);
    const reach = frontMax();
    const data: number[] = [];
    dst.forEach((d, i) => {
      const s = src[i], k = rand(), sx = s.x + rand() * lineW * 0.4, sy = s.y;
      // Leaves when the front reaches it (the inverse of the front curve).
      const dist = Math.min(0.93, Math.hypot(sx - second.x, sy - second.y) / reach);
      const leave = Math.min(1.7, 1.15 * Math.pow(-Math.log(1 - dist), 1 / 1.7)) + k * 0.22;
      // Strands bound for one line share a bend, so they run together as a current.
      const cx = d.r.x + d.r.w * (0.18 + 0.2 * d.j) + (sx - d.r.x) * 0.28 + (k - 0.5) * 60;
      const cy = d.r.y - 150 + 55 * d.j + (sy - d.r.y) * 0.22;
      const v = (u: number, side: number) => data.push(sx, sy, d.x, d.y, cx, cy, u, side, leave, k);
      for (let m = 0; m < NODES; m++) {
        const u0 = m / NODES, u1 = (m + 1) / NODES;
        v(u0, -1); v(u0, 1); v(u1, -1); v(u1, -1); v(u0, 1); v(u1, 1);
      }
    });
    count = data.length / 10;
    const g = gl!;
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW);
    for (const [name, size, offset] of [['a', 4, 0], ['b', 4, 16], ['c', 2, 32]] as const) {
      const at = g.getAttribLocation(inkP.p, name);
      g.enableVertexAttribArray(at);
      g.vertexAttribPointer(at, size, g.FLOAT, false, 40, offset);
    }
    g.bindVertexArray(null);
  }

  // Lower resolution on slow machines, but not while the original lines are on show.
  const wanted = () => Math.min(view.dpr * (rings.length ? 1 : view.quality), maxSize / Math.max(W, H));
  function backing() {
    const g = gl!;
    scale = wanted();
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    g.bindTexture(g.TEXTURE_2D, tex.ink);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, Math.ceil((W * scale) / 2), Math.ceil((H * scale) / 2), 0, g.RGBA, g.UNSIGNED_BYTE, null);
    g.bindFramebuffer(g.FRAMEBUFFER, fbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex.ink, 0);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }

  // ---------- time ----------
  function advance(dt: number) {
    if (story < END) {
      // Slow first frames are made up by running a little faster, never so much that
      // the original lines cannot be read. Any input speeds time up too. Both go
      // through a spring, so nothing cuts.
      follow(rate, rush ? 14 : 1 + Math.min(0.35, Math.max(0, age - story - 0.1)), rush ? 14 : 6, dt);
      story = Math.min(END, story + dt * rate.x);
    }
    if (story >= END) rush = false;
    follow(swap, low(), 4, dt);
    idle += dt;
    const quiet = story >= END && idle > 6 && !rings.length;
    follow(pace, quiet ? 0.45 : 1, 1.2, dt); // the water slows, it does not stop
    clock += dt * pace.x;
    drops = drops.filter((d) => clock - d.at < 4);
    if (quiet && clock > nextDrop) {
      // Now and then, one small drop.
      if (nextDrop) drops.push({ x: W * (0.1 + 0.8 * Math.random()), y: H * (0.55 + 0.35 * Math.random()), at: clock + 0.5, w: 0.3 });
      nextDrop = clock + 4 + 3 * Math.random();
    }
    for (const r of rings) {
      if (!r.full && r.open && clock - r.at > 3.6) r.open = false;
      follow(r.r, r.open ? r.max : 0, r.open ? (r.full ? 3.4 : 5) : 4.2, dt);
    }
    rings = rings.filter((r) => r.open || r.r.x > 1);
    if (stir.to) {
      const bx = stir.x.x, by = stir.y.x;
      follow(stir.x, stir.to.x, 14, dt);
      follow(stir.y, stir.to.y, 14, dt);
      follow(stir.a, Math.min(1, Math.hypot(stir.x.x - bx, stir.y.x - by) / dt / 500), 7, dt);
    }
    return quiet && !drops.length;
  }

  // ---------- one frame ----------
  function render() {
    const g = gl!;
    if (scale !== wanted()) backing();
    const t = story, v = score(t);
    const D = new Float32Array(32);
    const list: number[][] = [];
    if (t < END) {
      if (t > T1 - 0.6) list.push([first.x, first.y, t - T1, 1]);
      if (t > T2 - 0.6) list.push([second.x, second.y, t - T2, 1.25]);
    }
    for (const d of drops) list.push([d.x, d.y, clock - d.at, d.w]);
    list.slice(-8).forEach((d, i) => D.set(d, i * 4));

    // The page opens from the first drop.
    const radius = v.reveal * (far(first) + 160); // 160: the soft edge
    if (opening) {
      masked.forEach((el, i) => {
        el.style.setProperty('--x', `${first.x - offsets[i].x}px`);
        el.style.setProperty('--y', `${first.y - offsets[i].y}px`);
        el.style.setProperty('--r', `${radius}px`);
      });
      if (v.reveal > 1.08 || t >= END) endOpening();
    }

    // Recall rings: spring radius, open towards max, closed towards 0.
    const B = [[0, 0, 0, 0], [0, 0, 0, 0]];
    rings.slice(-2).forEach((r, i) => (B[i] = [r.x, r.y, Math.max(0, r.r.x), 0]));
    const cover = smoother(rings.reduce((m, r) => (r.full ? Math.max(m, clamp(r.r.x / (W * 0.7))) : m), 0));

    // The four lines are real text; the ink hands over to them, line by line.
    const fade = (el: HTMLElement, k: number) => (el.style.opacity = k < 1 ? String(k) : '');
    lines.forEach((li, i) => {
      const k = v.lines[i];
      fade(li, k);
      li.style.transform = k < 1 ? `translateY(${(1 - k) * 9}px)` : '';
    });
    fade(foot, v.foot);
    fade(resultHead, v.head * (1 - cover));
    // The copy steps back while the whole original is on show.
    fade(lede, 1 - 0.86 * cover);
    fade(cta, 1 - 0.86 * cover);
    // Where a ring brings the original back, the small text over it steps out of the way.
    ([[summary, box.sum], [resultHead, box.head], [hint, box.hint]] as const).forEach(([el, [x, y]]) => {
      const holes = B.filter((b) => b[2] > 1).map((b) => `radial-gradient(circle at ${b[0] - x}px ${b[1] - y}px,#0000 ${b[2] - 70}px,#000 ${b[2]}px)`);
      el.style.maskImage = holes.join(',');
      el.style.maskComposite = holes.length > 1 ? 'intersect' : '';
    });

    const inkOn = t > T2 - 0.2 && t < END && v.inkFade > 0.004 && count > 0;
    g.bindFramebuffer(g.FRAMEBUFFER, fbo);
    g.viewport(0, 0, Math.ceil((W * scale) / 2), Math.ceil((H * scale) / 2));
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT);
    if (inkOn) {
      g.useProgram(inkP.p);
      g.bindVertexArray(vao);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR);
      g.uniform2f(inkP.u('size'), W, H);
      g.uniform1f(inkP.u('t'), t);
      g.uniform1f(inkP.u('since'), t - T2);
      g.uniform1f(inkP.u('zoom'), v.zoom);
      g.uniform1f(inkP.u('fade'), v.inkFade);
      g.drawArrays(g.TRIANGLES, 0, count);
      g.disable(g.BLEND);
      g.bindVertexArray(null);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, canvas.width, canvas.height);
    g.useProgram(water.p);
    (['raw', 'head', 'ink'] as const).forEach((n, i) => {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, tex[n]);
      g.uniform1i(water.u(n), i);
    });
    g.activeTexture(g.TEXTURE0);
    g.uniform2f(water.u('size'), W, H);
    g.uniform1f(water.u('scale'), scale);
    g.uniform1f(water.u('inkOn'), inkOn ? 1 : 0);
    g.uniform1f(water.u('t'), clock);
    g.uniform1f(water.u('sum'), v.sum);
    g.uniform1f(water.u('light0'), v.light);
    g.uniform1f(water.u('swell'), v.swell);
    g.uniform1f(water.u('zoom'), v.zoom);
    g.uniform4fv(water.u('D'), D);
    g.uniform4f(water.u('front'), second.x, second.y, t >= END ? frontMax() : v.front * frontMax(), 0);
    g.uniform4fv(water.u('back'), B[0]);
    g.uniform4fv(water.u('back2'), B[1]);
    g.uniform4f(water.u('wake'), stir.x.x, stir.y.x, Math.max(0, stir.a.x), 0);
    g.uniform4f(water.u('reveal'), first.x, first.y, opening ? Math.max(0.01, radius) : -1, 0);
    g.uniform4f(water.u('box'), ...half(bare ? NONE : box.term));
    g.uniform4f(water.u('calm'), ...half(bare ? NONE : box.calm));
    g.uniform4f(water.u('title'), ...half(bare ? NONE : box.title));
    g.uniform4fv(water.u('V'), (bare ? [NONE, NONE, NONE, NONE, NONE] : box.read).flatMap(half));
    g.uniform1fv(water.u('Vk'), [1, 1 - cover, 1 - cover, v.lines[0], v.foot]);
    g.uniform1f(water.u('aside'), W > 990 ? 1 : 0);
    // At lower resolution the headline would blur, so after the opening the page's own
    // text takes over: first the refraction settles, then one fades into the other.
    g.uniform1f(water.u('headStill'), smoother(swap.x * 2));
    const own = smoother(swap.x * 2 - 1);
    g.uniform1f(water.u('headInk'), noLetters ? 0 : 1 - own);
    h1.style.setProperty('--own', `${own * 100}%`);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  // ---------- input ----------
  const running = () => gl !== null && root.hasAttribute('data-running');
  function skip() {
    if (!running() || story >= END) return;
    if (host.paused) {
      story = END;
      endOpening();
    } else rush = true;
    host.wake();
  }
  function wakeUp() {
    idle = 0;
    host.wake();
  }
  function openRing(x: number, y: number, full: boolean) {
    skip();
    const snap = host.paused;
    const max = full ? far({ x, y }) + 90 : Math.min(340, W * 0.6);
    for (const r of rings) {
      r.open = false;
      if (snap) r.r.x = 0;
    }
    // A push, so it answers at once.
    rings.push({ x, y, full, max, open: true, at: clock, r: { x: snap ? max : 0, v: snap ? 0 : max * 0.9 } });
    if (rings.length > 2) rings.shift();
    wakeUp();
  }
  function label(on: boolean) {
    recall.setAttribute('aria-pressed', String(on));
    recall.textContent = on ? recall.dataset.hide! : recall.dataset.show!;
  }
  recall.addEventListener('click', () => {
    if (!running()) return;
    if (recall.getAttribute('aria-pressed') === 'true') {
      for (const r of rings) {
        r.open = false;
        if (host.paused) r.r.x = 0;
      }
      if (host.paused) rings = [];
      label(false);
      document.querySelector('[data-status]')!.textContent = '';
      return wakeUp();
    }
    skip();
    const top = rings[rings.length - 1];
    if (top?.full && top.r.x > 1) {
      top.open = true; // turn it around where it is
      wakeUp();
    } else openRing(box.om[0] + 60, box.om[1] + 10, true);
    label(true);
    document.querySelector('[data-status]')!.textContent = root.dataset.restored!;
  });
  const point = (e: MouseEvent) => {
    const b = root.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  root.addEventListener('click', (e) => {
    // Links, buttons, the text blocks and a text selection keep their own meaning.
    if (!running() || (e.target as Element).closest('a, button, [data-term], .cmd, .summary, .lede, h1') || !getSelection()!.isCollapsed) return;
    const p = point(e);
    drops.push({ ...p, at: clock, w: 1 });
    if (drops.length > 6) drops.shift();
    label(false);
    openRing(p.x, p.y, false);
  });
  root.addEventListener('pointermove', (e) => {
    if (!running() || host.paused || e.pointerType === 'touch') return;
    const p = point(e);
    if (!stir.to) [stir.x.x, stir.y.x] = [p.x, p.y];
    stir.to = p;
    idle = Math.min(idle, 3);
    host.wake();
  });
  for (const type of ['keydown', 'wheel', 'touchstart', 'pointerdown']) addEventListener(type, skip, { passive: true });

  // Text can change without the canvas changing size: the system switch, large text, and a
  // font that arrives late, which can leave every box as it was.
  const redraw = () => {
    if (!running() || !W) return;
    layout();
    host.wake();
  };
  document.fonts.addEventListener('loadingdone', redraw);
  const watch = new ResizeObserver(redraw);
  for (const el of [q('.intro-text'), cta, q('.result'), term]) watch.observe(el);

  if (import.meta.env.PUBLIC_SCENE_TEST) {
    (page.sceneTest ??= {}).water = {
      score,
      /** Draws one moment of the story and holds it there, at full quality. */
      seek(t: number, at = 11 + t) {
        frozen = true;
        story = t;
        clock = at;
        view = { ...view, quality: 1 };
        opening = t < END && score(t).reveal <= 1.08;
        html.classList.toggle('opening', opening);
        render();
      },
      quality(value: number) {
        view = { ...view, quality: value };
        backing();
        host.wake();
      },
      /** Takes the headline's letters out of the water, to measure what is behind them. */
      letters(on: boolean) {
        noLetters = !on;
        render();
      },
      state: () => ({ head: swap.x, story, rate: rate.x, opening, clock, drops: drops.length, rings: rings.map((r) => ({ x: r.x, y: r.y, full: r.full, open: r.open, r: r.r.x })) }),
      /** Only the water, at rest: what public/home/water.webp is taken from. */
      bare() {
        bare = true;
        story = END;
        clock = 11;
        drops = [];
        rings = [];
        layout();
        render();
      },
    };
  }

  return {
    async init() {
      const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
      if (!context || context.isContextLost()) {
        endOpening();
        return false;
      }
      await fontsReady([h1, lede, summary].map((el) => `700 16px ${getComputedStyle(el).fontFamily}`));
      const a = program(context, FULLSCREEN_VS, WATER_FS), b = program(context, INK_VS, INK_FS);
      if (!a || !b) return false;
      gl = context;
      [water, inkP] = [a, b];
      tex = { raw: texture(gl), head: texture(gl), ink: texture(gl) };
      fbo = gl.createFramebuffer();
      vao = gl.createVertexArray();
      buffer = gl.createBuffer();
      maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      W = H = last = 0;
      // The inline script in Hero.astro decided; it gives up by itself when this comes too late.
      // Scrolled past on a reload, there is nothing to open.
      opening = html.classList.contains('opening') && canvas.getBoundingClientRect().bottom > 0;
      story = opening ? 0 : END;
      if (!opening) endOpening();
      return true;
    },
    resize(size) {
      const same = size.width === W && size.height === H && size.dpr === view.dpr;
      view = size;
      W = size.width;
      H = size.height;
      // A step in quality only changes the buffers, not the text.
      if (!same) layout();
      backing();
    },
    draw(dt) {
      // Wall clock, so the time limits hold on slow machines; motion.ts caps dt lower.
      const now = performance.now();
      const step = dt && Math.min(0.6, last ? (now - last) / 1000 : dt);
      last = dt ? now : 0;
      page.openingBeat?.();
      // Time since first paint, to know how far behind the opening is. Too late to
      // play it with its beats and still show the text in time: skip it. The same when the
      // page is already uncovered, by a key or a tap that came before this frame.
      if (story < END && !age) {
        age = (now - (page.openingStart ?? now)) / 1000;
        if (age > 0.8 || !html.classList.contains('opening')) {
          story = END;
          endOpening();
        }
      } else if (story < END) age += step;
      if (host.paused) swap.x = low();
      if (frozen) return render(), true;
      const calm = step ? advance(step) && story >= END : false;
      // 30 fps is plenty for a still pool.
      held += step;
      if (calm && held < 0.03) return true;
      held = 0;
      render();
      return true;
    },
    finish() {
      story = END;
      rush = false;
      endOpening();
      swap.x = low();
      for (const r of rings) r.r = { x: r.open ? r.max : 0, v: 0 };
    },
    lost() {
      gl = null;
      story = END;
      rings = [];
      drops = [];
      stir.to = null;
      stir.a = { x: 0, v: 0 };
      endOpening();
      for (const el of masked) for (const name of ['--x', '--y', '--r']) el.style.removeProperty(name);
      for (const el of [...lines, foot, resultHead, lede, cta]) el.style.opacity = el.style.transform = '';
      for (const el of [summary, resultHead, hint]) el.style.maskImage = el.style.maskComposite = '';
      h1.style.removeProperty('--own');
      swap.x = swap.v = 0;
      recall.removeAttribute('aria-pressed');
      recall.textContent = recall.dataset.show!;
    },
  };
};

export default scene;
