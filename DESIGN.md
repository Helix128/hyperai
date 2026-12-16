---
name: HyperAI
colors:
  void: "#050608"
  ground: "#0a0c10"
  slab: "rgba(11, 13, 19, 0.92)"
  slabDeep: "rgba(7, 9, 14, 0.96)"
  raised: "#161a24"
  raisedHover: "#1e2331"
  mintActive: "rgba(10, 22, 22, 0.96)"
  line: "rgba(255, 255, 255, 0.085)"
  lineStrong: "rgba(255, 255, 255, 0.2)"
  ink: "#f3f6fb"
  silver: "#c5cfdf"
  secondary: "#a8b3c4"
  muted: "#8692a6"
  mint: "#1ee5a8"
  violet: "#9074ff"
  violetBright: "#b8a5ff"
  vermilion: "#ff5349"
  vermilionBright: "#ff857d"
typography:
  display: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif"
  sans: "'Figtree', system-ui, -apple-system, sans-serif"
  mono: "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
---
# HyperAI

100% dark-mode architectural landing page blending **Linear × Swiss** structural discipline with **Editorial Fusion** matte obsidian slabs (`#050608` void → `#0a0c10` ground → `rgba(11, 13, 19, 0.92)` slabs → `#161a24` raised controls) over a fixed WebGL2 domain-warped dark silk backdrop. Chromatic polarity assigns **Mint (`#1ee5a8`)** to Hypercompact, **Violet (`#9074ff`)** to Hypercoop, and **Vermilion (`#ff5349`)** to QA failure states via crisp `2px` solid top role rules and sharp `3px` architectural corners.

## Typography & Mark

- **Self-hosted local typefaces** (zero external network fetches, served from `/hyperai/fonts/`):
  - **Display**: `Bricolage Grotesque` (`600`, `700`, `-0.03em` tracking; `Bold` preloaded with `crossorigin`).
  - **Body / UI**: `Figtree` (`400`, `500`, `600`; `Regular` preloaded with `crossorigin`).
  - **Code / Metrics**: `IBM Plex Mono` (`400`, `500`, `font-variant-numeric: tabular-nums` on every byte count, metric, and line number).
  - `barlow-condensed-700.woff2` and `OFL.txt` remain preserved in `public/fonts/`.
  - **Format**: every face ships as Latin + Latin-1 subset `woff2` (U+0020-007E, U+00A0-00FF, typographic punctuation, arrows U+2190-2193, U+2212), no TTF, `font-display: swap`; preloads use `type="font/woff2"` with `crossorigin`. Regenerate with `pyftsubset --flavor=woff2` from the original TTFs when adding glyphs outside that range.
- **Performance budget** (enforced by `scripts/check.mjs`): EN landing transfer went 289.6 KB / 12 requests to 107.2 KB / 12 requests (fonts 267 KB to 84.5 KB). Ceilings, about 10% over measured (T033, after the humanize pass): landing HTML+CSS+JS gzip <= 23,700 B (measured 21.2 KB EN / 21.5 KB ES, 4 requests of own text); all `fonts/*.woff2` <= 116,000 B (measured 105.8 KB); zero `.ttf` in `dist`; font preloads must be woff2 + crossorigin. The Silk WebGL backdrop is not deferred: LCP is text and measured 0.5-0.9 s with and without 4-6x CPU throttle. It is off at `<=820px` and under reduced motion (the canvas is `display: none` and the script skips rendering). `check.mjs` also fails the build if any page shows an em dash (U+2014) in visible text outside `code` and `pre`.
- **Editorial Discipline**: Zero kickers or eyebrows above headings, zero gradient text, inline right-edge `[01]` / `[02]` / `[03]` section indices, and 12-column Swiss guide lines (`rgba(255,255,255,0.028)`) with `+` registration marks at band seams.
- **Brand Mark**: `Mark.astro` and `public/favicon.svg` share identical `36×36` slanted-H geometry uniting `--mint` (`#1ee5a8`) and `--violet` (`#9074ff`).
- **Browser Surfaces**: Custom `::selection`, thin styled scrollbars, `2px` `--mint` `:focus-visible` ring, native `popover` GitHub switcher (`#repos`), and `@view-transition { navigation: auto; }` for EN ↔ ES transitions.

## Section Cadence

1. **Header (`.site-header`)**: Minimal sticky architectural rail (`62px` desktop / `58px` mobile) with `HyperAI` mark, 4 DOM-ordered anchors (`Install`, `Hypercompact`, `Hypercoop`, `Together`), `EN / ES` switcher, `GitHub` native `popover`, and visible `Pause motion` / `Resume motion` toggle (without `aria-pressed` per WCAG 2.2.2).
2. **Band 1 · Hero + Instant Install (`#hero`, `#install`)**: 12-column asymmetric `7 / 5` spread pairing monumental `Bricolage Grotesque` headline, concise 2-sentence factual lede, and single jump link with the **Matte Dual-Install Console** featuring both verbatim `curl` installers (`<wbr>` slash wrapping, 1-click copy with live `<output>`).
3. **Band 2 · Hypercompact (`#compact`, `[01]`)**: 12-column asymmetric `5 / 7` spread pairing plain factual copy and the single authoritative local benchmark ledger (`−74.98%`, `221,953 B → 55,534 B`, `25.02%` retention bar, `27 / 27`, `4`, `5 / 0`, honest scope) with the unified optical compressor funnel (High-DPI 60fps Canvas2D) fused directly above the live native `<details>` agent terminal (`hypercomp show 0123456789ab --lines 2:249`).
4. **Band 3 · Hypercoop (`#coop`, `[02]`)**: Full-width architectural scatter-gather chamber connecting `Prompt` → parallel `T001` & `T002` worktrees → `T003 Middleware` → `Merge Gate` → `main`, with flat SVG Bézier beams, traveling packets, real staging (`opacity: 0.32` on inactive nodes), and 3 clickable CLI phase tabs (`validate`, `dispatch`, `ready`).
5. **Band 4 · Together (`#together`, `[03]`) & Footer**: 12-column `5 / 7` ledger pairing `Standalone by default. Stronger together.` with the vermilion-topped `AC-002` review packet (copyable `hypercomp show 4f1c09a2be77 --lines 88:96`, line 92 excerpt, `QA · Fail: expected 429, got 200`), followed by the GPL-3.0 architectural footer.

