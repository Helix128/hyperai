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
const CONTRACT_MARKERS = ['THESIS:', 'OWN-WORLD:', 'FIRST VIEWPORT:', 'FINISH:', 'seed:'];

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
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

// AC-002: internal URLs stay under the base path.
const urlAttr = /(?:href|src|content)="([^"#][^"]*)"|url\(['"]?([^'")]+)['"]?\)/g;
for (const f of text) {
  const body = readFileSync(f, 'utf8');
  for (const m of body.matchAll(urlAttr)) {
    const u = m[1] ?? m[2];
    if (u.startsWith('/')) assert.ok(u.startsWith(BASE), `${f}: root-relative URL outside base: ${u}`);
    if (u.startsWith('https://helix128.github.io')) assert.ok(u.startsWith(SITE), `${f}: same-site URL outside base: ${u}`);
  }
  // AC-007: no third-party runtime requests (fonts, scripts, styles).
  assert.ok(!/<(script|link)[^>]+(src|href)="https?:\/\/(?!helix128\.github\.io)[^"]*"[^>]*>/.test(body.replace(/<link rel="(canonical|alternate)"[^>]*>/g, '')), `${f}: third-party asset`);
  assert.ok(!/@import\s+url\(\s*['"]?https?:/.test(body) && !/url\(['"]?https?:/.test(body), `${f}: remote CSS resource`);
  // AC-009: direction contract never ships.
  for (const marker of CONTRACT_MARKERS) assert.ok(!body.includes(marker), `${f}: contract text "${marker}"`);
}
assert.ok(all.some((f) => f.endsWith('fonts/barlow-condensed-700.woff2')), 'self-hosted font');
assert.ok(all.some((f) => f.endsWith('fonts/OFL.txt')), 'font license');

console.log(`check: ok (${text.length} text files)`);
