// Home page checks in an installed Chrome, over its debugging port (no dependency).
// Run after `pnpm build`: node scripts/browser-check.mjs [--shots <dir>] [--only <text in the case name>]
// Checks of one real scene are in scripts/scene-checks/<name>.mjs; each exports a
// function that gets the helpers below.
// CHROME=<path> picks the browser. BROWSER_CHECK_TMP=<dir> holds its profile and the
// test-scene build (default: the system temp directory).
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';

const ROOT = new URL('../', import.meta.url).pathname;
const DIST = join(ROOT, 'dist/');
const TMP = process.env.BROWSER_CHECK_TMP ?? tmpdir();
// What the server serves; the scene cases swap in the test build.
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
  const wide = root.scrollWidth - root.clientWidth;
  const name = (e) => `${e.tagName}.${e.getAttribute('class') ?? ''}`;
  // Lines shortened with an ellipsis on purpose, as in the still sheet that waits for its scene.
  const shortened = (e) => {
    const line = e.closest('p');
    return !!line && getComputedStyle(line).textOverflow === 'ellipsis' && getComputedStyle(line).overflowX === 'hidden';
  };
  // Past the viewport, even where an ancestor clips it; text only scrolls inside its own box.
  const culprits = [...document.querySelectorAll('main *')]
    .filter((e) => e.checkVisibility() && !e.closest('pre, .sr-only') && !(shortened(e) && e.tagName !== 'P'))
    .filter((e) => e.getBoundingClientRect().right > root.clientWidth + 1 || e.getBoundingClientRect().left < -1)
    .slice(0, 6)
    .map(name);
  for (const box of document.querySelectorAll('[data-term], .cmd, .sheet-still p, .btn'))
    if (box.checkVisibility() && !shortened(box) && box.scrollWidth > box.clientWidth + 1) culprits.push(`${name(box)} content sticks out`);
  const labels = [...document.querySelectorAll('.graph p')].map((e) => [e.textContent, e.getBoundingClientRect()]);
  for (const [i, [text, a]] of labels.entries())
    for (const [other, b] of labels.slice(i + 1))
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) culprits.push(`labels overlap: ${text} / ${other}`);
  const cut = [];
  for (const heading of document.querySelectorAll('main h1, main h2, main h3')) {
    const walk = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode()); )
      for (const word of node.data.matchAll(/[^\s-]+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) cut.push(word[0]);
      }
  }
  return { wide, culprits, cut };
};

const shown = (selector) =>
  [...document.querySelectorAll(selector)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.textContent.trim());

async function key(name, code, keyCode, text) {
  await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: name, code, windowsVirtualKeyCode: keyCode, text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode });
}

