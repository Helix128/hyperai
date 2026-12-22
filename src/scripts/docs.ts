const body = document.body;
const root = document.documentElement;
root.classList.add('docs-js');

/* Mobile nav toggle */
const btn = document.getElementById('docs-menu-btn') as HTMLButtonElement | null;
const label = document.getElementById('docs-menu-label');
const sidebar = document.getElementById('docs-sidebar');
if (btn && sidebar && label) {
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open));
    sidebar.classList.toggle('is-open', open);
    label.textContent = (open ? body.dataset.labelClose : body.dataset.labelOpen) ?? label.textContent;
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  // Tabbing into the page would otherwise put the focus behind the open menu. Only for the
  // keyboard: closing during a mouse press moves the page and loses the click.
  document.querySelector('.docs-main')?.addEventListener('focusin', (e) => {
    const to = e.target as Element;
    if (btn.getAttribute('aria-expanded') !== 'true' || !to.matches(':focus-visible')) return;
    set(false);
    to.scrollIntoView({ block: 'nearest' });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
      set(false);
      btn.focus();
    }
  });
}

/* A link half outside a scrolling table would show half a focus ring. */
document.querySelector('.docs-main')?.addEventListener('focusin', (e) => {
  const el = e.target as Element;
  if (el.closest('table')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

/* Copy buttons on Markdown code blocks */
const live = document.getElementById('live-status');
document.querySelectorAll<HTMLPreElement>('.docs-main pre').forEach((pre) => {
  const wrap = document.createElement('div');
  wrap.className = 'code-block';
  pre.parentNode?.insertBefore(wrap, pre);
  wrap.appendChild(pre);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'header-btn code-copy';
  const idle = body.dataset.copy ?? 'Copy';
  b.textContent = idle;
  b.setAttribute('aria-label', body.dataset.copyName ?? idle);
  let timer: number | undefined;
  b.addEventListener('click', async () => {
    let msg = body.dataset.copied ?? 'Copied';
    try {
      await navigator.clipboard.writeText(pre.innerText.replace(/\n$/, ''));
    } catch {
      msg = body.dataset.copyFailed ?? 'Copy failed';
      const sel = window.getSelection();
      const r = document.createRange();
      r.selectNodeContents(pre);
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
    b.textContent = msg;
    b.dataset.copied = msg === (body.dataset.copied ?? 'Copied') ? 'true' : 'failed';
    // The name follows the visible text while the button reports the result.
    b.setAttribute('aria-label', msg);
    if (live) live.textContent = msg;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      b.textContent = idle;
      b.setAttribute('aria-label', body.dataset.copyName ?? idle);
      delete b.dataset.copied;
    }, 1800);
  });
  wrap.appendChild(b);
});
