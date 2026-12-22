---
name: HyperAI
colors:
  ground: "#050608"
  surface: "#0a0c11"
  surfaceDeep: "#07090d"
  surfaceRaised: "#161b24"
  line: "#1f232c"
  line2: "#3a4150"
  ink: "#eef1f6"
  inkSoft: "#cbd1dc"
  muted: "#a3abba"
  cyan: "#6cc4ff"
  mint: "#1ee5a8"
  lilac: "#c4a7ff"
  violet: "#9074ff"
  coral: "#ff8a75"
  focus: "#ffd66b"
typography:
  display: "'Unbounded', 'Unbounded Fallback', 'Hanken Grotesk', system-ui, sans-serif"
  sans: "'Hanken Grotesk', 'Hanken Fallback', system-ui, -apple-system, sans-serif"
  mono: "'Spline Sans Mono', 'Spline Fallback', ui-monospace, 'SFMono-Regular', Menlo, monospace"
---
# HyperAI

Ink under water, dark only. The home page is a lit body of water, a sheet of output that folds, and streams of ink that split and join. The docs use the same tokens, header, footer and left edge on a quiet dark surface with no canvas.

## Color

`src/styles/tokens.css` is the one token file.

- **Hypercompact** leads with mint and takes cyan second. **Hypercoop** takes lilac, then violet. **Coral** means failure only. **Focus** is yellow.
- Docs: `--accent` and `--accent-2` follow `data-product`. The docs home, and controls shared by both tools outside the docs, lead with mint.
- Home page: HTML accents for Hypercompact are mint (the `hypercomp show` command in the steps, the omission notice over the water, the installer checkboxes, hover of copy and system controls). The word PASSED, the water and the folding sheet stay cool blue, and the still HTML sheet uses the same blues as the drawn one.
- Code (Shiki `github-dark`): comments use `--muted` and keywords the accent. Outside Hypercoop pages its purple becomes mint, its strings pale mint and its blue constants cyan.

## Type

Three self-hosted variable woff2 families in `public/fonts`, each with its OFL text: Unbounded (h1, h2), Hanken Grotesk (body, h3, controls), Spline Sans Mono (commands, output, code). `font-display: swap`. `global.css` declares fallback faces on local fonts with `size-adjust` and metric overrides, so a late font does not move the page.

Scale: h1 `clamp(2.125rem, 3.9vw, 3.625rem)`, h2 `clamp(1.875rem, 3.2vw, 2.75rem)`, h3 `1.1875rem`, body `1.0625rem`, small `0.9375rem`, caption `0.8125rem`. The docs column has its own smaller h1 and h2 (`docs.css`). No labels above headings except the product name over each home section; no gradient text.

Spacing: 4, 8, 12, 16, 24, 32 and 48 px steps, sections `clamp(5rem, 10vw, 8rem)`. Radii 2, 6 and 8 px. One left edge per width, `--edge` within a `80rem` page.

## Header, footer, controls

- Sticky header on `--ground`: mark, Hypercompact, Hypercoop, Docs, a GitHub popover, the EN/ES switch and one page control (pause on the home page, Menu in narrow docs). Below 40rem only Docs, the switch and the control remain.
- When stuck it would cover more than a fifth of the window (large text, short window), it scrolls with the page and `--header-height` is 0.
- Buttons `.btn`, `.header-btn`, command box `.cmd` with a copy button. Footer links are at least 24 px tall, 44 px on coarse pointers.
- Mark: a slanted H, mint stem and bar, violet stem. `Mark.astro` and `public/favicon.svg` match.

## Home

First view: headline, lede, one install command with a Linux/Windows switch, the installer picture and the four lines the agent reads. Then the three sections below and Install (side index, commands, platforms table).

Scenes are WebGL2 modules in `src/scripts/home`, driven by `motion.ts`. Each has a finished still state in HTML, used without JavaScript, with reduced motion, without WebGL2 and after a lost context. Only the most visible one animates. The pause button freezes them and the choice is kept.

| Scene | What it shows | Colors | Still state |
| --- | --- | --- | --- |
| Water (`water.ts`) | A drop opens the page; the 251 lines loosen into ink and four remain. A tap or the button brings them back. Once per tab session and on reload. | Deep blue water, white and pale blue light | `home/water.webp` behind the text |
| Fold (`fold.ts`) | One sheet of 251 lines folds to four, then spreads into four packs, then opens. Scroll drives it; mouse, pen, tap and the button can take over. | Navy paper, cyan PASSED, mint pack ranges, coral failure | HTML sheet with four packs |
| Streams (`streams.ts`) | One request splits into two tasks, each is reviewed, they join, and the third leaves for `main`. | Lilac and violet ink | `home/streams-wide.webp`, `home/streams-narrow.webp` |

The installer picture is HTML. It plays once, can be replayed, and pausing during its first play ends it complete.

## Still pictures

The only raster files. Each was captured from the real scene running in a headless Chrome and saved as WebP; no capture script is kept, so a changed scene needs a new capture.

- `water.webp` (1440x900): the resting water, without text.
- `streams-wide.webp` (404x464) and `streams-narrow.webp` (175x320): the ink at its two graph shapes. Labels and gates are HTML over them.

## Docs

Three columns (product sidebar, article, outline). The outline folds into a disclosure below 68.75rem and the sidebar into the Menu button below 51.25rem. Current page: accent text on a raised wash. Code blocks and flowcharts scroll inside their box with an edge glow; copy buttons are added by `docs.ts`. Flowcharts are inline SVG built by `scripts/remark-flowchart.mjs`, with a screen-reader list of connections in words.

## Limits

`scripts/check.mjs` holds the gzip budgets for home and docs pages, fonts and images, and rejects third-party requests and em dashes in visible text.
