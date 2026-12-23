// Home page checks in an installed Chrome, over its debugging port (no dependency).
// Run after `pnpm build`: node scripts/browser-check.mjs [--shots <dir>] [--only <text in the case name>]
// The cases fall in groups that can run side by side: --only en:, es:, story, travel, place, wheel, picture.
// CHROME=<path> picks the browser. BROWSER_CHECK_TMP=<dir> holds its profile (default: the
// system temp directory).
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';

const ROOT = new URL('../', import.meta.url).pathname;
const DIST = join(ROOT, 'dist/');
const TMP = process.env.BROWSER_CHECK_TMP ?? tmpdir();
// What the server serves; the picture cases swap in the test build.
let site = DIST;
// Milliseconds a font is held back, to see what a late one does to the page.
let fontDelay = 0;
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > 0 ? process.argv[onlyAt + 1] : '';
const CHROME = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/sbin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
assert.ok(CHROME, 'no Chrome found: set CHROME=<path>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  let path = new URL(req.url, 'http://x').pathname.replace(/^\/hyperai\//, '');
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const file = join(site, path);
  if (!file.startsWith(site) || !existsSync(file)) return void res.writeHead(404).end();
  setTimeout(
    () => res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file)),
    extname(file) === '.woff2' ? fontDelay : 0,
  );
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const profile = mkdtempSync(join(TMP, 'hyperai-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const exited = new Promise((done) => chrome.on('exit', done));
const browserUrl = await new Promise((done, fail) => {
  let log = '';
  chrome.stderr.on('data', (d) => {
    const found = (log += d).match(/DevTools listening on (ws:\S+)/);
    if (found) done(found[1]);
  });
  chrome.on('exit', () => fail(new Error(`Chrome exited:\n${log}`)));
});

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((done, fail) => ((ws.onopen = done), (ws.onerror = fail)));
  const waiting = new Map();
  const events = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) waiting.get(message.id)(message);
    else events.push(message);
  };
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      waiting.set(++id, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  return { send, events, close: () => ws.close() };
}

