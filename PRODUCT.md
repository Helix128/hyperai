# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro, static output, deployed to GitHub Pages from the `Helix128/hyperai` repository (served at `https://helix128.github.io/hyperai/`). Pages builds through a GitHub Actions workflow.

## Users

Developers who already run coding agents (Claude Code, Codex CLI, OpenCode, Antigravity) in Git repositories. They arrive from a README, a post, or a search, want to understand what the two tools do in under a minute, and leave with an install command in their clipboard.

## Product Purpose

HyperAI is the umbrella for two open-source command-line tools that can be used together or separately:

- **Hypercompact** (`hypercomp`) shortens repetitive tool output for coding agents and saves the original on disk, so the agent can recover the exact lines with `hypercomp show` even after the code changed.
- **Hypercoop** (`hypercoop`) turns a feature request into acceptance criteria, a task graph, isolated Git worktrees, and a review packet, and checks the proposed merge before updating `main`. It runs over MCP or as a CLI.

Success: a visitor installs one or both tools.

## Positioning

Hypercompact keeps omitted output recoverable byte-for-byte instead of discarding it. Hypercoop ties every change to written acceptance criteria and an isolated review before integration. Together, a reviewer can attach a Hypercompact recovery reference to a Hypercoop review. Neither tool requires the other.

## Operating Context

Terminal and Git. Linux is the primary platform (Hypercompact: Linux and Windows, x64/ARM64; Hypercoop: Linux amd64/arm64 with glibc 2.35+, Windows 11 client on amd64; macOS unsupported). Contracts live in `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`.

## Capabilities and Constraints

- Install commands. The HyperAI installer, for either tool or both:
  - Linux: `curl -fsSL https://helix128.github.io/hyperai/install.sh | sh`
  - Windows: `irm https://helix128.github.io/hyperai/install.ps1 | iex`
- Each tool alone (verbatim from the READMEs):
  - Hypercompact: `curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh`
  - Hypercoop: `curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh`
- Both licensed GPL-3.0.
- Home page and documentation available in English and Spanish.
- No pricing, no accounts, no pilot offer on this page.

## Brand Commitments

- Names: HyperAI, Hypercompact, Hypercoop. Command names `hypercomp` and `hypercoop`.
- On the site, Hypercompact is mint (turquoise) with cyan second; Hypercoop is lilac and violet. One HyperAI mark, a slanted H (see DESIGN.md).
- Voice: plain, factual, short sentences; no hype, no unverifiable savings claims.

## Evidence on Hand

- Local recovery benchmark (Hypercompact README, shown in the docs): 27 Claude Code and Codex fixtures went from 221,953 to 55,534 bytes combined (74.98% smaller); all 27 originals recovered exactly; four controls untouched; five iterations per case; no model calls; measures tool output size only.
- Illustrative compaction example (250 passing test lines, one failure) from the Hypercompact README.
- Illustrative Hypercoop rate-limit planning example from the Hypercoop README.
- No testimonials, customers, users counts, or cost savings exist. Do not fabricate them.

## Product Principles

1. Show the mechanism, not adjectives: real commands and real output.
2. Every number carries its method and scope.
3. Each tool stands alone; the pairing is a bonus, never a requirement.
4. Install is one copy away.

## Accessibility & Inclusion

WCAG 2.2 AA: contrast, keyboard access, visible focus, reduced-motion support, correct `lang` per language.
