---
title: Security
description: What Hypercompact stores, who can read it, what it approves and when data leaves your machine.
order: 31
group: Background
---

Decide whether to use Hypercompact on sensitive work. It keeps original tool output on your disk, which can include source code, paths and anything a command printed.

```sh
hypercomp doctor
```

It prints the state directory.

## Saved originals

| Setting | Value |
| --- | --- |
| Hook state | `$HC_HOOKS_STATE_DIR`, or `hypercompact/hooks` under the state base |
| Relay state | `$HC_CODEX_STATE_DIR`, or `hypercompact/codex` under the state base |
| State base | `$XDG_STATE_HOME`, or `~/.local/state` (`%LOCALAPPDATA%` on Windows) |
| Permissions | Directories `0700`, files `0600`. On Windows, your user, SYSTEM and administrators |
| Limit | 64 MiB per session |
| Retention | Removed 24 hours after the session closes, by a later cleanup |

State is separated by client and repository. The files are not encrypted. Do not expose the [API relay](/hyperai/docs/compact/reference/proxy/) or its token to untrusted processes.

To delete saved output now, stop the processes that use Hypercompact and delete the session directory under the state directory. That output can no longer be recovered. Uninstalling keeps it unless you run `hypercomp uninstall --purge`.

## What the hooks approve

Hypercompact rewrites commands before they run, and its list of excluded commands is a block list: most other commands are wrapped, including ones that change or delete files.

- **Codex CLI:** the hook returns `permissionDecision: "allow"` for each rewritten command, because Codex accepts a rewritten command only with `allow`. Check that this fits your approval settings.
- **Antigravity:** the hook returns `ask` for every `run_command`.
- **Claude Code:** the hook returns the rewritten command without a permission decision.

## When data leaves your machine

- By default, shortening sends nothing.
- The [API relay](/hyperai/docs/compact/reference/proxy/) forwards your requests to the provider, with output shortened in `compact` mode.
- The opt-in [Haiku fallback](/hyperai/docs/compact/usage/) sends tool output to Anthropic.
- `install-release` and `hypercomp update` download from GitHub.

## Updates and signatures

Each release publishes `checksums.txt` and its Ed25519 signature. `hypercomp update` verifies the signature with keys built into the binary before reading any checksum, then checks the archive's SHA-256. A bad signature stops the update. The install scripts do the same, except that the Linux one falls back to the checksum alone, with a warning, when `openssl` cannot verify Ed25519. Trust in the first install rests on the script you downloaded.

## Report a vulnerability

The repository has no private reporting channel yet. Do not post exploit details or sensitive data in a public issue; contact the maintainer privately first to agree on a channel. See [SECURITY.md](https://github.com/Helix128/hypercompact/blob/main/SECURITY.md).
