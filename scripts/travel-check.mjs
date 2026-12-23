// Checks the scroll of the home page (src/scripts/home/travel.ts) in a make-believe window, so
// small and rare moves can be tried in a moment. scripts/browser-check.mjs tries the real one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const read = (name) => stripTypeScriptTypes(readFileSync(new URL(`../src/scripts/home/${name}.ts`, import.meta.url), 'utf8'));
const maths = read('motion').match(/^export const (clamp|lerp) = .*$/gm);
assert.equal(maths.length, 2, 'clamp and lerp');
const source = [...maths, read('travel').replace(/^import .*$/m, '')].join('\n').replace(/^export /gm, '');
const make = new Function('window', 'document', 'performance', 'addEventListener', 'scrollTo', 'env', `with (env) { ${source}\nreturn { createTravel, REST }; }`);

const V = 900;
function open(start) {
  const on = {};
  const env = { scrollY: start, innerHeight: V };
  const clock = { t: 1000 };
  // Two sections after the story, the first one taller than the window.
  const sections = [{ offsetTop: 7290, offsetHeight: 1500 }, { offsetTop: 8790, offsetHeight: V }];
  const root = { scrollHeight: 9890 };
  const { createTravel, REST } = make({}, { documentElement: root }, { now: () => clock.t }, (type, fn) => (on[type] ??= []).push(fn),
    (_, y) => { env.scrollY = Math.min(root.scrollHeight - V, Math.max(0, y)); }, env);
  const travel = createTravel({ offsetHeight: 8.1 * V }, sections, () => {});
  travel.resize();
  const path = [];
  const frames = (ms, gap = 16) => {
    for (let t = 0; t < ms; t += gap) {
      clock.t += gap;
      travel.advance(clock.t, Math.min(0.15, gap / 1000), false);
      path.push(env.scrollY);
    }
  };
  const fire = (type, e = {}) => {
    for (const fn of on[type] ?? []) fn({ type, preventDefault() { this.defaultPrevented = true; }, target: { closest: () => null }, ...e });
  };
  const by = (dy) => { env.scrollY = Math.min(root.scrollHeight - V, Math.max(0, env.scrollY + dy)); };
  frames(500);
  path.length = 0;
  return {
    path, frames, by, fire, travel, stops: REST.map((u) => u * V),
    get y() { return env.scrollY; },
    /** One event of the wheel; `lost` when the end of a glide cancels its scroll. */
    wheel(deltaY, { deltaX = 0, lost = false, deltaMode = 0 } = {}) {
      fire('wheel', { deltaX, deltaY, deltaMode });
      if (!lost) for (let i = 0; i < 4; i++) { by((deltaY * (deltaMode ? 33 : 1)) / 4); frames(16); }
    },
  };
}

const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 1, `${what}: at ${a}, not ${b}`);
let cases = 0;
function test(name, start, fn) {
  const page = open(start);
  try {
    fn(page, page.stops);
  } catch (error) {
    error.message = `travel: ${name}: ${error.message}`;
    throw error;
  }
  cases++;
}

