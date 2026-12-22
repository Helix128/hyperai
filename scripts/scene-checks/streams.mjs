// Checks of the streams scene (AC-034, AC-035), run by scripts/browser-check.mjs.
export default async function ({ test, assert, open, evaluate, run, send, sleep, motion, scrollToScene, noErrors, shot }) {
  const state = () => evaluate('window.sceneTest.streams.state()');
  const running = () => evaluate(`document.querySelector('[data-scene="streams"]').hasAttribute('data-running')`);

  async function start(lang, size) {
    await open(lang, size);
    await evaluate('localStorage.clear()');
    await scrollToScene('streams');
    for (let i = 0; i < 100 && !(await running()); i++) await sleep(100);
    assert.ok(await running(), 'the scene does not run');
  }

  // Scrolls so that the scene is asked to be `t` of the way through, then waits for the ink.
  async function go(t, wait = true) {
    await run((t) => {
      const box = document.querySelector('[data-scene="streams"] canvas').getBoundingClientRect();
      scrollTo({ top: box.top + scrollY - innerHeight * 0.8 + t * box.height * 0.93, behavior: 'instant' });
    }, t);
    if (!wait) return;
    for (let i = 0; i < 120; i++) {
      await sleep(100);
      const s = await state();
      if (Math.abs(s.progress - s.target) < 0.004) break;
    }
    await sleep(700); // the eased color changes
  }

  // Ink where the HTML says each stream is: the brightest of a short row around the expected x.
  async function ink() {
    const { lane, gate } = await state();
    const where = { limiter: [0.5 - lane, gate[0]], guide: [0.5 + lane, gate[0]], middleware: [0.5 + lane, gate[1]], joined: [0.5, 0.6], main: [0.5, 0.9] };
    const out = {};
    for (const [name, [x, y]] of Object.entries(where)) {
      const row = [];
      for (let dx = -40; dx <= 40; dx++) for (const dy of [-0.006, 0, 0.006]) row.push([x + dx / 1000, y + dy]);
      out[name] = await run((row) => Math.max(...window.sceneTest.streams.sample(row)), row);
    }
    return out;
  }

  const lit = () =>
    run(() => ({
      step: [...document.querySelectorAll('.flow li')].findIndex((li) => !li.classList.contains('quiet')),
      reached: [...document.querySelectorAll('.graph p')].filter((p) => !p.classList.contains('wait')).map((p) => p.className.split(' ')[1]),
    }));

  // The ink's brightness moves with its clock, so it is measured at one moment of it.
  const HOLD = 'window.sceneTest.streams.hold(14)';
  const INKED = 110;
  const BARE = 60;

  for (const size of [[1440, 900], [390, 844]])
    await test(`real streams: ${size[0]} two tasks side by side, review, join, then the third`, async () => {
      await start('en', size);
      const seen = [];
      for (const t of [0.05, 0.22, 0.36, 0.56, 0.66, 0.8, 1]) {
        await go(t, false);
        await evaluate(HOLD);
        await sleep(700); // the eased color changes
        await evaluate(HOLD);
        const now = { t, ...(await ink()), ...(await lit()), front: (await state()).front };
        seen.push(now);
        await shot(`streams-${size[0]}-${Math.round(t * 100)}`, false);
        const log = JSON.stringify(now);
        if (now.middleware > INKED) assert.ok(now.limiter > INKED && now.guide > INKED && now.joined > INKED, `third stream before the join: ${log}`);
        assert.equal(now.limiter > INKED, now.guide > INKED, `the two tasks do not run side by side: ${log}`);
      }
      const log = JSON.stringify(seen);
      assert.ok(seen[0].limiter < BARE && seen[0].middleware < BARE, `ink before it is scrolled to: ${log}`);
      assert.ok(seen.some((s) => s.joined > INKED && s.middleware < BARE), `the join is not seen before the third stream: ${log}`);
      const end = seen.at(-1);
      for (const name of ['limiter', 'guide', 'middleware', 'main']) assert.ok(end[name] > INKED, `no ink at the ${name} mark: ${log}`);
      assert.deepEqual(seen.map((s) => s.step), [0, 1, 2, 2, 3, 3, 4], log);
      assert.deepEqual(seen[0].reached, [], log);
      assert.equal(end.reached.length, 7, log);
      assert.ok(!seen[3].reached.includes('g3') && !seen[3].reached.includes('l3'), log);

      await go(0.22, false);
      await evaluate(HOLD);
      await sleep(700);
      const back = { ...(await ink()), ...(await lit()) };
      assert.ok(back.middleware < BARE && back.main < BARE && back.step === 1 && !back.reached.includes('g1'), `scrolling up does not reverse: ${JSON.stringify(back)}`);
      noErrors('streams');
    });

  await test('real streams: the ink has weight, then calms', async () => {
    await start('en', [1280, 800]);
    await go(0.05);
    await go(0.9, false);
    const way = [];
    for (let i = 0; i < 30; i++) {
      way.push((await state()).progress);
      await sleep(100);
    }
    assert.ok(way[1] < 0.6, `jumps with the scroll: ${way}`);
    assert.ok(way.every((p, i) => p <= 0.901 && (i === 0 || p >= way[i - 1])), `not a glide: ${way}`);
    assert.ok(Math.abs(way.at(-1) - 0.9) < 0.01, `does not arrive: ${way.at(-1)}`);

    const before = await state();
    await sleep(500);
    assert.ok((await state()).time - before.time > 0.2, 'the ink does not flow at rest');
    await evaluate('window.sceneTest.streams.idle()');
    await sleep(4000);
    const calm = (await state()).speed;
    assert.ok(calm < 0.6 && calm >= 0.39, `does not calm: ${calm}`);
  });

  await test('real streams: pause holds the ink, scrolling still tells the story', async () => {
    await start('en', [1280, 800]);
    await go(0.3);
    await evaluate(`document.querySelector('[data-pause]').click()`);
    const held = await state();
    await sleep(500);
    assert.equal((await state()).time, held.time, 'flows while paused');
    await go(1, false);
    await sleep(400);
    const at = await state();
    assert.equal(at.progress, at.target, 'does not follow the scroll while paused');
    assert.equal((await lit()).reached.length, 7);
    await evaluate(`document.querySelector('[data-pause]').click(); localStorage.clear()`);
  });

  // Every text of the section against what is behind it, at moments with ink around.
  for (const [width, height, zoom] of [[320, 700, 16], [390, 844, 32], [1024, 768, 16], [1440, 900, 16], [1440, 900, 32]])
    await test(`real streams: ${width} text ${zoom}px stays readable over the ink`, async () => {
      for (const lang of ['en', 'es']) {
        await open(lang, [width, height]);
        await evaluate(`localStorage.clear(); document.documentElement.style.fontSize = '${zoom}px'`);
        await scrollToScene('streams');
        await sleep(600);
        for (const t of [0.3, 1]) {
          await go(t);
          const low = await evaluate(`(async () => {
            const texts = [...document.querySelectorAll('.coop .flow :is(h3, p, code), .coop .graph p')].map((e) => {
              const range = document.createRange();
              range.selectNodeContents(e);
              return { text: e.textContent.slice(0, 30), color: getComputedStyle(e).color.match(/[\\d.]+/g).map(Number), rects: [...range.getClientRects()].map((r) => [r.left, r.top, r.width, r.height]) };
            });
            window.bare = document.createElement('style');
            bare.textContent = '.coop * { color: transparent !important; transition: none !important }';
            document.head.append(bare);
            return texts;
          })()`);
          const { data } = await send('Page.captureScreenshot', {});
          const bad = await evaluate(`(async () => {
            bare.remove();
            const image = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
            const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true });
            canvas.drawImage(image, 0, 0);
            const light = (c) => [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => sum + w * (c[i] / 255 <= 0.04045 ? c[i] / 255 / 12.92 : ((c[i] / 255 + 0.055) / 1.055) ** 2.4), 0);
            return ${JSON.stringify(low)}.flatMap(({ text, color, rects }) => {
              let worst = 21;
              for (const [x, y, w, h] of rects) {
                if (y < document.querySelector('.site-header').getBoundingClientRect().bottom || y + h > innerHeight) continue;
                const pixels = canvas.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data;
                for (let i = 0; i < pixels.length; i += 4) {
                  const a = light(color), b = light(pixels.subarray(i, i + 3));
                  worst = Math.min(worst, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
                }
              }
              return worst < 4.5 ? [text + ' ' + worst.toFixed(2)] : [];
            });
          })()`);
          assert.deepEqual(bad, [], `${lang} at ${t}: contrast under 4.5:1`);
          if (zoom === 16 && width === 390) continue;
          await shot(`streams-${lang}-${width}-${zoom}-${t * 100}`, false);
        }
        assert.equal(await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, `${lang}: sideways scroll`);
      }
    });

  await test('real streams: labels are readable on the still picture', async () => {
    const bad = [];
    for (const lang of ['en', 'es'])
      for (const width of [320, 390, 600, 640, 720, 1024, 1440]) {
        await open(lang, [width, 900], { reduced: true });
        bad.push(
          ...(await run(async (where) => {
            const img = [...document.querySelectorAll('.coop .graph img')].find((i) => i.checkVisibility());
            img.scrollIntoView({ behavior: 'instant' });
            await img.decode();
            const box = img.getBoundingClientRect();
            const canvas = new OffscreenCanvas(Math.round(box.width), Math.round(box.height));
            const context = canvas.getContext('2d');
            context.drawImage(img, 0, 0, canvas.width, canvas.height);
            const luminance = (c) => c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
            const numbers = (css) => css.match(/[\d.]+/g).map(Number);
            return [...document.querySelectorAll('.coop .lane')].flatMap((label) => {
              const r = label.getBoundingClientRect();
              const { color, backgroundColor } = getComputedStyle(label);
              const [pr, pg, pb, alpha = 1] = numbers(backgroundColor);
              const { data } = context.getImageData(r.left - box.left, r.top - box.top, r.width, r.height);
              let light = 0;
              for (let i = 0; i < data.length; i += 4) light = Math.max(light, luminance([pr, pg, pb].map((p, n) => p * alpha + data[i + n] * (1 - alpha))));
              const contrast = (luminance(numbers(color).slice(0, 3)) + 0.05) / (light + 0.05);
              return contrast < 4.5 ? [`${where} ${label.textContent}: ${contrast.toFixed(2)}`] : [];
            });
          }, `${lang} ${width}`)),
        );
      }
    assert.deepEqual(bad, []);
    await motion('no-preference');
  });

  await test('real streams: only the still picture shown is downloaded', async () => {
    for (const [size, name] of [[[1440, 900], 'wide'], [[390, 844], 'narrow']]) {
      await motion('reduce');
      await send('Network.setCacheDisabled', { cacheDisabled: true });
      await open('en', size, { reduced: true });
      await evaluate(`document.querySelector('.coop .graph').scrollIntoView({ behavior: 'instant' })`);
      await sleep(800);
      const loaded = await evaluate(`performance.getEntriesByType('resource').map((e) => e.name.split('/').pop()).filter((n) => n.startsWith('streams-'))`);
      await send('Network.setCacheDisabled', { cacheDisabled: false });
      assert.deepEqual(loaded, [`streams-${name}.webp`]);
      await shot(`streams-still-${size[0]}`, false);
    }
    await motion('no-preference');
  });

  await test('real streams: a lost context gives the still picture and every word back', async () => {
    await start('en', [1280, 800]);
    await go(0.3);
    await evaluate(`window.lose = document.querySelector('.coop canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); lose.loseContext()`);
    await sleep(500);
    assert.equal(await running(), false);
    assert.equal(await evaluate(`document.querySelectorAll('.coop :is(.quiet, .wait)').length`), 0);
    assert.equal(await evaluate(`document.querySelector('.coop img.wide').checkVisibility({ visibilityProperty: true })`), true);
    await evaluate('lose.restoreContext()');
    await sleep(800);
    assert.equal(await running(), true, 'does not come back');
    noErrors('streams lost');
  });
}
