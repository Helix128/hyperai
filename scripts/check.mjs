// Post-build assertions for the HyperAI site. Run after `pnpm build`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

const DIST = new URL('../dist/', import.meta.url).pathname;
const BASE = '/hyperai/';
const SITE = 'https://helix128.github.io/hyperai/';
const INSTALL = [
  'curl -fsSL https://helix128.github.io/hyperai/install.sh | sh',
  'irm https://helix128.github.io/hyperai/install.ps1 | iex',
  'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh',
  'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh',
];
const CONTRACT_MARKERS = ['THESIS:', 'OWN-WORLD:', 'STORY:', 'FIRST VIEWPORT:', 'FORM:', 'FINISH:', 'seed:'];

// Attribute values in any quoting style: "x", 'x' or bare x.
const attr = (names) => new RegExp(`\\b(?:${names})\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'gi');
const URL_ATTRS = attr('href|src|content|action|poster|data');
const SRCSET = attr('srcset');
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]+))\s*\)/gi;
const value = (m) => m[1] ?? m[2] ?? m[3] ?? '';
const isRemote = (u) => /^(https?:)?\/\//i.test(u);
const isOwnSite = (u) => /^(https?:)?\/\/helix128\.github\.io\//i.test(u);

// Returns every violation in one file body; empty when clean.
export function scan(body) {
  const errors = [];
  const urls = [];
  for (const m of body.matchAll(URL_ATTRS)) urls.push(value(m));
  for (const m of body.matchAll(SRCSET)) for (const part of value(m).split(',')) urls.push(part.trim().split(/\s+/)[0]);
  for (const m of body.matchAll(CSS_URL)) urls.push(value(m));

  // AC-002: internal URLs stay under the base path.
  for (const u of urls) {
    if (u.startsWith('/') && !u.startsWith('//') && !u.startsWith(BASE)) errors.push(`root-relative URL outside base: ${u}`);
    if (isOwnSite(u) && !u.replace(/^(https?:)?\/\//, 'https://').startsWith(SITE)) errors.push(`same-site URL outside base: ${u}`);
  }

  // AC-007: nothing third-party is fetched at runtime. Links people click (<a href>,
  // canonical and alternate <link>s, meta content) are exempt; anything a browser loads is not.
  const tags = body.match(/<[a-z][^>]*>/gi) ?? [];
  for (const tag of tags) {
    const name = tag.match(/^<([a-z0-9-]+)/i)[1].toLowerCase();
    if (name === 'a' || name === 'meta') continue;
    if (name === 'link' && /\brel\s*=\s*["']?(canonical|alternate)\b/i.test(tag)) continue;
    const loaded = [...tag.matchAll(URL_ATTRS)].map(value);
    for (const m of tag.matchAll(SRCSET)) for (const part of value(m).split(',')) loaded.push(part.trim().split(/\s+/)[0]);
    for (const u of loaded) if (isRemote(u) && !isOwnSite(u)) errors.push(`third-party asset in <${name}>: ${u}`);
  }
  for (const m of body.matchAll(CSS_URL)) if (isRemote(value(m))) errors.push(`remote CSS resource: ${value(m)}`);
  if (/@import\s+["']https?:/i.test(body)) errors.push('remote CSS @import');

  // AC-009: the direction contract never ships.
  for (const marker of CONTRACT_MARKERS) if (body.includes(marker)) errors.push(`contract text "${marker}"`);
  return errors;
}

// Humanize guard: no em dash (U+2014) in visible text. Code, pre, script, style and tag attributes are exempt.
export function emDashes(html) {
  const text = html
    .replace(/<(pre|code|script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]*>/g, ' ');
  return text.includes('\u2014') ? ['visible text contains an em dash (U+2014)'] : [];
}

// AC-007: built scripts fetch and import nothing from another origin.
const SCRIPT_BODY = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
const inlineScripts = (html) => [...html.matchAll(SCRIPT_BODY)].map((m) => m[1]).join('\n');
export function remoteCalls(js) {
  return [...js.matchAll(/\b(?:fetch\s*\(|import\s*\(?|from)\s*(["'`])((?:https?:)?\/\/[^"'`]*)\1/g)]
    .filter((m) => !isOwnSite(m[2]))
    .map((m) => `third-party request in script: ${m[2]}`);
}

// A custom property read without a fallback must be defined somewhere, or its declaration is silently dropped.
// `css` is built CSS plus inline styles; `js` is built plus inline scripts.
const styleText = (html) =>
  [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1])
    .concat([...html.matchAll(attr('style'))].map((m) => `{${value(m)}}`))
    .join('\n');
