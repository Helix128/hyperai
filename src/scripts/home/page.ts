// Home page behavior that needs no scene: copy, command choice, pause button,
// installer picture. Scenes are imported one by one, so a broken one stays alone.
import { isPaused, mount, onPause, reducedMotion, setPaused, smoother, type SceneFactory } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const status = $('[data-status]');

// Copy, with the text left selected when the clipboard is not available.
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const code = button.parentElement!.querySelector('code')!;
  const label = button.textContent!;
  let timer = 0;
  button.addEventListener('click', async () => {
    let text = button.dataset.copied!;
    try {
      await navigator.clipboard.writeText(code.textContent!);
    } catch {
      getSelection()!.selectAllChildren(code);
      text = button.dataset.failed!;
    }
    button.textContent = status.textContent = text;
    clearTimeout(timer);
    timer = window.setTimeout(() => (button.textContent = label), 2000);
  });
}

// Linux or Windows command.
const cta = $('[data-cta]');
const systems = [...cta.querySelectorAll<HTMLButtonElement>('[data-system]')];
for (const button of systems)
  button.addEventListener('click', () => {
    cta.dataset.os = button.dataset.system;
    for (const b of systems) b.setAttribute('aria-pressed', String(b === button));
  });

// Without the water scene, "Show the hidden lines" opens the original text.
const hero = $('[data-scene="water"]');
$('[data-recall]').addEventListener('click', () => {
  if (hero.hasAttribute('data-running')) return;
  const original = $<HTMLDetailsElement>('[data-original]');
  original.open = true;
  original.scrollIntoView();
  original.querySelector('summary')!.focus({ preventScroll: true });
});

// Pause button.
const pause = $<HTMLButtonElement>('[data-pause]');
const showPause = () => (pause.hidden = reducedMotion.matches);
reducedMotion.addEventListener('change', showPause);
showPause();
onPause((paused) => {
  pause.toggleAttribute('data-paused', paused);
  pause.setAttribute('aria-label', paused ? pause.dataset.resume! : pause.dataset.pause!);
});
pause.addEventListener('click', () => setPaused(!isPaused()));

// Installer picture: the HTML is its final state; playing hides rows and fills the bars.
const term = $('[data-term]');
const rows = [...term.querySelectorAll<HTMLElement>('[data-at]')];
const replay = $<HTMLButtonElement>('[data-replay]');
const END = 5.4;
let time = END;
let last = 0;
let frame = 0;

function show() {
  for (const row of rows) {
    const at = Number(row.dataset.at);
    row.classList.toggle('off', time < at);
    const bar = row.querySelector('s');
    if (!bar) continue;
    const k = time >= END ? 1 : smoother((time - at) / 1.3);
    bar.style.setProperty('--p', `${k * 100}%`);
    row.classList.toggle('busy', k < 1);
  }
  const done = term.querySelectorAll('.prog:not(.busy, .off)').length;
  term.querySelector('[data-done]')!.textContent = String(done);
}
function step(now: number) {
  time = Math.min(END, time + Math.min(0.1, (now - last) / 1000));
  last = now;
  show();
  frame = time < END ? requestAnimationFrame(step) : 0;
}
let seen = false;
let onScreen = false;
/** The first play is part of the page's opening: pausing then ends it instead of holding it. */
let inOpening = false;
function run() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (time < END && onScreen && !isPaused() && !reducedMotion.matches && !document.hidden) {
    frame = requestAnimationFrame((now) => {
      last = now;
      step(now);
    });
  }
}
new IntersectionObserver(
  ([entry]) => {
    onScreen = entry.isIntersecting;
    // The first view starts it, a moment after the page has settled.
    if (!seen && entry.intersectionRatio >= 0.4 && !isPaused() && !reducedMotion.matches) {
      seen = true;
      // Behind a water opening it waits to be uncovered.
      inOpening = document.documentElement.classList.contains('opening');
      time = inOpening ? -1.3 : -0.2;
      show();
    }
    run();
  },
  { threshold: [0, 0.4] },
).observe(term);
onPause(() => {
  if (inOpening && isPaused()) {
    time = END;
    show();
  }
  replay.hidden = reducedMotion.matches || isPaused();
  run();
});
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    time = END;
    show();
  }
  replay.hidden = reducedMotion.matches || isPaused();
  run();
});
document.addEventListener('visibilitychange', run);
replay.addEventListener('click', () => {
  inOpening = false;
  time = 0;
  show();
  run();
});

// Scenes.
const scenes: Record<string, () => Promise<{ default: SceneFactory }>> = {
  water: () => import('./water'),
  fold: () => import('./fold'),
  streams: () => import('./streams'),
};
for (const [name, real] of Object.entries(scenes)) {
  // The test build swaps in a stand-in; a normal build drops this branch.
  const load = import.meta.env.PUBLIC_SCENE_TEST === 'stub'
    ? () => import('./test-scene').then((m) => ({ default: m.default(name) }))
    : real;
  load()
    .then((module) => mount($(`[data-scene="${name}"]`), module.default))
    .catch((error) => console.error(error));
}
