<!-- BEGIN hypercoop -->
# Hypercoop

This repository uses Hypercoop for contract-driven workflow, adaptive DAG dispatch, and isolated QA.

- Rules & workflow: `.claude/rules/workflow.md`
- Discovery skill: `.claude/skills/discovery/SKILL.md`
- Project contracts: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`
<!-- END hypercoop -->

## Impeccable (always run via sh)

Never rely on loading Impeccable through a skill tool alone (it can be permission-denied for subagents). Always run its launcher with `sh`, from the project root:

- `sh ~/.agents/skills/impeccable/scripts/impeccable context` once per session, then follow its directives.
- Other verbs the same way: `sh ~/.agents/skills/impeccable/scripts/impeccable <verb> [--target <path>]`.
- Read command references (critique, layout, delight, polish, optimize) with `sh -c "cat ~/.agents/skills/impeccable/reference/<name>.md"` if the skill tool fails.
- Every subagent brief that touches UI must include this rule.
