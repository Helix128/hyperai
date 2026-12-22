# Lessons

- Look at built pages, not only sources: text at 200% needs checks at 320, 600 to 640 and 900 to 1280 px, and layout queries in `rem`.
- A section that changes the page's height needs three checks: reload in the middle, resize in the middle, and fonts that arrive late.
- Canvas text must be drawn again when fonts finish loading, and an opening that hides the page must listen for input before it hides it.
- `node scripts/browser-check.mjs --only` matches part of a name. `"en "` skips the cases named `en:`, so check the number of cases that ran. Run `"real water"` alone: its time limits fail on a busy machine.
- Measure moving pictures at a fixed clock time, not after waiting. Headless screenshots can drop rows of tall scrolled canvases; confirm with `readPixels`.
- `<wbr>` breaks a line even under `white-space: nowrap`, and nowrap lines widen a grid column unless it is `minmax(0, 1fr)`.
