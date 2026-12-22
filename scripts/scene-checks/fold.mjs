// Checks of the real fold scene. Run by scripts/browser-check.mjs: node scripts/browser-check.mjs --only "real fold"
export default async function ({ test, assert, open, evaluate, send, sleep, key, noErrors, shot }) {
  const state = () => evaluate('window.sceneTest.fold.state()');
  const attr = (name) => evaluate(`document.querySelector('#compact').getAttribute('${name}')`);
  const top = (selector) => evaluate(`document.querySelector('${selector}').getBoundingClientRect().top`);
  const button = `document.querySelector('.foldbtn')`;
  async function until(fn, what, ms = 8000) {
    for (let t = 0; t < ms; t += 100) {
      if (await fn()) return;
      await sleep(100);
    }
    assert.fail(`timed out: ${what}`);
  }
  async function start(size, { lang = 'en', paused = false, show = true } = {}) {
    await open(lang, size);
    await evaluate(`localStorage.clear(); ${paused ? "localStorage.setItem('hyperai-paused', '1')" : ''}`);
    await open(lang, size);
    await until(() => evaluate(`!${button}.hidden && window.sceneTest.fold.state().size.sw > 0`), 'the fold scene did not start');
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
      assert.equal(await attr('data-pin'), size[0] > 1000 ? 'wide' : 'tall');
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
          assert.ok(edges >= 3 && depth / edges >= 3, `pack ${i}: ${edges} edges over ${depth}px`);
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
    for (const size of [[768, 1024], [900, 700], [1024, 768], [1280, 800]]) {
      await start(size, { paused: true });
      await to(0.74);
      const s = await state();
      assert.equal(resting(s), 'packs', `${size}`);
      assert.ok(s.bottom <= s.size.H, `${size}: cut at ${s.size.H}px, the sheet ends at ${s.bottom}px`);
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
      assert.equal(await width(), Math.round((await state()).size.W * 0.5), 'not lower while moving');
      await stops('after the button');
      // a slow scroll through the fold, in steps the springs barely notice, stays coarse all the way
      await to(0.2);
      const seen = [];
      for (let i = 0; i < 12; i++) {
        await evaluate('scrollBy({ top: 4, behavior: "instant" })');
        await sleep(100);
        if (i > 1) seen.push(await width());
      }
      assert.deepEqual([...new Set(seen)], [Math.round((await state()).size.W * 0.5)], `flips during a slow scroll: ${seen}`);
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
    assert.equal(await attr('data-pin'), null);
    // without the pin the packs are apart once the sheet's top reaches the header
    await evaluate(`{ const { geo } = window.sceneTest.fold.state(); scrollTo({ top: geo.stageTop - geo.head, behavior: 'instant' }) }`);
    await sleep(1800);
    assert.equal(resting(await state()), 'packs');
    await shot('fold-short', false);
    await start([1280, 800]);
    await evaluate(`document.documentElement.style.fontSize = '32px'; dispatchEvent(new Event('resize'))`);
    await sleep(500);
    assert.equal(await attr('data-pin'), null);
    assert.equal(await evaluate('document.documentElement.scrollWidth - innerWidth <= 0'), true);

    // an address with an anchor below the section
    await start([1280, 800], { show: false });
    const origin = await evaluate('location.origin');
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `${origin}/hyperai/#coop` });
    await until(() => evaluate(`!!window.sceneTest?.fold && !${button}.hidden`), 'scene at #coop');
    await sleep(800);
    const coop = await top('#coop');
    assert.ok(coop >= 0 && coop < 120, `#coop is at ${coop}px`);
    const shift = await evaluate(`new Promise((done) => { let sum = 0; new PerformanceObserver((list) => list.getEntries().forEach((e) => (sum += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(sum), 300); })`);
    assert.ok(shift < 0.05, `layout shift ${shift}`);
    await evaluate(`window.lose = document.querySelector('#compact canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.lose.loseContext()`);
    await sleep(500);
    assert.ok(Math.abs((await top('#coop')) - coop) < 3, `#coop moved from ${coop} to ${await top('#coop')} on context loss`);
    assert.deepEqual(await evaluate(`[document.querySelector('#compact').hasAttribute('data-running'), document.querySelector('#compact').dataset.pin ?? null, ${button}.hidden, document.querySelectorAll('#compact .quiet').length, document.querySelector('.grab').getAttribute('style') || null]`), [false, null, true, 0, null]);
    await evaluate('window.lose.restoreContext()');
    await sleep(800);
    assert.ok(Math.abs((await top('#coop')) - coop) < 3, `#coop moved from ${coop} to ${await top('#coop')} on return`);
    assert.equal(await attr('data-pin'), 'wide');
    noErrors('fold page');
  });
}