const port = new URL(browserUrl).port;
const browser = await connect(browserUrl);
const [target] = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter((t) => t.type === 'page');
const page = await connect(target.webSocketDebuggerUrl);
const { send, events } = page;
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await browser.send('Browser.grantPermissions', { origin: ORIGIN, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (exceptionDetails) throw new Error(`${expression}\n${exceptionDetails.exception?.description}`);
  return result.value;
}
const run = (fn, ...args) => evaluate(`(${fn})(...${JSON.stringify(args)})`);

const HOME = { en: `${ORIGIN}/hyperai/`, es: `${ORIGIN}/hyperai/es/` };
const SIZES = [[320, 700], [390, 844], [768, 1024], [900, 700], [1024, 768], [1280, 800], [1440, 900]];

async function open(lang, [width, height] = [1280, 800], { reduced = false, js = true, path = '' } = {}) {
  const url = HOME[lang] + path;
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setScriptExecutionDisabled', { value: !js });
  await send('Page.navigate', { url: 'about:blank' });
  events.length = 0;
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await sleep(50);
    if (await evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`)) break;
  }
  await evaluate('document.fonts.ready.then(() => {})');
  // The story starts, or gives up.
  if (js) for (let i = 0; i < 100 && (await evaluate(`document.documentElement.matches('.live:not([data-started])')`)); i++) await sleep(50);
  await sleep(250);
}

function noErrors(where) {
  const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  assert.deepEqual(errors, [], `${where}: script errors ${JSON.stringify(errors).slice(0, 600)}`);
  const remote = events.filter((e) => e.method === 'Network.requestWillBeSent').map((e) => e.params.request.url).filter((u) => !u.startsWith(ORIGIN) && !/^(data|about):/.test(u));
  assert.deepEqual(remote, [], `${where}: third-party requests`);
}

async function shot(name, full = true) {
  if (!SHOTS) return;
  const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: full });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}

// Sideways overflow, and headings whose words are cut across two lines.
const overflow = () => {
  const root = document.documentElement;
  const culprits = [...document.querySelectorAll('main *')]
    .filter((e) => e.checkVisibility() && !e.closest('picture, .result, .stack'))
    .filter((e) => e.getBoundingClientRect().right > root.clientWidth + 1 || e.getBoundingClientRect().left < -1 || (e.matches('p, pre, .cmd, code, button') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth))
    .slice(0, 6)
    .map((e) => `${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 30)}`);
  const cut = [];
  for (const heading of document.querySelectorAll('main h1, main h2, .say')) {
    const walk = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode()); )
      for (const word of node.data.matchAll(/[^\s-]+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) cut.push(word[0]);
      }
  }
  return { wide: root.scrollWidth - root.clientWidth, culprits, cut };
};
const FITS = { wide: 0, culprits: [], cut: [] };

const shown = (selector) =>
  [...document.querySelectorAll(selector)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.textContent.trim());

async function key(name, code, keyCode, text, modifiers = 0) {
  await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: name, code, windowsVirtualKeyCode: keyCode, text, modifiers });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode, modifiers });
}
const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseWheel' ? 'none' : 'left', clickCount: 1, ...more });
const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const isLive = () => evaluate(`document.documentElement.classList.contains('live') && 'started' in document.documentElement.dataset`);
/** Waits until something is true; the message says what was missing. */
async function until(expression, what, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await evaluate(expression)) return;
  assert.fail(`${what}: still false after ${ms} ms: ${expression}`);
}

const failures = [];
let ran = 0;
const wanted = (name) => name.startsWith(ONLY) || (ONLY && name.includes(ONLY));
async function test(name, fn) {
  if (!wanted(name)) return;
  ran++;
  const start = Date.now();
  try {
    await fn();
    console.log(`ok   ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${error.message.split('\n').join('\n     ')}`);
  }
}

const LINUX = 'curl -fsSL https://helix128.github.io/hyperai/install.sh | sh';
const WINDOWS = 'irm https://helix128.github.io/hyperai/install.ps1 | iex';

for (const lang of ['en', 'es']) {
  await test(`${lang}: moves and fits at every size`, async () => {
    for (const size of SIZES) {
      await open(lang, size);
      await until(`'started' in document.documentElement.dataset`, `${size}: the story starts`);
      const out = await run(() => ['.site-header', '.first h1', '.first .cmd', '.first [data-copy]', '.first .small'].filter((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight; }));
      assert.deepEqual(out, [], `${size}: not in the first view`);
      assert.deepEqual(await run(overflow), FITS, `${size}`);
      noErrors(`${size}`);
    }
  });

  await test(`${lang}: the still page fits at every size, also with 200% text`, async () => {
    for (const size of SIZES) {
      await open(lang, size, { reduced: true });
      assert.equal(await isLive(), false);
      assert.deepEqual(await run(overflow), FITS, `${size}`);
      await shot(`${lang}-${size[0]}-still`);
      await evaluate(`document.documentElement.style.fontSize = '32px'`);
      await sleep(150);
      assert.deepEqual(await run(overflow), FITS, `${size} with 200% text`);
      noErrors(`${size}`);
    }
  });

  await test(`${lang}: text that no longer fits brings the still page`, async () => {
    for (const size of [[320, 568], [390, 844]]) {
      await open(lang, size);
      await evaluate(`document.documentElement.style.fontSize = '40px'`);
      await until(`!document.documentElement.classList.contains('live')`, `${size}`);
      assert.equal(await evaluate(`document.querySelector('[data-pause]').checkVisibility()`), false, 'pause button with nothing to pause');
      noErrors(`${size}`);
    }
  });

  await test(`${lang}: without motion, WebGL, or a tall enough window`, async () => {
    const still = async (where) => {
      assert.equal(await isLive(), false, where);
      assert.deepEqual(await run(shown, '#stage, [data-pause], .undo, .stack'), [], `${where}: controls that do nothing`);
      assert.equal((await run(shown, '.scene h1, .scene h2, .say')).length, 8, `${where}: scenes`);
      assert.equal(await evaluate(`[...document.querySelectorAll('.scene')].every((s) => getComputedStyle(s).opacity === '1')`), true, `${where}: hidden scene`);
      const [covered, loaded] = await evaluate(`(async () => {
        const images = [...document.querySelectorAll('.scene img')];
        const covered = [];
        for (const image of images) {
          image.closest('.scene').scrollIntoView({ behavior: 'instant' });
          await image.decode();
          // Over the page, though words may lie on it.
          const there = document.elementsFromPoint(innerWidth - 20, innerHeight / 2);
          if (!there.slice(0, there.indexOf(document.body)).includes(image)) covered.push(image.src);
        }
        return [covered, images.filter((i) => i.naturalWidth).length];
      })()`);
      assert.deepEqual([covered, loaded], [[], 8], `${where}: pictures`);
      noErrors(where);
    };
    await open(lang, [1280, 800], { reduced: true });
    await still('reduced motion');
    for (const id of ['coop', 'compact', 'install']) {
      await open(lang, [1280, 800], { reduced: true, path: `#${id}` });
      await sleep(200);
      const top = await evaluate(`document.querySelector('#${id}').getBoundingClientRect().top`);
      assert.ok(top >= 0 && top < 90, `#${id} lands at ${top}`);
    }
    await open(lang, [844, 390]);
    await still('short window');
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest); };` });
    try {
      await open(lang);
      await still('no WebGL');
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    }
  });

  await test(`${lang}: no JavaScript`, async () => {
    for (const size of [[390, 844], [1280, 800]]) {
      await open(lang, size, { js: false });
      const commands = await run(shown, '.cmd code');
      for (const command of [LINUX, WINDOWS, 'hypercomp stats']) assert.ok(commands.includes(command), `missing ${command}`);
      assert.deepEqual(await run(shown, 'main button:enabled, [data-pause], #stage'), [], 'dead controls shown');
      assert.equal((await run(shown, 'ol [data-path]')).length, 7, 'both first tries are shown');
      assert.deepEqual(await run(overflow), FITS);
    }
    await evaluate(`document.documentElement.style.fontSize = '32px'; location.hash = 'install'`);
    await sleep(200);
    assert.ok(await evaluate(`document.querySelector('#install h2').getBoundingClientRect().top >= 0`), 'anchor target hidden');
  });

  await test(`${lang}: copy and the choice of a first try`, async () => {
    await open(lang);
    const button = '.first [data-copy]';
    const before = await evaluate(`document.querySelector('${button}').textContent`);
    await click(button);
    await sleep(150);
    assert.notEqual(await evaluate(`document.querySelector('${button}').textContent`), before);
    assert.equal(await evaluate('navigator.clipboard.readText()'), LINUX);
    await evaluate(`navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))`);
    await click(button);
    await sleep(150);
    assert.equal(await evaluate('getSelection().toString()'), LINUX, 'nothing selected when copying fails');
    for (const [tool, other] of [['coop', 'compact'], ['compact', 'coop']]) {
      await click(`[data-go="${tool}"]`);
      assert.deepEqual(await run((t) => [document.querySelectorAll(`[data-path="${t}"][hidden]`).length, document.querySelector(`[data-go="${t}"]`).getAttribute('aria-pressed')], tool), [0, 'true'], tool);
      assert.equal(await evaluate(`document.querySelectorAll('[data-path="${other}"]:not([hidden])').length`), 0, `${other} still shown`);
    }
    noErrors('copy');
  });

  await test(`${lang}: Tab goes in reading order, shows the focus and brings the scene`, async () => {
    for (const width of [390, 1280]) {
      await open(lang, [width, 844]);
      const seen = [];
      for (let i = 0; i < 60; i++) {
        await key('Tab', 'Tab', 9);
        await sleep(60);
        const at = await run(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const s = getComputedStyle(e);
          const scene = e.closest('.scene');
          return { index: [...document.querySelectorAll('*')].indexOf(e), name: e.className || e.textContent.trim().slice(0, 30), outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, scene: !scene || +getComputedStyle(scene).opacity > 0.9, match: ['.skip-link', '[data-pause]', '.first [data-copy]', '.pick button', '.stack', '.undo', '[data-go]', '#install [data-copy]', 'summary'].filter((q) => e.matches(q)) };
        });
        if (!at || seen.some((s) => s.index === at.index)) break;
        seen.push(at);
      }
      assert.deepEqual(seen.filter((s) => !s.outline || !s.scene), [], 'focus or its scene not visible');
      const order = seen.map((s) => s.index);
      assert.deepEqual(order, [...order].sort((a, b) => a - b), 'tab order differs from reading order');
      assert.equal(new Set(seen.flatMap((s) => s.match)).size, 9, `reached only ${[...new Set(seen.flatMap((s) => s.match))]}`);
    }
  });

  await test(`${lang}: nothing jumps while loading`, async () => {
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    fontDelay = 500;
    try {
      for (const reduced of [true, false])
        for (const size of [[390, 844], [1280, 800]]) {
          await open(lang, size, { reduced });
          await sleep(500);
          const shift = await evaluate(`new Promise((done) => { let sum = 0; new PerformanceObserver((list) => list.getEntries().forEach((e) => (sum += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(sum), 400); })`);
          assert.ok(shift < 0.05, `layout shift ${shift.toFixed(3)} at ${size[0]}, still: ${reduced}`);
        }
    } finally {
      fontDelay = 0;
      await send('Network.setCacheDisabled', { cacheDisabled: false });
    }
  });

  await test(`${lang}: docs colors per product, and the footer links`, async () => {
    for (const [path, color] of [['', 'rgb(30, 229, 168)'], ['compact/usage/', 'rgb(30, 229, 168)'], ['coop/usage/', 'rgb(196, 167, 255)']]) {
      await send('Page.navigate', { url: `${HOME[lang]}docs/${path}` });
      await sleep(400);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.lang-switch a[aria-current]')).color`), color, path);
    }
    await open(lang, [320, 700]);
    assert.deepEqual(await run(() => [...document.querySelectorAll('.footer-links a')].map((a) => a.getBoundingClientRect().height).filter((h) => h < 24)), [], 'footer links under 24px');
  });
}

