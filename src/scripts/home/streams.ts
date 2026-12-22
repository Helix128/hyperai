// The streams scene: one request as lilac ink that splits, is reviewed, joins and reaches main.
// Contract: motion.ts. The order of events is the order of height on the page, so one front,
// driven by scroll, tells the story and nothing lower can start before what is above it.
import { FULLSCREEN_VS, program } from './gl';
import { clamp, follow, type SceneFactory } from './motion';

const FS = `#version 300 es
precision highp float;
uniform vec2 res, gate; uniform float t, f, s, lane;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), q=fract(p); q=q*q*(3.-2.*q);
  return mix(mix(hash(i),hash(i+vec2(1,0)),q.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),q.x), q.y); }
float fbm(vec2 p){ return .57*noise(p) + .29*noise(p*2.1+7.1) + .14*noise(p*4.3+3.7); }
float bell(float x){ return exp(-x*x); }
// 0 limiter, 1 api guide, 2 main, 3 middleware: it leaves main only after the first two have rejoined it
float path(float y, int i){
  if (i == 2) return .5;
  if (i == 3) return mix(mix(.5, .5+lane, smoothstep(.625,.725,y)), .5, smoothstep(.87,.965,y));
  float side = i == 0 ? -lane : lane;
  return mix(mix(.5, .5+side, smoothstep(.02,.16,y)), .5, smoothstep(.45,.57,y));
}
// Ink held back at a review gate (and where the two tasks meet) swells, then thins out as it moves on.
float pool(float y, float front, float at){ return bell((y-at)/.028) * bell((front-at)/.055); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y)/s; vec2 size = res/s;
  float y = p.y/size.y;
  vec3 col = vec3(.0196,.0235,.0314);
  float wsc = size.x < 500. ? .55 : .85;
  // slow eddies, carried downstream
  vec2 q = p*.0085;
  vec2 warp = vec2(fbm(q+vec2(0,-t*.16)), fbm(q+vec2(5.2,-t*.19)))-.5;
  vec2 fine = vec2(fbm(q*3.+warp*2.+vec2(1,-t*.42)), fbm(q*3.+warp*2.+vec2(8,-t*.37)))-.5;
  float dens = 0., heart = 0.;
  for (int i=0;i<4;i++){
    float fi = float(i);
    float front = f - (i==1 ? .018 : 0.);
    float from = i==2 ? .54 : i==3 ? .62 : -1.;
    if (y < from) continue;
    float px = p.x + warp.x*42.*wsc + fine.x*11.*wsc;
    float yw = y + warp.y*.05 + fine.y*.012;
    float dx = px - path(y,i)*size.x;
    float live = (1.-smoothstep(front-.09, front+.015, yw))*(from > 0. ? smoothstep(from, from+.03, y) : 1.);
    float sep = smoothstep(.1,.0,y), join = i==2 ? smoothstep(.54,.6,y) : 0.;
    float held = i < 2 ? pool(y, front, gate.x) : i == 2 ? pool(y, front, .58) : pool(y, front, gate.y);
    float w = (25. + 6.*sep + 14.*(fbm(vec2(fi*9.+dx*.012, y*9.-t*.28))-.4) + 8.*join + 17.*held)*wsc;
    float body = exp(-pow(dx/w,2.)*1.3);
    float fold = fbm(vec2(dx*.045/wsc+warp.x*3.+fine.x*2.5+fi*4., p.y*.0075-t*.3+warp.y*2.));
    float ink = body*(.34+1.05*smoothstep(.12,.9,fold) + .35*held) + .22*exp(-pow(dx/(w*2.4),2.))*(warp.x+.5);
    // the leading edge billows like dye pushed into still water
    float hy = (yw-front+.02)*size.y;
    float bulb = exp(-(hy*hy + dx*dx*.55)/(w*w*1.9))*smoothstep(.15,.8,fold+.2)*(1.-smoothstep(.99,1.155,f))*step(from,front);
    float d = max(ink*live, bulb*.95*step(.0044,f));
    d = max(d, .05*exp(-dx*dx/60.));                     // the planned course, faint
    dens = max(dens, d);                                  // max: streams never add up
    heart = max(heart, body*live*smoothstep(.62,.95,fold));
  }
  float ends = smoothstep(0.,.06,y)*smoothstep(1.,.93,y);
  vec3 dye = mix(vec3(.16,.11,.36), vec3(.55,.43,.86), smoothstep(.2,1.,dens));
  col += (dye*smoothstep(0.,1.15,dens)*1.02 + vec3(.20,.17,.30)*heart)*ends;
  o = vec4(col,1);
}`;

// Where on the way down each step of the text begins: request, split, review, third task, main.
const STEPS = [0, 0.15, 0.34, 0.64, 0.945];
const CALM_AFTER = 12000;

