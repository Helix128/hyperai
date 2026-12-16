---
title: Codex API relay
description: Reference for hypercomp proxy, the loopback Responses API relay for Codex sessions that use an API key.
order: 21
group: Reference
---

`hypercomp proxy` runs a loopback HTTP relay for Codex sessions that use an API key. Use it to measure provider token usage or to shorten eligible Cargo output in a Responses API request. For ordinary Codex sessions with installed hooks, run `codex` normally. See the [Codex guide](/hyperai/docs/compact/clients/codex/).

## Commands

```text
hypercomp proxy run codex --profile api [--mode observe|compact] [--model MODEL] [--session ID] [--upstream URL] [--api-key-env VAR] [--router] [--] [args...]
hypercomp proxy run codex --profile native -- [args...]
hypercomp codex show ID [--lines FIRST:LAST] [--session ID]
hypercomp codex stats [--session ID]
hypercomp codex report [--session ID]
hypercomp codex doctor [codex]
hypercomp proxy facts <REF_ID>
hypercomp proxy search <REF_ID>
hypercomp proxy around <REF_ID>
```

`hypercomp codex --profile api` invokes the same launcher. `show`, `search`, `around`, `facts`, `stats`, `report` and `doctor` are also available under `hypercomp codex`.

| Flag | Meaning |
| --- | --- |
| `--profile native\|api` | `native` uses Codex's own provider and auth. `api` starts the relay. |
| `--mode observe\|compact` | Default for the API profile is `observe`. |
| `--model MODEL` | Model passed to the session. |
| `--session ID` | Relay session ID. |
| `--upstream URL` | Upstream API base URL. Default `https://api.openai.com/v1`. |
| `--api-key-env VAR` | Variable holding the API key. Default `OPENAI_API_KEY`. |
| `--router` | Opt into the cost-aware router (same as `HC_ROUTER=1`). |

`report` reads a stored session, or Responses JSON or SSE from stdin. `doctor` inspects CLI availability, API key presence and state settings.

## Transport

The relay binds to `127.0.0.1` on an ephemeral port. Codex authenticates to it with a random local bearer token; the relay uses the upstream API key and strips hop-by-hop headers. It accepts HTTP and SSE on `POST /v1/responses` and `POST /v1/responses/compact`, and allows plain HTTP upstreams for loopback fixtures.

## Compaction and recovery

Observe mode forwards the request body unchanged and records available usage. Compact mode looks for successful `cargo build`, `cargo check` and `cargo test` results whose call IDs match shell calls from an earlier response. Results with truncation markers, TTY mode or escalated permissions stay literal. The relay patches only the selected output strings and leaves the other request bytes alone.

The relay saves each decision and any changed original before forwarding, so retries reuse the saved views, including `/v1/responses/compact`. A model mismatch, a divergent transformed history or lost state returns HTTP 409 locally. A session holds up to 64 MiB and closed sessions expire after 24 hours.

Recover with the output ID from the marker and the session ID printed to stderr at relay start:

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp proxy around REF_ID QUERY --context 2
```

## State and environment

| Variable | Effect |
| --- | --- |
| `HC_CODEX_STATE_DIR` | Relay state directory. Must be an absolute path. Default: `hypercompact/codex` under `$XDG_STATE_HOME` (on Linux, `~/.local/state` when unset). |
| `OPENAI_API_KEY` | Default upstream key. |
| `HC_ROUTER` | Enables the router. |
| `HC_CODEX_SESSION` | Set in the launched Codex environment; relay subcommands use it as the default session ID when `--session` is absent. |
