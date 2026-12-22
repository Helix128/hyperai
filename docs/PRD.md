## Objective

Ship a static HyperAI landing page (Hypercompact + Hypercoop) for GitHub Pages at `https://helix128.github.io/hyperai/`, in English and Spanish, whose primary action is copying an install command. Product truth: `PRODUCT.md`. Visual direction: `.impeccable/surfaces/src-pages-index-astro.md`.

## Scope

- Astro static site with EN (`/hyperai/`) and ES (`/hyperai/es/`) pages and a language switch.
- Dark-only interface with violet generative line art.
- A redesigned HyperAI mark and an orchestrated motion layer.
- Install controls with copy buttons, illustrative examples, the README benchmark with method.
- GitHub Actions workflow for Pages deployment (file only).
- One terminal installer for both tools (AC-025 to AC-029).
- The full documentation of both tools (AC-030, AC-031).

## Out of Scope

- Creating the GitHub repository, pushing, or enabling Pages.
- Updating, repairing or uninstalling the tools from the HyperAI installer.
- Analytics, forms, pricing, pilot contact.

## User Stories

- As a developer using coding agents, I understand what both tools do within one viewport and copy an install command.
- As a Spanish-speaking developer, I read the same page in Spanish.

## Edge Cases

- Clipboard API unavailable: the command stays selectable text.
- JavaScript disabled: all content and both commands remain readable; the unfold demo shows the folded state with the call number.
- Reduced motion: no movement.
- 320px wide viewports: no horizontal scroll.

- Installer without network, with a broken download, or on a system without a build: clear message, nothing half installed.
- Installer in a small or colorless terminal: every step stays usable.

## Acceptance Criteria

- AC-001: `pnpm build` produces `dist/index.html` (`lang="en"`) and `dist/es/index.html` (`lang="es"`) with reciprocal `hreflang` alternates and a visible EN/ES switch.
- AC-002: In `dist/`, root-relative internal URLs start with `/hyperai/`, absolute same-site URLs start with `https://helix128.github.io/hyperai/`; external links (GitHub) are exempt.
- AC-003: Both pages show both install commands verbatim as in `PRODUCT.md`, each with a copy button that falls back to selectable text. With JS disabled, both commands and the folded example with its recovery command render in the static HTML.
- AC-004: The benchmark shows 221,953 → 55,534 bytes (74.98% smaller), 27 fixtures, all recovered exactly, with its scope (bytes only, no model calls); examples are labeled illustrative; no other performance, savings, usage, or customer numbers (numbers inside illustrative examples and platform notes are allowed).
- AC-005: At 1280×800 show navigation, headline, animated artwork and both tool entry points. Install commands are reachable directly. Keyboard and mouse can expand and collapse the omitted example lines.
- AC-006: WCAG 2.2 AA basics: text contrast ≥ 4.5:1, visible focus, `prefers-reduced-motion` honored, no horizontal scroll at 320px. Verified in a headless browser at 320px and 1280px with emulated reduced motion and keyboard Tab.
- AC-007: Barlow Condensed is self-hosted with its OFL license; no third-party requests at runtime.
- AC-008: `.github/workflows/pages.yml` builds with pnpm and deploys via `actions/deploy-pages`.
- AC-009: No direction-contract text appears in `dist/`.
- AC-011: Matching geometric HyperAI mark and favicon.
- AC-012: Original animated violet line sculpture, no fiche or lens, static fallback and reduced motion.
- AC-013: Dark surfaces throughout both languages including examples, graph and install. Responsive at 320, 390, 768 and 1280px.
- AC-014: `scripts/check.mjs` rejects violations regardless of attribute quoting, flags any third-party `src`, `href` on `link`, or `srcset` URL, checks all six contract markers (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM, FINISH) plus `seed:`, and runs a built-in self-test on bad samples before scanning `dist/`, so `pnpm check` fails if the detector itself stops catching them.
- AC-010: `DESIGN.md` and `.impeccable/design.json` document the built world (tokens, type, components); brand marks are inline SVG, so no shipping rasters need provenance.

