// Home page behavior: copy buttons, the two choices, the pause button, and the story.
import { isPaused, onPause, setPaused } from './motion';

const root = document.documentElement;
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

// The meanings of the request: the chosen one is written down in the next scene.
const picks = [...document.querySelectorAll<HTMLButtonElement>('.pick button')];
for (const button of picks) {
  button.disabled = false;
  button.addEventListener('click', () => {
    for (const b of picks) b.setAttribute('aria-pressed', String(b === button));
    $('[data-criterion]').textContent = button.dataset.pick!;
  });
}

// What to try first.
const choices = [...document.querySelectorAll<HTMLButtonElement>('[data-go]')];
function choose(tool: string) {
  for (const b of choices) b.setAttribute('aria-pressed', String(b.dataset.go === tool));
  for (const part of document.querySelectorAll<HTMLElement>('[data-path]')) part.hidden = part.dataset.path !== tool;
}
for (const button of choices) button.addEventListener('click', () => choose(button.dataset.go!));
choose('coop');

// Pause button: only where something moves.
const pause = $<HTMLButtonElement>('[data-pause]');
const showPause = () => (pause.hidden = !root.classList.contains('live'));
new MutationObserver(showPause).observe(root, { attributeFilter: ['class'] });
showPause();
onPause((paused) => {
  pause.toggleAttribute('data-paused', paused);
  pause.setAttribute('aria-label', paused ? pause.dataset.resume! : pause.dataset.pause!);
});
pause.addEventListener('click', () => setPaused(!isPaused()));

if (root.classList.contains('live'))
  import('./story')
    .then((m) => root.classList.contains('live') && m.startStory())
    .catch((error) => {
      console.error(error);
      root.classList.remove('live');
    });
