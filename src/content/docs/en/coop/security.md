---
title: Security
description: What Hypercoop protects, what it does not and how to set it up safely.
order: 31
group: Background
---
Check here what Hypercoop isolates and where you still have to take care.

```sh
hypercoop session trust https://<your-server>
```

## Agents and code

- A worktree isolates a branch only. An agent can still do everything your client permits.
- The test command of the merge check runs with your user's permissions.
- Reviews are only as good as the reviewer. `--skip-qa` and `--qa-passed` are trusted as given.
- Interview, confirmation and strict-mode behavior in chat are instructions to the agent. Hypercoop enforces strict approval when a task is claimed, but an agent with a shell could run `approve`.

Keep credentials out of interview answers, lessons and task text.

## Team sessions

- Secrets are typed at a hidden prompt, in a local browser form or read from a private file. They do not belong in chat.
- Hypercoop sends a secret file only to loopback or to a server on your trusted list, which you add by command or by accepting your client's own dialog.
- That list stops a prompt injection through MCP from redirecting your token. It does not stop an agent that can write files: it can edit the list or read the secret. Give file access only to agents you trust with them.
- A client that accepts dialogs automatically defeats the approval dialogs.
- Members' plans, including task descriptions and criteria text, are stored on the server.

## Server

- The server binds to loopback and trusts the tunnel in front of it. Never expose it directly.
- Dashboard cookies are `HttpOnly`, `Secure` and `SameSite=Strict`. Sign-in tickets work once and last 60 seconds.
- Admin deletion needs the typed session name, a per-login token and a matching origin, and writes a line to the server's error log.
- The terminal confirmation does not stop a process running as your user. Run the server under a separate account if that matters.

## Downloads

The installers and `update` check the SHA-256 of the archive against the `checksums.txt` of the same release. This detects a damaged download, not a compromised release. To report a vulnerability, use the [repository](https://github.com/Helix128/hypercoop).