- AC-015: A Spanish standalone dark brand manual in HTML and PDF explains the existing H, color, typography, composition and examples. Supply reusable SVGs, licensed local fonts, Three.js and GLSL prerenders in a downloadable archive. No runtime WebGL or deployment change.

- AC-016: Technical documentation lives in the same site under `/hyperai/docs/` (EN) and `/hyperai/es/docs/` (ES), with a docs home, a left sidebar grouped by product, per-page on-this-page outline, previous/next links, and an EN/ES switch that lands on the equivalent page. Header of the landing links to the docs.
- AC-017: Hypercompact docs cover overview, install, daily usage and recovery (`hypercomp show`), client guides (Claude Code, Codex CLI, OpenCode, Antigravity), CLI/hook/relay reference, architecture and benchmarks. Hypercoop docs cover overview, install and setup, workflows, shared sessions, CLI and MCP reference, and architecture. Every command, flag and path is verified against the source repositories in `../hypercompact` and `../hypercoop`; benchmark numbers match AC-004 exactly.
- AC-018: Docs honor the brand manual (`DESIGN.md`): same tokens, self-hosted fonts, mint for Hypercompact pages, violet for Hypercoop pages, vermilion only for failure states, 3px corners, no eyebrows, no gradient text. Dark only, WCAG 2.2 AA, no horizontal scroll at 320px, code blocks scroll inside their box and have a copy button that falls back to selectable text.
- AC-019: Every docs page exists in EN and ES with identical slugs, reciprocal `hreflang`, correct `<html lang>`, and Spanish prose that is natural, not machine-literal; commands, flags and paths stay verbatim.
- AC-020: `pnpm check` also fails on a docs page missing in either language, a broken internal docs link, or a docs page without exactly one `<h1>`; the existing AC-002, AC-007 and AC-009 scans cover docs output.
- AC-021: Mermaid-style `flowchart` fenced blocks in docs render at build time as inline SVG flowcharts (boxes, decision diamonds, arrowheads, edge labels), in brand tokens, with an accessible name and text fallback; never as a code block. Same result in EN and ES, no client JS, no new runtime dependency, no horizontal page scroll at 320px (the chart scrolls or reflows inside its box).
- AC-022: A written Impeccable critique of the landing (EN and ES) is recorded with prioritized findings, and layout, delight, polish and optimize passes address them without breaking AC-001..AC-014: spacing rhythm and hierarchy improve, motion stays purposeful and honors `prefers-reduced-motion`, and the built landing stays within a stated byte and request budget checked by `pnpm check`.
- AC-023: After the landing passes, the docs inherit the same refinements: updated tokens, spacing rhythm, type scale, motion and hover/focus states, and the byte budget; docs keep their own layout (sidebar, outline, pager) and AC-018 rules, and `DESIGN.md` documents the shared system.

- AC-024: An Impeccable critique and audit (landing, product details, docs shell, EN and ES) and a copy audit against AI-writing tells are recorded as artifacts. Layout, distill, typeset, adapt, polish and optimize passes remove the AI-made look the audits find (template-card grids, uniform rhythm, generic gradients and glows, decorative icons, symmetric hero layouts, filler labels) without breaking AC-001..AC-023. Visible copy in EN and ES is rewritten to read human: Spanish through the human-voice, humanizer and noslop skills, English through humanizer and noslop. Commands, flags, paths and benchmark numbers stay verbatim. `pnpm build && pnpm check` passes within the existing byte and request budget.

### Installer (AC-025 to AC-029)

