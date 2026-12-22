// Checks of the real water scene and its opening; run by scripts/browser-check.mjs.

/**
 * Runs in the page, on the moment the scene is holding. Reads the canvas itself and
 * returns every text over it that is under 4.5:1 against the brightest water behind it.
 */
export function lowContrast() {
  const { water } = window.sceneTest;
  const hero = document.querySelector('.hero');
  const canvas = hero.querySelector('canvas');
  const base = hero.getBoundingClientRect();
  const k = canvas.width / base.width;
  const copy = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  copy.canvas.width = canvas.width;
  copy.canvas.height = canvas.height;
  const read = (letters) => {
    water.letters(letters);
    copy.drawImage(canvas, 0, 0);
    return copy.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const lit = read(true);
  const bare = read(false);
  water.letters(true);
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const light = (d, i) => 0.2126 * linear(d[i] / 255) + 0.7152 * linear(d[i + 1] / 255) + 0.0722 * linear(d[i + 2] / 255);
  const pixels = (r, fn) => {
    for (let y = Math.max(0, Math.floor((r.top - base.top) * k)); y < Math.min(canvas.height, (r.bottom - base.top) * k); y++)
      for (let x = Math.max(0, Math.floor((r.left - base.left) * k)); x < Math.min(canvas.width, (r.right - base.left) * k); x++) fn((y * canvas.width + x) * 4);
  };
  const rings = water.state().rings;
  const low = [];
  const range = document.createRange();
  for (const el of hero.querySelectorAll('h1, .lede, .note, .os button[aria-pressed="false"], .result-head span, .summary li, .hint')) {
    // Not meant to be read yet, or stepped back while the whole original is on show.
    if ([el, el.closest('li, .result-head, .result-foot, .lede, .cta')].some((e) => e && Number(getComputedStyle(e).opacity) < 0.9)) continue;
    // Small text inside a recall ring is masked away while the original shows there.
    const masked = el.closest('.summary, .result-head, .hint');
    const hidden = (i) => masked && rings.some((r) => Math.hypot((i / 4) % canvas.width / k - r.x, Math.floor(i / 4 / canvas.width) / k - r.y) < r.r);
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode()); ) {
      if (!node.data.trim()) continue;
      range.selectNodeContents(node);
      let back = 0;
      let text;
      if (el.tagName === 'H1') {
        // The letters are in the water: the lit ones against what is behind them.
        const letters = [];
        for (const r of range.getClientRects())
          pixels(r, (i) => {
            const a = light(lit, i);
            if (a > 0.45 && a - light(bare, i) > 0.3) {
              letters.push(a);
              back = Math.max(back, light(bare, i));
            }
          });
        if (!letters.length) continue;
        text = letters.sort((a, b) => a - b)[Math.floor(letters.length / 2)];
      } else {
        const color = getComputedStyle(node.parentElement).color.match(/[\d.]+/g).map(Number);
        text = light([...color, 255], 0);
        for (const r of range.getClientRects()) pixels(r, (i) => hidden(i) || (back = Math.max(back, light(bare, i))));
      }
      const ratio = (text + 0.05) / (back + 0.05);
      if (ratio < 4.5) low.push(`${node.data.trim().slice(0, 24)} ${ratio.toFixed(2)}`);
    }
  }
  return low;
}
export default async function ({ test, assert, open, evaluate, run, send, sleep, key, motion, noErrors, shot }) {
  const opening = () => evaluate(`document.documentElement.classList.contains('opening')`);
  const state = () => evaluate('window.sceneTest.water.state()');
  const headline = () => evaluate(`getComputedStyle(document.querySelector('h1')).color`);
  // A case run alone starts on a blank page, where storage is out of reach.
  const clear = () => evaluate(`try { localStorage.clear(); } catch {}`);
  /** A visit as if it were the first one of the tab. */
  const fresh = async (lang = 'en', size = [1280, 800]) => {
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch {}`);
    await open(lang, size);
  };
  /** Runs `source` before every page script until the returned function is called. */
  const before = async (source) => {
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source });
    return () => send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  };
  const until = async (expression, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await evaluate(expression)) return true;
    return false;
  };
  // Readable means inside the fully opaque part of the mask that uncovers the page.
  const sampler = `(() => {
    const at = (window.readable = {});
    const inside = (e) => {
      const r = e.getBoundingClientRect();
      const host = e.closest('.site-header') ?? e.closest('.hero > *');
      const h = host.getBoundingClientRect();
      const [x, y, radius] = ['--x', '--y', '--r'].map((n) => parseFloat(host.style.getPropertyValue(n)) || 0);
      const cx = h.left + x, cy = h.top + y;
      return Math.hypot(Math.max(cx - r.left, r.right - cx), Math.max(cy - r.top, r.bottom - cy)) <= radius - 160;
    };
    const tick = () => {
      const t = (performance.now() - (window.openingStart ?? 0)) / 1000;
      const open = document.documentElement.classList.contains('opening');
      if (window.openingStart && document.querySelector('.summary')) {
        for (const q of ['.brand', 'h1', '.lede', '.cta .sh .cmd'])
          if (!at[q] && (!open || inside(document.querySelector(q)))) at[q] = t;
        const lines = [...document.querySelectorAll('.summary li')];
        if (!at.lines && lines.every((li) => getComputedStyle(li).opacity > 0.9) && !open) at.lines = t;
        const story = window.sceneTest?.water?.state().story;
        // The 251 lines are on show from about 1.3 to 2.7 s of the story.
        if (!at.shown && story >= 1.3) at.shown = t;
        if (!at.swept && story >= 2.7) at.swept = t;
        if (!at.end && story >= 7) at.end = t;
      }
      if (!at.end) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`;

  await test('real water: the opening keeps its time limits and hands over to the installer', async () => {
    for (const size of [[1280, 800], [390, 844]]) {
      const remove = await before(sampler);
      await fresh('en', size);
      assert.equal(await opening(), true, 'no opening on a first visit');
      if (size[0] === 1280) {
        await sleep(600);
        assert.ok((await evaluate(`document.querySelectorAll('[data-term] .off').length`)) > 8, 'the installer did not wait');
      }
      assert.ok(await until('window.readable.end', 9000), 'the opening never ended');
      const at = await evaluate('window.readable');
      for (const q of ['.brand', 'h1', '.lede', '.cta .sh .cmd']) assert.ok(at[q] <= 2.5, `${size}: ${q} readable at ${at[q]} s`);
      assert.ok(at.swept - at.shown >= 1, `${size}: the original lines showed for ${at.swept - at.shown} s`);
      assert.ok(at.lines <= 6, `${size}: four lines at ${at.lines} s`);
      assert.ok(at.end <= 7.2, `${size}: opening ended at ${at.end} s`);
      assert.equal(await opening(), false);
      await remove();
    }
    noErrors('opening');
  });

  await test('real water: no curve of the opening is linear', async () => {
    await open('en');
    const curves = await evaluate(`(() => {
      const { score } = window.sceneTest.water;
      const rows = Array.from({ length: 71 }, (_, i) => score(i / 10));
      const keys = ['light', 'zoom', 'reveal', 'front', 'sum', 'inkFade', 'head', 'foot'];
      return Object.fromEntries([...keys.map((k) => [k, rows.map((r) => r[k])]), ...[0, 1, 2, 3].map((n) => ['line' + n, rows.map((r) => r.lines[n])])]);
    })()`);
    for (const [name, values] of Object.entries(curves)) {
      // Over the part where the value moves, how far it strays from a straight ramp.
      const lo = Math.min(...values), span = Math.max(...values) - lo;
      const from = values.findIndex((v) => Math.abs(v - values[0]) > span * 0.02) - 1;
      const to = values.findIndex((v) => Math.abs(v - values.at(-1)) < span * 0.02);
      const bend = Math.max(...values.slice(from, to + 1).map((v, i) => Math.abs(v - values[from] - ((values[to] - values[from]) * i) / (to - from)))) / span;
      assert.ok(bend > 0.1, `${name} is close to linear (${bend.toFixed(3)})`);
    }
    if (process.env.PLOT) for (const [name, values] of Object.entries(curves)) console.log(`     ${name.padEnd(8)} ${values.filter((_, i) => i % 5 === 0).map((v) => v.toFixed(2)).join(' ')}`);
  });

  await test('real water: plays once per tab session and on reload, not otherwise', async () => {
    await fresh();
    assert.equal(await opening(), true, 'first visit');
    await open('es');
    assert.equal(await opening(), false, 'after a language switch');
    await open('en');
    assert.equal(await opening(), false, 'on a return');
    await send('Page.reload');
    await sleep(500);
    assert.equal(await opening(), true, 'on reload');
    const played = async (setup, url = 'location.pathname') => {
      await evaluate(`sessionStorage.clear(); localStorage.clear(); ${setup}; location.href = ${url}`);
      await sleep(500);
      return opening();
    };
    assert.equal(await played('', `location.pathname + '?a#install'`), false, 'with an anchor');
    assert.equal(await played(`localStorage.setItem('hyperai-paused', '1')`, `location.pathname + '?p'`), false, 'while paused');
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    await open('en', [1280, 800], { reduced: true });
    assert.equal(await opening(), false, 'with reduced motion');
    assert.notEqual(await headline(), 'rgba(0, 0, 0, 0)', 'headline hidden without the scene');
    await motion('no-preference');
  });

  await test('real water: a scene that fails or never loads does not hide the page', async () => {
    const visible = async (why) => {
      await sleep(1800);
      assert.equal(await opening(), false, `${why}: still hidden`);
      assert.notEqual(await headline(), 'rgba(0, 0, 0, 0)', `${why}: headline not shown`);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.lede')).maskImage`), 'none', why);
    };
    await send('Network.setBlockedURLs', { urls: ['*.js'] });
    await fresh();
    await visible('scripts blocked');
    await send('Network.setBlockedURLs', { urls: [] });
    const remove = await before(`HTMLCanvasElement.prototype.getContext = ((get) => function (type, o) { return type === 'webgl2' ? null : get.call(this, type, o); })(HTMLCanvasElement.prototype.getContext)`);
    await fresh();
    await visible('WebGL fails');
    await remove();
  });

  await test('real water: a late start skips the opening instead of rushing it', async () => {
    const remove = await before(`document.fonts.load = () => new Promise((done) => setTimeout(done, 1100))`);
    await fresh();
    assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running')`, 3000));
    await sleep(200);
    assert.equal(await opening(), false);
    assert.equal((await state()).story, 7);
    await remove();
  });

  await test('real water: a key speeds the opening to its end without a cut', async () => {
    await fresh('en', [390, 700]);
    await until('window.sceneTest?.water?.state().story > 0.3', 3000);
    await evaluate(`window.story = []; const tick = () => { const s = window.sceneTest.water.state(); window.story.push([performance.now(), s.story]); if (s.story < 7) requestAnimationFrame(tick); }; tick()`);
    const pressed = await evaluate('performance.now()');
    await key('Shift', 'ShiftLeft', 16);
    assert.ok(await until('window.story.at(-1)[1] >= 7', 3000), 'did not end');
    const seen = await evaluate('window.story');
    assert.ok(seen.at(-1)[0] - pressed <= 1200, `took ${Math.round(seen.at(-1)[0] - pressed)} ms`);
    assert.ok(new Set(seen.map((s) => s[1])).size >= 4, `jumped: ${seen.map((s) => s[1].toFixed(1))}`);
  });

  await test('real water: a key pressed before the scene runs shows the page at once', async () => {
    const remove = await before(`document.fonts.load = () => new Promise((done) => setTimeout(done, 700))`);
    await fresh();
    assert.deepEqual([await opening(), await evaluate(`document.querySelector('.hero').hasAttribute('data-running')`)], [true, false], 'the scene was already running');
    await key('Shift', 'ShiftLeft', 16);
    assert.equal(await opening(), false, 'still hidden');
    assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running')`, 3000));
    await sleep(100);
    assert.equal(await opening(), false, 'hidden again');
    assert.equal((await state()).story, 7);
    await remove();
  });

  await test('real water: a font that arrives late is drawn even when no box changes size', async () => {
    const remove = await before(`WebGL2RenderingContext.prototype.texImage2D = ((f) => function (...a) { if (a.length === 6) window.uploads = (window.uploads ?? 0) + 1; return f.apply(this, a); })(WebGL2RenderingContext.prototype.texImage2D)`);
    await open('en');
    assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running') && window.uploads > 0`, 3000));
    await sleep(300);
    const [was, now] = await evaluate(`(async () => {
      const was = window.uploads;
      const url = performance.getEntriesByType('resource').find((r) => r.name.endsWith('.woff2')).name;
      const style = document.createElement('style');
      style.textContent = '@font-face { font-family: Late; src: url("' + url + '?late") }';
      document.head.append(style);
      await document.fonts.load('16px Late');
      await new Promise((done) => setTimeout(done, 200));
      return [was, window.uploads];
    })()`);
    assert.ok(now > was, `text not redrawn: ${was}, ${now}`);
    await remove();
  });

  await test('real water: pause finishes the opening, a lost context undoes the scene', async () => {
    await fresh();
    await evaluate(`document.querySelector('[data-pause]').click()`);
    await sleep(300);
    assert.equal(await opening(), false);
    assert.equal((await state()).story, 7);
    await evaluate(`document.querySelector('[data-pause]').click(); document.querySelector('[data-recall]').click()`);
    await sleep(300);
    await evaluate(`document.querySelector('.hero canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`);
    await sleep(300);
    assert.equal(await evaluate(`document.querySelector('.hero').hasAttribute('data-running')`), false);
    assert.notEqual(await headline(), 'rgba(0, 0, 0, 0)');
    const left = await run(() => [...document.querySelectorAll('.summary, .summary li, .lede, [data-cta], .result-foot, .result-head')].filter((e) => e.style.cssText).map((e) => e.style.cssText));
    assert.deepEqual(left, []);
    assert.equal(await evaluate(`document.querySelector('[data-recall]').textContent === document.querySelector('[data-recall]').dataset.show`), true);
  });

  await test('real water: a tap brings lines back for a while, the button until pressed again', async () => {
    await clear();
    await open('en');
    const click = async (x, y) => {
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running')`, 3000));
    // Over a link, a button or text: nothing happens in the water.
    await run(() => {
      // The link is stopped from scrolling; its click still reaches the hero.
      document.querySelector('.actions .btn').addEventListener('click', (e) => e.preventDefault(), { once: true });
      for (const q of ['.lede', '.actions .btn', '[data-cta] [data-system="sh"]']) document.querySelector(q).click();
    });
    assert.deepEqual((await state()).rings, []);
    // The gap between the two columns is open water.
    const gap = await run(() => {
      const [a, b] = [document.querySelector('.cta').getBoundingClientRect(), document.querySelector('[data-term]').getBoundingClientRect()];
      return [(a.right + b.left) / 2, b.top + 100];
    });
    await click(...gap);
    await sleep(600);
    let { rings } = await state();
    assert.ok(rings.length === 1 && !rings[0].full && rings[0].r > 100, JSON.stringify(rings));
    await shot('water-tap', false);
    // A ring running under the lede and the command: what it crosses stays readable.
    const beside = await run(() => {
      const r = document.querySelector('.cta').getBoundingClientRect();
      return [r.right + 25, r.top];
    });
    await click(...beside);
    for (let i = 0; i < 4; i++) {
      await sleep(150);
      assert.deepEqual(await run(lowContrast), [], `tap ring, ${i}`);
    }
    assert.ok(await until('window.sceneTest.water.state().rings.length === 0', 9000), 'the tap ring stayed');

    const button = () => run(() => {
      const b = document.querySelector('[data-recall]');
      // The label is the only signal of the state.
      return [b.hasAttribute('aria-pressed'), b.textContent === b.dataset.hide, document.querySelector('[data-status]').textContent];
    });
    await evaluate(`document.querySelector('[data-recall]').click()`);
    await sleep(5000);
    ({ rings } = await state());
    assert.ok(rings[0]?.full && rings[0].open, `gone by itself: ${JSON.stringify(rings)}`);
    const [pressed, label, said] = await button();
    assert.ok(!pressed && label && said.length > 20, `${pressed} ${label} ${said}`);
    await shot('water-all', false);
    await evaluate(`document.querySelector('[data-recall]').click()`);
    assert.ok(await until('window.sceneTest.water.state().rings.length === 0', 6000), 'they did not leave');
    assert.deepEqual((await button()).slice(0, 2), [false, false]);
    noErrors('recall');
  });

  await test('real water: text over the moving water keeps 4.5:1', async () => {
    const low = [];
    for (const [lang, size, text] of [['en', [1440, 900]], ['es', [320, 700]], ['en', [390, 844], '200%'], ['es', [1024, 768], '200%']]) {
      await clear();
      await open(lang, size);
      if (text) await evaluate(`document.documentElement.style.fontSize = '32px'`);
      assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running')`, 3000));
      await sleep(900);
      // Opening moments when the text is meant to be read, then the water at rest.
      for (const [story, clock] of [[2, 13], [2.6, 13.6], [3.4, 14.4], [5.8, 16.8], [7, 11], [7, 23], [7, 41]]) {
        await evaluate(`window.sceneTest.water.seek(${story}, ${clock})`);
        const found = await run(lowContrast);
        low.push(...found.map((f) => `${lang} ${size[0]} ${text ?? ''} at ${story}/${clock} s: ${f}`));
      }
    }
    assert.deepEqual(low, []);
  });

  await test('real water: at low resolution the headline is the page\'s own text', async () => {
    await open('en');
    assert.ok(await until(`document.querySelector('.hero').hasAttribute('data-running')`, 3000));
    const color = () => evaluate(`getComputedStyle(document.querySelector('h1')).color`);
    assert.match(await color(), /0\)$|transparent/, 'headline shown twice at full resolution');
    await evaluate('window.sceneTest.water.quality(0.5)');
    assert.ok(await until('window.sceneTest.water.state().head > 0.99', 8000), 'the headline never took over');
    await sleep(200);
    assert.doesNotMatch(await color(), /[,/] ?0\)$/, 'the headline is not visible');
    await shot('water-low-quality', false);
  });
}