const scene: SceneFactory = (host) => {
  const { root, canvas } = host;
  const all = <T extends HTMLElement = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const steps = all('.flow li');
  const marks = all('.graph p');
  let gl: WebGL2RenderingContext | null = null;
  let prog: ReturnType<typeof program> = null;
  let on = false;
  let at: number[] = []; // height of each mark, as a fraction of the graph
  const gate = [0.37, 0.81];
  let lane = 0.28;
  let width = 1;
  let target = 0;
  const progress = { x: 0, v: 0 };
  const speed = { x: 1, v: 0 };
  let time = 4;
  let lastInput = performance.now();

  // The front slows down as it reaches a gate and hurries on after it. Always moves forward.
  const front = () => {
    const x = progress.x * 1.1;
    return gate.reduce((y, g) => y - 0.7 * (x - g) * Math.exp(-(((x - g) / 0.05) ** 2)), x);
  };

  function show() {
    const y = front();
    const step = STEPS.reduce((k, from, i) => (y >= from ? i : k), 0);
    steps.forEach((li, i) => li.classList.toggle('quiet', i !== step));
    marks.forEach((mark, i) => mark.classList.toggle('wait', y < at[i] + 0.012));
  }

  function paint() {
    if (!gl || !prog) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u('res'), canvas.width, canvas.height);
    gl.uniform2f(prog.u('gate'), gate[0], gate[1]);
    gl.uniform1f(prog.u('t'), time);
    gl.uniform1f(prog.u('f'), front());
    gl.uniform1f(prog.u('s'), canvas.width / width);
    gl.uniform1f(prog.u('lane'), lane);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function aim() {
    const box = canvas.getBoundingClientRect();
    target = clamp((innerHeight * 0.8 - box.top) / (box.height * 0.93));
    if (!host.paused) return;
    progress.x = target;
    progress.v = 0;
  }

  const poke = () => {
    if (!on) return;
    lastInput = performance.now();
    host.wake();
  };
  addEventListener('scroll', () => {
    if (!on) return;
    aim();
    poke();
  }, { passive: true });
  addEventListener('pointermove', () => host.paused || poke(), { passive: true });

  if (import.meta.env.PUBLIC_SCENE_TEST) {
    ((window as any).sceneTest ??= {}).streams = {
      state: () => ({ progress: progress.x, target, front: front(), time, speed: speed.x, lane, gate: [...gate] }),
      /** Arrives where the scroll asks at a given clock time, so what is measured does not depend on frame rate. */
      hold(at: number) {
        aim();
        progress.x = target;
        progress.v = 0;
        time = at;
        show();
      },
      /** Brightness (0 to 255) of the drawn canvas at points given as fractions of the graph. */
      sample(points: [number, number][]) {
        paint();
        const pixel = new Uint8Array(4);
        return points.map(([x, y]) => {
          gl!.readPixels(Math.floor(x * canvas.width), Math.floor((1 - y) * canvas.height), 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, pixel);
          return pixel[2];
        });
      },
      /** The picture at rest, for public/home: half the CSS size whatever the current resolution. */
      still(quality: number) {
        const { width: w, height: h } = canvas;
        canvas.width = Math.round(width / 2);
        canvas.height = Math.round(canvas.clientHeight / 2);
        paint();
        const url = canvas.toDataURL('image/webp', quality);
        canvas.width = w;
        canvas.height = h;
        paint();
        return url;
      },
      idle: () => (lastInput = -CALM_AFTER),
    };
  }

  return {
    init() {
      gl = canvas.getContext('webgl2', { antialias: false });
      if (!gl) return false;
      prog = program(gl, FULLSCREEN_VS, FS);
      on = !!prog;
      progress.x = progress.v = 0;
      return on;
    },
    resize(size) {
      width = size.width;
      // Half resolution: ink has no fine edges.
      const scale = 0.5 * size.dpr * size.quality;
      canvas.width = Math.round(size.width * scale);
      canvas.height = Math.round(size.height * scale);
      // The streams run where the HTML put the gates, so the two cannot drift apart between layouts.
      const [g1, , g3] = all('.gate');
      lane = 0.5 - g1.offsetLeft / size.width;
      gate[0] = g1.offsetTop / size.height;
      gate[1] = g3.offsetTop / size.height;
      at = marks.map((mark) => mark.offsetTop / size.height);
      aim();
      show();
    },
    draw(dt) {
      if (host.paused) {
        progress.x = target;
        progress.v = 0;
      } else {
        follow(progress, target, 3.6, dt); // the ink has weight: it trails the scroll and glides to rest
        follow(speed, performance.now() - lastInput < CALM_AFTER ? 1 : 0.4, 1, dt);
        time += dt * speed.x;
      }
      show();
      paint();
      return true;
    },
    finish() {
      if (!on) return;
      aim();
      host.wake();
    },
    lost() {
      on = false;
      if (gl && prog) gl.deleteProgram(prog.p);
      prog = null;
      for (const element of [...steps, ...marks]) element.classList.remove('quiet', 'wait');
    },
  };
};

export default scene;
