// Post-build assertions for the HyperAI site. Run after `pnpm build`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const DIST = new URL('../dist/', import.meta.url).pathname;
const BASE = '/hyperai/';
const SITE = 'https://helix128.github.io/hyperai/';
const INSTALL = [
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
    `@font-face{src:url(/hyperai/fonts/barlow-condensed-700.woff2)}`,
  ];
  for (const sample of good) assert.deepEqual(scan(sample), [], `self-test: false alarm on ${sample}`);
}

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

selfTest();
const all = files(DIST);
const text = all.filter((f) => /\.(html|css|js|svg|xml|txt)$/.test(f));

// AC-001: both languages with reciprocal alternates.
const pages = { en: 'index.html', es: 'es/index.html' };
for (const [lang, rel] of Object.entries(pages)) {
  const html = readFileSync(join(DIST, rel), 'utf8');
  assert.match(html, new RegExp(`<html lang="${lang}"`), `${rel}: lang=${lang}`);
  assert.ok(html.includes(`hreflang="en" href="${SITE}"`), `${rel}: hreflang en`);
  assert.ok(html.includes(`hreflang="es" href="${SITE}es/"`), `${rel}: hreflang es`);
  // AC-003: install commands verbatim in static HTML.
  for (const cmd of INSTALL) assert.ok(html.includes(cmd.replace(/&/g, '&amp;')), `${rel}: install command ${cmd}`);
  assert.ok(html.includes('hypercomp show 0123456789ab --lines 2:249'), `${rel}: call number in static HTML`);
}

// OFL.txt is the font's license text, not markup; it is exempt from the scan.
for (const f of text.filter((f) => !f.endsWith('OFL.txt'))) {
  const errors = scan(readFileSync(f, 'utf8'));
  assert.deepEqual(errors, [], `${f}:\n  ${errors.join('\n  ')}`);
}
assert.ok(all.some((f) => f.endsWith('fonts/barlow-condensed-700.woff2')), 'self-hosted font');
assert.ok(all.some((f) => f.endsWith('fonts/OFL.txt')), 'font license');

console.log(`check: ok (self-test passed, ${text.length} text files)`);
