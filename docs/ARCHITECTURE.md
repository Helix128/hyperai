## Stack

Astro (static output), pnpm, Node 22+. No UI framework, no CSS framework. Native details disclosure and client-side clipboard feedback.

## Directory Structure

- `package.json`, `pnpm-lock.yaml`, `.gitignore`.
- `astro.config.mjs`: `site: 'https://helix128.github.io'`, `base: '/hyperai'`.
- `src/i18n.ts`: EN and ES copy dictionaries (single source of strings).
- `src/layouts/Base.astro`: `<html lang>`, head, hreflang, font preload.
- `src/components/Home.astro`: the home page, takes `lang` (see Site Redesign).
- `src/styles/global.css`: tokens and layout.
- `src/pages/index.astro`, `src/pages/es/index.astro`: thin wrappers.
- `public/fonts/`: Unbounded, Hanken Grotesk and Spline Sans Mono as woff2 with one OFL file each; `public/favicon.svg`. Brand marks (HC monogram, Hypercoop octagon branch) are inline SVG in components; the only rasters are still pictures of the scenes in `public/home/`.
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

The home page is built from look D (see Site Redesign).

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

## Site Redesign

The home page moves look D from `.hypercoop/local/prototypes/site-look/d/` into the site. The prototype is Git-ignored: it is a source to copy from, never imported.

- `src/styles/tokens.css`: colors, type sizes, spacing, radii and the page's left edge. `src/styles/global.css`: base elements, header, footer, buttons and disclosure, used by home and docs. `src/styles/motion.css`: shared state transitions. `src/styles/home.css`: only the home page, with the command box. `src/styles/docs.css`: only the docs shell and prose.
- `src/layouts/Base.astro`: head, fonts, language links and the skip link for home and docs. `src/components/Header.astro` and `src/components/Footer.astro` serve both; the header takes the language, the current section and the address of the same page in the other language.
- `src/components/Home.astro`: the home page from `lang`, composed of `Hero.astro`, `Fold.astro` and `Streams.astro` in `src/components/home/`. It replaces `Landing.astro` and `Details.astro`.
- `src/scripts/home/`: `motion.ts` (springs and eases, pause state, which scene may draw, visibility and resolution), `water.ts`, `fold.ts` and `streams.ts` (one scene each: `init`, `resize`, `draw`, with context loss handled), and `page.ts` (starts the scenes, copy buttons, command choice). Scenes read their text and sizes from the static HTML, so markup stays the single source of words. Plain TypeScript and WebGL2, no dependency.
- `src/i18n.ts`: all home texts in both languages and the four install commands. The 251 example lines are generated once from a small function and rendered into the static HTML.
- A scene that cannot start leaves the static page as it is: a finished picture (`webp` or inline SVG) with the texts beside it.
- Docs load no scene script.
- `Base.astro` has a `head` slot and accepts attributes for `html` and `body`. `Header.astro` has a `controls` slot: the home page puts the pause button there, the docs their menu button. The home page always has the anchors `#install`, `#compact` and `#coop`, because docs link to them and `pnpm check` tests that.
- `home.css` holds the page layout; styles of one scene live in its component. `page.ts` and `motion.ts` are fixed by T042, and scene tasks change only their own script, component, still pictures and `scripts/scene-checks/<name>.mjs`, which `scripts/browser-check.mjs` runs on a build of the real scenes. Labels that change come from `data-` attributes in the HTML.
- `scripts/browser-check.mjs` drives an installed Chrome over its debugging port with Node's own WebSocket, so it adds no dependency. It runs by hand, not in `pnpm check`. Scenes expose a function that draws a given moment only when built with a test flag; it does not ship.
- The word scan rejects `seed:` in built scripts, so no object key may be named `seed`.