export function undefinedVars(css, js) {
  const defined = new Set([
    ...[...css.matchAll(/(?:^|[{;])\s*(--[\w-]+)\s*:/g), ...css.matchAll(/@property\s+(--[\w-]+)/g)].map((m) => m[1]),
    ...[...js.matchAll(/setProperty\(\s*["'`](--[\w-]+)/g)].map((m) => m[1]),
  ]);
  const read = new Set([...css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((m) => m[1]));
  return [...read].filter((name) => !defined.has(name)).map((name) => `var(${name}) is read but never defined`);
}

// AC-014: the detector must still catch what it exists to catch.
function selfTest() {
  const bad = [
    `<a href='/foo/'>x</a>`,
    `<a href=/foo/>x</a>`,
    `<a href="https://helix128.github.io/other/">x</a>`,
    `<img src="https://evil.example/x.png">`,
    `<img srcset="/hyperai/a.png 1x, https://cdn.example/b.png 2x">`,
    `<script src='//cdn.example/x.js'></script>`,
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css">`,
    `a{background:url(https://cdn.example/x.png)}`,
    `@import "https://cdn.example/x.css";`,
    // Fixed samples, independent of CONTRACT_MARKERS, so shrinking that list fails here.
    ...['THESIS:', 'OWN-WORLD:', 'STORY:', 'FIRST VIEWPORT:', 'FORM:', 'FINISH:', 'seed:'].map((m) => `<p>${m} x</p>`),
  ];
  for (const sample of bad) assert.ok(scan(sample).length > 0, `self-test: missed ${sample}`);
  const good = [
    `<a href="/hyperai/es/">es</a>`,
    `<a href='https://github.com/Helix128/hypercoop'>gh</a>`,
    `<link rel="canonical" href="https://helix128.github.io/hyperai/">`,
    `<link rel="alternate" hreflang="es" href="https://helix128.github.io/hyperai/es/">`,
    `<img src="/hyperai/favicon.svg">`,
    `@font-face{src:url(/hyperai/fonts/unbounded-var.woff2)}`,
  ];
  for (const sample of good) assert.deepEqual(scan(sample), [], `self-test: false alarm on ${sample}`);
  for (const sample of ['fetch("https://evil.example/a")', "import('//cdn.example/x.mjs')", 'await import(`https://cdn.example/x.js`)', 'import{a}from"https://cdn.example/x.js"'])
    assert.ok(remoteCalls(sample).length === 1, `self-test: missed remote call ${sample}`);
  for (const sample of ['fetch("/hyperai/a.json")', 'import("./b.js")', 'fetch("https://helix128.github.io/hyperai/a")', 'const repo="https://github.com/x"'])
    assert.deepEqual(remoteCalls(sample), [], `self-test: remote call false alarm on ${sample}`);
  assert.equal(undefinedVars('a{width:var(--gone)}.b--gone:hover{}', '').length, 1, 'self-test: missed undefined custom property');
  assert.equal(undefinedVars(styleText('<p style="color:var(--gone)">x</p>'), '').length, 1, 'self-test: missed undefined property in a style attribute');
  assert.deepEqual(
    undefinedVars(`:root{--a:1;--b:2}@property --c{syntax:"*"}p{x:var(--a) var( --b ) var(--c) var(--d) var(--e,0)}${styleText('<p style="--a:1">var(--text)</p>')}`, 'e.style.setProperty("--d","1")'),
    [],
    'self-test: custom property false alarm',
  );
  for (const sample of [`<p>one \u2014 two</p>`, `<li><a href="/hyperai/">go \u2014 now</a></li>`]) assert.ok(emDashes(sample).length > 0, `self-test: missed em dash in ${sample}`);
  for (const sample of [`<pre>a \u2014 b</pre>`, `<p>use <code>a \u2014 b</code></p>`, `<meta content="a \u2014 b">`, `<p>a \u2013 b</p>`]) assert.deepEqual(emDashes(sample), [], `self-test: em dash false alarm on ${sample}`);
}

// AC-018 / AC-020: docs pages. Pure over a {relPath: html} map so the self-test can feed bad samples.
const idsOf = (html) => new Set([...html.matchAll(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)].map(value));

export function checkLinks(k, html, pages, assets) {
  const errors = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const h = [...m[0].matchAll(attr('href'))].map(value)[0];
    if (!h || !(h.startsWith(BASE) || h.startsWith('#'))) continue;
    const [path, rawHash] = h.split('#');
    const hash = rawHash && decodeURIComponent(rawHash);
    const rel = path.slice(BASE.length);
    const target = path === '' ? k : rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel;
    if (target in pages) {
      if (hash && !idsOf(pages[target]).has(hash)) errors.push(`${k}: anchor #${hash} missing in ${target}`);
    } else if (assets.has(target)) {
      // plain asset (css, svg, font): exists
    } else if (assets.has(`${rel.replace(/\/$/, '')}/index.html`)) {
      // directory without trailing slash resolves to its index
    } else errors.push(`${k}: broken internal link ${h}`);
  }
  return errors;
}

// AC-003 and the anchors the docs link to, on one home page.
export function checkHome(rel, html, pages, assets) {
  const errors = [];
  const text = html.replace(/<wbr\s*\/?>/g, '');
  for (const cmd of INSTALL) if (!text.includes(cmd)) errors.push(`${rel}: missing install command ${cmd}`);
  const ids = idsOf(html);
  for (const id of ['install', 'compact', 'coop']) if (!ids.has(id)) errors.push(`${rel}: missing anchor #${id}`);
  return [...errors, ...checkLinks(rel, html, pages, assets)];
}

function homeSelfTest() {
  const home = `${INSTALL.map((c) => `<code>${c}</code>`).join('')}<a href="#coop">x</a><a href="/hyperai/docs/a/">d</a><p id="install"></p><p id="compact"></p><p id="coop"></p>`;
  const run = (html) => checkHome('index.html', html, { 'index.html': html, 'docs/a/index.html': '' }, new Set());
  assert.deepEqual(run(home), [], 'self-test: home false alarm');
  const bad = [
    ...INSTALL.map((c) => home.replace(c, 'x')),
    ...['install', 'compact', 'coop'].map((id) => home.replace(`id="${id}"`, '')),
    home.replace('#coop', '#gone'),
    home.replace('docs/a/', 'docs/gone/'),
  ];
  for (const [i, html] of bad.entries()) assert.ok(run(html).length > 0, `self-test: home bad sample ${i} missed`);
}

export function checkDocs(pages, assets) {
  const errors = [];
  const keys = Object.keys(pages);
  const en = keys.filter((k) => k.startsWith('docs/'));
  const es = keys.filter((k) => k.startsWith('es/docs/'));
  for (const k of en) if (!(`es/${k}` in pages)) errors.push(`${k}: no Spanish twin es/${k}`);
  for (const k of es) if (!(k.slice(3) in pages)) errors.push(`${k}: no English twin ${k.slice(3)}`);
  for (const k of [...en, ...es]) {
    const html = pages[k];
    const lang = k.startsWith('es/') ? 'es' : 'en';
    const other = lang === 'es' ? 'en' : 'es';
    const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (h1 !== 1) errors.push(`${k}: expected exactly one <h1>, found ${h1}`);
    if (!new RegExp(`<html[^>]*\\blang=["']?${lang}\\b`, 'i').test(html)) errors.push(`${k}: <html lang> is not ${lang}`);
    const alt = (l) => new RegExp(`<link[^>]*hreflang=["']?${l}["']?[^>]*>`, 'i');
    const twin = other === 'es' ? `es/${k}` : k.slice(3);
    const twinUrl = SITE + twin.replace(/index\.html$/, '');
    const selfUrl = SITE + k.replace(/index\.html$/, '');
    const otherTag = html.match(alt(other))?.[0] ?? '';
    const selfTag = html.match(alt(lang))?.[0] ?? '';
    if (!otherTag.includes(`href="${twinUrl}"`)) errors.push(`${k}: hreflang ${other} should point to ${twinUrl}`);
    if (!selfTag.includes(`href="${selfUrl}"`)) errors.push(`${k}: hreflang ${lang} should point to ${selfUrl}`);
    errors.push(...checkLinks(k, html, pages, assets));
  }
  return errors;
}

function docsSelfTest() {
  const page = (lang, h1 = '<h1>t</h1>', body = '', rel = 'docs/a/index.html') => {
    const en = SITE + rel.replace(/^es\//, '').replace('index.html', '');
    const es = SITE + 'es/' + rel.replace(/^es\//, '').replace('index.html', '');
    return `<html lang="${lang}"><head><link rel="alternate" hreflang="en" href="${en}"><link rel="alternate" hreflang="es" href="${es}"></head><body>${h1}${body}<h2 id="x">x</h2></body></html>`;
  };
  const ok = { 'docs/a/index.html': page('en'), 'es/docs/a/index.html': page('es', undefined, undefined, 'es/docs/a/index.html') };
  const assets = new Set(Object.keys(ok));
  assert.deepEqual(checkDocs(ok, assets), [], 'self-test: docs false alarm');
  const mut = (f) => f({ ...ok });
  const bad = [
    mut((p) => (delete p['es/docs/a/index.html'], p)),
    mut((p) => (delete p['docs/a/index.html'], p)),
    mut((p) => ({ ...p, 'docs/a/index.html': page('en', '') })),
    mut((p) => ({ ...p, 'docs/a/index.html': page('en', '<h1>a</h1><h1>b</h1>') })),
    mut((p) => ({ ...p, 'docs/a/index.html': page('es') })),
    mut((p) => ({ ...p, 'docs/a/index.html': page('en').replace(/<link[^>]*hreflang="es"[^>]*>/, '') })),
    mut((p) => ({ ...p, 'docs/a/index.html': page('en', undefined, '<a href="/hyperai/docs/nope/">x</a>') })),
    mut((p) => ({ ...p, 'docs/a/index.html': page('en', undefined, '<a href="/hyperai/docs/a/#missing">x</a>') })),
  ];
  for (const [i, pages] of bad.entries()) assert.ok(checkDocs(pages, new Set(Object.keys(pages))).length > 0, `self-test: docs bad sample ${i} missed`);
  const goodLink = { ...ok, 'docs/a/index.html': page('en', undefined, '<a href="/hyperai/docs/a/#x">x</a><a href="/hyperai/favicon.svg">f</a>') };
  assert.deepEqual(checkDocs(goodLink, new Set([...Object.keys(goodLink), 'favicon.svg'])), [], 'self-test: docs good link flagged');
}

// AC-030: the pages of the documentation, one list for both languages. Each entry is "slug:order".
const DOC_GROUPS = [
  { en: 'Start', es: 'Inicio', compact: 'index:1 install:2 usage:3', coop: 'index:1 install:2 usage:3' },
  { en: 'Guides', es: 'Guías', compact: 'clients/claude:10 clients/codex:11 clients/opencode:12 clients/antigravity:13', coop: 'workflows:10 dashboard:11 sessions:12 hosting:13' },
  { en: 'Reference', es: 'Referencia', compact: 'reference/hooks-cli:20 reference/proxy:21 reference/claude-hooks:22', coop: 'reference/cli-mcp:20' },
  { en: 'Background', es: 'A fondo', compact: 'architecture:30 security:31 benchmarks:32 alternatives:33', coop: 'architecture:30 security:31 alternatives:33' },
  { en: 'Help', es: 'Ayuda', compact: 'troubleshooting:40', coop: 'troubleshooting:40' },
];
const DOC_PAGES = DOC_GROUPS.flatMap((g) =>
  ['compact', 'coop'].flatMap((product) =>
    g[product].split(' ').map((entry) => {
      const [slug, order] = entry.split(':');
      return { path: `${product}/${slug}.md`, order: Number(order), group: g };
    }),
  ),
);

// Words the writing guide rules out, per language, with their plurals.
const term = (words) => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${words})(?![\\p{L}\\p{N}_])`, 'giu');
const RULED_OUT = {
  en: term('harness(?:es)?|DAGs?|shared[\\s-]+sessions?|tool[\\s-]+results?'),
  es: term('arn[eé]s(?:es)?|DAGs?|sesi[oó]n(?:es)?[\\s-]+compartidas?'),
};
const ruledOut = (text, lang) => [...text.normalize('NFC').matchAll(RULED_OUT[lang])].map((m) => `ruled-out term "${m[0]}"`);

// Pure over {"<lang>/<product>/<slug>.md": source} so the self-test can feed bad samples.
export function checkSources(sources) {
  const errors = [];
  for (const lang of ['en', 'es']) {
    for (const { path, order, group } of DOC_PAGES) {
      const key = `${lang}/${path}`;
      if (!(key in sources)) {
        errors.push(`${key}: page is missing`);
        continue;
      }
      const front = sources[key].match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const field = (name) => front.match(new RegExp(`^${name}:[ \\t]*(["']?)(.*?)\\1[ \\t]*$`, 'm'))?.[2];
      if (field('group') !== group[lang]) errors.push(`${key}: group is "${field('group')}", expected "${group[lang]}"`);
      if (Number(field('order')) !== order) errors.push(`${key}: order is ${field('order')}, expected ${order}`);
    }
  }
  const listed = new Set(['en', 'es'].flatMap((lang) => DOC_PAGES.map((p) => `${lang}/${p.path}`)));
  for (const key of Object.keys(sources)) {
    if (!listed.has(key)) errors.push(`${key}: page is not in the list`);
  }
  return errors;
}

// The term rule reads built pages, so the Markdown renderer decides what is text and what is code.
// Inline tags join their neighbours; other tags leave a gap. A `|` keeps a phrase from matching across blocks.
const INLINE = /^(a|abbr|b|bdi|bdo|cite|del|dfn|em|i|ins|mark|q|s|small|span|strong|sub|sup|u|var|wbr)$/i;
const LINE_BREAK = /^(br|tspan)$/i; // tspans are the wrapped lines of one flowchart label
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (text) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) =>
    name ? ENTITIES[name] ?? all : String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)),
  );

// Title, description and article body of a page; the whole page for the docs homes, which have no article.
export function pageTerms(html, lang) {
  const article = html.match(/<article\b[\s\S]*<\/article>/i)?.[0];
  const description = html.match(/<meta\b[^>]*\bname="description"[^>]*\bcontent="([^"]*)"/i)?.[1] ?? '';
  const title = html.match(/<title>[\s\S]*?<\/title>/i)?.[0] ?? '';
  const text = [description, ...(article ? [title, article] : [html])]
    .join(' | ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(pre|code|script|style)\b[\s\S]*?<\/\1>/gi, ' | ')
    .replace(/<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi, (_, tag) => (INLINE.test(tag) ? '' : LINE_BREAK.test(tag) ? ' ' : ' | '));
  return ruledOut(decode(text), lang);
}

function termsSelfTest() {
  const page = (body, title = 'T', description = 'D') =>
    `<html><head><title>${title}</title><meta name="description" content="${description}"></head><body><nav>n</nav><article class="docs-prose">${body}</article></body></html>`;
  const bad = [
    ['en', page('x', 'Your harness'), 'harness'],
    ['en', page('x', 'T', 'Read a tool result'), 'tool result'],
    ['en', page('<h2 id="s">Shared sessions</h2>'), 'Shared sessions'],
    ['en', page('<p><a href="/x/">tool results</a></p>'), 'tool results'],
    ['en', page('<p><strong>harness</strong></p>'), 'harness'], // __harness__
    ['en', page('<p><em>DAG</em></p>'), 'DAG'], // _DAG_
    ['en', page('<p>shared <strong>session</strong></p>'), 'shared session'], // shared __session__
    ['es', page('<p><em>sesión compartida</em></p>'), 'sesión compartida'],
    ['en', page('<blockquote>\n<p>A shared\nsession.</p>\n</blockquote>'), 'shared\nsession'],
    ['en', page('<p><a href="/x/">harness</a></p>'), 'harness'], // [harness][r]
    ['en', page('<p>shared <em>session</em></p>'), 'shared session'],
    ['en', page('<p>shared&nbsp;session</p>'), 'shared session'],
    ['en', page('<p>shared\u00a0session</p>'), 'shared session'],
    ['en', page('<p>har<em>ness</em></p>'), 'harness'],
    ['en', page('<p>shared<br>session</p>'), 'shared session'],
    ['es', page('<p>arn&#233;s</p>'), 'arnés'],
    ['es', page('x', 'Tu arnés'), 'arnés'],
    ['es', page('x', 'T', 'Los DAGs'), 'DAGs'],
    ['es', page('<p>Dos arneses.</p>'), 'arneses'],
    ['en', page('<figure class="flow"><svg><text><tspan x="1">shared</tspan><tspan x="1">session</tspan></text></svg></figure>'), 'shared session'],
    ['en', page('<figure class="flow"><ul><li>DAG → x</li></ul></figure>'), 'DAG'],
    ['en', '<meta name="description" content="A harness">', 'harness'], // docs home
    ['es', '<div class="docs-home"><p>Una sesión compartida</p></div>', 'sesión compartida'],
  ];
  for (const [lang, html, word] of bad)
    assert.deepEqual(pageTerms(html, lang).map((e) => e.replace(/\s+/g, ' ')), [`ruled-out term "${word.replace(/\s+/g, ' ')}"`], `self-test: missed "${word}" in ${html}`);
  for (const [lang, words] of [['en', 'harness DAG shared session tool result'], ['es', 'arnés DAG sesión compartida']]) {
    const good = [
      `<p><code>${words}</code></p>`,
      `<pre class="astro-code"><code><span>${words}</span></code></pre>`, // fenced and indented blocks
      `<p><a href="/hyperai/harness/">x</a></p>`, // a reference definition leaves only the address
    ];
    for (const body of good) assert.deepEqual(pageTerms(page(body), lang), [], `self-test: term in code or address flagged: ${body}`);
  }
  for (const body of ['<p>shared <code>x</code> session</p>', '<ul><li>shared</li><li>session</li></ul>'])
    assert.deepEqual(pageTerms(page(body), 'en'), [], `self-test: phrase false alarm on ${body}`);
}

function sourcesSelfTest() {
  const source = (group, order) => `---\ntitle: T\ndescription: D\norder: ${order}\ngroup: ${group}\n---\n`;
  const ok = Object.fromEntries(['en', 'es'].flatMap((lang) => DOC_PAGES.map((p) => [`${lang}/${p.path}`, source(p.group[lang], p.order)])));
  assert.deepEqual(checkSources(ok), [], 'self-test: sources false alarm');
  const edit = (key, from, to) => ({ ...ok, [key]: ok[key].replace(from, to) });
  const without = (key) => Object.fromEntries(Object.entries(ok).filter(([k]) => k !== key));
  const bad = [
    [without('en/coop/hosting.md'), /en\/coop\/hosting\.md: page is missing/],
    [without('es/compact/clients/codex.md'), /es\/compact\/clients\/codex\.md: page is missing/],
    [{ ...ok, 'en/coop/extra.md': source('Help', 41) }, /extra\.md: page is not in the list/],
    [{ ...ok, 'fr/coop/index.md': source('Start', 1) }, /fr\/coop\/index\.md: page is not in the list/],
    [edit('en/coop/usage.md', 'group: Start', 'group: Getting started'), /en\/coop\/usage\.md: group is/],
    [edit('es/compact/usage.md', 'group: Inicio', 'group: Start'), /es\/compact\/usage\.md: group is/],
    [edit('es/coop/security.md', 'order: 31', 'order: 5'), /security\.md: order is 5/], // group order
    [edit('en/compact/install.md', 'order: 2', 'order: 4'), /install\.md: order is 4/], // page order
  ];
  for (const [sources, reason] of bad) {
    const errors = checkSources(sources);
    assert.ok(errors.length === 1 && reason.test(errors[0]), `self-test: expected ${reason}, got ${JSON.stringify(errors)}`);
  }
}

// AC-007: the three families, one OFL text each, and no font file that the CSS does not load.
const FAMILIES = ['unbounded', 'hanken-grotesk', 'spline-sans-mono'];
const FONT_SET = FAMILIES.flatMap((f) => [`fonts/${f}-var.woff2`, `fonts/OFL-${f}.txt`]);
const isLicense = (rel) => /^fonts\/OFL[^/]*\.txt$/.test(rel);

// `rels` are the shipped paths under dist; `css` is every CSS and HTML body joined.
export function checkFonts(rels, css) {
  const shipped = rels.filter((r) => r.startsWith('fonts/') || /\.(woff2?|ttf|otf|eot)$/i.test(r));
  const loaded = new Set([...css.matchAll(CSS_URL)].map((m) => value(m).split(/[?#]/)[0]));
  return [
    ...FONT_SET.filter((r) => !shipped.includes(r)).map((r) => `${r}: missing`),
    ...shipped.filter((r) => !FONT_SET.includes(r)).map((r) => `${r}: not one of the three families or their licenses`),
    ...shipped.filter((r) => r.endsWith('.woff2') && !loaded.has(BASE + r)).map((r) => `${r}: no CSS url() loads it`),
  ];
}

// AC-036: gzip bytes, except the fonts, which are already compressed.
export const BUDGET = { homeTextGzip: 44_000, homeImages: 150_000, fontsTotal: 135_000, docsPageTextGzip: 14_700 };

// Every built script and stylesheet a page loads, following static and dynamic imports.
// `read(rel)` returns the file's text, or undefined when there is no such file.
export function pageAssets(html, read, page = 'index.html') {
  // Where `url`, written in the file `from`, lands under dist. Vite's preload lists are relative to the base.
  const resolve = (url, from) => new URL(url, `${SITE}${url.startsWith('_astro/') ? '' : from}`).pathname.slice(BASE.length);
  const refs = (js, from) =>
    [...js.matchAll(/(["'`])((?:\.\.?\/|\/hyperai\/|_astro\/)[^"'`\s]+?\.(?:m?js|css))\1/g)]
      .map((m) => resolve(m[2], from))
      .filter((rel) => read(rel) !== undefined);
  const found = new Set([
    ...[...html.matchAll(/\/hyperai\/(_astro\/[^"'`\s)<>?#]+\.(?:m?js|css))/g)].map((m) => m[1]),
    ...refs(inlineScripts(html), page),
  ]);
  // A Set grows while it is iterated, so chunks of chunks are followed too.
  for (const rel of found) if (/\.m?js$/.test(rel)) for (const next of refs(read(rel) ?? '', rel)) found.add(next);
  return [...found];
}

export function checkBudget(html, read, limit, page) {
  const size = (body) => gzipSync(body, { level: 9 }).length;
  const assets = pageAssets(html, read, page);
  const missing = assets.filter((r) => read(r) === undefined).map((r) => `missing asset ${r}`);
  const gz = assets.reduce((n, r) => n + size(read(r) ?? ''), size(html));
  return gz <= limit ? missing : [...missing, `HTML+CSS+JS gzip ${gz} > ${limit} bytes`];
}

// Every raster or vector image a home page or its stylesheets name.
export function pageImages(html, read, page = 'index.html') {
  const bodies = [html, ...pageAssets(html, read, page).filter((r) => r.endsWith('.css')).map((r) => read(r) ?? '')];
  const found = bodies.flatMap((b) => [...b.matchAll(/\/hyperai\/([^"'`\s)<>?#,]+\.(?:webp|avif|png|jpe?g|gif|svg))/gi)].map((m) => m[1]));
  return [...new Set(found)].filter((r) => r !== 'favicon.svg');
}

function assetsSelfTest() {
  assert.deepEqual(
    pageImages('<img src="/hyperai/a.webp"><source srcset="/hyperai/b.png 1x"><link rel="stylesheet" href="/hyperai/_astro/a.css">', () => 'a{background:url(/hyperai/c.jpg)}'),
    ['a.webp', 'b.png', 'c.jpg'],
    'self-test: images not found',
  );
  const css = FAMILIES.map((f) => `@font-face{src:url('/hyperai/fonts/${f}-var.woff2') format('woff2')}`).join('');
  assert.deepEqual(checkFonts([...FONT_SET, 'index.html'], css), [], 'self-test: fonts false alarm');
  const bad = [
    [[...FONT_SET, 'fonts/extra.woff2'], `${css}a{src:url(/hyperai/fonts/extra.woff2)}`, /extra\.woff2: not one of/],
    [[...FONT_SET, '_astro/x.ttf'], css, /x\.ttf: not one of/],
    [FONT_SET.filter((r) => r !== 'fonts/OFL-unbounded.txt'), css, /OFL-unbounded\.txt: missing/],
    [[...FONT_SET, 'fonts/OFL.txt'], css, /OFL\.txt: not one of/],
    [FONT_SET.filter((r) => r !== 'fonts/unbounded-var.woff2'), css, /unbounded-var\.woff2: missing/],
    [FONT_SET, css.replace('fonts/unbounded-var', 'fonts/other'), /unbounded-var\.woff2: no CSS url/],
  ];
  for (const [rels, body, reason] of bad) {
    const errors = checkFonts(rels, body);
    assert.ok(errors.length === 1 && reason.test(errors[0]), `self-test: expected ${reason}, got ${JSON.stringify(errors)}`);
  }
  assert.ok(isLicense('fonts/OFL-unbounded.txt') && !isLicense('fonts/x.txt') && !isLicense('docs/OFL.txt'), 'self-test: license exemption');

  // Random text does not compress, so each sample chunk weighs about what its length says.
  const heavy = `/*${Array.from({ length: 4000 }, () => Math.random().toString(36).slice(2)).join('')}*/`;
  const read = (files) => (rel) => files[rel];
  const html = '<script type="module" src="/hyperai/_astro/a.js"></script>';
  for (const link of ['import"./b.js";', 'import{x}from"./b.js";', 'const y=()=>import("./b.js");', 'import(`./b.js`)', '__vitePreload(f,["_astro/b.js"])']) {
    const files = { '_astro/a.js': link, '_astro/b.js': 'import "./c.js"', '_astro/c.js': heavy };
    assert.deepEqual(pageAssets(html, read(files)), ['_astro/a.js', '_astro/b.js', '_astro/c.js'], `self-test: chunk not followed: ${link}`);
    assert.ok(checkBudget(html, read(files), BUDGET.docsPageTextGzip).length > 0, `self-test: chunk not counted: ${link}`);
  }
  const inline = '<script type="module">import("/hyperai/_astro/c.js")</script>';
  assert.ok(checkBudget(inline, read({ '_astro/c.js': heavy }), BUDGET.docsPageTextGzip).length > 0, 'self-test: inline import not counted');
  const relative = '<script type="module">import("../../_astro/c.js")</script>';
  assert.deepEqual(pageAssets(relative, read({ '_astro/c.js': heavy }), 'docs/a/index.html'), ['_astro/c.js'], 'self-test: relative inline import not counted');
  assert.deepEqual(pageAssets(html, read({ '_astro/a.js': 'import"./b.mjs"', '_astro/b.mjs': 'import("./c.js")', '_astro/c.js': '' })), ['_astro/a.js', '_astro/b.mjs', '_astro/c.js'], 'self-test: .mjs chunk not followed');
  assert.deepEqual(checkBudget(html, read({ '_astro/a.js': 'const s="./none.js"' }), BUDGET.docsPageTextGzip), [], 'self-test: budget false alarm');
}

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

selfTest();
docsSelfTest();
sourcesSelfTest();
termsSelfTest();
assetsSelfTest();
homeSelfTest();
const SOURCES = new URL('../src/content/docs/', import.meta.url).pathname;
const sourceErrors = checkSources(Object.fromEntries(files(SOURCES).map((f) => [f.slice(SOURCES.length), readFileSync(f, 'utf8')])));
assert.deepEqual(sourceErrors, [], `docs sources:\n  ${sourceErrors.join('\n  ')}`);
const all = files(DIST);
const text = all.filter((f) => /\.(html|css|m?js|svg|xml|txt)$/.test(f));

// AC-001: both languages with reciprocal alternates.
const pages = { en: 'index.html', es: 'es/index.html' };
for (const [lang, rel] of Object.entries(pages)) {
  const html = readFileSync(join(DIST, rel), 'utf8');
  assert.match(html, new RegExp(`<html lang="${lang}"`), `${rel}: lang=${lang}`);
  assert.ok(html.includes(`hreflang="en" href="${SITE}"`), `${rel}: hreflang en`);
  assert.ok(html.includes(`hreflang="es" href="${SITE}es/"`), `${rel}: hreflang es`);
  assert.ok(html.includes('hypercomp show 0123456789ab --lines 2:249'), `${rel}: call number in static HTML`);
}

const htmlPages = Object.fromEntries(
  all.filter((f) => f.endsWith('.html')).map((f) => [f.slice(DIST.length), readFileSync(f, 'utf8')]),
);
const docsKeys = Object.keys(htmlPages).filter((k) => /^(es\/)?docs\//.test(k));
assert.ok(docsKeys.length > 0, 'docs pages exist');
const docsErrors = checkDocs(htmlPages, new Set(all.map((f) => f.slice(DIST.length))));
assert.deepEqual(docsErrors, [], `docs:\n  ${docsErrors.join('\n  ')}`);

const termErrors = docsKeys.flatMap((k) => {
  const lang = k.startsWith('es/') ? 'es' : 'en';
  const slug = k.replace(/^(es\/)?docs\//, '').replace(/\/?index\.html$/, '') || 'docs home';
  return pageTerms(htmlPages[k], lang).map((e) => `${lang}/${slug}: ${e}`);
});
assert.deepEqual(termErrors, [], `docs terms:\n  ${termErrors.join('\n  ')}`);

// Flowcharts render at build time: no mermaid code block may survive, and the workflows pages carry the SVG.
for (const k of docsKeys) assert.ok(!/class="[^"]*\blanguage-mermaid\b/.test(htmlPages[k]), `${k}: unrendered mermaid block`);
for (const k of ['docs/coop/workflows/index.html', 'es/docs/coop/workflows/index.html']) {
  assert.ok(k in htmlPages, `${k}: page exists`);
  assert.match(htmlPages[k], /<figure class="flow"[^>]*>\s*<svg\b[^>]*role="img"/, `${k}: figure.flow svg`);
}

for (const [rel, html] of Object.entries(htmlPages)) assert.deepEqual(emDashes(html), [], `${rel}: ${emDashes(html).join(', ')}`);

const rels = all.map((f) => f.slice(DIST.length));
const homeErrors = Object.values(pages).flatMap((rel) => checkHome(rel, htmlPages[rel], htmlPages, new Set(rels)));
assert.deepEqual(homeErrors, [], `home:\n  ${homeErrors.join('\n  ')}`);

// Font license texts are not markup, so they are exempt from the scan.
for (const f of text.filter((f) => !isLicense(f.slice(DIST.length)))) {
  const errors = scan(readFileSync(f, 'utf8'));
  assert.deepEqual(errors, [], `${f}:\n  ${errors.join('\n  ')}`);
}

// The test scenes of scripts/browser-check.mjs never ship.
for (const f of text) assert.ok(!readFileSync(f, 'utf8').includes('sceneTest'), `${f}: test scene in a normal build`);

const bodies = text.map((f) => [f, readFileSync(f, 'utf8')]);
const scripts = bodies.map(([f, body]) => (/\.m?js$/.test(f) ? body : f.endsWith('.html') ? inlineScripts(body) : '')).join('\n');
assert.deepEqual(remoteCalls(scripts), [], `scripts:\n  ${remoteCalls(scripts).join('\n  ')}`);
const css = bodies.map(([f, body]) => (f.endsWith('.css') ? body : f.endsWith('.html') ? styleText(body) : '')).join('\n');
assert.deepEqual(undefinedVars(css, scripts), [], `styles:\n  ${undefinedVars(css, scripts).join('\n  ')}`);

const styles = all.filter((f) => /\.(html|css)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
assert.deepEqual(checkFonts(rels, styles), [], `fonts:\n  ${checkFonts(rels, styles).join('\n  ')}`);
const fontBytes = rels.filter((r) => r.endsWith('.woff2')).reduce((n, r) => n + statSync(join(DIST, r)).size, 0);
assert.ok(fontBytes <= BUDGET.fontsTotal, `font budget: ${fontBytes} > ${BUDGET.fontsTotal} bytes`);
for (const rel of ['index.html', 'es/index.html']) {
  const fontHrefs = [...htmlPages[rel].matchAll(/<link[^>]*rel="preload"[^>]*as="font"[^>]*>/g)].map((m) => m[0]);
  assert.ok(fontHrefs.length > 0, `${rel}: font preload present`);
  for (const tag of fontHrefs) assert.ok(/type="font\/woff2"/.test(tag) && /\bcrossorigin\b/.test(tag), `${rel}: preload must be woff2 + crossorigin: ${tag}`);
}

const readAsset = (rel) => (rels.includes(rel) ? readFileSync(join(DIST, rel), 'utf8') : undefined);
for (const rel of ['index.html', 'es/index.html', ...docsKeys]) {
  const limit = docsKeys.includes(rel) ? BUDGET.docsPageTextGzip : BUDGET.homeTextGzip;
  assert.deepEqual(checkBudget(htmlPages[rel], readAsset, limit, rel), [], `${rel}: ${checkBudget(htmlPages[rel], readAsset, limit, rel).join(', ')}`);
}

for (const rel of Object.values(pages)) {
  const images = pageImages(htmlPages[rel], readAsset, rel);
  const missing = images.filter((r) => !rels.includes(r));
  assert.deepEqual(missing, [], `${rel}: missing image ${missing.join(', ')}`);
  const bytes = images.reduce((n, r) => n + statSync(join(DIST, r)).size, 0);
  assert.ok(bytes <= BUDGET.homeImages, `${rel}: images ${bytes} > ${BUDGET.homeImages} bytes`);
}

console.log(`check: ok (self-test passed, ${text.length} text files, ${docsKeys.length} docs pages)`);
