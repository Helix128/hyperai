# Writing guide

How the documentation of HyperAI, Hypercompact and Hypercoop is written. It applies to the site, in English and Spanish, and to the READMEs of the three repositories.

## Where things live

- The site holds every user guide and reference page, in English and Spanish.
- Each tool's repository holds a short README, contributor and design documents, `SECURITY.md`, and links to the site. A guide is never kept in both places.
- Pages describe the latest release. Behavior that exists only on a development branch stays out until it is released.

## Structure

Both tools use the same groups in the same order.

| Group | Spanish | Holds |
|---|---|---|
| Start | Inicio | What it is, install, first use |
| Guides | Guías | One task per page, per client or per workflow |
| Reference | Referencia | Commands, flags, tools, files, environment variables |
| Background | A fondo | How it works, security, benchmarks, alternatives |
| Help | Ayuda | Problems and how to solve them |

- Open each page with one or two sentences that say what the reader can do with it.
- A guide goes in the order the reader acts: what you need, the steps, how to check that it worked, what to do if it did not.
- Give each fact one home and link to it from other pages.
- Headings say what the section holds, in sentence case: "Recover the original output", not "Recovery".
- End a page with a link only when there is an obvious next step.

## Sentences

- Speak to the reader as "you" ("tú" in Spanish). Use the present tense and the active voice.
- One idea per sentence. Put the action first and the reason after it.
- Say what happens, with the exact command, file or message. Avoid words that only praise: powerful, seamless, robust, simply, just.
- State limits plainly where the reader meets them.
- Numbers keep their method and scope next to them.
- Mark invented examples as illustrative.
- Use a list for steps or parallel items, a table to compare along the same columns, and prose for everything else.
- Avoid dashes as punctuation, rhetorical contrasts ("not X but Y"), groups of three for rhythm, and closing summaries.

## Terms

Use one word for one thing.

| Use | Spanish | For | Not |
|---|---|---|---|
| client | cliente | Claude Code, Codex CLI, OpenCode, Antigravity | harness, host, tool |
| agent | agente | The model working inside a client | assistant, bot, AI |
| tool output | salida de herramientas | What a command prints to the agent | logs, tool result |
| shorten | acortar | What Hypercompact does to output | compress, prune, fold |
| saved original | original guardado | The full output on disk | artifact, cache, vault |
| recover | recuperar | Reading the saved original | restore, expand |
| recovery ID | ID de recuperación | The code passed to `hypercomp show` | ref, hash |
| project files | archivos del proyecto | `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`, introduced once as "contracts" | specs |
| acceptance criterion | criterio de aceptación | One `AC-001` entry | requirement |
| task graph | grafo de tareas | Tasks and their dependencies | DAG |
| worktree | worktree | A Git worktree for one task | sandbox, copy |
| review | revisión | The independent check of a task | QA, audit |
| merge check | comprobación de integración | The test run before `main` changes | gate |
| team session | sesión de equipo | Shared claims through a server | shared session, room |
| local dashboard | panel local | `hypercoop dashboard` | board, UI |

Command names, flags, paths, configuration keys and messages are always verbatim, even when they use a word from the last column. Product names are HyperAI, Hypercompact and Hypercoop; the commands are `hypercomp` and `hypercoop`.

## Spanish

Write it as a Spanish-speaking developer would, from the meaning of the English page and not word by word. Keep the same slugs, headings order, commands and numbers. Use common technical words in English when Spanish-speaking developers do, such as commit, hook and worktree.
