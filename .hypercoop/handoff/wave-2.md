# Wave 2 handoff

## Done
- T004 (HyperAI mark + motion, AC-011, AC-012) merged in 5151dae.
  - Mark.astro and public/favicon.svg hold the new H mark built from mint and violet fiche blocks joined by a paper bar.
  - Motion is gated by `html.motion`. Scroll-driven animations are written as longhands inside `@supports`.

## Decisions
- AC-012 was clarified. Under reduced motion, color or opacity feedback of 250ms or less is allowed.
- `.measure` uses `overflow-x: clip`. This contains the compact scaleX start state and keeps the savings label whole.
- T004 hit the QA retry limit (escalated). After the fix, an isolated QA passed. The user explicitly authorized `complete_task` with `skip_qa`.

## Open risks
- `pnpm check` is still `echo ok` until T003 lands.

## Next wave
- T003: scripts/check.mjs (the draft in the scratchpad passed against the T002 dist), the finish review, DESIGN.md and .impeccable/design.json.
