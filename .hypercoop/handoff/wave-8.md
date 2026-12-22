# Handoff: installer and documentation done, redesign next

Done, merged on local `main`, not pushed: the installer engine and plain mode, `install.sh` and `install.ps1`, the workflow that tests and publishes the installer, the animated screen, both rewritten guides in English and Spanish, and the check that enforces their structure.

Decisions
- Site look: D, "ink under water" (`.hypercoop/local/prototypes/site-look/d/`), with the folding sheet section. Headline: "Make your AI coding agent read less and check its work."
- For the real build: more moving light on the folding sheet, and its text visible for longer during the fold.
- The installer is built without HTTP/2 to stay under 8,000,000 bytes.
- Nothing is published until the owner has seen everything finished.

Open risks
- `install.ps1`, the Windows installer tests and the workflow have never run; they need GitHub's Windows machines before the first release.
- The look has not been measured on a real graphics card, and losing the WebGL context is untested in the folding scene.

Next: contracts for the redesign (home and docs shell, both languages, desktop and phone, one install command as the main action), architect review, build, audit. Then the short READMEs in the two tool repositories, prepared locally.