- AC-025: `hyperai` is one small program that installs Hypercompact, Hypercoop or both from an animated terminal screen. The steps are: choose tools (both preselected, with the installed version when there is one), choose clients (Claude Code, Codex CLI, OpenCode, Antigravity; the detected ones are preselected), review what will be written and where, progress, and result. Arrow keys or `j`/`k` move, space toggles, enter continues, escape goes back, and `q` or Ctrl+C quits. Nothing is downloaded or written before the review is accepted. The result shows every tool and client with its state, what to do next (restart the clients, add the directory to `PATH` when it is missing) and each tool's own update command. A failed step shows the last lines of its output and the command to run by hand, can be retried, and does not stop independent steps. Check: tests of the screen model for every transition, and a run in a pseudo-terminal at 80x24 and 120x40.
- AC-026: Without a terminal, with `TERM=dumb`, or with `--yes`, the installer prints plain lines and never waits for input. `--tools compact,coop` and `--clients claude,codex,opencode,agy` choose what to install; `--dry-run` prints the plan and changes nothing; plain mode without `--yes` prints the plan and exits 2, and `--dry-run` exits 0. By default it selects both tools and the detected clients. Exit codes: 0 all done, 1 a step failed, 2 wrong use, 130 interrupted. Check: tests of the built program.
- AC-027: The installer adds no second way to install the tools. It runs each tool's published install script with its own setup skipped, so download, checksum and signature checks stay in one place, and then runs that tool's own setup command for each chosen client. A tool that is already installed is not downloaded again; only its client setup runs, and the result names its update command. It never passes a force option, edits client settings itself or removes anything. `hypercoop init` exits 1 when files differ: the step fails and the result shows the same command with `--force`. `hypercoop setup` exits 0 and prints `(existing value preserved)`: the step is done, with that note and the `--force` command. Hypercompact has no force option, so its message is shown as is. Quitting during a step stops the child process. Check: tests with stand-in scripts and an isolated home directory, plus one real run in an isolated home on Linux.
- AC-028: `curl -fsSL https://helix128.github.io/hyperai/install.sh | sh` and `irm https://helix128.github.io/hyperai/install.ps1 | iex` download the `hyperai` build for Linux or Windows, x64 or ARM64, from the latest release of this repository, check its SHA-256, run it attached to the terminal, pass arguments through, return its exit code and delete it afterwards. Unsupported systems, a failed download and a checksum mismatch end with a clear message and run nothing. A workflow tests the installer on Linux and Windows when it changes and publishes the four builds with `checksums.txt` when a `v*` tag is pushed. The assets are plain binaries: `hyperai_linux_amd64`, `hyperai_linux_arm64`, `hyperai_windows_amd64.exe`, `hyperai_windows_arm64.exe`. `HYPERAI_BASE_URL` replaces the release address in tests, only for loopback addresses. On Windows ARM64, Hypercoop is shown as unavailable and cannot be selected. Check: tests of `install.sh` against a local stand-in release; `install.ps1` is checked by the Windows job.
- AC-029: The installer feels light. The first frame appears within 150 ms of starting, a stripped build is at most 8 MB, animation redraws at most 30 times per second, nothing redraws while the screen is still, and average use during the progress animation stays under 5 percent of one core. The opening animation lasts at most 1.2 seconds and any key skips it. `HYPERAI_NO_MOTION=1` and `NO_COLOR` are honored, colors fall back to 256 and 16 colors, and state is never shown by color alone. Check: a script that measures start time, size and CPU in a pseudo-terminal.

### Documentation (AC-030 and AC-031)

- AC-030: The documentation follows `docs/WRITING.md`. Both tools have the groups Start, Guides, Reference, Background and Help in that order, with the pages listed in `docs/ARCHITECTURE.md`, in English and Spanish with the same slugs. Each page opens with what the reader can do with it, terms are the ones in the guide, and no fact has two homes on the site. `pnpm check` fails when a page is missing, a group label or its order differs between tools or languages, or a page uses, outside code, one of: harness, DAG, shared session, tool result (Spanish: arnés, DAG, sesión compartida). Check: `pnpm check` with a self-test on bad samples, and a copy review in both languages.
- AC-031: Every command, flag, path, default, message and number in the documentation matches the latest release of each tool: Hypercompact v1.1.0 and Hypercoop v2.0.0. User guides that exist only in a repository are on the site before their repository copy is removed, with no user-facing instruction lost. Removed features, such as Hypercoop's A/B evaluation, are not mentioned. Check: a review that runs the commands' help and opens the source for each claim it samples, and a list that maps every section of the old guides to its new page or gives the reason it was dropped.
