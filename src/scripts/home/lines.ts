// The real test output: it rushes past, fills the window, folds as the water clears, and comes
// back when the reader opens the stack. The kept text is what Hypercompact 1.3.0 printed, with … where
// this picture leaves some of it out.
import { clamp, lerp, seg } from './motion';
import output from './output.txt?raw';

const FULL = output.trimEnd().split('\n');
/** The passing lines that Hypercompact leaves out, counted from 0: lines 7 to 186 and 188 to 257. */
const FIRST = [6, 185];
const RECOVER = 'hypercomp show dd03c327d161 --lines ';
const find = (text: string) => FULL.findIndex((l) => l.includes(text));
const FAILED = find('test_idea[180] FAILED');
const ASSERT = find('>       assert got');
const ERROR = find('E       assert 8 == 7');
const TOTAL = find('1 failed, 250 passed');
const HIDDEN = FULL.slice(FIRST[0], FIRST[1] + 1).map((l) => l.replace('test_ideas.py::', '').replace(/\s+\[.*$/, ''));
const short = (l: string) => l.replace(/\s{2,}\[\s*\d+%\]$/, '');

const MINT = '#1ee5a8';
const CORAL = '#ff8a75';
const INK = '#eef1f6';
const SOFT = '#a3abba';

export interface View {
  /** Window size, and whether it is laid out for a wide one. */
  W: number;
  H: number;
  wide: boolean;
  /** Left edge of the words, and height of the header. */
  left: number;
  top: number;
}
interface Kept {
  text: string;
  y: number;
  size: number;
  color: string;
  weight: number;
  /** Its line in the full output; -1 for a note of Hypercompact. */
  source: number;
}

/** The timeline of this scene, in screens of scroll. */
export const FLOOD = 3.85;
export const FOLD = [4.15, 4.95];

export function createLines(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  let mask: HTMLCanvasElement | null = null;
  const mono = (px: number, weight = 400) => (g.font = `${weight} ${px}px "Spline Sans Mono", ui-monospace, monospace`);
  /** Where the kept lines start, and so where the words above must end. */
  const start = ({ H, wide }: View) => (wide ? Math.max(H * 0.45, 390) : Math.max(H * 0.36, 300));

  function keptLines(v: View): Kept[] {
    const { W, H, wide, left } = v;
    const small = wide ? clamp(W * 0.0108, 11, 17) : clamp(W * 0.029, 9, 12);
    const big = Math.min(wide ? H * 0.046 : 19, (wide ? W * 0.64 : W - 2 * left) / (38 * 0.6));
    const mid = Math.min(big, wide ? 26 : 15);
    const out: Kept[] = [];
    let y = start(v);
    const put = (text: string, size: number, color: string, weight: number, source: number, gap: number) =>
      out.push({ text, y: (y += size * gap), size, color, weight, source });
    const note = (n: number, from: number, to: number) =>
      (wide
        ? [`[hypercompact: omitted ${n} passing test lines (original lines ${from}-${to});`, ` recover: ${RECOVER}${from}:${to}]`]
        : [`[hypercompact: omitted ${n} passing test lines`, ` (original lines ${from}-${to}); recover:`, ` ${RECOVER}${from}:${to}]`]
      ).forEach((text, i) => put(text, small, MINT, 500, -1, i ? 1.45 : 2));
    /** Lines that Hypercompact printed and this picture leaves out. */
    const cut = () => put('…', small, SOFT, 500, -1, 1.2);
    note(180, 7, 186);
    put(short(FULL[FAILED]), big, CORAL, 700, FAILED, 1.7);
    note(70, 188, 257);
    cut();
    put(FULL[ASSERT], mid, INK, 500, ASSERT, 1.5);
    put(FULL[ERROR], big, CORAL, 700, ERROR, 1.6);
    cut();
    put('1 failed, 250 passed in 0.11s', mid, INK, 500, TOTAL, 1.5);
    return out;
  }

  /** Output rushing past beside the guess. */
  function rush({ W, H, wide, left }: View, u: number) {
    const on = seg(1.38, 1.55, u) * (1 - seg(1.84, 1.95, u));
    if (on < 0.01) return;
    const row = 17;
    const from = H * (wide ? 0.6 : 0.83);
    const height = H - from - (wide ? 30 : 40);
    const off = (u - 1.3) * 5200;
    mono(wide ? 13 : 9.5);
    for (let i = 0; i * row < height; i++) {
      const y = from + i * row - (off % row) + row;
      const line = FULL[(((Math.floor(off / row) + i) % FULL.length) + FULL.length) % FULL.length];
      const edge = clamp(Math.min(1, (y - from) / 60, (from + height - y) / 60 + 0.3));
      g.fillStyle = `rgba(234,220,154,${(0.75 * on * edge).toFixed(3)})`;
      g.fillText(short(line), left, y);
    }
  }

  /** The words keep their own clear water: the wall of lines is rubbed out around them, with a soft edge. */
  function clearWords({ W, H, wide }: View, bottom: number) {
    if (!mask) {
      mask = document.createElement('canvas');
      mask.width = Math.ceil(W / 4);
      mask.height = Math.ceil(H / 4);
      const m = mask.getContext('2d')!;
      m.scale(0.25, 0.25);
      m.filter = 'blur(6px)';
      m.fillRect(-60, -60, (wide ? W * 0.63 : W + 60) + 60, bottom + 60);
    }
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(mask, 0, 0, W, H);
    g.restore();
  }

  function wall(v: View, u: number, pull: number, edgeAt: (x: number) => number) {
    const { W, H, wide } = v;
    const come = seg(FLOOD - 0.12, FLOOD + 0.1, u);
    const stay = 1 - seg(5.68, 5.82, u);
    const kept = keptLines(v);
    const bottom = start(v) - (wide ? 20 : 15); // of the words
    const cols = wide ? 4 : 2;
    const rows = Math.ceil(FULL.length / cols);
    const row = wide ? H / 56 : 9;
    const px = wide ? Math.min(12, row * 0.82) : 7;
    const rise = (1 - seg(FLOOD - 0.1, FOLD[0] + 0.1, u)) * H * 0.9 - (rows * row - H) * (wide ? 0.5 : 0.4);
    const roomWidth = wide ? W * 0.66 : W;
    const keptAlpha = Math.max(0, 1 - pull * 3);

    FULL.forEach((line, i) => {
      const x = Math.floor(i / rows) * (W / cols) + 10;
      const y = (i % rows) * row + row + rise;
      // Each line folds as the waterline passes it, the lower ones first and each with its own delay.
      const f = u < FOLD[0] - 0.03 ? 0 : u > FOLD[1] + 0.05 ? 1 : clamp((y - edgeAt(x) - (i % 7) * 9) / (H * 0.16));
      const underWords = x < roomWidth && y < bottom && y > 40;
      const target = kept.find((k) => k.source === i);
      if (target) {
        const e = f * f * (3 - 2 * f);
        const landed = e > 0.5;
        mono(lerp(px, target.size, e), landed ? target.weight : 400);
        g.globalAlpha = come * stay * keptAlpha * (underWords ? 0.12 + 0.88 * e : 0.8 + 0.2 * e);
        g.fillStyle = landed ? target.color : '#e8e2c4';
        g.fillText(landed ? target.text : line.slice(0, 46), lerp(x, v.left, e), lerp(y, target.y, e));
        return;
      }
      if (f >= 1 || y < -row || y > H + row) return;
      // The line flattens and drops toward its note, with weight.
      const to = i <= FIRST[1] ? kept[0].y : kept[wide ? 3 : 4].y;
      const now = lerp(y, to, f * f * f);
      let room = x < roomWidth && now > kept[0].y - 30 ? 1 - 0.92 * seg(FOLD[0] - 0.12, FOLD[0] + 0.12, u) : 1;
      room *= 1 - 0.55 * seg(FOLD[0], FOLD[0] + 0.4, u);
      g.globalAlpha = come * stay * (underWords ? 0.1 : 0.62) * room * (1 - f * f) * (1 - pull);
      mono(px);
      g.fillStyle = f > 0.02 ? '#b9f5de' : '#e8e2c4';
      g.save();
      g.translate(lerp(x, v.left, f * f), now);
      g.scale(1, 1 - 0.9 * f);
      g.fillText(line.slice(0, 46), 0, 0);
      g.restore();
    });
    g.globalAlpha = 1;
    clearWords(v, bottom);

    const settled = seg(FOLD[0] + 0.12, FOLD[0] + 0.45, u) * stay * keptAlpha;
    if (settled < 0.01) return;
    g.shadowColor = '#000';
    for (const k of kept) {
      if (k.source >= 0) continue;
      g.globalAlpha = settled;
      mono(k.size, k.weight);
      g.fillStyle = k.color;
      g.shadowBlur = 10;
      g.fillText(k.text, v.left, k.y);
    }
    g.shadowBlur = 0;
  }

  /** The hidden lines stream back out of the stack, in order. */
  function restored(v: View, u: number, pull: number, from: [number, number]) {
    if (pull < 0.005) return;
    const { W, H, wide, left } = v;
    const stay = 1 - seg(5.68, 5.82, u);
    const top = start(v);
    const bottom = wide ? H - 46 : H * 0.67;
    const row = wide ? 17 : 13;
    const px = wide ? 12 : 9;
    const width = wide ? W * 0.66 : W - 32;
    const cols = Math.max(1, Math.floor(width / (px * 0.6 * 23)));
    const shown = Math.ceil(HIDDEN.length * pull);
    const scrolled = Math.max(0, Math.ceil(shown / cols) - Math.floor((bottom - top - 30) / row)) * row;
    mono(wide ? 15 : 11, 600);
    g.fillStyle = MINT;
    g.globalAlpha = stay;
    g.fillText(`${RECOVER}7:186`, left, top + 4);
    g.save();
    g.beginPath();
    g.rect(0, top + 14, W, bottom - top - 14);
    g.clip();
    mono(px);
    for (let i = 0; i < shown; i++) {
      const born = pull >= 0.999 ? 1 : clamp((HIDDEN.length * pull - i) / 36);
      const e = 1 - (1 - born) ** 3;
      g.globalAlpha = stay * (0.25 + 0.65 * e);
      g.fillStyle = born < 1 ? MINT : '#dbe7f5';
      g.fillText(HIDDEN[i], lerp(from[0], left + (i % cols) * (width / cols), e), lerp(from[1], top + 30 + Math.floor(i / cols) * row - scrolled, e));
    }
    g.restore();
    g.globalAlpha = 1;
  }

  return {
    g,
    start,
    resize({ W, H }: View) {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      mask = null;
    },
    draw(v: View, u: number, pull: number, edgeAt: (x: number) => number, from: [number, number]) {
      g.clearRect(0, 0, v.W, v.H);
      g.save();
      g.beginPath();
      g.rect(0, v.top, v.W, v.H);
      g.clip();
      rush(v, u);
      if (u > FLOOD - 0.15 && u < 5.85) {
        wall(v, u, pull, edgeAt);
        restored(v, u, pull, from);
      }
      g.restore();
    },
  };
}