test('a push reaches the next scene, both ways', 2385, (p, s) => {
  p.wheel(100); p.frames(5000); near(p.y, s[4], 'down');
  p.wheel(-100); p.frames(5000); near(p.y, s[3], 'up');
  p.wheel(3, { deltaMode: 1 }); p.frames(5000); near(p.y, s[4], 'lines');
});
test('every small move from a scene goes its way or stays', 2385, () => {
  for (const dy of [1, 2, 4, 9, 10, 12, 14, 17, 24, 40, 90])
    for (const dir of [1, -1])
      for (const kind of ['wheel', 'bar', 'finger']) {
        const p = open(2385);
        if (kind === 'finger') p.fire('touchstart', { touches: [{ clientY: 500 }] });
        if (kind === 'wheel') p.wheel(dy * dir);
        else for (let i = 0; i < 4; i++) { p.by((dy * dir) / 4); p.frames(16); }
        if (kind === 'finger') p.fire('touchend', { touches: [] });
        const left = p.y;
        p.frames(5000);
        assert.ok((p.y - left) * dir >= -0.01, `${kind} ${dy * dir} went back from ${left} to ${p.y}`);
        if (dy > 16) near(p.y, p.stops[dir > 0 ? 4 : 2], `${kind} ${dy * dir}`);
      }
});
test('a long scroll never goes back, wherever it ends', 0, () => {
  for (let end = 100; end < 7200; end += 37)
    for (const dir of [1, -1]) {
      const p = open(dir > 0 ? 0 : 7290);
      const goal = dir > 0 ? end : 7290 - end;
      for (let i = 0; i < 10; i++) p.wheel(((goal - (dir > 0 ? 0 : 7290)) / 10));
      p.frames(5000);
      assert.ok(p.path.every((y, i) => !i || (y - p.path[i - 1]) * dir >= -0.01), `to ${goal}: went back`);
      const off = Math.min(...[...p.stops, 7290].map((s) => (p.y - s) * dir).filter((d) => d > -1));
      assert.ok(off <= 0.08 * V, `to ${goal}: rests between two scenes, at ${p.y}`);
    }
});
test('a turn is followed, also a small one', 2385, (p, s) => {
  p.wheel(650); p.wheel(-12); p.frames(5000); near(p.y, s[3], 'up after down');
  p.wheel(100); p.frames(700); p.wheel(-60); p.frames(5000); near(p.y, s[3], 'in the middle of a glide');
  for (let i = 0; i < 20; i++) { p.by(32); p.frames(16); }
  for (let i = 0; i < 4; i++) { p.by(-3); p.frames(16); }
  p.frames(5000); near(p.y, s[3], 'without the wheel');
});
test('a sideways event at the end of a push does not count', 2385, (p, s) => {
  for (let i = 0; i < 6; i++) p.wheel(60);
  p.wheel(2, { deltaX: -3 }); p.frames(5000); near(p.y, s[4], 'after it');
  p.wheel(30, { deltaX: 120 }); p.frames(5000);
  assert.ok(Math.abs(p.y - s[4]) <= 31, 'a sideways gesture moved the page');
});
test('no push is lost at the end of a glide', 1575, (p, s) => {
  p.wheel(100);
  for (let i = 0; i < 400 && s[3] - p.y > 30; i++) p.frames(16);
  p.wheel(100, { lost: true }); p.frames(5000); near(p.y, s[4], 'lost during it');
  p.wheel(100, { lost: true }); p.frames(5000); near(p.y, s[5], 'lost just after it');
});
test('the last events of a touchpad do not move the page again', 1575, (p, s) => {
  p.wheel(300);
  for (let i = 0; i < 400 && s[3] - p.y > 30; i++) p.frames(16);
  p.wheel(1); p.frames(5000);
  assert.ok(p.y >= s[3] - 1 && p.y < s[3] + 20, `during the glide: at ${p.y}`);
  p.wheel(1); p.frames(5000);
  assert.ok(p.y < s[3] + 20, `after it: at ${p.y}`);
});
test('a rest just after a scene', 0, (p, s) => {
  for (let i = 0; i < 10; i++) p.wheel((s[3] + 40) / 10);
  p.frames(5000); near(p.y, s[3] + 40, 'stays');
  p.travel.resize(); p.frames(5000); near(p.y, s[3] + 40, 'the same size again');
  p.wheel(-12); p.frames(5000); near(p.y, s[3], 'up, to the scene it shows');
});
test('a tap or a sideways event during a glide does not send it back', 2385, () => {
  for (const dir of [1, -1])
    for (const kind of ['tap', 'sideways']) {
      const p = open(2385);
      p.wheel(100 * dir); p.frames(400);
      if (kind === 'sideways') p.wheel(dir, { deltaX: 5 });
      else {
        p.fire('touchstart', { touches: [{ clientY: 500 }] });
        p.fire('touchend', { touches: [] });
      }
      p.frames(5000); near(p.y, p.stops[dir > 0 ? 4 : 2], `${kind} ${dir}`);
    }
});
test('a glide cut near its end is forgotten once the reader is elsewhere', 1575, (p, s) => {
  p.wheel(-100);
  for (let i = 0; i < 400 && p.y > s[1] + 5; i++) p.frames(16);
  p.fire('touchstart', { touches: [{ clientY: 100 }] });
  p.by(-s[1]); p.frames(32);
  p.fire('touchend', { touches: [] });
  p.wheel(500); p.frames(5000); near(p.y, s[1], 'on');
});
test('the scroll bar after the wheel, the other way', 2385, (p, s) => {
  p.wheel(300);
  for (let i = 0; i < 4; i++) { p.by(-30); p.frames(16); }
  p.frames(5000); near(p.y, s[3], 'up');
});
test('End during a glide, in a browser that starts late', 2385, (p) => {
  p.wheel(100); p.frames(400);
  p.fire('keydown', { key: 'End' });
  const y = p.y;
  p.frames(600); near(p.y, y, 'waits');
  for (let i = 0; i < 40; i++) { p.by(200); p.frames(16); }
  p.frames(5000); near(p.y, 8990, 'at the end');
});
test('a slow computer that shows the scroll late', 2385, (p, s) => {
  p.wheel(100, { lost: true }); p.frames(600, 300);
  p.by(100); p.frames(300, 300);
  p.wheel(-60, { lost: true }); p.frames(300, 300);
  p.by(-60); p.frames(9000, 300); near(p.y, s[3], 'back');
});
test('keys, then the same size again', 1575, (p, s) => {
  p.wheel(100); p.frames(5000);
  for (const n of [2, 1]) { p.fire('keydown', { key: 'ArrowUp' }); p.frames(5000); near(p.y, s[n], 'a key'); }
  p.travel.resize(); p.frames(5000); near(p.y, s[1], 'after it');
});
test('a section taller than the window scrolls freely', 7290, (p) => {
  p.wheel(30); p.frames(1500); near(p.y, 7320, 'in it');
  p.wheel(-12); p.frames(1500); near(p.y, 7308, 'near its start');
  p.wheel(570); p.frames(1500); p.wheel(-12); p.frames(1500); near(p.y, 7866, 'near its end');
});
test('two fingers, a cancelled touch, and the ends of the page', 0, (p, s) => {
  p.wheel(-100); p.frames(1500); near(p.y, 0, 'top');
  p.fire('touchstart', { touches: [{ clientY: 500 }] });
  p.by(200); p.frames(5000); near(p.y, 200, 'the finger holds the page');
  p.fire('touchend', { touches: [{ clientY: 300 }] }); p.frames(1500); near(p.y, 200, 'one finger is left');
  p.fire('touchcancel', { touches: [] }); p.frames(5000); near(p.y, s[1], 'let go');
});
console.log(`travel-check: ok (${cases} cases)`);
