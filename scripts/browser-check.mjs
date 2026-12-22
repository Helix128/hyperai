// Home page checks in an installed Chrome, over its debugging port (no dependency).
// Run after `pnpm build`: node scripts/browser-check.mjs [--shots <dir>]
// CHROME=<path> picks the browser.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';

const DIST = new URL('../dist/', import.meta.url).pathname;
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/sbin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
assert.ok(CHROME, 'no Chrome found: set CHROME=<path>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  let path = new URL(req.url, 'http://x').pathname.replace(/^\/hyperai\//, '');
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const file = join(DIST, path);
  if (!file.startsWith(DIST) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const profile = mkdtempSync(join(tmpdir(), 'hyperai-chrome-'));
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
const SIZES = [[320, 700], [390, 844], [768, 1024], [1280, 800], [1440, 900]];

async function open(lang, [width, height] = [1280, 800], { reduced = false, js = true } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setScriptExecutionDisabled', { value: !js });
  await send('Page.navigate', { url: 'about:blank' });
  events.length = 0;
  await send('Page.navigate', { url: HOME[lang] });
  for (let i = 0; i < 100; i++) {
    await sleep(50);
    if (await evaluate(`location.href === ${JSON.stringify(HOME[lang])} && document.readyState === 'complete'`)) break;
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
  const culprits = wide > 0 ? [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > root.clientWidth + 1).slice(0, 6).map((e) => e.tagName + '.' + e.className) : [];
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
  for (const box of document.querySelectorAll('[data-term], .cmd, .sheet-still p'))
    if (box.scrollWidth > box.clientWidth + 1) culprits.push(`${box.tagName}.${box.className} content sticks out`);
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
async function test(name, fn) {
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
  for (const size of SIZES.slice(0, 2))
    await test(`${lang} ${size[0]}: 200% text`, async () => {
      await open(lang, size);
      await evaluate(`document.documentElement.style.fontSize = '32px'`);
      await sleep(200);
      const { wide, culprits, cut } = await run(overflow);
      await shot(`${lang}-${size[0]}-text200`);
      assert.equal(wide, 0, `horizontal scroll of ${wide}px: ${culprits}`);
      assert.deepEqual(culprits, []);
      assert.deepEqual(cut, [], 'words cut across lines');
    });

  await test(`${lang}: keyboard order, visible focus and the omitted lines`, async () => {
    await open(lang);
    const seen = [];
    for (let i = 0; i < 80; i++) {
      await key('Tab', 'Tab', 9);
      const at = await run(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        const all = [...document.querySelectorAll('*')];
        return { index: all.indexOf(e), tag: e.tagName, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, visible: e.checkVisibility(), match: ['.skip-link', '[data-pause]', '.cta .sh [data-copy]', '[data-recall]', '[data-original] summary', '#install [data-copy]'].filter((q) => e.matches(q)) };
      });
      if (!at || seen.some((s) => s.index === at.index)) break;
      seen.push(at);
    }
    assert.ok(seen.every((s) => s.outline && s.visible), `no visible focus: ${JSON.stringify(seen.filter((s) => !s.outline || !s.visible))}`);
    const order = seen.map((s) => s.index);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'tab order differs from reading order');
    const reached = new Set(seen.flatMap((s) => s.match));
    for (const q of ['.skip-link', '[data-pause]', '.cta .sh [data-copy]', '[data-recall]', '[data-original] summary', '#install [data-copy]']) assert.ok(reached.has(q), `Tab never reached ${q}`);
    await evaluate(`document.querySelector('[data-original] summary').focus()`);
    await key('Enter', 'Enter', 13, '\r');
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), true, 'Enter does not open the original');
    assert.equal(await evaluate(`document.querySelector('[data-raw]').textContent.split('\\n').length`), 251);
    await key('Enter', 'Enter', 13, '\r');
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), false, 'Enter does not close the original');
    await evaluate(`document.querySelector('[data-recall]').click()`);
    assert.equal(await evaluate(`document.querySelector('[data-original]').open`), true, 'button does not open the original');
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

page.close();
browser.close();
chrome.kill();
await exited;
server.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
console.log(failures.length ? `browser-check: ${failures.length} failed` : 'browser-check: ok');
process.exit(failures.length ? 1 : 0);
