---
name: HyperAI
description: Two command-line tools for coding agents, filed as one microfiche.
colors:
  mint: "#6fd8bd"
  mint-ink: "#0b1c17"
  violet: "#ab85ed"
  violet-ink: "#170f26"
  lilac: "#d0b7fb"
  branch: "#7d6ab4"
  amber: "#f2b35b"
  amber-ink: "#1d1406"
  ground: "#121315"
  film: "#1a1c1f"
  film-hi: "#222428"
  edge: "#33363b"
  ink: "#ece9e2"
  ink-soft: "#bdb9b1"
  ink-quiet: "#97938b"
  paper: "#e4e0d6"
  paper-ink: "#17181a"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(42px, 5vw, 70px)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.005em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(40px, 5vw, 64px)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.005em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(30px, 4vw, 40px)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.02em"
  label:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.04em"
  label-sm:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.05em"
  tag:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    letterSpacing: "0.08em"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  body-small:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  none: "0px"
  tag: "3px"
  panel: "4px"
  projection: "6px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  gutter: "clamp(16px, 4vw, 48px)"
  column-gap: "clamp(24px, 4vw, 56px)"
  card-y: "clamp(36px, 5vw, 64px)"
  close-y: "clamp(48px, 7vw, 96px)"
components:
  strip-paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.none}"
    padding: "10px clamp(16px, 4vw, 48px)"
    height: "56px"
  strip-mint:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.mint-ink}"
    rounded: "{rounded.none}"
    padding: "10px clamp(16px, 4vw, 48px)"
    height: "56px"
  strip-violet:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.violet-ink}"
    rounded: "{rounded.none}"
    padding: "10px clamp(16px, 4vw, 48px)"
    height: "56px"
  install-slip:
    backgroundColor: "{colors.film}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "11px 12px"
  slip-name-mint:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.mint-ink}"
    typography: "{typography.label-sm}"
    padding: "3px 12px"
  slip-name-violet:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.violet-ink}"
    typography: "{typography.label-sm}"
    padding: "3px 12px"
  button-copy:
    backgroundColor: "{colors.film-hi}"
    textColor: "{colors.ink}"
    typography: "{typography.label-sm}"
    width: "84px"
  button-copy-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  button-copy-ok:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.mint-ink}"
  button-copy-fail:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.amber-ink}"
  button-recall:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.mint-ink}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.tag}"
    padding: "5px 10px 4px"
  film-panel:
    backgroundColor: "{colors.film}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "12px"
  projection:
    backgroundColor: "#101113"
    textColor: "{colors.ink}"
    rounded: "{rounded.projection}"
    typography: "{typography.mono}"
  tag:
    textColor: "{colors.ink-quiet}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "0 7px"
  lang-switch-current:
    backgroundColor: "{colors.paper-ink}"
    textColor: "{colors.paper}"
    padding: "1px 10px"
---

# Design System: HyperAI

## Overview

**Creative North Star: "The Microfiche Reader"**

HyperAI is filed, not cut. The page is a dark graphite reader holding sheets of film: compact frames on a strict coordinate grid, each sheet titled by an eye-readable colored header strip, any frame recalled by its address. Agent output is shown as material in an archive, with real commands, real log lines, and real addresses (`hypercomp show 0123456789ab --lines 2:249`, `T001`, `AC-002`) doing the persuading instead of adjectives.

The world is dense and quiet. A neutral graphite ground carries warm paper-white ink; surfaces step up in three film tones and are drawn with 1px hairlines rather than shadows. Color is almost entirely identity: mint belongs to Hypercompact, violet to Hypercoop, paper to HyperAI and to what the two do together. One warm amber is held back for failure. Headlines, strips, coordinates, captions and buttons speak in Barlow Condensed 700 uppercase, the voice of a file label; prose stays in the system UI face and logs stay monospace.

The system refuses the category default for developer tools: a centered headline over a terminal window followed by a row of feature cards. Content lives on fiche cards with header strips, and examples are labeled illustrative where they are.

