# Wave 7 handoff (humanize pass, AC-024)

Done: T022-T031 (audits, landing/details/docs layout+distill+typeset, EN/ES copy, adapt), all QA-passed and merged.
Decisions: audits found copy mostly plain; the AI-made look was visual (two-tone headline, fake terminal dots, glows, uniform bands, twin cards, docs home card pair, counters). Removed. Illustrative label kept on all 3 instruments as muted caption (AC-004).
Open risks: workers skipped Skill-tool loading of humanizer/noslop/human-voice (T027, T028 QA by pattern list); T034 must re-audit with the skills actually loaded. Canvas glow still in src/scripts/choreography.ts (~393, 561, 654); silk shader keeps running on mobile though canvas is display:none.
Next (T032 polish): choreography.ts glow + stop shader <=820px; docs-i18n home.lead generic, backticks in home.cards.*.body, unused home.open; T027 nits (i18n.ts ES "Juntas se complementan", ES workflows card lacks "en paralelo", VERIFY vs REVISIÓN); --header-height-mobile 104 vs measured 87; narrow switch/GitHub/Docs controls under 44px wide on coarse pointers; dead .section-index CSS.
Then T033 optimize (budget, design records), T034 final re-audit. T008 (brand manual) untouched, unrelated.
