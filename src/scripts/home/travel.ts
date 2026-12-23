// How the reader moves through the story: one push of the wheel, a finger or a key is one
// scene, and the page never rests between two. Everything else stays with the browser: the
// scroll bar, links, Home and End, zoom, and sections taller than the window.
import { clamp, lerp } from './motion';

/** Where each scene is complete, in screens of scroll. The review has two: the fault, and the repair. */
export const REST = [0, 0.85, 1.75, 2.65, 3.7, 5.3, 6.36, 6.6, 7.15];
/** Height of the story in screens; home.css gives it the same number. */
const STORY = 8.1;

interface Stop {
  y: number;
  /** From here to the next stop the browser scrolls by itself. */
  free?: boolean;
}

export function createTravel(story: HTMLElement, sections: HTMLElement[], wake: () => void) {
  const root = document.documentElement;
  const listening = new AbortController();
  const on = (type: string, fn: (e: any) => void, passive = true) =>
    addEventListener(type, fn, { passive, signal: listening.signal });

  let V = 1; // one screen of the story, in px; it does not follow a phone's address bar
  let H = 1;
  let pos = scrollY;
  let glide: { to: number; y: number; v: number; w: number } | null = null;
  let moving = true; // the page moved by itself and may have to finish the scene
  let heading = 0;
  let lastY = -1;
  let still = 0;
  let finger = false;
  let tops: number[] = []; // of the sections after the story
  /** Zoomed with two fingers: the page is a sheet to look around on. */
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

  function stops(): Stop[] {
    const end = root.scrollHeight - H;
    const out: Stop[] = REST.map((u) => ({ y: u * V }));
    for (const s of sections) {
      const top = s.offsetTop;
      const tall = s.offsetHeight > H * 1.02;
      out.push({ y: Math.min(end, top), free: tall });
      if (tall) out.push({ y: Math.min(end, top + s.offsetHeight - H) });
    }
    return out;
  }
  /** The two stops around `y`, looking in one direction. */
  function around(y: number, dir: number) {
    const s = stops();
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i].y;
      const b = s[i + 1].y;
      if (dir > 0 ? y >= a - 2 && y < b - 2 : y > a + 2 && y <= b + 2) return { a, b, free: s[i].free };
    }
    return null;
  }
  function go(y: number) {
    const far = Math.abs(y - scrollY) / V;
    glide = { to: y, y: glide?.y ?? scrollY, v: glide?.v ?? 0, w: clamp(2.8 / Math.sqrt(far || 1), 2.2, 2.9) };
    moving = false;
    wake();
  }
  const left = () => (glide ? glide.to - glide.y : 0);
  /** One scene in a direction; false when the browser should scroll by itself. */
  function step(dir: number) {
    const g = around(glide ? glide.to : scrollY, dir);
    if (!g || g.free) return false;
    go(dir > 0 ? g.b : g.a);
    return true;
  }

  // Wheel and touchpad.
  let wheelAt = -1e4;
  let wheelSize = 0;
  let wheelDir = 0;
  let sum = 0;
  let armed = false;
  on('wheel', (e: WheelEvent) => {
    if (e.ctrlKey || e.defaultPrevented || zoomed() || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const size = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1);
    const dir = e.deltaY > 0 ? 1 : -1;
    const turn = dir !== wheelDir;
    const gap = e.timeStamp - wheelAt;
    // A new push comes after a pause, the other way, harder than before, or as one more notch
    // of a wheel. The tail of a swipe is none of these.
    if (gap > 900 || (gap > 160 && size >= wheelSize) || turn) {
      armed = true;
      sum = 0;
    }
    const again = size > wheelSize * 1.5 + 8 || (size === wheelSize && size >= 40);
    wheelAt = e.timeStamp;
    wheelSize = size;
    wheelDir = dir;
    const g = around(glide ? glide.to : scrollY, dir);
    if (!glide && (!g || g.free)) return;
    e.preventDefault();
    if (glide && !turn && Math.abs(left()) > V * 0.1) {
      armed = false;
      return;
    }
    if (again) armed = true;
    sum += size;
    if (armed && sum >= 10) {
      armed = false;
      sum = 0;
      step(dir);
    }
  }, false);

  // Keys.
  on('keydown', (e: KeyboardEvent) => {
    if (glide && (e.key === 'Home' || e.key === 'End')) {
      // The browser goes there by itself; if it does not, the scene is finished after the usual wait.
      glide = null;
      moving = true;
      still = performance.now();
      return;
    }
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const dir = ({ ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 } as Record<string, number>)[e.key];
    const target = e.target as Element;
    if (!dir || (e.key === ' ' && target.closest?.('button, a, summary'))) return;
    if (glide && Math.abs(left()) > V * 0.1 && dir * left() > 0) return e.preventDefault();
    if (step(dir)) e.preventDefault();
  }, false);

  // Finger.
  let fromX = 0;
  let fromY = 0;
  let mine: boolean | null = null; // whether this swipe is ours; null until it moves
  let spent = false;
  on('touchstart', (e: TouchEvent) => {
    finger = true;
    fromX = e.touches[0].clientX;
    fromY = e.touches[0].clientY;
    mine = null;
    spent = false;
  });
  on('touchmove', (e: TouchEvent) => {
    if (e.defaultPrevented || e.touches.length > 1 || zoomed()) return;
    const d = fromY - e.touches[0].clientY;
    const dir = d > 0 ? 1 : -1;
    if (mine === null) {
      if (!d) return;
      // On the closed stack, down pulls it and up goes on with the page.
      const stack = (e.target as Element).closest?.('[data-pull]');
      const g = stack && (dir < 0 || stack.getAttribute('aria-pressed') === 'true') ? null : around(scrollY, dir);
      mine = !!g && Math.abs(d) >= Math.abs(fromX - e.touches[0].clientX) && (!!glide || !g.free);
    }
    if (!mine) return;
    if (e.cancelable) e.preventDefault();
    if (spent || Math.abs(d) < 24) return;
    spent = true;
    if (Math.abs(left()) < V * 0.2 || dir * left() < 0) step(dir);
  }, false);
  for (const type of ['touchend', 'touchcancel'])
    on(type, () => {
      finger = false;
      moving = true;
      wake();
    });
  on('scroll', wake);

  return {
    /** Place of the picture, in screens of the story. */
    get u() {
      return pos / V;
    },
    /** For the checks: the picture follows the page at once and nothing moves by itself. */
    held: false,
    /** The reader stays at the same place of the story, or of the section after it. */
    resize() {
      const was = V;
      // The last place seen: by now the browser may have moved the page.
      const past = tops.findLastIndex((top) => lastY >= top - 2);
      const top = tops[past];
      V = story.offsetHeight / STORY;
      H = innerHeight;
      tops = sections.map((s) => s.offsetTop);
      moving = true;
      // A new width can also move the sections, as their text wraps in another way.
      if (was === 1 || (was === V && top === tops[past])) return;
      glide = null;
      scrollTo(0, past < 0 ? (lastY / was) * V : tops[past] + lastY - top);
      pos = lastY = scrollY;
    },
    /** Jump to a place in the story. */
    jump(u: number) {
      glide = null;
      scrollTo(0, u * V);
      pos = scrollY;
    },
    stop() {
      listening.abort();
      glide = null;
    },
    /** One frame; true while there is something left to move. `busy` holds the page where it is. */
    advance(now: number, dt: number, busy: boolean) {
      const y = scrollY;
      if (this.held) {
        pos = y;
        return false;
      }
      // Something else moved the page: let go.
      if (glide && lastY >= 0 && Math.abs(y - lastY) > 3) glide = null;
      if (glide) {
        // A critically damped spring, solved exactly, so a slow frame cannot upset it.
        const d = glide.y - glide.to;
        const c = (glide.v + glide.w * d) * dt;
        const k = Math.exp(-glide.w * dt);
        glide.y = glide.to + (d + c) * k;
        glide.v = (glide.v - glide.w * c) * k;
        if (Math.abs(glide.y - glide.to) < 0.4) glide.y = glide.to;
        scrollTo(0, glide.y);
        pos = glide.y;
        lastY = scrollY;
        if (glide.y === glide.to) glide = null;
        return true;
      }
      if (Math.abs(y - lastY) > 0.5) {
        if (lastY >= 0) heading = y > lastY ? 1 : -1;
        lastY = y;
        still = now;
        moving = true;
      }
      pos = Math.abs(y - pos) > V * 1.2 || Math.abs(y - pos) < 0.3 ? y : lerp(pos, y, 1 - Math.exp(-dt * 14));
      if (moving && !finger && !busy && !zoomed() && now - still > 170) {
        moving = false;
        const g = around(y, 1);
        if (g && !g.free && y > g.a + 2) {
          const part = (y - g.a) / (g.b - g.a);
          go(part > (heading > 0 ? 0.15 : heading < 0 ? 0.85 : 0.5) ? g.b : g.a);
        }
      }
      return pos !== y || (moving && !finger);
    },
  };
}
