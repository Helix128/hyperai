// Checks of the real water scene and its opening; run by scripts/browser-check.mjs.
export default async function ({ test, assert, open, evaluate, run, send, sleep, key, motion, noErrors, shot }) {
  const opening = () => evaluate(`document.documentElement.classList.contains('opening')`);
  const state = () => evaluate('window.sceneTest.water.state()');
  const headline = () => evaluate(`getComputedStyle(document.querySelector('h1')).color`);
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
    await evaluate(`localStorage.clear()`);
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
    assert.ok(await until('window.sceneTest.water.state().rings.length === 0', 9000), 'the tap ring stayed');

    const button = () => run(() => {
      const b = document.querySelector('[data-recall]');
      return [b.getAttribute('aria-pressed'), b.textContent === b.dataset.hide, document.querySelector('[data-status]').textContent];
    });
    await evaluate(`document.querySelector('[data-recall]').click()`);
    await sleep(5000);
    ({ rings } = await state());
    assert.ok(rings[0]?.full && rings[0].open, `gone by itself: ${JSON.stringify(rings)}`);
    const [pressed, label, said] = await button();
    assert.ok(pressed === 'true' && label && said.length > 20, `${pressed} ${label} ${said}`);
    await shot('water-all', false);
    await evaluate(`document.querySelector('[data-recall]').click()`);
    assert.ok(await until('window.sceneTest.water.state().rings.length === 0', 6000), 'they did not leave');
    assert.equal((await button())[0], 'false');
    noErrors('recall');
  });

  await test('real water: text over the moving water keeps 4.5:1', async () => {
    for (const size of [[1440, 900], [390, 844]]) {
      await fresh('en', size);
      // From the moment the text is meant to be read, through the ink, to rest.
      for (const story of [2.5, 3.5, 4.5, 7]) {
        assert.ok(await until(`window.sceneTest.water.state().story >= ${story}`, 9000));
        const texts = await run(() => {
          // The installer has its own solid ground, and the headline is drawn by the scene.
          const hero = document.querySelector('.hero');
          return [...hero.querySelectorAll('.lede, .note, .summary li, .result-head span')]
            .filter((e) => Number(getComputedStyle(e.closest('li, .result-head') ?? e).opacity) > 0.9)
            .map((e) => {
              const range = document.createRange();
              range.selectNodeContents(e);
              return {
                text: e.textContent.slice(0, 30),
                color: getComputedStyle(e).color.match(/[\d.]+/g).map(Number),
                rects: [...range.getClientRects()].map((r) => [r.left, r.top, r.width, r.height]).filter((r) => r[1] + r[3] < innerHeight),
              };
            });
        });
        await evaluate(`document.head.insertAdjacentHTML('beforeend', '<style id="bare">.hero * { color: transparent !important; text-shadow: none !important; transition: none !important }</style>')`);
        const { data } = await send('Page.captureScreenshot');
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
              for (let i = 0; i < pixels.length; i += 4) worst = Math.min(worst, (light(color) + 0.05) / (light(pixels.subarray(i, i + 3)) + 0.05));
            }
            return worst < 4.5 ? [text + ' ' + worst.toFixed(2)] : [];
          });
        })()`);
        assert.deepEqual(low, [], `${size} at ${story} s`);
      }
    }
  });
}
