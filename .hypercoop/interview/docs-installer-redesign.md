# Docs, installer and site redesign (2026-12-21)

Request: in parallel, make the Hypercompact and Hypercoop docs consistent and well written, create one HyperAI terminal installer with attractive and efficient animations, and make the HyperAI site much more polished, in the style of Claude Design.

| Question | Chosen | Other options |
|---|---|---|
| Site look | Compare three throwaway versions, then pick one | Warm like Claude; keep dark and polish |
| Installer form | A small `hyperai` program, fetched with one command, for Linux and Windows | Shell script only |
| Installer scope | Install only; updates stay with each tool | Install and update; full manager |
| Docs | The site holds the full guides in English and Spanish; repositories keep a short README, contributor docs and links | Repositories as source; both aligned |

Evidence: the site still documents `ab-eval` in four files (`src/content/docs/{en,es}/coop/workflows.md` and `reference/cli-mcp.md`).

Second round (2026-12-21): after seeing the first three looks, the owner asked for three new, more ambitious ones that take the aesthetic of https://helix128.github.io/. The installer and the documentation do not depend on that choice and continue meanwhile.

Third round (2026-12-21): the owner likes looks D (ink under water) and F (one light per byte); A, B, C and E are out. Corrections: D's motion feels linear and not cinematic or fluid enough; F has too many tiny particles. Both are being revised, then the owner picks one or a mix. For the final site: eased, sequenced motion with weight, and few large elements instead of fine particles.

Choice (2026-12-21): **look D, ink under water**, after trying D and F live. Requested before building it for real: a much more ambitious and polished "lines are folded" section, with its texts in order. The newcomer-friendly headline written for F moves to D: "Make your AI coding agent read less and check its work."

Go-ahead (2026-12-21): build the real site with look D. One change to the folding section: at the disk step the folded lines must stand further apart and not look like single solid bars; read as separate packs of several sheets each.

Assumptions: the benchmark leaves the home page and stays in the documentation, because the chosen look does not show it; the single installer command is the main action, with each tool's own command still on the page; the Spanish headline is "Haz que tu agente de IA lea menos y revise su trabajo."
