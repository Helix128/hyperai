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

## Docs Section

Same Astro site, no new dependency. Content is Markdown in a content collection.

- `src/content.config.ts`: collection `docs`, `glob` loader over `src/content/docs/**/*.md`. Frontmatter: `title` (string), `description` (string), `order` (number, ascending in sidebar), `group` (string, sidebar group label in the page language).
- Content ids: `en/<product>/<page>` and `es/<product>/<page>`, `<product>` is `compact` or `coop`. Index page of a product is `index`. EN URL `/hyperai/docs/<product>/<page>/`, ES URL `/hyperai/es/docs/<product>/<page>/`.
- Page slugs (fixed, identical in both languages), with `order`:
  - compact: `index` 1, `install` 2, `usage` 3, `clients/claude` 10, `clients/codex` 11, `clients/opencode` 12, `clients/antigravity` 13, `reference/hooks-cli` 20, `reference/proxy` 21, `reference/claude-hooks` 22, `architecture` 30, `benchmarks` 40.
  - coop: `index` 1, `install` 2, `workflows` 3, `sessions` 4, `reference/cli-mcp` 20, `architecture` 30.
- Groups (frontmatter `group`, EN / ES): Start / Inicio (index, install, usage|workflows), Clients / Clientes, Reference / Referencia, Architecture / Arquitectura, Benchmarks / Benchmarks, Sessions follows Start.
- Internal links in Markdown are absolute: `/hyperai/docs/...` in EN, `/hyperai/es/docs/...` in ES. External links go to GitHub.
- Files: `src/layouts/Docs.astro` (shell, header, sidebar, outline, pager), `src/styles/docs.css`, `src/scripts/docs.ts` (copy buttons, mobile nav), `src/pages/docs/[...slug].astro`, `src/pages/es/docs/[...slug].astro`, `src/pages/docs/index.astro`, `src/pages/es/docs/index.astro`, docs chrome strings in `src/docs-i18n.ts`.
- Docs home owns the two product cards; it is not a collection entry.


## Flowcharts and Landing Passes

- Flowcharts: `scripts/remark-flowchart.mjs` (remark plugin, registered in `astro.config.mjs` `markdown.remarkPlugins`, no dependency) turns a ```mermaid fenced block that starts with `flowchart LR|TD` into a `<figure class="flow">` with inline SVG. Supported subset: `A["label"]`, `A{"label"}` decision, `A --> B`, `A -- "label" --> B`. Layered auto layout, back edges routed around. Styles in `src/styles/docs.css` (violet on coop pages, mint on compact, vermilion never). Fallback: `<figcaption class="sr-only">` text list of edges.
- Landing passes run sequentially on the same files: critique (read-only artifact `.hypercoop/artifacts/T016.md`), layout, delight, polish, optimize. Optimize adds a size/request budget to `scripts/check.mjs`.
