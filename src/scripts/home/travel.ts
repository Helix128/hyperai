// How the reader moves through the story. The wheel, a finger and the scroll bar scroll the page
// as anywhere else; when they stop between two scenes, the page glides on the way they were going,
// never back. A key is one scene. Any new move of the reader ends a glide at once.
import { clamp, lerp } from './motion';

/** Where each scene is complete, in screens of scroll. The review has two: the fault, and the repair. */
export const REST = [0, 0.85, 1.75, 2.65, 3.7, 5.3, 6.36, 6.6, 7.15];
/** Height of the story in screens; home.css gives it the same number. */
const STORY = 8.1;
/** This close to a scene, in screens, the page may rest. */
const NEAR = 0.08;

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
  let from = scrollY; // where this move of the reader began
  let heading = 0;
  let edge = scrollY; // the furthest place of this move; coming back from it is a turn
  let push = 0; // how far the wheel asked to go in this move, in px
  let sideways = false;
  let due: number | null = null; // the scene the page had almost reached when the reader moved again
  let lastY = -1;
  let still = 0;
  let idle = 0; // frames drawn since then: a slow computer shows a scroll late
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
  /** The next move of the reader starts from nothing. */
  function rest(y: number) {
    from = edge = y;
    heading = push = 0;
    sideways = false;
    due = null;
  }
  function go(y: number) {
    rest(scrollY);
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

  /** The reader takes over: the page waits until they stop. */
  function letGo() {
    if (!moving) rest(scrollY);
    if (glide) {
      heading = Math.sign(left());
      if (Math.abs(left()) < V * NEAR) due = glide.to;
    }
    glide = null;
    moving = true;
    still = performance.now();
    idle = 0;
    wake();
  }

  on('wheel', (e: WheelEvent) => {
    if (e.ctrlKey || !e.deltaY) return;
    letGo();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      sideways = !heading;
      return;
    }
    const by = e.deltaY * (e.deltaMode ? 33 : 1);
    push = push * by < 0 ? by : push + by;
  });

  // Keys.
  on('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Home' || e.key === 'End') {
      // The browser goes there by itself; a slow one starts late, and nothing may move before it.
      glide = null;
      moving = false;
      return rest(scrollY);
    }
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const dir = ({ ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 } as Record<string, number>)[e.key];
    const target = e.target as Element;
    if (!dir || (e.key === ' ' && target.closest?.('button, a, summary'))) return;
    if (glide && Math.abs(left()) > V * 0.1 && dir * left() > 0) return e.preventDefault();
    if (step(dir)) e.preventDefault();
  }, false);

  // Finger. The stack keeps its touches for itself; on the closed one, up still goes on.
  let startY = 0;
  let endY = 0;
  let startAt = 0;
  let stack: Element | null = null;
  on('touchstart', (e: TouchEvent) => {
    letGo();
    finger = true;
    push = 0;
    sideways = false;
    startY = endY = e.touches[0].clientY;
    startAt = scrollY;
    stack = e.touches.length > 1 ? null : (e.target as Element).closest?.('[data-pull]:not([aria-pressed="true"])');
  });
  on('touchmove', (e: TouchEvent) => {
    endY = e.touches[0].clientY;
  });
  for (const type of ['touchend', 'touchcancel'])
    on(type, (e: TouchEvent) => {
      if (e.touches.length) return;
      finger = false;
      letGo();
      if (stack && !zoomed() && startY - endY > 24 && Math.abs(scrollY - startAt) < 1) step(1);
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
      // A new width can also move the sections, as their text wraps in another way.
      if (was === 1 || (was === V && top === tops[past])) return;
      moving = true;
      glide = null;
      scrollTo(0, past < 0 ? (lastY / was) * V : tops[past] + lastY - top);
      pos = lastY = scrollY;
      rest(pos);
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
        if (lastY >= 0) {
          const dir = y > lastY ? 1 : -1;
          if (!moving || !heading) {
            if (!moving) from = lastY;
            heading = dir;
            edge = y;
          } else if ((y - edge) * heading > 0) edge = y;
          else if (Math.abs(y - edge) > 8) {
            from = edge;
            heading = dir;
            if (push * dir < 0) push = 0;
            edge = y;
          }
        }
        lastY = y;
        still = now;
        idle = 0;
        moving = true;
      }
      pos = Math.abs(y - pos) > V * 1.2 || Math.abs(y - pos) < 0.3 ? y : lerp(pos, y, 1 - Math.exp(-dt * 14));
      if (moving && !finger && !busy && !zoomed() && now - still > 220 && ++idle > 3) {
        moving = false;
        const dir = Math.sign(push) || (sideways ? 0 : heading);
        const tiny = Math.abs(push) < 10 && Math.abs(y - from) <= 16;
        // A push during the last bit of a glide asks for the scene after it.
        const at = due === null || tiny || Math.abs(y - due) > V * NEAR ? y : dir > 0 ? Math.max(y, due) : Math.min(y, due);
        const g = around(at, dir || 1);
        if (g && !g.free) {
          const past = dir > 0 ? y - g.a : g.b - y; // since the scene behind the reader
          const long = Math.abs(y - from) > V * 0.4 && (dir > 0 ? from < g.a - 3 : from > g.b + 3);
          const near = y - g.a < (g.b - g.a) / 2 ? g.a : g.b;
          // Gliding against the reader is never right, so a nudge, or a long scroll that ends just
          // after a scene, leaves the page there.
          if (!dir) Math.abs(y - near) > V * NEAR && go(near);
          else if (!((tiny || long) && past < V * NEAR)) go(dir > 0 ? g.b : g.a);
        }
        if (!glide) rest(y);
      }
      return pos !== y || (moving && !finger);
    },
  };
}
