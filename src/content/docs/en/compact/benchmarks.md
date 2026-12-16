---
title: Benchmarks
description: The local recovery benchmark for Hypercompact hooks, with its scope, method and limits.
order: 40
group: Benchmarks
---

## Local recovery benchmark

In the local recovery benchmark, 27 Claude Code and Codex fixtures went from **221,953 to 55,534 bytes** combined, which is 74.98% smaller. All 27 originals were recovered exactly, and four controls were left untouched.

### Scope

- It measures tool output bytes only.
- It made no model calls and collected no provider billing or cache data.
- It used synthetic Claude and Codex hook payloads, five iterations per case.
- It compares the integrated compact-mode build with the pre-integration build from commit `b869f3e`, which returned 79,260 bytes (64.29% smaller) on the same fixtures.

It does not measure task success, token cost or latency. Interactive compaction delivery and its effect on task success are not measured here.

### Results

| Fixture | Original bytes | Pre-integration view bytes | Integrated view bytes |
| --- | ---: | ---: | ---: |
| All 27 shortened fixtures | 221,953 | 79,260 (64.29% smaller) | 55,534 (74.98% smaller) |
| pytest, per client | 7,641 | 5,791 | 470 |
| Vitest, per client | 5,581 | 4,250 | 209 |
| `gh` JSON, per client | 6,882 | 2,574 | 2,402 |
| Claude MCP JSON | 15,062 | 8,530 | 3,872 |

The per-fixture rows are quoted from the repository's [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md#local-native-hook-comparison).

## Reproduce

On Linux with Python 3, from a checkout of the repository:

```sh
go build -o /tmp/hypercomp ./cmd/hypercomp
python3 tests/hooks_bench.py /tmp/hypercomp
```

The harness generates the fixtures, sends hook payloads and checks recovery with `show`. Timing varies by machine. For the baseline comparison, build the binary from commit `b869f3e` in a separate checkout and pass its path to the same harness.

## Other evaluations

The repository also holds earlier live evaluations (Claude Opus 5.5, Claude Sonnet 5.5, Codex CLI) that used different builds and small samples to measure task success and estimated API cost. They are not reproduced here. See the full [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md) for their data and limitations.
