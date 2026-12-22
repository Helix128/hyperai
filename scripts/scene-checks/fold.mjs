// Checks of the real fold scene. Run by scripts/browser-check.mjs: node scripts/browser-check.mjs --only "real fold"
export default async function ({ test, assert, open, evaluate, send, events, sleep, key, noErrors, shot }) {
  const state = () => evaluate('window.sceneTest.fold.state()');
  const top = (selector) => evaluate(`document.querySelector('${selector}').getBoundingClientRect().top`);
  const button = `document.querySelector('.foldbtn')`;
  async function until(fn, what, ms = 8000) {
    for (let t = 0; t < ms; t += 100) {
      if (await fn()) return;
      await sleep(100);
    }
    assert.fail(`timed out: ${what}`);
  }
  const running = `document.querySelector('#compact')?.hasAttribute('data-running') && !!window.sceneTest?.fold && window.sceneTest.fold.state().size.sw > 0`;
  const ready = () => until(() => evaluate(running), 'the fold scene did not start');
  const pinned = () => evaluate(`document.querySelector('#compact').hasAttribute('data-pin')`);
  const layout = () => evaluate(`({ y: scrollY, ...(({ p, k, progress }) => ({ p, k, progress }))(window.sceneTest.fold.state()) })`);
  async function resize([width, height]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(1800);
  }
  /** Loads with every font a second late and returns the layout shift of the whole load. `plain` is the page without motion. */
  async function lateLoad(size, hash, plain = false) {
    await resize(size);
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setEmulatedMedia', { features: plain ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] });
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => (cls += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true });` });
    await send('Fetch.enable', { patterns: [{ urlPattern: '*.woff2' }] });
    const origin = await evaluate('location.origin');
    await send('Page.navigate', { url: 'about:blank' });
    events.length = 0;
    await send('Page.navigate', { url: `${origin}/hyperai/${hash}` });
    const seen = new Set();
    for (let t = 0; t < 4000; t += 100) {
      await sleep(100);
      for (const e of events)
        if (e.method === 'Fetch.requestPaused' && !seen.has(e.params.requestId)) {
          seen.add(e.params.requestId);
          setTimeout(() => send('Fetch.continueRequest', { requestId: e.params.requestId }).catch(() => {}), 1000);
        }
    }
    const shift = await evaluate('cls');
    await send('Fetch.disable');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await send('Network.setCacheDisabled', { cacheDisabled: false });
    await send('Emulation.setEmulatedMedia', { features: [] });
    assert.ok(seen.size, 'no font was delayed');
    return shift;
  }
  async function start(size, { lang = 'en', paused = false, show = true } = {}) {
    await open(lang, size);
    await evaluate(`localStorage.clear(); ${paused ? "localStorage.setItem('hyperai-paused', '1')" : ''}`);
    await open(lang, size);
    await ready();
    if (show) await evaluate(`document.querySelector('#compact').scrollIntoView({ behavior: 'instant' })`);
    await sleep(400);
  }
  /** Scrolls to a part of the pinned travel and waits for the sheet to rest there. */
  async function to(part) {
    await evaluate(`{ const { geo } = window.sceneTest.fold.state(); scrollTo({ top: geo.top + geo.travel * ${part} + 1, behavior: 'instant' }) }`);
    await sleep(250);
    await until(async () => {
      const s = await state();
      return Math.abs(s.p - s.target.p) < 0.001 && Math.abs(s.k - s.target.k) < 0.001;
    }, `no rest at ${part}`);
  }
  const resting = (s) => (s.p < 0.01 ? 'open' : s.p > 0.99 && s.k < 0.01 ? 'four' : s.p > 0.99 && s.k > 0.99 ? 'packs' : `between ${s.p} ${s.k}`);

  for (const [lang, size] of [['en', [1440, 900]], ['es', [390, 844]]]) {
    await test(`real fold: ${lang} ${size[0]} scroll shows the sheet, four lines, four packs, then the sheet`, async () => {
      await start(size, { lang });
      assert.ok(await pinned());
      const labels = [];
      for (const [part, wanted] of [[0, 'open'], [0.48, 'four'], [0.74, 'packs'], [1, 'open']]) {
        await to(part);
        const s = await state();
        assert.equal(resting(s), wanted, `at ${part}`);
        labels.push(await evaluate(`${button}.textContent`));
        await shot(`fold-${lang}-${size[0]}-${Math.round(part * 100)}`, false);
        assert.ok(s.size.fs >= 11, `text drawn at ${s.size.fs}px`);
        if (wanted !== 'packs') continue;
        assert.equal(s.faces.length, 4);
        for (const [i, [, y, , h, depth, edges]] of s.faces.entries()) {
          assert.ok(edges >= 3 && depth / edges >= 5, `pack ${i}: ${edges} edges over ${depth}px`);
          assert.ok(y + h <= s.size.H, `pack ${i} is cut`);
          if (i) {
            const [, py, , ph] = s.faces[i - 1];
            assert.ok(y - depth - (py + ph) >= s.size.lh - 1, `gap before pack ${i}: ${y - depth - (py + ph)}px, a line is ${s.size.lh}px`);
          }
        }
      }
      const data = await evaluate(`({ ...${button}.dataset })`);
      assert.deepEqual(labels, [data.refold, data.showSaved, data.show, data.refold]);
      noErrors('fold scroll');
    });
  }

  await test('real fold: the packs and the failure fit the sheet at every size that shows them', async () => {
    for (const size of [[768, 1024], [900, 700], [1000, 640], [1024, 768], [1280, 800]]) {
      await start(size, { lang: 'es', paused: true });
      await to(0.74);
      const s = await state();
      assert.equal(resting(s), 'packs', `${size}`);
      assert.ok(s.bottom <= s.size.H, `${size}: cut at ${s.size.H}px, the sheet ends at ${s.bottom}px`);
      for (const [i, [, , , , depth, edges]] of s.faces.entries()) assert.ok(edges >= 3 && depth / edges >= 5, `${size} pack ${i}: ${edges} edges over ${depth}px`);
      // nothing of the pinned text column is cut either
      const [text, pin] = await evaluate(`['.example', '.pin'].map((s) => document.querySelector('#compact ' + s).getBoundingClientRect().bottom)`);
      if (size[0] > 992) assert.ok(text <= pin + 1, `${size}: the text ends at ${text}px, the pinned part at ${pin}px`);
    }
    await evaluate('localStorage.clear()');
  });

  await test('real fold: the drawn packs show separate edges and keep their text readable', async () => {
    await start([1440, 900], { paused: true });
    await to(0.74);
    const s = await state();
    const canvas = await evaluate(`(({ x, y }) => ({ x, y }))(document.querySelector('#compact canvas').getBoundingClientRect())`);
    const { data } = await send('Page.captureScreenshot', {});
    const columns = await evaluate(`(async () => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      const light = (c) => [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => sum + w * (c[i] / 255 <= 0.04045 ? c[i] / 255 / 12.92 : ((c[i] / 255 + 0.055) / 1.055) ** 2.4), 0);
      const column = (x, y, h) => { const p = context.getImageData(Math.round(x), Math.round(y), 1, Math.round(h)).data; return Array.from({ length: p.length / 4 }, (_, i) => light(p.subarray(i * 4, i * 4 + 3))); };
      return ${JSON.stringify(s.faces)}.map(([x, y, w, h, depth]) => ({
        edges: column(${canvas.x} + x + w / 2, ${canvas.y} + y - depth - 2, depth + 1),
        paper: Math.max(...column(${canvas.x} + x + 3, ${canvas.y} + y + 4, h - 6)),
      }));
    })()`);
    // the failure line's coral is the dimmest ink on the sheet
    const coral = 0.403;
    for (const [i, { edges, paper }] of columns.entries()) {
      const peaks = edges.filter((v, n) => v > edges[n - 1] * 1.3 && v >= (edges[n + 1] ?? 0)).length;
      assert.ok(peaks >= 3, `pack ${i}: ${peaks} separate edges in ${edges.map((v) => v.toFixed(3))}`);
      assert.ok((coral + 0.05) / (paper + 0.05) >= 4.5, `pack ${i}: paper too light (${paper.toFixed(3)})`);
    }
    await evaluate('localStorage.clear()');
  });

  await test('real fold: keyboard button, a turn midway keeps position and speed, rest within 1.5 s; mouse drag', async () => {
    await start([1280, 800]);
    await evaluate(`${button}.focus()`);
    await key('Enter', 'Enter', 13, '\r');
    await sleep(250);
    // read and press in one task, so nothing moves in between
    const [before, after] = await evaluate(`(() => { const a = window.sceneTest.fold.state(); ${button}.click(); return [a, window.sceneTest.fold.state()]; })()`);
    assert.ok(before.p > 0.05 && before.p < 0.99 && before.vp > 0, `not midway: ${before.p} ${before.vp}`);
    assert.deepEqual([after.p, after.vp, after.k, after.vk], [before.p, before.vp, before.k, before.vk]);
    await sleep(1600);
    let s = await state();
    assert.equal(resting(s), 'packs');
    assert.ok(s.vp === 0 && s.vk === 0, `still moving after 1.6 s: ${s.vp} ${s.vk}`);
    const grab = await evaluate(`(({ x, y, width }) => ({ x: x + width / 2, y: y + 40 }))(document.querySelector('.grab').getBoundingClientRect())`);
    const mouse = (type, y) => send('Input.dispatchMouseEvent', { type, x: grab.x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
    await mouse('mousePressed', grab.y);
    for (let i = 1; i <= 8; i++) await mouse('mouseMoved', grab.y + i * 40);
    await sleep(150);
    await mouse('mouseReleased', grab.y + 320);
    await sleep(1600);
    s = await state();
    assert.equal(resting(s), 'open', 'pulling down opens the sheet');
    noErrors('fold hand');
  });

  await test('real fold: a slow machine is sharp at rest, coarse only while moving, and then stops drawing', async () => {
    for (const size of [[1440, 900], [390, 844]]) {
      await start(size);
      await evaluate('window.sceneTest.fold.quality(0.5)');
      const width = async () => (await state()).backing[0];
      const full = async () => { const s = await state(); return s.backing[0] === Math.round(s.size.W * s.dpr) && s.backing[1] === Math.round(s.size.H * s.dpr); };
      const stops = async (when) => {
        await until(full, `${when}: not full resolution at rest`, 4000);
        await sleep(300);
        const { renders } = await state();
        await sleep(700);
        assert.equal((await state()).renders, renders, `${when}: still drawing at rest`);
        assert.ok(await full(), `${when}: left coarse`);
      };
      await to(0.48);
      await stops('after a scroll');
      await evaluate(`${button}.click()`);
      await sleep(200);
      assert.equal(await width(), Math.round((await state()).size.W * 0.75), 'not lower, but never under three quarters, while moving');
      await stops('after the button');
      // a slow scroll through the fold, in steps the springs barely notice, stays coarse all the way
      await to(0.2);
      const seen = [];
      for (let i = 0; i < 12; i++) {
        await evaluate('scrollBy({ top: 4, behavior: "instant" })');
        await sleep(100);
        if (i > 1) seen.push(await width());
      }
      assert.deepEqual([...new Set(seen)], [Math.round((await state()).size.W * 0.75)], `flips during a slow scroll: ${seen}`);
      await stops('after a slow scroll');
      await evaluate(`document.querySelector('[data-pause]').click()`);
      await to(0.74);
      await stops('paused');
      await evaluate('localStorage.clear()');
    }
    noErrors('fold quality');
  });

  await test('real fold: on touch a tap turns the folded sheet and a swipe over it scrolls the page', async () => {
    await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    try {
      await start([390, 844]);
      await to(0.48);
      const at = await evaluate(`(({ x, y, width, height }) => ({ x: Math.round(x + width / 2), y: Math.round(y + height / 2) }))(document.querySelector('.grab').getBoundingClientRect())`);
      const from = await evaluate('scrollY');
      const touch = async (dy = 0) => {
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        for (let i = 1; dy && i <= 4; i++) {
          await sleep(50);
          await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y - (dy * i) / 4 }] });
        }
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      await touch(60);
      await sleep(600);
      assert.ok((await evaluate('scrollY')) > from + 30, 'the swipe did not scroll');
      assert.equal((await state()).manual, false, 'the swipe moved the sheet by hand');
      // a finger lands on the sheet wherever the page is now
      Object.assign(at, await evaluate(`(({ y, height }) => ({ y: Math.round(y + height / 2) }))(document.querySelector('.grab').getBoundingClientRect())`));
      await touch();
      await sleep(1600);
      assert.equal(resting(await state()), 'packs', 'the tap did not turn the sheet');
    } finally {
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });

  await test('real fold: short windows and 200% text are not pinned, and nothing moves under the reader', async () => {
    await start([1440, 560]);
    assert.equal(await pinned(), false);
    // without the pin the packs are apart once the sheet's top reaches the header
    await evaluate(`{ const { geo } = window.sceneTest.fold.state(); scrollTo({ top: geo.stageTop - geo.head, behavior: 'instant' }) }`);
    await sleep(1800);
    assert.equal(resting(await state()), 'packs');
    await shot('fold-short', false);
    await start([1280, 800]);
    await evaluate(`document.documentElement.style.fontSize = '32px'; dispatchEvent(new Event('resize'))`);
    await sleep(500);
    assert.equal(await pinned(), false);
    assert.equal(await evaluate('document.documentElement.scrollWidth - innerWidth <= 0'), true);

    // an address with an anchor below the section
    await start([1280, 800], { show: false });
    const origin = await evaluate('location.origin');
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `${origin}/hyperai/#coop` });
    await ready();
    await sleep(800);
    const coop = await top('#coop');
    assert.ok(coop >= 0 && coop < 120, `#coop is at ${coop}px`);
    const shift = await evaluate(`new Promise((done) => { let sum = 0; new PerformanceObserver((list) => list.getEntries().forEach((e) => (sum += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(sum), 300); })`);
    assert.ok(shift < 0.05, `layout shift ${shift}`);
    await evaluate(`window.lose = document.querySelector('#compact canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.lose.loseContext()`);
    await sleep(500);
    assert.ok(Math.abs((await top('#coop')) - coop) < 3, `#coop moved from ${coop} to ${await top('#coop')} on context loss`);
    assert.deepEqual(await evaluate(`[document.querySelector('#compact').hasAttribute('data-running'), document.querySelector('#compact').hasAttribute('data-pin'), ${button}.checkVisibility({ visibilityProperty: true }), document.querySelectorAll('#compact .quiet').length, document.querySelector('.grab').getAttribute('style') || null]`), [false, false, false, 0, null]);
    await evaluate('window.lose.restoreContext()');
    await sleep(800);
    assert.ok(Math.abs((await top('#coop')) - coop) < 3, `#coop moved from ${coop} to ${await top('#coop')} on return`);
    assert.ok(await pinned());
    noErrors('fold page');
  });

  await test('real fold: a reload keeps the reader at the same step', async () => {
    for (const size of [[1440, 900], [390, 844]]) {
      for (const [part, wanted] of [[0.3, null], [0.5, 'four'], [0.74, 'packs']]) {
        await start(size);
        await to(part);
        const before = await layout();
        await send('Page.reload');
        await sleep(500);
        await ready();
        await sleep(1500);
        const now = await layout();
        assert.ok(Math.abs(now.y - before.y) < 4, `${size} at ${part}: scrolled from ${before.y} to ${now.y}`);
        if (wanted) assert.equal(resting(await state()), wanted, `${size} at ${part}`);
      }
    }
    noErrors('fold reload');
  });

  await test('real fold: switching layout and back keeps the step inside the story and the page below it', async () => {
    for (const [big, small] of [[[1440, 900], [1440, 560]], [[1440, 900], [844, 390]], [[390, 844], [390, 560]]]) {
      for (const [part, wanted] of [[0.48, 'four'], [0.74, 'packs']]) {
        await start(big);
        await to(part);
        await resize(small);
        assert.equal(resting(await state()), wanted, `${big} to ${small} at ${part}`);
        await resize(big);
        assert.equal(resting(await state()), wanted, `${small} back to ${big} at ${part}`);
        const { progress } = await state();
        assert.ok(Math.abs(progress - part) < 0.05, `back at ${progress}, was ${part}`);
      }
      await start(big);
      await evaluate(`scrollTo({ top: document.querySelector('#coop').getBoundingClientRect().top + scrollY + 40, behavior: 'instant' })`);
      await sleep(500);
      const coop = await top('#coop');
      for (const size of [small, big]) {
        await resize(size);
        assert.ok(Math.abs((await top('#coop')) - coop) < 4, `${size}: below the section, #coop moved from ${coop} to ${await top('#coop')}`);
      }
    }
    noErrors('fold resize');
  });

  await test('real fold: a window resize that leaves the canvas as it was does not stop the drawing', async () => {
    for (const [from, to2] of [[[1920, 1000], [1800, 1000]], [[390, 844], null]]) {
      await start(from);
      await to(0.48);
      const { size: { W, H } } = await state();
      if (to2) await resize(to2);
      else await evaluate(`dispatchEvent(new Event('resize'))`); // a phone's address bar
      await sleep(300);
      const was = await state();
      assert.deepEqual([was.size.W, was.size.H], [W, H], 'the canvas changed size, so this proves nothing');
      await to(0.74);
      assert.ok((await state()).renders > was.renders + 3, `${from}: ${(await state()).renders - was.renders} frames drawn after the resize`);
    }
    noErrors('fold same-size resize');
  });

  await test('real fold: losing the context or motion in the middle keeps the step, and getting it back too', async () => {
    const lose = `window.lose = document.querySelector('#compact canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.lose.loseContext()`;
    const reduce = (value) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
    for (const size of [[1440, 900], [390, 844]]) {
      for (const [off, on] of [[() => evaluate(lose), () => evaluate('window.lose.restoreContext()')], [() => reduce('reduce'), () => reduce('no-preference')]]) {
        for (const [part, wanted, li] of [[0.48, 'four', 1], [0.74, 'packs', 2]]) {
          await start(size);
          await to(part);
          await off();
          await sleep(700);
          const seen = await evaluate(`(({ top, bottom }) => [top, bottom, innerHeight])(document.querySelectorAll('#compact .steps > li')[${li}].getBoundingClientRect())`);
          assert.ok(seen[0] >= 0 && seen[1] <= seen[2], `${size} at ${part}: step ${li + 1} is out of view (${seen})`);
          await on();
          await sleep(1500);
          assert.equal(resting(await state()), wanted, `${size} at ${part}: came back elsewhere`);
        }
      }
    }
    noErrors('fold lost');
  });

  await test('real fold: fresh loads of the page, #compact and #coop shift nothing, with late fonts', async () => {
    await start([1280, 800], { show: false });
    const worst = [];
    for (const size of [[390, 844], [1280, 800], [1920, 1080]])
      for (const hash of ['', '#compact', '#coop']) {
        const shift = await lateLoad(size, hash);
        if (shift < 0.05) continue;
        // late fonts also move headings and the header by themselves; the scene must add nothing to that
        const plain = await lateLoad(size, hash, true);
        if (shift > plain + 0.005) worst.push(`${size[0]} ${hash}: ${shift.toFixed(3)}, ${plain.toFixed(3)} without motion`);
      }
    assert.deepEqual(worst, []);
  });

  await test('real fold: at 844x390 the four packs are in view together, at 11 px or more', async () => {
    await start([844, 390], { paused: true });
    await evaluate(`{ const { geo, faces } = window.sceneTest.fold.state(); scrollTo({ top: geo.stageTop - geo.head, behavior: 'instant' }) }`);
    await sleep(800);
    const s = await state();
    assert.equal(resting(s), 'packs');
    const [first, , , last] = s.faces;
    const span = last[1] + last[3] - (first[1] - first[4]);
    assert.ok(span <= 390 - s.geo.head, `the packs take ${span}px of ${390 - s.geo.head}px`);
    assert.ok(s.size.fs >= 11, `text at ${s.size.fs}px`);
    await evaluate(`scrollBy({ top: ${first[1] - first[4]}, behavior: 'instant' })`);
    await sleep(800);
    await shot('fold-844', false);
    await evaluate('localStorage.clear()');
  });
}
