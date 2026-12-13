## Stack

Astro (static output), pnpm, Node 22+. No UI framework, no CSS framework. Native details disclosure and client-side clipboard feedback.

## Directory Structure

- `package.json`, `pnpm-lock.yaml`, `.gitignore`.
- `astro.config.mjs`: `site: 'https://helix128.github.io'`, `base: '/hyperai'`.
- `src/i18n.ts`: EN and ES copy dictionaries (single source of strings).
- `src/layouts/Base.astro`: `<html lang>`, head, hreflang, font preload.
- `src/components/Landing.astro`: whole page, takes `lang`.
- `src/styles/global.css`: tokens and layout.
- `src/pages/index.astro`, `src/pages/es/index.astro`: thin wrappers.
- `public/fonts/barlow-condensed-700.woff2`, `public/fonts/OFL.txt`, `public/favicon.svg`. Brand marks (HC monogram, Hypercoop octagon branch) are inline SVG in components; no raster assets.
- `scripts/check.mjs`: post-build assertions for AC-001..004, AC-007, AC-009, with a built-in self-test on bad samples (AC-014).
- `.github/workflows/pages.yml`.

## Data Model

Copy dictionary `{ en: Strings, es: Strings }`; install commands live once in `src/i18n.ts` as constants shared by both languages.

## API/CLI Contracts

- `pnpm build` → `dist/`.
- `pnpm check` → `node scripts/check.mjs`, exit 0 on pass.
- Integration test: `pnpm build && pnpm check`.

## Design Records

- `DESIGN.md`, `.impeccable/design.json`: written after the finish review (T003).

Dark redesign: Landing owns hero, navigation, installation and copy. Details.astro owns examples, benchmark, graph, Together and native disclosure, with scoped styles.

Brand deliverables live in brand/ outside the Astro build. Local static HTML doubles as print source. Offline render tooling and licensed assets ship with the kit.