const INSTALL = ['install.sh | sh', 'install.ps1 | iex', 'hypercompact/main/scripts/install-release.sh | sh', 'hypercoop/main/scripts/install.sh | sh'];
const failures = [];
let ran = 0;
async function test(name, fn) {
  if (!name.includes(ONLY)) return;
  ran++;
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${error.message.split('\n').join('\n     ')}`);
  }
}

for (const lang of ['en', 'es']) {
  for (const size of SIZES) {
    const name = `${lang} ${size.join('x')}`;
    await test(`${name}: layout`, async () => {
      await open(lang, size);
      await evaluate(`localStorage.clear()`);
      const { wide, culprits, cut } = await run(overflow);
      assert.equal(wide, 0, `horizontal scroll of ${wide}px: ${culprits}`);
      assert.deepEqual(culprits, []);
      assert.deepEqual(cut, [], 'words cut across lines');
      // Without motion the still sheet is the final one and shows every line in full.
      if (size[0] < 768) {
        await open(lang, size, { reduced: true });
        const still = await run(overflow);
        assert.deepEqual([still.wide, still.culprits, still.cut], [0, [], []], 'without motion');
        assert.ok(await evaluate(`[...document.querySelectorAll('.sheet-still p')].every((p) => getComputedStyle(p).textOverflow !== 'ellipsis')`), 'lines shortened without motion');
        await open(lang, size);
      }
      // Let the installer picture finish before the picture is taken.
      await sleep(SHOTS ? 6500 : 0);
      await shot(`${lang}-${size[0]}-view`, false);
      await shot(`${lang}-${size[0]}-full`);
      noErrors(name);
    });
    if (size[0] >= 1280)
      await test(`${name}: first view`, async () => {
        await open(lang, size);
        const wanted = ['.site-nav', 'h1', '.lede', '.cta .sh .cmd', '.cta .sh [data-copy]', '[data-term]', ...(size[0] === 1440 ? ['.summary', '[data-recall]'] : [])];
        const out = await run((selectors) =>
          selectors.filter((s) => {
            const e = document.querySelector(s);
            const r = e.getBoundingClientRect();
            return !(e.checkVisibility() && r.top >= 0 && r.bottom <= innerHeight);
          }), wanted,
        );
        assert.deepEqual(out, [], 'not fully in the first view');
      });
  }
  for (const size of SIZES)
    await test(`${lang} ${size[0]}: 200% text`, async () => {
      await open(lang, size);
      await evaluate(`document.documentElement.style.fontSize = '32px'`);
      await sleep(200);
      const { wide, culprits, cut } = await run(overflow);
      await shot(`${lang}-${size[0]}-text200`);
      assert.equal(wide, 0, `horizontal scroll of ${wide}px: ${culprits}`);
      assert.deepEqual(culprits, []);
      assert.deepEqual(culprits, []);
      assert.deepEqual(cut, [], 'words cut across lines');
    });

  for (const width of [390, 1280])
  await test(`${lang} ${width}: keyboard order, visible focus and the omitted lines`, async () => {
    await open(lang, [width, 800]);
    const seen = [];
    for (let i = 0; i < 80; i++) {
      await key('Tab', 'Tab', 9);
      const at = await run(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        const all = [...document.querySelectorAll('*')];
        const r = e.getBoundingClientRect();
        return { top: r.top + scrollY, main: !!e.closest('main'), index: all.indexOf(e), tag: e.tagName, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, visible: e.checkVisibility(), match: ['.skip-link', '[data-pause]', '.cta .sh [data-copy]', '[data-recall]', '[data-original] summary', '#install [data-copy]'].filter((q) => e.matches(q)) };
      });
      if (!at || seen.some((s) => s.index === at.index)) break;
      seen.push(at);
    }
    assert.ok(seen.every((s) => s.outline && s.visible), `no visible focus: ${JSON.stringify(seen.filter((s) => !s.outline || !s.visible))}`);
    const order = seen.map((s) => s.index);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'tab order differs from reading order');
    if (width < 1000) {
      const tops = seen.filter((s) => s.main).map((s) => s.top);
      assert.ok(tops.every((top, i) => i === 0 || top >= tops[i - 1] - 8), `Tab jumps back up: ${tops.map(Math.round)}`);
    }
    const reached = new Set(seen.flatMap((s) => s.match));
    for (const q of ['.skip-link', '[data-pause]', '.cta .sh [data-copy]', '[data-recall]', '[data-original] summary', '#install [data-copy]']) assert.ok(reached.has(q), `Tab never reached ${q}`);
    await evaluate(`document.querySelector('[data-original] summary').focus()`);
    await key('Enter', 'Enter', 13, '\r');
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), true, 'Enter does not open the original');
    assert.equal(await evaluate(`document.querySelector('[data-raw]').textContent.split('\\n').length`), 251);
    await key('Enter', 'Enter', 13, '\r');
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), false, 'Enter does not close the original');
    await evaluate(`document.querySelector('[data-recall]').click()`);
    // With the water running the button brings the lines back there; without it, the text opens.
    const inWater = await evaluate(`document.querySelector('.hero').hasAttribute('data-running')`);
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), !inWater, 'button and original text');
    if (inWater) assert.deepEqual(await run(() => { const b = document.querySelector('[data-recall]'); return [b.textContent === b.dataset.hide, b.hasAttribute('aria-pressed')]; }), [true, false], 'button does not bring the lines back, or signals it twice');
  });

  for (const size of SIZES)
    await test(`${lang} ${size[0]}: text contrast over the water`, async () => {
      await open(lang, size, { reduced: true });
      const texts = await run(() => {
        const found = [];
        const walk = document.createTreeWalker(document.querySelector('.hero'), NodeFilter.SHOW_TEXT);
        for (let node; (node = walk.nextNode()); ) {
          const parent = node.parentElement;
          if (!node.data.trim() || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].map((r) => [r.left, r.top + scrollY, r.width, r.height]);
          found.push({ text: node.data.trim().slice(0, 40), color: getComputedStyle(parent).color.match(/[\d.]+/g).map(Number), rects });
        }
        const bare = document.createElement('style');
        bare.textContent = '.hero *, .hero *::before { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important }';
        document.head.append(bare);
        return found;
      });
      const height = await evaluate(`Math.ceil(document.querySelector('.hero').getBoundingClientRect().bottom + scrollY)`);
      const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size[0], height, scale: 1 } });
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
      assert.deepEqual(low, [], 'contrast under 4.5:1');
    });

  await test(`${lang}: command choice and copy`, async () => {
    await open(lang);
    await evaluate(`document.querySelector('[data-system="ps1"]').click()`);
    assert.deepEqual(await run(shown, '.cta code'), ['irm https://helix128.github.io/hyperai/install.ps1 | iex']);
    await evaluate(`document.querySelector('[data-system="sh"]').click()`);
    const before = await evaluate(`document.querySelector('.cta .sh [data-copy]').textContent`);
    await evaluate(`document.querySelector('.cta .sh [data-copy]').click()`);
    await sleep(200);
    assert.notEqual(await evaluate(`document.querySelector('.cta .sh [data-copy]').textContent`), before);
    assert.equal(await evaluate('navigator.clipboard.readText()'), 'curl -fsSL https://helix128.github.io/hyperai/install.sh | sh');
    await evaluate(`navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); document.querySelector('.cta .sh [data-copy]').click()`);
    await sleep(200);
    assert.equal(await evaluate('getSelection().toString()'), 'curl -fsSL https://helix128.github.io/hyperai/install.sh | sh', 'fallback leaves nothing selected');
    noErrors(`${lang} copy`);
  });

  await test(`${lang}: pause button, installer picture and saved choice`, async () => {
    await open(lang);
    await evaluate('localStorage.clear()');
    await open(lang);
    await sleep(600);
    await evaluate(`document.querySelector('[data-pause]').click()`);
    const rows = () => evaluate(`document.querySelectorAll('[data-term] .off').length`);
    const frozen = await rows();
    assert.ok(frozen > 0, 'the installer picture was not playing');
    await sleep(800);
    assert.equal(await rows(), frozen, 'the installer picture moves while paused');
    await open(lang === 'en' ? 'es' : 'en');
    assert.equal(await evaluate(`document.querySelector('[data-pause]').hasAttribute('data-paused')`), true, 'choice not kept');
    assert.equal(await rows(), 0);
    await evaluate(`document.querySelector('[data-pause]').click()`);
    await evaluate('localStorage.clear()');
  });

  await test(`${lang}: layout shift`, async () => {
    await open(lang, [1440, 900]);
    const shift = await evaluate(`new Promise((done) => { let sum = 0; new PerformanceObserver((list) => list.getEntries().forEach((e) => (sum += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(sum), 1500); })`);
    assert.ok(shift < 0.05, `layout shift ${shift}`);
  });

  await test(`${lang}: late fonts do not move the page`, async () => {
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    fontDelay = 600;
    try {
      for (const size of [[390, 844], [1024, 768], [1280, 800]])
        for (const path of ['', '#coop']) {
          await open(lang, size, { reduced: true, path });
          await sleep(500);
          const shift = await evaluate(`new Promise((done) => { let sum = 0; new PerformanceObserver((list) => list.getEntries().forEach((e) => (sum += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(sum), 500); })`);
          assert.ok(shift < 0.05, `layout shift ${shift.toFixed(3)} at ${size[0]} ${path}`);
          console.log(`     shift ${lang} ${size[0]} ${path || '#'}: ${shift.toFixed(3)}`);
        }
    } finally {
      fontDelay = 0;
      await send('Network.setCacheDisabled', { cacheDisabled: false });
    }
  });

  await test(`${lang}: pausing during the opening ends the installer picture`, async () => {
    await open(lang);
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    await open(lang);
    assert.ok(await evaluate(`document.querySelectorAll('[data-term] .off').length > 0`), 'the installer picture was not playing');
    assert.ok(await evaluate(`document.documentElement.classList.contains('opening')`), 'no opening to pause');
    await evaluate(`document.querySelector('[data-pause]').click()`);
    await sleep(200);
    assert.deepEqual(await run(() => [document.querySelectorAll('[data-term] .off, [data-term] .busy').length, document.querySelector('[data-done]').textContent]), [0, '2']);
    await evaluate('localStorage.clear()');
  });

  await test(`${lang}: the sheet fits its slot while the fold's script is missing`, async () => {
    await send('Network.setBlockedURLs', { urls: ['*/_astro/fold.*'] });
    try {
      for (const size of [...SIZES, [375, 667]]) {
        await open(lang, size);
        const cut = await run(() => {
          const slot = document.querySelector('.compact .slot').getBoundingClientRect();
          const sheet = document.querySelector('.sheet-still');
          return {
            motion: document.querySelector('.compact').hasAttribute('data-motion'),
            over: sheet.scrollHeight - sheet.clientHeight,
            fail: Math.round(document.querySelector('.sheet-still .fail').getBoundingClientRect().bottom - slot.bottom),
            side: Math.round(Math.max(...[...document.querySelectorAll('.sheet-still .packs li')].map((li) => li.getBoundingClientRect().right)) - innerWidth),
          };
        });
        assert.ok(cut.motion && cut.over <= 1 && cut.fail <= 0 && cut.side <= 0, `${size}: ${JSON.stringify(cut)}`);
      }
    } finally {
      await send('Network.setBlockedURLs', { urls: [] });
    }
  });

  await test(`${lang}: large text in a short window, and the footer links`, async () => {
    const header = () => run(() => [getComputedStyle(document.querySelector('.site-header')).position, getComputedStyle(document.documentElement).getPropertyValue('--header-height')]);
    await open(lang, [320, 700]);
    assert.equal((await header())[0], 'sticky');
    const short = await run(() => [...document.querySelectorAll('.footer-links a')].map((a) => a.getBoundingClientRect().height).filter((h) => h < 24));
    assert.deepEqual(short, [], 'footer links under 24px');
    await evaluate(`document.documentElement.style.fontSize = '32px'`);
    await sleep(200);
    assert.deepEqual(await header(), ['static', '0px']);
    const spill = await run(() => {
      const edge = parseFloat(getComputedStyle(document.querySelector('.hero')).paddingLeft);
      return [...document.querySelectorAll('.cta, .cta *, .under *')]
        .filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth - edge + 1)
        .map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`);
    });
    assert.deepEqual(spill, [], 'spills into the padding');
  });

  await test(`${lang}: docs colors per product`, async () => {
    const root = `${HOME[lang]}docs/`;
    for (const [path, color] of [['', 'rgb(30, 229, 168)'], ['compact/usage/', 'rgb(30, 229, 168)'], ['coop/usage/', 'rgb(196, 167, 255)']]) {
      await send('Page.navigate', { url: root + path });
      await sleep(400);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.lang-switch a[aria-current]')).color`), color, path);
    }
  });

  const still = async (where) => {
    assert.equal(await evaluate(`document.querySelectorAll('[data-running]').length`), 0, `${where}: a scene is running`);
    assert.equal((await run(shown, '.summary li')).length, 4);
    assert.equal((await run(shown, '.packs li')).length, 4, `${where}: four packs`);
    assert.equal(await evaluate(`document.querySelectorAll('[data-term] .off').length`), 0, `${where}: installer picture is unfinished`);
    assert.equal(await evaluate(`document.querySelector('.graph img').complete || document.querySelector('.graph img').loading === 'lazy'`), true);
  };

  await test(`${lang}: reduced motion`, async () => {
    await open(lang, [1280, 800], { reduced: true });
    await still('reduced motion');
    assert.equal(await evaluate(`document.querySelector('[data-pause]').hidden`), true, 'pause button shown with nothing to pause');
    await shot(`${lang}-reduced`);
    noErrors('reduced motion');
  });

  await test(`${lang}: no JavaScript`, async () => {
    for (const size of [[390, 844], [1280, 800]]) {
      await open(lang, size, { js: false });
      const commands = await run(shown, '.cmd code');
      for (const command of INSTALL) assert.ok(commands.some((c) => c.endsWith(command)), `missing ${command}`);
      assert.deepEqual(await run(shown, '[data-copy], [data-pause], [data-recall], .os'), [], 'dead controls shown');
      await still('no JavaScript');
      assert.equal((await run(overflow)).wide, 0, 'horizontal scroll');
      await shot(`${lang}-${size[0]}-nojs`);
    }
    await evaluate(`document.documentElement.style.fontSize = '32px'; location.hash = 'install'`);
    await sleep(200);
    assert.ok(await evaluate(`document.querySelector('#h-install').getBoundingClientRect().top >= 0`), 'anchor target hidden');
  });

  await test(`${lang}: no WebGL2`, async () => {
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `delete window.WebGL2RenderingContext; const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); };` });
    try {
      await open(lang);
      await sleep(SHOTS ? 6000 : 6500);
      await still('no WebGL2');
      noErrors('no WebGL2');
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    }
  });
}