**Key Characteristics:**
- Neutral graphite ground with tool colors used only as identity accents (strips, slip headers, frame bands, focus).
- Full-bleed square header strips that title every section: paper, mint or violet.
- Coordinate grids with lettered columns and numbered rows at the edges; frames and tasks carry addresses.
- Flat: depth comes from three film tones and 1px hairlines, never from shadows.
- Barlow Condensed 700 uppercase for anything that labels or files; system UI for prose; monospace for anything a terminal would print.
- Motion develops and files material (exposure, seek, focus, draw, compact) and is opt-in behind `html.motion`.

## Colors

A neutral graphite reader with warm paper ink, lit by two tool colors and one fault color.

### Primary
- **Recall Mint** (#6fd8bd): Hypercompact's identity. Fills the Hypercompact header strip and slip header, tints frame bands in the fiche, marks folded lines (dashed mint) and call numbers, and is the global focus ring, text selection and `accent-color`. As a positive state it fills the copy button after a successful copy and the "after" benchmark bar.
- **Mint Ink** (#0b1c17): the only text color allowed on mint fills.

### Secondary
- **Coop Violet** (#ab85ed): Hypercoop's identity. Fills the Hypercoop header strip and slip header, tints frame bands, draws open task edges and the claimed half of a task node, and borders the Hypercoop prompt block (at 50% alpha).
- **Violet Ink** (#170f26): the only text color allowed on violet fills.
- **Lilac** (#d0b7fb): a completed task node's fill and stroke.
- **Branch** (#7d6ab4): finished task edges and the dashed stroke of a blocked task node.

### Tertiary
- **Fault Amber** (#f2b35b): failure, and nothing else. The failing test line in a log, a failed copy, a failing QA verdict.
- **Amber Ink** (#1d1406): text on an amber fill.

### Neutral
- **Reader Graphite** (#121315): the page ground, `theme-color`, and the mark's tile.
- **Film** (#1a1c1f): the surface of slips, film panels, the task graph, command blocks and fiche frames. (The direction contract named #1b1d20; the build settled on #1a1c1f and the build is normative.)
- **Film High** (#222428): raised film: the copy button at rest, the "before" benchmark bar, the packet caption bar, a lit fiche frame.
- **Edge** (#33363b): every hairline: card dividers, panel borders, caption rules, grid ticks, scrollbars.
- **Paper Ink** (#ece9e2): primary text on the ground. Links use this color with an `ink-quiet` underline that takes `currentColor` on hover.
- **Soft Ink** (#bdb9b1): lede, secondary captions, unfolded log lines, the dashed leader.
- **Quiet Ink** (#97938b): line numbers, coordinates, tags, footnotes, the projection border.
- **Strip Paper** (#e4e0d6): the HyperAI and "together" header strips, the skip link, the mark's crossbar.
- **Strip Ink** (#17181a): text and 2px boxes on paper strips; the filled state of the current language.

### Named Rules
**The Identity Color Rule.** Mint means Hypercompact, violet means Hypercoop, paper means HyperAI or both together. A tool color never decorates content that belongs to the other tool. The one exception: mint doubles as the system-wide focus ring, text selection, `accent-color` and success signal, so a successful copy fills mint on any slip.

**The Neutral Reader Rule.** The ground and every surface stay neutral graphite. Tool colors appear as strips, slip headers, bands, strokes and state fills, never as a tinted page or section background.

**The Fault Amber Rule.** Amber marks failure only. If nothing failed, there is no amber on screen.

**The Ink-On-Fill Rule.** A colored fill always takes its own dark ink token (`mint-ink`, `violet-ink`, `amber-ink`, `paper-ink`), never white or the page ink.

## Typography

**Display Font:** Barlow Condensed 700 (with Arial Narrow, sans-serif), self-hosted as one woff2 and preloaded.
**Body Font:** system-ui (with -apple-system, Segoe UI, Roboto, Helvetica Neue).
**Label/Mono Font:** ui-monospace (with SFMono-Regular, Menlo, Consolas) for commands and logs.

**Character:** A condensed uppercase file label over plain system prose. Barlow carries every title and tag the way a stencil carries a drawer label; the body face stays invisible so the commands and logs read as the evidence. Body text sets tabular figures globally.

### Hierarchy
- **Display** (700, clamp(42px, 5vw, 70px), 0.95, uppercase): the hero headline only.
- **Headline** (700, clamp(40px, 5vw, 64px), 1, uppercase): the closing install section.
- **Title** (700, clamp(30px, 4vw, 40px), 1, 0.02em, uppercase): section titles inside header strips. Sub-sections inside a card (the benchmark) use 30px.
- **Label** (700, 19px, 0.04em, uppercase): strip subtitles, navigation, language switch, GitHub links, the install group title. The wordmark is 28px.
- **Label Small** (700, 17px, 0.04 to 0.05em, uppercase): slip names, figure captions, copy and recall buttons, definition terms, benchmark bars (18px).
- **Tag** (700, 14px, 0.08em, uppercase): "illustrative" tags and strip IDs (19px, boxed). Grid coordinates use the same face at 11px.
- **Body** (400, 16px, 1.55): prose; ledes and card openers at 17px, the "together" statement at 19px. Measure capped at 60 to 62ch (46ch for the 19px statement).
- **Body Small** (400, 14px): notes, scope lines, license, footer, in `ink-soft` or `ink-quiet`.
- **Mono** (400, 13px, 1.6): logs in the projection; 13.5px for install commands and command blocks; 12px/1.65 inside before/after film panels.

### Named Rules
**The File Label Rule.** Anything that names, addresses or files something (strips, captions, coordinates, buttons, tags, task IDs) is Barlow Condensed 700 uppercase with positive tracking. Prose is never set in Barlow.

**The Terminal Truth Rule.** Anything a terminal would print or accept (commands, call numbers, log lines, file paths) is monospace, verbatim, never paraphrased into display type.

## Layout

The page is a stack of full-bleed sections divided by `edge` hairlines. The site header and every fiche card (each tool section and "together") open with a full-width header strip (min-height 56px, padding `10px` by the gutter); the reader and the closing install section sit directly on the ground. Horizontal padding is one fluid gutter (clamp(16px, 4vw, 48px)) everywhere.

Inside the reader and every card, content runs on a 5:7 two-column grid (`minmax(0, 5fr) minmax(0, 7fr)`) with a column gap of clamp(24px, 4vw, 56px): words and install slips on the narrow left, evidence (fiche, film pair, task graph, packet) on the wide right. Card bodies take clamp(36px, 5vw, 64px) of vertical padding; the close takes clamp(48px, 7vw, 96px).

The reader stacks the fiche window and the projection panel in one grid cell; the projection sits at the lower right, overlapping the fiche below the lens, joined to frame C3 by a dashed leader. The fiche window is the reader glass: film lit from behind (a radial lift from `#26292e` at the lens through `film` to `#161719` at the rim), a 1px `edge` hairline with a lit top edge (`#4b4f56`), and a 6px radius. Light only; no shadow lifts it.

Small gaps step 4, 8, 10, 12, 14, 16px. Slips stack at 10px, card text at 16px.

Responsive behavior: at 1100px the reader collapses to one column and the header drops its section links (the GitHub group moves right). At 860px card bodies and the benchmark collapse to one column and the close slips stack. At 700px the GitHub group hides (both repos stay linked from the close). At 560px the before/after pair stacks, the projection drops out of the overlap and follows the fiche, and strip IDs hide. Phones read a window of the fiche (columns A–G, rows 1–5, around C3) at legible scale instead of the whole sheet as texture, and the task graph switches to its narrow A–G layout so MAIN stays in view with no sideways scroll.

### Named Rules
**The 5:7 Rule.** Words left at 5fr, evidence right at 7fr. Do not invert it or center a single column above a demo.

**The Address Rule.** Any grid of filed material labels its edges: lettered columns (A, B, C...) along the top, numbered rows down the left, in 11px Barlow `ink-quiet`. Items on the grid carry their address (C3, T001). Every illustrative panel caption opens with a boxed address (`C3`, `C3 · HC`, `HO · T001–T003`, `G4`), and section headings without a tool strip ID carry one too (`G4` on Together, `N7` on the close, the last frame of the sheet): 1px `currentColor` box, 2px radius, Barlow tracked 0.08em, decorative to assistive technology.

## Elevation & Depth

Flat. There are no shadows anywhere. Depth is tonal: ground (#121315) below film (#1a1c1f) below film-high (#222428), with every surface outlined by a 1px `edge` hairline. Emphasis is a stroke, not a lift: the target frame takes a 2px mint stroke, the "after" film panel and the Hypercoop prompt take a tool-colored border at 50 to 55% alpha, and the projection panel takes a brighter `ink-quiet` border over a near-opaque fill a step darker than the ground (`rgb(16 17 19 / 0.97)`) so the fiche beneath disappears behind it.

### Named Rules
**The Hairline Rule.** Surfaces separate by tone and a 1px line. No `box-shadow`, glow or hard offset shadow is used to lift a surface. Light effects belong to motion (the scan light, frame exposure, the recall sweep), never to resting elevation.

## Shapes

Strips are square and full-bleed. Containers are nearly square: 4px on slips, film panels, the graph and command blocks; 3px on tags, benchmark bars and the recall button; 6px only on the projection panel. Fiche frames are 40 by 52 rectangles at 1.5 radius. Boxed header controls (language switch, GitHub links, strip IDs) use a 2px `paper-ink` border with no radius.

Two silhouettes carry identity. The octagon belongs to Hypercoop: its mark is three octagons on a branch, and task nodes are octagons whose state is drawn by fill (lilac with a check for done, violet half-fill for claimed, dashed branch stroke for blocked). The H mark assembles both tools on a 7px-radius graphite tile: mint frame stems with text lines on the left, violet octagon halves on the right, a paper crossbar with a dashed fold notch. Marks are inline SVG; there are no shipping rasters.

### Named Rules
**The Octagon Rule.** Octagons belong to Hypercoop: its mark, the violet half of the H mark, and its task nodes. Do not use them as generic badges or decoration.

## Components

### Header Strips
Flat bands of color that title a fiche.
- **Shape:** square, full-bleed, min-height 56px.
- **Variants:** paper (site header, "together"), mint (Hypercompact), violet (Hypercoop). Each carries the tool's mark in `currentColor`, the title, a strip subtitle, and a right-aligned boxed ID (HC, HO, HC × HO).
- **Links inside:** inherit the strip ink, no underline at rest, 2px underline on hover; focus outline switches to `paper-ink`. Section nav links underline by growing a 2px bar from the left (260ms).
- **Language switch:** a 2px boxed segmented pair; the current language is filled `paper-ink` on `paper`.

### Install Slips (signature)
The primary action. A film card with a colored name header and a one-line command.
- **Shape:** 4px radius, 1px `edge` border, `film` surface.
- **Header:** tool-colored band in Label Small with an optional platform note in body face at 13px.
- **Command:** 13.5px mono, single line, horizontally scrollable, focusable; the right edge fades out with a 40px mask that clears on hover or focus.
- **Copy button:** attached at the right behind a 1px `edge` divider, `film-high`, Label Small, min-width 84px. Hover inverts to `ink` on `ground`. Success fills mint and briefly brightens the slip header; failure fills amber and selects the command text for manual copy. Labels reset after 2.2s; results are announced through a polite live region. The button is hidden until script enables it.

### Reader Fiche and Projection (signature)
- **Fiche:** an SVG sheet of 14 by 7 frames, each with a 4px tool-colored band (55% alpha), grey text lines and an occasional dashed mint fold. A circular lens with four ticks sits over the target frame; with a mouse it snaps frame by frame to the pointer, lighting that frame, and returns home on leave.
- **Projection:** a 6px panel holding the enlarged log. Caption in Label Small with an "illustrative" tag; numbered log lines on a 4.2ch gutter; the failing line in amber.
- **Recall:** the folded range is a `details` row with a mint-tinted background between dashed mint rules, the call number in mint mono, and a mint Recall/Refold button. Opening it develops the omitted lines top to bottom into a scrollable list capped at 13.5em.

### Film Panels
Before/after evidence and the review packet.
- **Corner Style:** 4px.
- **Background:** `film`; captions in Label Small `ink-soft` over a 1px rule; the packet caption sits on `film-high`.
- **Border:** 1px `edge`; the "after" panel uses mint at 55% alpha.
- **Internal Padding:** 12px for logs, 16px 14px for the packet's definition grid.

### Tags
- **Style:** Tag type in `ink-quiet`, 1px `edge` border, 3px radius. Used to label every illustrative example.

### Benchmark Measure
Two Label bars, 44px tall: "before" full width on `film-high`, "after" mint at its true proportion (25.02%, at least 210px) with a bracket dimension line carrying the reduction in 26px mint Barlow. The method and scope line always sits beside it.

### Task Graph
Octagon nodes on the coordinate grid, 3px round-capped edges flowing right into a vertical `main` line, task ID in 15px Barlow, task name in 12px body, state label in 12px Barlow uppercase above the node.

### Focus
Global focus is a 2px mint outline at 3px offset with 2px radius; inset (-2 to -3px) inside slips and the recall row; `paper-ink` inside strips.

### Motion
Load choreography runs only under `html.motion`, a class set before paint when the visitor does not request reduced motion: the wordmark stems rise and the crossbar files in, a mint scan light passes across the fiche while frames expose column by column, the lens seeks from A1 to C3, the projection focuses in (blur and slight scale settling), and the reader copy rises from 60% opacity. Scroll-linked effects (strips wipe in, the "after" bar compacts, task edges draw, nodes settle) run only where `animation-timeline: view()` is supported and motion is allowed; otherwise everything is static and fully visible. The standard easing is `cubic-bezier(0.16, 1, 0.3, 1)`; state changes take 160 to 200ms.

**The Reduced Motion Rule.** Under `prefers-reduced-motion: reduce` nothing travels, scans, blurs or scales; only color or opacity feedback of 250ms or less remains (the recall list fades in over 150ms, buttons and frames change color in 160 to 200ms).

## Do's and Don'ts

### Do:
- **Do** open the site header and every fiche card with a full-bleed header strip in the owning color: paper for HyperAI or both, mint for Hypercompact, violet for Hypercoop.
- **Do** put text on a colored fill in that fill's own ink token (`mint-ink`, `violet-ink`, `amber-ink`, `paper-ink`).
- **Do** keep the 5:7 words-left, evidence-right grid on wide screens, collapsing to one column at 1100px (reader) and 860px (cards).
- **Do** separate surfaces with the three film tones and a 1px `edge` hairline.
- **Do** set labels, captions, coordinates and buttons in Barlow Condensed 700 uppercase with 0.04 to 0.08em tracking, and commands and logs in monospace, verbatim.
- **Do** label grids with lettered columns and numbered rows, and give filed items an address.
- **Do** tag every example that is not a real recording as illustrative, and put method and scope next to every number.
- **Do** gate load motion behind `html.motion` and scroll motion behind `animation-timeline` support plus `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** use amber for anything except a failure.
- **Don't** tint the ground or a section background with mint or violet; the reader stays neutral graphite.
- **Don't** cross identities: no violet on Hypercompact material, no mint on Hypercoop material, outside the shared focus, selection and success states.
- **Don't** lift surfaces with `box-shadow`, glows or offset shadows; depth is tone and hairline.
- **Don't** set prose in Barlow Condensed, or headings in the system face.
- **Don't** round header strips, or go past 6px radius on any container.
- **Don't** use octagons for anything but Hypercoop's marks and task nodes.
- **Don't** fall back on a centered headline over a terminal window and a row of feature cards.
- **Don't** let reduced motion keep any travel, scan, blur or scale; only color or opacity changes of 250ms or less.
