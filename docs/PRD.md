## Objective

Ship a static HyperAI landing page (Hypercompact + Hypercoop) for GitHub Pages at `https://helix128.github.io/hyperai/`, in English and Spanish, whose primary action is copying an install command. Product truth: `PRODUCT.md`. Visual direction: `.impeccable/surfaces/src-pages-index-astro.md`.

## Scope

- Astro static site with EN (`/hyperai/`) and ES (`/hyperai/es/`) pages and a language switch.
- Microfiche Archive visual world: neutral dark ground, mint and violet tool accents.
- A redesigned HyperAI mark and an orchestrated motion layer.
- Install slips with copy buttons, illustrative examples, the README benchmark with method.
- GitHub Actions workflow for Pages deployment (file only).

## Out of Scope

- Creating the GitHub repository, pushing, or enabling Pages.
- Analytics, forms, pricing, pilot contact.

## User Stories

- As a developer using coding agents, I understand what both tools do within one viewport and copy an install command.
- As a Spanish-speaking developer, I read the same page in Spanish.

## Edge Cases

- Clipboard API unavailable: the command stays selectable text.
- JavaScript disabled: all content and both commands remain readable; the unfold demo shows the folded state with the call number.
- Reduced motion: no lens animation.
- 320px wide viewports: no horizontal scroll.

## Acceptance Criteria

- AC-001: `pnpm build` produces `dist/index.html` (`lang="en"`) and `dist/es/index.html` (`lang="es"`) with reciprocal `hreflang` alternates and a visible EN/ES switch.
- AC-002: In `dist/`, root-relative internal URLs start with `/hyperai/`, absolute same-site URLs start with `https://helix128.github.io/hyperai/`; external links (GitHub) are exempt.
- AC-003: Both pages show both install commands verbatim as in `PRODUCT.md`, each with a copy button that falls back to selectable text. With JS disabled, both commands and the folded C3 frame with its call number render in the static HTML.
- AC-004: The benchmark shows 221,953 → 55,534 bytes (74.98% smaller), 27 fixtures, all recovered exactly, with its scope (bytes only, no model calls); examples are labeled illustrative; no other performance, savings, usage, or customer numbers (numbers inside illustrative examples and platform notes are allowed).
- AC-005: At 1280×800 the first viewport contains the header strip (wordmark, EN/ES switch, GitHub links), headline, install slip, and the fiche grid with the lens frame; activating the call number with mouse or Enter unfolds the omitted lines and activating again refolds. Verified in a headless browser.
- AC-006: WCAG 2.2 AA basics: text contrast ≥ 4.5:1, visible focus, `prefers-reduced-motion` honored, no horizontal scroll at 320px. Verified in a headless browser at 320px and 1280px with emulated reduced motion and keyboard Tab.
- AC-007: Barlow Condensed is self-hosted with its OFL license; no third-party requests at runtime.
- AC-008: `.github/workflows/pages.yml` builds with pnpm and deploys via `actions/deploy-pages`.
- AC-009: No direction-contract text appears in `dist/`.
- AC-011: A distinct HyperAI mark (inline SVG, also the favicon) that reads at 16px and at header size, built from the fiche world and tying the mint and violet tools together.
- AC-012: An orchestrated motion layer in the fiche world (load sequence, scroll-driven reveals, signature lens and recall motion, hover states) using CSS/SVG/WAAPI only. Content is visible without motion and the page never scrolls horizontally in any animation state. Spatial motion uses transform, opacity, filter, or clip-path; SVG line drawing uses stroke-dashoffset; state feedback may transition color, background, fill, or stroke; no layout properties animate. Under `prefers-reduced-motion: reduce` nothing moves (no transform, clip, blur, scroll-linked, or stroke-draw animation); only color or opacity state feedback of 250ms or less remains.
- AC-013: Finish-review ceiling closed. The hero fiche sits on a distinct reader-glass film field (film fill, backlight falloff, lit hairline edge; no shadow). Every illustrative panel below the fold carries a frame address in its caption, and the Together and close sections carry a fiche address on their headings. At 560px and narrower the hero shows a cropped window of the fiche (columns A–G, rows 1–5, around C3) at legible scale, and the Hypercoop task graph fits the viewport with no sideways scroll inside it, with MAIN visible. `.slip-plat` text meets 4.5:1 with margin (≥ 5:1) on both slips. Verified in a headless browser at 320, 390, 768 and 1280px for en and es.
- AC-014: `scripts/check.mjs` rejects violations regardless of attribute quoting, flags any third-party `src`, `href` on `link`, or `srcset` URL, checks all six contract markers (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM, FINISH) plus `seed:`, and runs a built-in self-test on bad samples before scanning `dist/`, so `pnpm check` fails if the detector itself stops catching them.
- AC-010: `DESIGN.md` and `.impeccable/design.json` document the built world (tokens, type, components); brand marks are inline SVG, so no shipping rasters need provenance.
