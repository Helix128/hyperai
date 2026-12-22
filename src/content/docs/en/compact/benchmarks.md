---
title: Benchmarks
description: Read what was measured, on which versions and with what limits, and reproduce it.
order: 32
group: Background
---

Judge how much Hypercompact may save you, then measure your own work with `hypercomp stats`.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact
go build -o /tmp/hypercomp ./cmd/hypercomp
python3 tests/hooks_bench.py /tmp/hypercomp
```

None of these runs used v1.1.0. They measure earlier builds on the repository's own test cases.

## Output size, local

27 Claude Code and Codex cases went from 221,953 to 55,534 bytes combined, 74.98% smaller. An earlier build (`b869f3e`) returned 79,260 bytes (64.29% smaller). Both recovered all 27 originals exactly and left 4 control cases untouched. Synthetic hook events, 5 runs per case, no model calls.

| Case | Original | Earlier build | Later build |
| --- | ---: | ---: | ---: |
| pytest, per client | 7,641 | 5,791 | 470 |
| Vitest, per client | 5,581 | 4,250 | 209 |
| `gh` JSON, per client | 6,882 | 2,574 | 2,402 |
| Claude MCP JSON | 15,062 | 8,530 | 3,872 |

## Live runs, v0.2.0 (December 3, 2026)

Estimated API cost, not a bill. Four single-command tasks, run twice; every setup passed 8 of 8.

| Model | Native | With v0.2.0 hooks |
| --- | ---: | ---: |
| Claude Opus 5.5 | $0.335 | $0.187 |
| Claude Sonnet 5.5 | $0.164 | $0.085 |

In five multi-turn scenarios on Sonnet 5.5, native passed 3 of 5 at $0.380 and the hooks passed 3 of 5 at $0.184, with one turn timed out. On Codex CLI (`gpt-6.2-sol`), both passed 2 of 5, at $1.33 to $2.95 native and $1.26 to $2.80 with hooks. The experimental router cost more on Sonnet and passed 1 of 5 on Codex.

## Response skill and Caveman (December 2, 2026)

These used v0.1.x. With the response skill, output tokens fell 60.5% on Opus 5.5 and 38.6% on Sonnet 5.5, passing 8 of 8 (Caveman's skill passed 7 of 8). On single commands, Caveman's shrink hook cost less than Hypercompact ($0.106 against $0.179 on Opus) and does not keep the original. In four longer Sonnet sessions, Hypercompact hooks cost $0.201, Caveman's $0.244 and native $0.334, all passing 4 of 4.

## Limits of these numbers

- Samples are small, so differences are not statistically significant.
- Live runs used existing sign-ins, so prompt cache warmth varied. Costs assume the 1-hour cache write price.
- The live setups lacked a `SessionStart` hook that current builds have.
- Output bytes are not tokens or money, and task success matters more.

## Reproduce

The commands at the top of this page build the current checkout and run the local benchmark. They need Git, Go and Python 3.

For the comparison, build `b869f3e` in another checkout and pass its path. Full data, live commands and other suites are in [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md) and [evaluation.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/evaluation.md). Live runs use your subscription or API quota.
