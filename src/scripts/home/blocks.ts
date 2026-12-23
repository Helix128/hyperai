// The idea and everything it turns into, as rounded glass blocks.
import { clamp, lerp } from './motion';
import { createProgram, GLASS } from './shaders';

/** Center x, y, z; half sizes x, y, z; edge radius; melt into neighbors; turn on the screen plane; turn around the upright axis. */
export type Block = number[];
export const block = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number, melt = 0.03, rz = 0, ry = 0): Block =>
  [x, y, z, hx, hy, hz, r, melt, rz, ry];
const cube = (x: number, y: number, z: number, h: number, rz: number, ry: number) => block(x, y, z, h, h, h, h * 0.36, 0.05, rz, ry);

/** The idea as asked for: one cube. */
export const IDEA = [block(0, 0, 0, 0.58, 0.58, 0.58, 0.2)];
/** The same cube, finished: eight pieces in order. */
const SIDES = [-0.305, 0.305];
export const DONE = SIDES.flatMap((y) => SIDES.flatMap((x) => SIDES.map((z) => block(x, y, z, 0.285, 0.285, 0.285, 0.1))));
/** The piece the review finds: top layer, left edge. */
const LOOSE = 4;
/** A careless pile: blocks nobody asked for, each at its own angle. */
export const PILE = [
  cube(0, 0, 0, 0.5, 0.1, 0.1), cube(-0.62, -0.42, 0.1, 0.3, 0.5, 0.3), cube(0.6, -0.4, 0.2, 0.34, -0.35, 0.5),
  cube(0.5, 0.5, 0, 0.28, 0.6, 0.1), cube(-0.5, 0.5, 0.15, 0.33, -0.25, 0.7), cube(0.05, 0.82, 0, 0.22, 0.4, 0.5),
  cube(-0.98, 0.12, 0, 0.19, 0.8, 0.2), cube(0.98, 0.12, 0.1, 0.2, 0.3, 0.9), cube(-0.2, -0.8, 0.2, 0.24, 0.7, 0.4),
  cube(0.42, -0.92, 0, 0.15, 0.2, 0.6), cube(-0.86, 0.82, 0, 0.13, 0.5, 0.2), cube(0.86, 0.86, 0, 0.12, 0.9, 0.4),
];

/** Between two shapes. A missing piece starts inside the first one, so a block divides instead of growing pieces. */
export function mix(a: Block[], b: Block[], t: number): Block[] {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
    const to = b[i] ?? b[0];
    return (a[i] ?? a[0]).map((v, j) => lerp(v, to[j], t));
  });
}

/** A cube made of sheets, like the folded lines. `open` 1 is the opened stack. */
export function sheets(open: number): Block[] {
  const gap = 0.235 + 0.19 * open;
  const half = 0.58 - 0.06 * open;
  return [-2, -1, 0, 1, 2].map((i) => block(0, i * gap, 0, half, 0.105, half, 0.085, 0.02, 0, i * 0.1 * open));
}

/** The finished cube with one crooked piece: `off` is how far it is out, `bad` how crooked. */
export function withLoosePiece(off: number, bad: number) {
  const [x, y, z, ...rest] = DONE[LOOSE];
  const away = 0.1 * bad + 0.5 * off;
  const at = [x - away, y + away * 0.3, z - away] as const;
  const parts = DONE.slice();
  parts[LOOSE] = [...at, ...rest.slice(0, 5), 0.42 * bad, 0.5 * bad];
  return { parts, at };
}

export interface Shape {
  parts: Block[];
  x: number;
  y: number;
  /** Size in px. */
  r: number;
  /** Height below which it is still undecided, from -1 (bottom) up; solid when absent. */
  cut?: number;
  dim?: number;
  alpha?: number;
  tint?: number[];
  squash?: [number, number];
}
const BLUE = [0.45, 0.46, 1];

export function createBlocks(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })!;
  const U = createProgram(gl, GLASS);
  const A = new Float32Array(48);
  const B = new Float32Array(48);
  const C = new Float32Array(48);
  let scale = 1;
  let look = [1, 0, 1, 0]; // cosine and sine of the tilt, and of the turn

  return {
    gl,
    U,
    canvas,
    get scale() {
      return scale;
    },
    resize(w: number, h: number, to: number) {
      scale = to;
      canvas.width = Math.round(w * to);
      canvas.height = Math.round(h * to);
    },
    begin(time: number) {
      // Seen from above at an angle, with a slow sway.
      const tilt = 0.5 + 0.04 * Math.sin(time * 0.5);
      const turn = 0.72 + 0.09 * Math.sin(time * 0.37);
      look = [Math.cos(tilt), Math.sin(tilt), Math.cos(turn), Math.sin(turn)];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(U('sc'), scale);
    },
    /** Where a point of a shape is on the screen, in units of its size. */
    seen([x, y, z]: readonly [number, number, number]) {
      const [ct, st, cr, sr] = look;
      return [x * cr + z * sr, y * ct - (-x * sr + z * cr) * st];
    },
    draw({ parts, x, y, r, cut = 3, dim = 0, alpha = 1, tint = BLUE, squash = [1, 1] }: Shape) {
      if (alpha < 0.01) return;
      const hx = r * 2 * squash[0];
      const hy = r * 2 * squash[1];
      const left = Math.max(0, Math.floor((x - hx) * scale));
      const right = Math.min(canvas.width, Math.ceil((x + hx) * scale));
      const top = Math.max(0, Math.floor((y - hy) * scale));
      const bottom = Math.min(canvas.height, Math.ceil((y + hy) * scale));
      if (right <= left || bottom <= top) return;
      parts.forEach((p, i) => {
        A.set(p.slice(0, 4), i * 4);
        B.set(p.slice(4, 8), i * 4);
        C.set([Math.cos(p[8]), Math.sin(p[8]), Math.cos(p[9]), Math.sin(p[9])], i * 4);
      });
      const [ct, st, cr, sr] = look;
      gl.scissor(left, canvas.height - bottom, right - left, bottom - top);
      gl.uniform2f(U('ctr'), x, y);
      gl.uniform2f(U('sq'), squash[0], squash[1]);
      gl.uniform1f(U('rad'), r);
      gl.uniform1f(U('cut'), cut);
      gl.uniform1f(U('dim'), clamp(dim));
      gl.uniform1f(U('al0'), alpha);
      gl.uniform3fv(U('tn'), tint);
      gl.uniform1i(U('N'), parts.length);
      gl.uniform4fv(U('PA'), A);
      gl.uniform4fv(U('PB'), B);
      gl.uniform4fv(U('PC'), C);
      // From the screen to the shape: the inverse of the view.
      gl.uniformMatrix3fv(U('VR'), false, [cr, 0, sr, sr * st, ct, -cr * st, -sr * ct, st, cr * ct]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
export type Blocks = ReturnType<typeof createBlocks>;