// ---------- the scene life cycle, on a build with stand-in scenes ----------
const testSite = mkdtempSync(join(TMP, 'hyperai-scenes-'));
function buildScenes(kind) {
  // Astro keeps one work folder per checkout, so parts of this check that run side by side can break each other's build.
  for (let left = 3; ; ) {
    try {
      execFileSync(join(ROOT, 'node_modules/.bin/astro'), ['build', '--outDir', join(testSite, kind)], { cwd: ROOT, env: { ...process.env, PUBLIC_SCENE_TEST: kind }, stdio: 'pipe' });
      break;
    } catch (error) {
      if (!--left) throw error;
    }
  }
  site = `${join(testSite, kind)}/`;
}
buildScenes('stub');

const scenes = () => evaluate(`Object.fromEntries(Object.entries(window.sceneTest).map(([name, s]) => [name, { log: s.log, draws: s.draws, size: s.size, running: s.host.root.hasAttribute('data-running') }]))`);
async function load(config = {}, size = [1280, 800]) {
  await open('en', size);
  await evaluate(`localStorage.clear(); sessionStorage.setItem('sceneTest', ${JSON.stringify(JSON.stringify(config))})`);
  await open('en', size);
  await sleep(300);
}
/** Draws of each scene during the next `ms`. */
async function drawn(ms = 400) {
  const before = await scenes();
  await sleep(ms);
  const after = await scenes();
  return Object.fromEntries(Object.keys(after).map((n) => [n, after[n].draws - before[n].draws]));
}
const motion = (value) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
const scrollToScene = (name, offset = 0) => evaluate(`scrollTo({ top: document.querySelector('[data-scene="${name}"]').getBoundingClientRect().top + scrollY + ${offset}, behavior: 'instant' })`);
const loseContext = () => evaluate(`window.lose = window.sceneTest.water.gl.getExtension('WEBGL_lose_context'); window.lose.loseContext()`);
const only = (counts) => Object.keys(counts).filter((n) => counts[n] > 0);