// ---------- the story: how it moves and what the reader can do ----------
/** Every place where the page rests, in px. */
const rests = () =>
  run((places) => {
    const screen = document.querySelector('#story').offsetHeight / 8.1;
    return [...places.map((u) => u * screen), ...[...document.querySelectorAll('.closing')].map((s) => s.offsetTop)].map(Math.round);
  }, [0, 0.85, 1.75, 2.65, 3.7, 5.3, 6.36, 6.6, 7.15]);
// A busy computer without a graphics card draws very few frames; how long a scene takes is checked apart.
const arrives = (y, what) =>
  until(`Math.abs(scrollY - ${y}) <= 1`, what, 20000).catch(async (error) => assert.fail(`${error.message}, at ${await evaluate('scrollY')}`));
/** Goes to one stop without the travel, and lets it settle. */
async function place(n) {
  const y = (await rests())[n];
  await evaluate(`scrollTo(0, ${y})`);
  await sleep(350);
  return y;
}

for (const size of [[1440, 900], [390, 844]])
  for (const [way, first, turns] of [['down', 0, [1, 2, 3, 4, 5, 6, 7, 8, 9]], ['up', 9, [8, 7, 6, 5, 4, 3, 2, 1, 0]]])
    await test(`wheel: ${size[0]}, one push is one scene, ${way}`, async () => {
      await open('en', size);
      const stops = await rests();
      await place(first);
      for (const n of turns) {
        const from = await evaluate('scrollY');
        await evaluate(`window.took = window.drawn = 0; { const start = performance.now(); const look = () => { window.drawn++; if (Math.abs(scrollY - ${from}) >= 0.9 * ${Math.abs(stops[n] - from)}) window.took = performance.now() - start; else requestAnimationFrame(look); }; look(); }`);
        await mouse('mouseWheel', size[0] / 2, 400, { deltaX: 0, deltaY: way === 'down' ? 100 : -100 });
        await arrives(stops[n], `to ${n}`);
        const [took, drawn] = await evaluate('[window.took, window.drawn]');
        // A computer that draws under 12 frames per second, as a busy one without a graphics card, takes longer.
        const slow = drawn / (took / 1000) < 12;
        assert.ok(took > 1000 && (took < 3500 || slow), `to ${n}: ${Math.round(took)} ms, ${drawn} frames`);
      }
      noErrors('wheel');
    });

