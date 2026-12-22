---
title: Codex API relay
description: Run one Codex API-key session through a local relay that records usage and shortens Cargo output.
order: 21
group: Reference
---

The relay sits between Codex CLI and the OpenAI Responses API for one session. Use it to record provider token usage or to shorten Cargo output. For everyday use, the [Codex hooks](/hyperai/docs/compact/clients/codex/) are enough.

```sh
OPENAI_API_KEY=sk-... hypercomp codex --profile api --mode compact -- exec "Run cargo test"
```

At start it prints `HC_CODEX_SESSION=<id>` to stderr. Keep that ID to recover output later.

## Start a session

```text
hypercomp codex [--profile native|api] [--mode observe|compact] [--model MODEL] [--session ID] [--upstream URL] [--api-key-env VAR] [--router] [--] [codex args...]
```

`hypercomp proxy run codex` takes the same options.

| Flag | Meaning |
| --- | --- |
| `--profile` | `native` (default) starts Codex with its own provider and sign-in. `api` starts the relay. |
| `--mode` | With `api` only. `observe` (default) records; `compact` also shortens. |
| `--model MODEL` | Pin the session to this model. |
| `--session ID` | Resume an existing relay session. |
| `--upstream URL` | Default `https://api.openai.com/v1`. Only `api.openai.com` over HTTPS, or a loopback address over HTTP. |
| `--api-key-env VAR` | Variable holding the key. Default `OPENAI_API_KEY`. |
| `--router` | Experimental router, like `HC_ROUTER=1`. |

The `api` profile refuses `--oss`, `--local-provider` and model provider overrides.

## Recover and measure

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp codex stats --session SESSION_ID
```

`search`, `around` and `facts` work the same way, with the [search options](/hyperai/docs/compact/reference/hooks-cli/) and `--session`. They do not accept `--dir` or `--agent`. Inside the launched session `HC_CODEX_SESSION` is set, so `--session` is optional. Run them from the same repository.

- `hypercomp codex report [--session ID]` prints a stored session, or reads Responses JSON or SSE from stdin.
- `hypercomp codex doctor` shows whether Codex and an API key are present and where state goes.
- In `stats`, `cache_hit_ratio` counts only the input of responses that reported a cached figure. `tools_change_warnings` counts requests whose `tools` differ from the previous ones in the session. A change that arrives with a new compaction does not count, and no request is rejected.

## What gets changed

In `observe` mode the request body is forwarded unchanged. In `compact` mode the relay shortens only the output of successful `cargo build`, `cargo check` and `cargo test` calls that the model made earlier in the session. Truncated output, terminal (TTY) calls and calls with extra permissions stay as they are. The rest of the request is not touched.

The relay saves each original before forwarding, and retries reuse the same view, including on `/v1/responses/compact`.

## Limits and errors

| Case | Result |
| --- | --- |
| Model differs from the pinned one, or a saved view is missing | HTTP 409 |
| `previous_response_id` after output was shortened | HTTP 409 |
| More than 8 requests at once | HTTP 429 |
| Request over 64 MiB | HTTP 413 |
| Request over 4 MiB | Forwarded unchanged, or HTTP 413 if the session already shortened output |

A session stores up to 64 MiB. See [how long it is kept](/hyperai/docs/compact/security/).

## Network

The relay listens on `127.0.0.1` on a random port. Codex authenticates with a random local token, and the relay adds your real key when it forwards. The launched Codex process does not receive the key variable. It accepts `POST /v1/responses` and `/v1/responses/compact`. Do not expose the relay or its token to untrusted processes.
