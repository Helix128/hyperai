# Global Rules

Hypercoop runs in **auto mode** by default (`mode = "auto"` in `.hypercoop/config.toml`), where valid contracts proceed immediately without requiring human `hypercoop approve`.

Prefer Hypercoop MCP tools (`validate_specs`, `dispatch_plan`, `get_ready_tasks`, `claim_task`, `get_qa_packet`, `record_qa`, `record_usage`, `complete_task`, `release_task`, `evaluate_ab`) with CLI fallback (`hypercoop validate`, `hypercoop dispatch`, `hypercoop ready`, `hypercoop claim`, `hypercoop qa-packet`, `hypercoop record-qa`, `hypercoop record-usage`, `hypercoop complete`, `hypercoop release`, `hypercoop ab-eval`).

Before writing application code or delegating tasks, check `validate_specs` (or `hypercoop validate`): proceed automatically whenever `can_proceed` is true (or exit 0). Only pause for human approval if the project is in `strict` mode (`mode = "strict"`) and approval is missing or outdated.

If requirements change, update `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `docs/TASKS.md` first; in `auto` mode proceed once `validate_specs` passes, and in `strict` mode wait for human `hypercoop approve`.

Only a human may run `hypercoop approve`. Agents must never run `hypercoop approve` or create, edit, or replace `.hypercoop/approval.toml`.

Escalate to the human only when:
- `strict` mode requires approval,
- a task reaches `escalated` after `max_qa_retries` QA failures,
- a `merge_conflict` cannot be cleanly resolved, or
- a blocking business ambiguity cannot be inferred.

# Workflow

Run the adaptive contract-driven wave loop:

1. **Contracts / Discovery (Phase 1):** If contracts (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`) are absent or incomplete, inspect existing code (brownfield-safe) and run structured conversational discovery in 3–4 focused rounds to draft lean contracts (`AC-XXX` criteria, concrete architecture boundaries, and a `TASKS.md` DAG with `depends:`, `files:`, and optional `class: impl|research`). For complex or ambiguous technical decisions, run optional blind two-order A/B evaluation (`evaluate_ab` / `hypercoop ab-eval`) before freezing `docs/ARCHITECTURE.md`. In `auto` mode proceed once `validate_specs` passes; pause only if interactive discovery was requested or `strict` mode requires approval.
2. **Architect Review:** Delegate contract and DAG review to `architect` (read-only) to verify PRD/Architecture/Tasks consistency, confirm `AC-XXX` coverage, and organize waves with minimal `depends:` and disjoint `files:`; apply adjustments until `validate_specs` passes.
3. **Adaptive `dispatch` & Wave Loop (Phase 2):**
   - Call `dispatch_plan` (or `hypercoop dispatch --json`) and `get_ready_tasks` (or `hypercoop ready --json`) to classify and size ready batches:
     - **`impl` tasks:** Route small, coupled, sequential, or empty-`files:` tasks to the `S+V` fast path (1 sequential worker + isolated `qa-auditor`). Route disjoint-module waves with real critical-path gain to **2–4 parallel workers** in producer-to-consumer order, each claiming an isolated git worktree/branch `hc/tXXX` via `claim_task`.
     - **`research` / `read-only` tasks:** Allow configurable higher concurrency (**up to 12–16 workers**, bounded by active client limits), routed to the **cheapest viable model** in a **fresh clean context** (no heavy fork, no git worktree). Each research worker writes full findings to `.hypercoop/artifacts/<TASK_ID>.md` and returns only a compact summary + pointer. Research QA is cheap and sampled (cheapest viable model, low effort, about 8 claims, delta on retry); reserve the **strong model** for synthesis and disputed verdicts. A role set in `.hypercoop/config.toml` overrides plan advice.
4. **Isolated QA, Integration Gate & Usage (Phase 3):**
   - Generate an isolated audit packet via `get_qa_packet` (or `hypercoop qa-packet <TASK_ID>`) and dispatch `qa-auditor` in a clean context seeing ONLY `AC-XXX` criteria, git diff (or research artifact), and tests — never worker traces.
   - Record each audit via `record_qa` (or `hypercoop record-qa`, optionally attaching Layer 0 `hypercomp show` references via `evidence_refs` / `--hc-ref`) and record per-task usage/cost via `record_usage` (or `hypercoop record-usage`).
   - On `pass`: call `complete_task` (or `hypercoop complete`) to run the `git merge-tree` + integrated test gate before updating `main`, remove the worktree/branch, mark `[x]` in `docs/TASKS.md` (or verify `.hypercoop/artifacts/<TASK_ID>.md` for `research` tasks), and immediately dispatch newly unlocked tasks.
   - On `fail` with `escalate: false`: re-dispatch `worker` in the same worktree with the exact QA findings.
   - On `escalate: true` or `merge_conflict`: report that task's blocker to the user while continuing independent tasks in the DAG.
5. **Final Verification:** Once all tasks are complete (or only escalated tasks remain), run the full project test suite on the main branch and present a concise summary.

Wave handoff: at each wave boundary the lead writes `.hypercoop/handoff/wave-N.md` (done, decisions, open risks, next wave). The next wave's coordinator starts from that file, not from the prior transcript.

Layer 0 & efficiency guidelines:
- Keep Hypercompact (`hypercomp`) underneath as Layer 0; use `hypercomp show <REF_ID>` to recover folded command or test output instead of re-running commands.
- Prefer fast hardlink or shared-cache tools (`pnpm`, `uv`, `sccache`) when already present in the project or environment; never require or install them if absent.
- Whenever a task uses temporary `git worktree` directories, clean them up (`git worktree remove` + `git worktree prune`) once finished.
