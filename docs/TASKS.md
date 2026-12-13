## Tasks

<!-- Format: - [ ] T001: description | depends: - | accepts: AC-001 | files: src/module.rs | class: impl (optional: impl | research) | subtasks: a; b (optional) | milestone: name (optional) | boost: 1..3 (optional, impl only; not allowed on research/read-only) -->

- [x] T001: Scaffold Astro site, base path, font, Pages workflow, placeholder check | depends: - | accepts: AC-008 | files: package.json, pnpm-lock.yaml, astro.config.mjs, public/fonts/barlow-condensed-700.woff2, public/fonts/OFL.txt, public/favicon.svg, .github/workflows/pages.yml, .gitignore, src/layouts/Base.astro | class: impl | milestone: scaffold
- [x] T002: Build the landing page per the direction contract in English and Spanish with the language switch | depends: T001 | accepts: AC-001, AC-003, AC-004, AC-005, AC-006 | files: src/components/Landing.astro, src/styles/global.css, src/i18n.ts, src/pages/index.astro, src/pages/es/index.astro, src/layouts/Base.astro | class: impl | milestone: page
- [x] T004: Redesign the HyperAI mark and add the motion layer | depends: T002 | accepts: AC-011, AC-012 | files: src/components/Landing.astro, src/components/Mark.astro, src/styles/global.css, public/favicon.svg | class: impl | milestone: page
- [x] T003: Post-build check script, finish review, and design records | depends: T004 | accepts: AC-002, AC-007, AC-009, AC-010 | files: scripts/check.mjs, package.json, DESIGN.md, .impeccable/design.json, src/components/Landing.astro, src/styles/global.css, .impeccable/surfaces/src-pages-index-astro.md | class: impl | milestone: finish