## Motion & Accessibility

- **Static-First Safety**: All content renders at `opacity: 1; transform: none` without JavaScript or under `prefers-reduced-motion: reduce`; native `<details>` recall works without JS.
- **Single-Clock Motion Control**: One master `requestAnimationFrame` clock drives the WebGL2 silk shader (with Canvas2D fallback), Canvas2D optical compressor funnel, and SVG DAG packets; clicking `Pause motion` or enabling `prefers-reduced-motion: reduce` halts all ambient and autonomous motion cleanly while keeping manual controls responsive.

## Docs

- **Shell (`Docs.astro`, `docs.css`)**: Same header and tokens as the landing, on a quiet `void → ground` reading surface. Three columns at desktop (`15rem` product sidebar / `74ch` prose / `13rem` page outline), two under `1100px`, one under `820px` where the sidebar becomes a `Menu` disclosure (static and open without JS).
- **Accent by product**: Mint for Hypercompact pages, `violet-bright` for Hypercoop pages and the docs home cards. Accent drives links, current-page rail (`1px` left rule on a `*-dim` wash), focus ring, and blockquote rule. Sidebar links, inline code, and the copy button use the sharp `3px` slab radius.
- **Code blocks**: Shiki `github-dark` tokens over the `slab-deep` surface with a `3px` corner and specular edge; scrolls inside the box, focusable `<pre>` with accent ring. Comment grey is lifted to `--ink-muted` (`6.2:1`, the Shiki default is `4.1:1`). Every other token measures `7.5:1` or better.
- **Copy buttons**: One `.code-copy` per block, injected by `docs.ts` only when JS runs; label flips to a confirmation, nothing else moves.
- **EN / ES**: Every page has a twin at `/es/docs/...`, `<html lang>` set per language, reciprocal `hreflang`, and the `EN / ES` switch lands on the same page. `scripts/check.mjs` enforces twins, one `<h1>`, and resolving links and anchors.
- **Shared system with the landing (T021)**: Docs use the same tokens, `3px` radius, type scale (display headings on `Bricolage Grotesque`, `1rem/1.7` prose, `0.8125rem` mono for code and buttons) and header, including the 320px fit (`max-width: 360px` block in `global.css`). On narrow screens the header keeps the `Docs` link and the `Menu` disclosure. Copy buttons match the landing: `28px` (`32px` on coarse pointers), `--ink-muted` border for 3:1 non-text contrast, `:active` press, accent success state (mint on Compact pages, violet on Coop pages, vermilion only for a failed copy), and the whole code block tints toward the accent for the confirmation. Sidebar, outline, pager and card links have hover, `:active` and focus-visible states; borders that lift on hover do so only on `(hover: hover)`; tap targets grow on `(pointer: coarse)`. Prose links keep a `1px` accent underline that thickens on hover. All state transitions run only under `prefers-reduced-motion: no-preference`; docs load `motion.css` for the shared `:active` press.
- **Flowcharts (`.flow`)**: Build-time SVG on the `ground` surface with `3px` slab border; node strokes use `--ink-muted` (3:1), edges and arrowheads `--ink-muted`, decisions take the page accent. No gradients, no animation.
- **Docs weight budget**: `scripts/check.mjs` fails if any docs page exceeds `14,700` bytes of HTML+CSS+JS gzip (heaviest page measured 13.5 KB, ceiling ~10% above).

## Humanize pass (T025-T033)

Removed the marks that read as machine-made. Current rules:

- **Headline ink**: hero and section headlines are flat `--ink`, no gradient or tinted text.
- **No terminal dots**: the install console and agent terminal have a plain text title, no traffic-light dots. The only dot left is the state mark on the Pause motion button.
- **Rules**: neutral `1px` `--line` rules between bands and rows; the `2px` role-colored top rule stays only on the install console and the QA packet.
- **Label floor**: primary labels, the console bar and badges are `0.8rem` or more. Known exceptions, secondary text still smaller (24 `font-size` declarations): `global.css` header and footer meta (`0.75rem`, `0.78rem`) and the mobile `.motion-btn` (`0.7rem`, `0.65rem` at the narrowest); `Landing.astro` (`0.75rem`); `Details.astro` terminal, ledger and DAG node text (`0.7rem` to `0.78rem`, DAG `.node-state` `0.64rem`); docs `.flow-lbl` SVG label (`12px`). The true minimum is `0.64rem`. Raising these is open work.
- **No glows, no blur**: no `backdrop-filter`, no `filter: blur`, no glow shadows. The only shadow token is `--specular`, a `1px` inset edge.
- **No counters or cards**: animated counters and card grids are gone. The docs home lists products as ruled rows, not cards.
- **Compact mobile DAG**: the Hypercoop pipeline uses a compact layout on narrow screens.
- **Header strip at `<=820px`**: row one holds the mark and controls, row two is a horizontally scrolling section strip (`--header-height-mobile: 87px` on the landing).
- **Shader off on mobile**: at `<=820px` or reduced motion the silk canvas is hidden and not rendered; the rAF clock keeps running only for the funnel and DAG.
- **Dead tokens removed**: `--vermilion-line` and `--ease-exit` had no users.