await test('travel: the wheel scrolls as anywhere else, and a long scroll passes scenes', async () => {
  await open('en');
  const stops = await rests();
  await evaluate(`window.taken = 0; addEventListener('wheel', (e) => { window.taken += e.defaultPrevented; })`);
  const scroll = async (from, to) => {
    await evaluate(`scrollTo(0, ${from})`);
    await sleep(500);
    await evaluate(`{ window.path = []; const look = () => { window.path.push(scrollY); requestAnimationFrame(look); }; look(); }`);
    for (let i = 0; i < 10; i++) {
      void mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: (to - from) / 10 });
      await sleep(60);
    }
  };
  /** The page never went against the reader. */
  const oneWay = async (dir) =>
    assert.ok(await evaluate(`window.path.every((y, i, all) => !i || (y - all[i - 1]) * ${dir} > -1.5)`), `went back while the reader went ${dir > 0 ? 'down' : 'up'}`);
  // Three scenes at once, ending a third of the way to the next: on, not back.
  await scroll(0, stops[3] + 0.3 * (stops[4] - stops[3]));
  await arrives(stops[4], 'on the way down');
  await oneWay(1);
  await scroll(stops[4], stops[1] - 0.3 * (stops[1] - stops[0]));
  await arrives(stops[0], 'on the way up');
  await oneWay(-1);
  // Just after a scene it may stay, and does not go back.
  await scroll(0, stops[3] + 40);
  await until(`scrollY > ${stops[3] + 30}`, 'the third scene');
  await sleep(1200);
  const y = await evaluate('scrollY');
  assert.ok(y > stops[3] + 30 && y < stops[3] + 50, `went on or back by itself, to ${y}`);
  await place(3);
  // A turn in the middle of a glide goes back at once.
  await mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: 100 });
  await sleep(700);
  await mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: -60 });
  await arrives(stops[3], 'back');
  assert.equal(await evaluate('window.taken'), 0, 'the page took the wheel');
});

