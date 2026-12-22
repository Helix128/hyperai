---
title: Troubleshooting
description: Fix a missing command, output that is not shortened, failed recovery and relay errors.
order: 40
group: Help
---

Find your symptom and apply the fix. Start with:

```sh
hypercomp status
hypercomp doctor
```

`status` shows what is set up per client. `doctor` shows which clients are on `PATH` and the state directory.

## `hypercomp: command not found`

Add the install directory to `PATH`: `~/.local/bin` on Linux, `%LOCALAPPDATA%\Hypercompact\bin` on Windows.

## Nothing gets shortened

1. In `status`, check `INSTALLED` is `yes` and `MODE` is `compact`, not `observe`. For a project setup, run `hypercomp status --scope project`.
2. Start a new client session. Review any hook prompt before you accept it: the command should run your `hypercomp` with `handle` and the client name.
3. Check the output qualifies: at least 4 KiB, an allowed command, and enough savings. See [what gets shortened](/hyperai/docs/compact/usage/).
4. For a project setup, run `hypercomp status --scope project` from that repository root, or add `--dir PATH`.

## Recovery fails

| Message | Fix |
| --- | --- |
| `reference unavailable` | Run from the same repository, or pass `--dir PATH`. The session may have [expired](/hyperai/docs/compact/security/). For relay output, use `hypercomp codex show ID --session SESSION_ID`. |
| `ambiguous reference prefix; pass more hex digits or --session` | Type more of the ID, or add `--session ID`. |
| `session already in use` | Wait for the other process to finish. |

## Setup and state errors

| Message | Fix |
| --- | --- |
| `... was not written by Hypercompact; move it before installing` | Move your own `hypercompact.js` out of the OpenCode `plugins/` directory. |
| `HC_HOOKS_STATE_DIR must be absolute` | Use an absolute path. |
| `symlink in session root` | Point the state directory at a real path, not a link. |
| `interactive terminal required` | Name a target: `hypercomp install all`. |

## Install and update errors

| Message | Fix |
| --- | --- |
| `macOS releases are not available` | Use Linux or Windows. |
| `OpenSSL with Ed25519 support is required` | On Windows, install OpenSSL 3 or Git for Windows. |
| `Already installed at ...` | Run `hypercomp update`. |
| `checksums.txt signature does not match any trusted key` | Nothing was installed. Retry, and download only from the official releases. |

## Relay errors

| Message | Fix |
| --- | --- |
| `OPENAI_API_KEY is required for --profile api` | Set it, or name another variable with `--api-key-env`. |
| `--mode requires --profile api` | Add `--profile api`. |
| `HC_CODEX_SESSION or --session is required` | Add `--session` with the ID printed at start. |
| `session replay differs; start a new session` or HTTP 409 | Start a new relay session. |

Other limits are in the [relay reference](/hyperai/docs/compact/reference/proxy/). For anything else, open an [issue](https://github.com/Helix128/hypercompact/issues) without private output.
