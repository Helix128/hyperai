---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/pages/es/index.astro"]
---

# Surface: HyperAI landing page (EN `/hyperai/`, ES `/hyperai/es/`)

Mode: Persuade. Audience: developers who already run coding agents. Action: copy an install command (Hypercompact, Hypercoop, or both). Proof: the README benchmark (74.98% smaller across 27 fixtures, all recovered exactly; bytes only, no model calls) and the two illustrative examples, labeled illustrative. Constraints: neutral dark ground, tool colors as accents only (user pin); no invented claims; EN/ES.

## Direction contract

THESIS: Nothing your agent runs is thrown away; it is filed. HyperAI is shown as one microfiche: compact frames on a strict coordinate grid, any frame recalled by its address. Refuses the category default of a centered headline over a terminal window and a row of feature cards.

OWN-WORLD: Backlit graphite reader glass (#121315 ground, #1b1d20 fiche film), warm paper-white ink, frame borders as hairlines. Each fiche card carries an eye-readable colored header strip: mint for Hypercompact, violet for Hypercoop, neutral for HyperAI. Grid coordinates (A–N columns, 1–7 rows) label edges. Barlow Condensed 700 for strips, call numbers, and headlines; system mono for log text; system UI for prose. Amber only on the one failing test line.

STORY: Visitor sees output being filed, not cut. Understands Hypercompact folds and recovers exact lines, Hypercoop files work as addressed tasks reviewed before merge, either alone. Copies an install slip.

FIRST VIEWPORT: The viewport is the reader screen holding the HyperAI fiche. Top: full-width neutral header strip with "HYPERAI" wordmark, language switch EN/ES, GitHub links. Left third: headline ("Your agent's output, filed. Not thrown away."), one-line subhead, and two stacked install slips (Hypercompact mint, Hypercoop violet; mono command, copy button) as the primary action, so both commands are visible without a tab switch (the user's answer: install commands are the primary CTA). Right two thirds: the fiche grid of tiny log frames; frame C3 sits under a circular reader reticle, and a dashed leader projects it, enlarged, into a projection panel showing the folded test log with its recovery call number `hypercomp show 0123456789ab --lines 2:249` (labeled illustrative). Signature interaction: activating the call number (click or Enter) unfolds the 248 omitted lines inside the projection, scrollable, then refolds. Motion grammar (widened by the user's mid-build steer, "add more aesthetic animations"): the reader exposes frames in a staggered scan, the reticle seeks C3 and the projection focuses in; the copy column rises from a visible start; below the fold, fiche cards reveal, the benchmark bar compacts, and task edges draw as they scroll into view. All motion uses transform, opacity, filter, clip-path or stroke-dashoffset; under reduced motion nothing moves.

FORM: Microfiche archive, grounded candidate 3 of 7, assigned by roll. seed:16877f9517c6184e

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Below the fold
1. Hypercompact fiche (mint strip): before/after log, benchmark with method and scope, install + `hypercomp hooks status`.
2. Hypercoop fiche (violet strip): rate-limit example as a task graph drawn on the same coordinate grid (column letters, row numbers, grid ticks) (frames as octagon task nodes, addressed T001…), `validate / dispatch / ready`, install, platform notes.
3. Together fiche (neutral strip): a Hypercoop review carrying a Hypercompact recovery reference; neither requires the other.
4. Close: both install slips, GitHub links, GPL-3.0.

## Unresolved
- Real recorded demo footage does not exist; examples stay illustrative.