await test('travel: a long swipe on a touchpad is one scene', async () => {
  await open('en');
  const stops = await rests();
  for (const n of [1, 2]) {
    for (const size of [4, 18, 40, 52, 44, 36, 29, 23, 18, 14, 11, 8, 6, 4, 3, 2, 1, 1]) {
      // Not awaited: a touchpad does not wait for a busy page either.
      void mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: size });
      await sleep(16);
    }
    await arrives(stops[n], `swipe ${n}`);
    await sleep(950);
    assert.ok(Math.abs((await evaluate('scrollY')) - stops[n]) <= 1, `moved on by itself after swipe ${n}`);
  }
});

for (const size of [[1440, 900], [390, 844]])
  await test(`travel: ${size[0]}, keys`, async () => {
  await open('en', size);
  const stops = await rests();
  for (const [n, ...k] of [[1, 'ArrowDown', 'ArrowDown', 40], [2, 'PageDown', 'PageDown', 34], [3, ' ', 'Space', 32, ' '], [2, 'ArrowUp', 'ArrowUp', 38], [1, 'PageUp', 'PageUp', 33], [0, ' ', 'Space', 32, ' ', 8]]) {
    await key(...k);
    await arrives(stops[n], `${k[1]} to ${n}`);
  }
  await key('End', 'End', 35);
  await until('scrollY + innerHeight >= document.documentElement.scrollHeight - 2', 'End');
  // Also in the middle of a move, which gives way to the browser.
  await place(3);
  await key('ArrowDown', 'ArrowDown', 40);
  await sleep(300);
  await key('Home', 'Home', 36);
  await until('scrollY === 0', 'Home during a move');
  await key('ArrowDown', 'ArrowDown', 40);
  await sleep(300);
  await key('End', 'End', 35);
  await until('scrollY + innerHeight >= document.documentElement.scrollHeight - 2', 'End during a move');
  });

await test('place: a new window size keeps the scene', async () => {
  await open('en', [1440, 900]);
  const resize = async (width, height) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(600);
  };
  for (const n of [5, 8, 9, 10]) {
    await resize(1440, 900);
    await place(n);
    for (const size of [[1440, 700], [1100, 700], [800, 1000], [1440, 900]]) {
      await resize(...size);
      await arrives((await rests())[n], `stop ${n} at ${size}`);
    }
  }
  // Only the width changes: the text above wraps in another way and moves the section.
  const top = () => evaluate(`document.querySelector('#install').getBoundingClientRect().top`);
  await resize(390, 700);
  await evaluate(`scrollBy(0, document.querySelector('#install').getBoundingClientRect().top + 100)`);
  await sleep(600);
  const before = await top();
  for (const width of [900, 390]) {
    await resize(width, 700);
    const now = await top();
    assert.ok(Math.abs(now - before) <= 2, `the last section went from ${before} to ${now} at ${width} px`);
  }
});

await test('place: zoom, sideways gestures and the footer stay with the browser', async () => {
  await open('en');
  const stops = await rests();
  await place(1);
  await mouse('mouseWheel', 640, 400, { deltaX: 120, deltaY: 30 });
  await sleep(700);
  assert.ok(Math.abs((await evaluate('scrollY')) - stops[1]) <= 40, 'moved by a sideways gesture');
  await place(10);
  for (let i = 0; i < 8; i++) {
    await mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: 200 });
    await sleep(250);
  }
  await until('scrollY + innerHeight >= document.documentElement.scrollHeight - 2', 'footer');

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  try {
    await sleep(500);
    await place(2);
    const y = await evaluate('scrollY');
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 2.5 });
    await sleep(200);
    assert.ok((await evaluate('visualViewport.scale')) > 2, 'the check could not zoom');
    await touch('touchStart', 200, 600);
    for (let i = 1; i <= 8; i++) await touch('touchMove', 200, 600 - i * 20);
    await touch('touchEnd');
    await sleep(1500);
    assert.ok(Math.abs((await evaluate('scrollY')) - y) < 170, 'a zoomed page changed scene');
  } finally {
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  }
});

