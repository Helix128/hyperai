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
- Page slugs (identical in both languages; existing slugs never change), with `order`:

  | Group (EN / ES) | compact | coop |
  |---|---|---|
  | Start / Inicio | `index` 1, `install` 2, `usage` 3 | `index` 1, `install` 2, `usage` 3 |
  | Guides / Guías | `clients/claude` 10, `clients/codex` 11, `clients/opencode` 12, `clients/antigravity` 13 | `workflows` 10, `dashboard` 11, `sessions` 12, `hosting` 13 |
  | Reference / Referencia | `reference/hooks-cli` 20, `reference/proxy` 21, `reference/claude-hooks` 22 | `reference/cli-mcp` 20 |
  | Background / A fondo | `architecture` 30, `security` 31, `benchmarks` 32, `alternatives` 33 | `architecture` 30, `security` 31, `alternatives` 33 |
  | Help / Ayuda | `troubleshooting` 40 | `troubleshooting` 40 |

  `coop/usage` is the first feature from request to merge. `coop/sessions` is for members of a team session and `coop/hosting` for whoever runs the server. Writing rules and terms: `docs/WRITING.md`. Until T038 and T039 are both merged, a page links to the other product only at its index. Keep each page under 14,200 bytes as `scripts/check.mjs` measures it (limit 14,700), because new sidebar links grow every page.
- Internal links in Markdown are absolute: `/hyperai/docs/...` in EN, `/hyperai/es/docs/...` in ES. External links go to GitHub.
- Files: `src/layouts/Docs.astro` (shell, header, sidebar, outline, pager), `src/styles/docs.css`, `src/scripts/docs.ts` (copy buttons, mobile nav), `src/pages/docs/[...slug].astro`, `src/pages/es/docs/[...slug].astro`, `src/pages/docs/index.astro`, `src/pages/es/docs/index.astro`, docs chrome strings in `src/docs-i18n.ts`.
- Docs home owns the two product cards; it is not a collection entry.


## Flowcharts and Landing Passes

- Flowcharts: `scripts/remark-flowchart.mjs` (remark plugin, registered in `astro.config.mjs` `markdown.remarkPlugins`, no dependency) turns a ```mermaid fenced block that starts with `flowchart LR|TD` into a `<figure class="flow">` with inline SVG. Supported subset: `A["label"]`, `A{"label"}` decision, `A --> B`, `A -- "label" --> B`. Layered auto layout, back edges routed around. Styles in `src/styles/docs.css` (violet on coop pages, mint on compact, vermilion never). Fallback: `<figcaption class="sr-only">` text list of edges.
- Landing passes run sequentially on the same files: critique (read-only artifact `.hypercoop/artifacts/T016.md`), layout, delight, polish, optimize. Optimize adds a size/request budget to `scripts/check.mjs`.

## Installer

A Go module in `installer/`, built apart from the site. Go gives one static file per system and cross-compiles all four builds in one job. Bubble Tea and Lip Gloss draw the screen; no other direct dependency beyond the Go project's own `golang.org/x` modules.

- `installer/main.go`: flags, terminal detection, choice between screen and plain mode, exit codes.
- `installer/internal/engine/`: all behavior, without drawing. `Detect(ctx, Env) State` finds installed tools with their version, and clients. `Plan(State, Choice) []Step` lists the steps, each with an ID, a title, the tool, the client when there is one, the steps it depends on, the exact command to show, and what it writes. `Run(ctx, []Step, func(Event))` runs them; an event carries the step ID, its state (`waiting`, `running`, `done`, `failed`, `skipped`) and an optional output line. Downloads of the two tools may run at the same time. Client setup steps run one at a time across both tools, because both write the same client files.
- `installer/internal/tui/`: the screen as a Bubble Tea model over `Plan` and `Event`. It never runs commands itself.
- `installer/internal/plain/`: line output over the same events.
- `Env` carries the home directory, `PATH`, the system and the command runner, so tests never touch the real home. `--scripts <dir>` reads the tool scripts from a directory in place of the network, for tests and offline use.
- Tool scripts come from the `main` branch of each repository, the same addresses as in `src/i18n.ts`. Setup is skipped with `HYPERCOMPACT_SKIP_SETUP=1`, `-SkipSetup` and `HYPERCOOP_SKIP_SETUP=1`. Client setup is `hypercomp install <client> --scope user`, and `hypercoop setup --global --target <client>` followed by `hypercoop init --global --target <client>`. Antigravity has no global `init`, so its result names the command to run in each project: `hypercoop init --target agy`.
- After setup, a verify step runs `hypercomp --version`, `hypercoop --version`, `hypercomp status --scope user --json` (`installed` for the matching `agent`) and, from an empty temporary directory, `hypercoop doctor --target <client>`. For doctor, ignore the exit code, which is always 1 outside a project, and look for `MCP: registered` on the `<client>:` line. It never reads client settings directly.
- Detection never blocks the first frame: `hypercomp status` runs each client's `--version`, which can take seconds, so it runs in the background with a time limit.
- `hypercoop setup` registers the bare command `hypercoop`, so a directory missing from `PATH` breaks the clients; the result shows that warning first.
- `public/install.sh` and `public/install.ps1` are the entry points served by the site. `.github/workflows/installer.yml` tests on Linux and Windows and publishes on `v*` tags; the site deployment does not depend on it.