await test('scenes: start sized and only one draws', async () => {
  await load();
  const state = await scenes();
  for (const s of Object.values(state)) assert.ok(s.running && !s.log.includes('draw before resize'), JSON.stringify(state));
  assert.deepEqual(only(await drawn()), ['water']);
  await scrollToScene('fold', -350);
  await sleep(400);
  assert.equal(only(await drawn()).length, 1, 'two scenes in view, one animates');
  noErrors('scenes');
});

await test('scenes: off screen and hidden tab', async () => {
  await load();
  await evaluate(`document.querySelector('#install').scrollIntoView({ behavior: 'instant' })`);
  await sleep(400);
  assert.deepEqual(only(await drawn()), [], 'drawing off screen');
  await evaluate(`scrollTo({ top: 0, behavior: 'instant' })`);
  await evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(200);
  assert.deepEqual(only(await drawn()), [], 'drawing in a hidden tab');
  await evaluate(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`);
  assert.deepEqual(only(await drawn()), ['water']);
});

await test('scenes: a strip behind the sticky header is not in view', async () => {
  await load();
  const { height } = await evaluate(`document.querySelector('[data-scene="water"]').getBoundingClientRect().toJSON()`);
  await evaluate(`scrollTo({ top: document.querySelector('[data-scene="water"]').getBoundingClientRect().top + ${height} - 40, behavior: 'instant' })`);
  await sleep(400);
  assert.equal((await drawn()).water, 0);
  await evaluate(`document.querySelector('[data-pause]').click()`);
  await sleep(300);
  const before = (await scenes()).water.draws;
  await send('Emulation.setDeviceMetricsOverride', { width: 1270, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
  assert.equal((await scenes()).water.draws, before, 'redrawn behind the header');
  await evaluate('localStorage.clear()');
});

await test('scenes: pause stops everything, a resize redraws each visible canvas once', async () => {
  await load({}, [1280, 800]);
  await scrollToScene('fold', -350);
  await sleep(400);
  await evaluate(`document.querySelector('[data-pause]').click()`);
  await sleep(300);
  assert.deepEqual(only(await drawn()), [], 'drawing while paused');
  for (const s of Object.values(await scenes())) assert.ok(s.log.includes('finish'), 'finish() not called');
  const before = await scenes();
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  const after = await scenes();
  for (const name of ['water', 'fold']) assert.equal(after[name].draws - before[name].draws, 1, `${name}: not redrawn once after the resize`);
  await evaluate(`document.querySelector('[data-pause]').click()`);
  // Every visible canvas is drawn once on resume; then only one goes on.
  await sleep(300);
  assert.equal(only(await drawn()).length, 1, 'does not resume');
  await evaluate('localStorage.clear()');
});

await test('scenes: loading paused finishes and draws once', async () => {
  await load();
  await evaluate(`localStorage.setItem('hyperai-paused', '1')`);
  await open('en');
  await sleep(300);
  const { water } = await scenes();
  assert.ok(water.log.includes('finish') && water.draws >= 1, JSON.stringify(water));
  assert.deepEqual(only(await drawn()), []);
  await evaluate('localStorage.clear()');
});

await test('scenes: context loss and return', async () => {
  await load();
  await loseContext();
  await sleep(300);
  let { water } = await scenes();
  assert.ok(!water.running && water.log.includes('lost'), JSON.stringify(water));
  await evaluate('window.lose.restoreContext()');
  await sleep(500);
  ({ water } = await scenes());
  assert.ok(water.running && water.log.filter((l) => l === 'init').length === 2, JSON.stringify(water));
});

await test('scenes: reduced motion toggled live', async () => {
  await load();
  await motion('reduce');
  await sleep(300);
  for (const s of Object.values(await scenes())) assert.ok(!s.running && s.log.includes('lost'), JSON.stringify(s));
  assert.deepEqual(only(await drawn()), []);
  await motion('no-preference');
  await sleep(300);
  for (const s of Object.values(await scenes())) assert.ok(s.running, 'does not restart');
});

await test('scenes: changes while init is pending', async () => {
  const config = { water: { ms: 1200 } };
  await load(config);
  await motion('reduce');
  await sleep(1500);
  let { water } = await scenes();
  assert.ok(!water.running && water.log.includes('lost') && water.draws === 0, `reduced: ${JSON.stringify(water)}`);

  await load(config);
  await motion('reduce');
  await motion('no-preference');
  await sleep(1500);
  ({ water } = await scenes());
  assert.ok(water.running && water.log.filter((l) => l === 'init').length === 1, `toggled: ${JSON.stringify(water)}`);

  await load(config);
  await loseContext();
  await sleep(1500);
  ({ water } = await scenes());
  assert.ok(!water.running && water.draws === 0, `lost: ${JSON.stringify(water)}`);

  await load({ water: { ms: 1200, needsContext: true } });
  await loseContext();
  await sleep(200);
  await evaluate('window.lose.restoreContext()');
  await sleep(2800);
  ({ water } = await scenes());
  assert.ok(water.running && water.log.filter((l) => l === 'init').length === 2, `lost and back, init failed: ${JSON.stringify(water)}`);
});

await test('scenes: a failing scene stays alone', async () => {
  await load({ water: { throwIn: 'draw' }, fold: { throwIn: 'init' } });
  await scrollToScene('streams');
  await sleep(400);
  const state = await scenes();
  assert.ok(!state.water.running && !state.fold.running && state.streams.running, JSON.stringify(state));
  assert.ok(state.water.log.includes('lost') && state.fold.log.includes('lost'));
  assert.deepEqual(only(await drawn()), ['streams']);
});

await test('scenes: wake() inside draw is kept', async () => {
  await load({ water: { wakeInDraw: 5 } });
  assert.ok((await scenes()).water.draws >= 6);
  await load({ water: { wakeInDraw: 1e9 } });
  await evaluate(`document.querySelector('[data-pause]').click()`);
  await sleep(300);
  assert.deepEqual(only(await drawn()), [], 'keeps drawing while paused');
  await evaluate('localStorage.clear()');
});

await test('scenes: a new pixel ratio resizes', async () => {
  await load();
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1.5, mobile: false });
  await sleep(500);
  assert.equal((await scenes()).water.size.dpr, 1.5);
});

await test('scenes: resolution steps down for slow frames, at most 10% at a time', async () => {
  for (const busy of [35, 130]) {
    await load({ water: { busy } });
    await evaluate(`window.seen = []; const r = window.sceneTest.water; let last; setInterval(() => { if (r.size && r.size.quality !== last) window.seen.push((last = r.size.quality)); }, 50)`);
    await sleep(busy === 35 ? 4000 : 9000);
    const seen = await evaluate('window.seen');
    assert.ok(seen.length >= 3, `${busy} ms frames: ${seen}`);
    assert.ok(seen.every((q, i) => q >= 0.5 && (i === 0 || (q < seen[i - 1] && q >= seen[i - 1] * 0.9 - 1e-9))), `${busy} ms frames: ${seen}`);
  }
});

await test('scenes: resolution also steps down for slow frames between rests', async () => {
  await load({ water: { busy: 40, wakeInDraw: 1e9 } });
  // Three draws, then a rest, again and again.
  await evaluate(`{ const { host } = window.sceneTest.water; const wake = host.wake; let n = 0; host.wake = () => { if (++n % 3) wake(); }; setInterval(wake, 250); }`);
  await sleep(9000);
  assert.ok((await scenes()).water.size.quality < 1);
});

// ---------- the real scenes ----------
const sceneChecks = join(ROOT, 'scripts/scene-checks');
if (existsSync(sceneChecks)) {
  buildScenes('real');
  const helpers = { test, assert, open, evaluate, run, send, events, sleep, key, motion, scrollToScene, noErrors, shot, SIZES };
  for (const file of readdirSync(sceneChecks).sort()) await (await import(join(sceneChecks, file))).default(helpers);
}
if (!ran) failures.push(`no case matches --only ${ONLY}`);

page.close();
browser.close();
chrome.kill();
await exited;
server.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
rmSync(testSite, { recursive: true, force: true });
console.log(failures.length ? `browser-check: ${failures.length} failed` : 'browser-check: ok');
process.exit(failures.length ? 1 : 0);