await test('place: a control out of sight lets go of the keys', async () => {
  await open('en');
  const stops = await rests();
  const pushed = async (control, n, k) => {
    await place(n);
    await evaluate(`{ const c = document.querySelector('${control}'); c.focus(); c.click(); }`);
    await mouse('mouseWheel', 640, 100, { deltaX: 0, deltaY: 100 });
    await arrives(stops[n + 1], `after ${control}`);
    assert.equal(await evaluate('document.activeElement === document.body'), true, `${control} keeps the focus`);
    await key(...k);
    await arrives(stops[n + 2], `${k[1]} after ${control}`);
  };
  await pushed('.pick button:nth-child(2)', 3, [' ', 'Space', 32, ' ']);
  await pushed('.stack', 5, ['ArrowDown', 'ArrowDown', 40]);
});

await test('place: a reload keeps it, also with an address that names a scene', async () => {
  await open('en', [1280, 800], { path: '#coop' });
  const stops = await rests();
  await arrives(stops[3], '#coop');
  await place(8);
  await send('Page.reload');
  await sleep(1500);
  await until(`document.documentElement.dataset.started === ''`, 'the story starts again');
  await arrives(stops[8], 'after the reload');
});

await test('travel: a finger, also on the stack', async () => {
  await open('en', [390, 844]);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const swipe = async (x, from, to) => {
    await touch('touchStart', x, from);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', x, from + ((to - from) * i) / 8);
      await sleep(16);
    }
    await touch('touchEnd');
  };
  try {
    const stops = await rests();
    await swipe(200, 600, 420);
    await arrives(stops[1], 'swipe up');
    await swipe(200, 420, 600);
    await arrives(stops[0], 'swipe down');
    await place(5);
    const [x, y] = await run(() => { const r = document.querySelector('.stack').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await swipe(x, y, y + 180);
    await until(`document.querySelector('.stack').getAttribute('aria-pressed') === 'true'`, 'pulled down');
    assert.ok(Math.abs((await evaluate('scrollY')) - stops[5]) <= 1, 'the page moved with the stack');
    await swipe(x, y, y - 180);
    await until(`document.querySelector('.stack').getAttribute('aria-pressed') === 'false'`, 'pushed up');
    await swipe(x, y, y - 180);
    await arrives(stops[6], 'swipe up on the closed stack');
  } finally {
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  }
});

await test('travel: a scroll that stops halfway finishes the scene', async () => {
  await open('en');
  const stops = await rests();
  const part = (share) => evaluate(`scrollTo(0, ${stops[2] + share * (stops[3] - stops[2])})`);
  await part(0.4);
  await arrives(stops[3], 'from far away, on the same way');
  await place(2);
  await sleep(400);
  await part(0.1);
  await arrives(stops[3], 'from this scene, on to the next');
  await sleep(400);
  await part(0.9);
  await arrives(stops[2], 'and back');
  assert.equal(await evaluate(`document.querySelectorAll('.scene[data-on]').length`), 1, 'one scene on screen');
});

await test('story: links and the header follow the scenes', async () => {
  await open('en', [1280, 800], { path: '#compact' });
  const stops = await rests();
  await arrives(stops[5], 'address with #compact');
  const current = () => evaluate(`document.querySelector('.site-nav [aria-current]')?.hash`);
  await until(`document.querySelector('.site-nav [aria-current]')?.hash === '#compact'`, 'current link');
  await click('.site-nav [href="#coop"]');
  await arrives(stops[3], '#coop');
  await sleep(100);
  assert.deepEqual([await current(), await evaluate('location.hash'), await evaluate('document.activeElement.id')], ['#coop', '#coop', 'coop']);
  await evaluate('history.back()');
  await arrives(stops[5], 'back');
  await click('.first a[href="#install"]');
  await arrives(stops[10], '#install');
  assert.equal(await current(), undefined);
  await open('en', [1280, 800], { path: '#install' });
  await arrives((await rests())[10], 'address with #install');
});

await test('story: the options, the stack and undo', async () => {
  await open('en');
  await place(3);
  const criterion = () => evaluate(`document.querySelector('[data-criterion]').textContent`);
  const first = await criterion();
  await click('.pick button:nth-child(2)');
  assert.notEqual(await criterion(), first, 'the criterion follows the choice');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.pick button')].map((b) => b.getAttribute('aria-pressed'))`), ['false', 'true', 'false']);

  await place(5);
  const pressed = `document.querySelector('.stack').getAttribute('aria-pressed')`;
  const label = () => evaluate(`document.querySelector('.stack').textContent`);
  const closed = await label();
  await click('.stack');
  await until(`${pressed} === 'true'`, 'opened by a click');
  assert.notEqual(await label(), closed);
  await click('.stack');
  await until(`${pressed} === 'false'`, 'closed by a click');
  const [x, y] = await run(() => { const r = document.querySelector('.stack').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await mouse('mousePressed', x, y);
  for (let i = 1; i < 9; i++) await mouse('mouseMoved', x, y + i * 25, { buttons: 1 });
  await mouse('mouseReleased', x, y + 200);
  await until(`${pressed} === 'true'`, 'dragged open');
  await evaluate(`document.querySelector('.stack').focus()`);
  for (let i = 0; i < 4; i++) await key('ArrowUp', 'ArrowUp', 38);
  await until(`${pressed} === 'false'`, 'closed with the arrows');
  assert.ok(Math.abs((await evaluate('scrollY')) - (await rests())[5]) <= 1, 'the arrows moved the page');
  await click('.stack');
  await place(4);
  await place(5);
  assert.equal(await evaluate(pressed), 'false', 'leaving the scene closes the stack');

  await place(8);
  const undo = () => evaluate(`document.querySelector('.undo').textContent`);
  const back = await undo();
  await click('.undo');
  assert.notEqual(await undo(), back);
  await click('.undo');
  assert.equal(await undo(), back);
  noErrors('controls');
});

/** Frames the page asks for during `ms`. */
const frames = (ms = 500) =>
  evaluate(`new Promise((done) => { const ask = requestAnimationFrame; let n = 0; window.requestAnimationFrame = (f) => (n++, ask(f)); setTimeout(() => { window.requestAnimationFrame = ask; done(n); }, ${ms}); })`);

await test('story: pause is kept, and nothing draws when paused or hidden', async () => {
  await open('en');
  await evaluate('localStorage.clear()');
  await open('en');
  await sleep(300);
  assert.ok((await frames(2000)) > 1, 'the water stands still');
  await evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(150);
  assert.ok((await frames()) <= 1, 'draws in a hidden tab');
  await evaluate(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(150);
  assert.ok((await frames(2000)) > 1, 'does not go on');
  await click('[data-pause]');
  await sleep(400);
  assert.ok((await frames()) <= 1, 'draws while paused');
  await open('es');
  await sleep(400);
  assert.equal(await evaluate(`document.querySelector('[data-pause]').hasAttribute('data-paused')`), true, 'choice not kept');
  assert.ok((await frames()) <= 1, 'draws while paused, after loading');
  await mouse('mouseWheel', 640, 400, { deltaX: 0, deltaY: 100 });
  await arrives((await rests())[1], 'scrolling still works while paused');
  await evaluate('localStorage.clear()');
});

await test('story: a missing script, a lost context and reduced motion bring the still page', async () => {
  await send('Network.setBlockedURLs', { urls: ['*/_astro/story.*'] });
  try {
    await open('en');
    await until(`!document.documentElement.classList.contains('live')`, 'missing script', 6000);
  } finally {
    await send('Network.setBlockedURLs', { urls: [] });
  }
  for (const canvas of ['water', 'blocks']) {
    await open('en');
    await place(5);
    await evaluate(`document.querySelector('#${canvas}').getContext('webgl').getExtension('WEBGL_lose_context').loseContext()`);
    await until(`!document.documentElement.classList.contains('live')`, `lost ${canvas}`);
    assert.equal(await evaluate(`document.querySelectorAll('.site-nav [aria-current]').length`), 0, 'a scene is still marked in the header');
    assert.ok(Math.abs(await evaluate(`document.querySelector('#compact').getBoundingClientRect().top`)) < 90, 'the reader loses the place');
    await sleep(200);
    assert.ok((await frames()) <= 1, 'still drawing');
    noErrors(canvas);
  }
  await open('en');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await until(`!document.documentElement.classList.contains('live')`, 'reduced motion');
});

// ---------- the picture: the test build can show any place at one moment ----------
// The build stays inside the checkout, because Astro moves files and cannot do it between disks.
if (!ONLY || ONLY.startsWith('picture')) {
  const testSite = mkdtempSync(join(ROOT, 'node_modules/.pictures-'));
  execFileSync(join(ROOT, 'node_modules/.bin/astro'), ['build', '--outDir', testSite], { cwd: ROOT, env: { ...process.env, PUBLIC_SCENE_TEST: '1' }, stdio: 'pipe' });
  site = `${testSite}/`;
  const PLACES = [0, 0.85, 1.75, 2.65, 3.7, 5.3, 6.36, 6.6, 7.15];

  for (const lang of ['en', 'es'])
    await test(`picture ${lang}: every place looks the same twice, and its words can be read`, async () => {
      for (const size of [[320, 700], [390, 844], [1440, 900]]) {
        await open(lang, size);
        await until(`'started' in document.documentElement.dataset`, 'the story starts');
        for (const u of PLACES) {
          await evaluate(`sceneTest(${u})`);
          await shot(`${lang}-${size[0]}-${u}`, false);
          if (u === 5.3) assert.ok(await run(() => { const r = document.querySelector('.stack span').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), `${size[0]}: the label of the stack is cut`);
          const texts = await run(() => {
            const found = [];
            const walk = document.createTreeWalker(document.querySelector('.scene[data-on]'), NodeFilter.SHOW_TEXT);
            for (let node; (node = walk.nextNode()); ) {
              const parent = node.parentElement;
              if (!node.data.trim() || parent.closest('.result, picture') || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
              const range = document.createRange();
              range.selectNodeContents(node);
              found.push({ text: node.data.trim().slice(0, 40), color: getComputedStyle(parent).color.match(/[\d.]+/g).map(Number), rects: [...range.getClientRects()].map((r) => [r.left, r.top, r.width, r.height]) });
            }
            document.head.insertAdjacentHTML('beforeend', '<style id="bare">.scene * { color: transparent !important; text-decoration-color: transparent !important; transition: none !important }</style>');
            return found;
          });
          const take = async () => (await send('Page.captureScreenshot', {})).data;
          const data = await take();
          await evaluate(`sceneTest(${PLACES[(PLACES.indexOf(u) + 3) % PLACES.length]}); sceneTest(${u})`);
          // The graphics driver may round a few pixels differently.
          const changed = await evaluate(`(async () => {
            const [a, b] = await Promise.all(${JSON.stringify([data, await take()])}.map(async (d) => {
              const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob());
              const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
              canvas.drawImage(image, 0, 0);
              return canvas.getImageData(0, 0, image.width, image.height).data;
            }));
            let n = 0;
            for (let i = 0; i < a.length; i++) n += Math.abs(a[i] - b[i]) > 12;
            return n / a.length;
          })()`);
          assert.ok(changed < 0.0005, `${size[0]} at ${u}: ${(changed * 100).toFixed(2)}% of the picture is different the second time`);
          await evaluate(`document.querySelector('#bare').remove()`);
          const low = await evaluate(`(async () => {
            const image = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
            const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
            canvas.drawImage(image, 0, 0);
            const light = (c) => [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => sum + w * (c[i] / 255 <= 0.04045 ? c[i] / 255 / 12.92 : ((c[i] / 255 + 0.055) / 1.055) ** 2.4), 0);
            return ${JSON.stringify(texts)}.flatMap(({ text, color, rects }) => {
              let worst = 21;
              for (const [x, y, w, h] of rects) {
                const pixels = canvas.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data;
                for (let i = 0; i < pixels.length; i += 4) {
                  const a = light(color), b = light(pixels.subarray(i, i + 3));
                  worst = Math.min(worst, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
                }
              }
              return worst < 4.5 ? [text + ' ' + worst.toFixed(2)] : [];
            });
          })()`);
          assert.deepEqual(low, [], `${size[0]} at ${u}: contrast under 4.5:1`);
        }
        // With --shots, also the way between the places, to look at.
        if (SHOTS)
          for (let u = 0.2; u < 7.6; u += 0.3) {
            await evaluate(`sceneTest(${u})`);
            await shot(`${lang}-${size[0]}-between-${u.toFixed(1)}`, false);
          }
        noErrors(`${size[0]}`);
      }
    });
  rmSync(testSite, { recursive: true, force: true });
}
if (!ran) failures.push(`no case matches --only ${ONLY}`);

page.close();
browser.close();
chrome.kill();
await exited;
server.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
console.log(failures.length ? `browser-check: ${failures.length} failed` : 'browser-check: ok');
process.exit(failures.length ? 1 : 0);
