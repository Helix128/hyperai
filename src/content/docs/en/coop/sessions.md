---
title: Shared sessions
description: Coordinate task claims across clones with hypercoop serve, sessions, the dashboard and admin commands.
order: 4
group: Guides
---
Local use needs no server. A shared session lets teammates in separate clones reserve tasks and follow progress on a dashboard. The server holds coordination metadata only. Code, test commands and provider credentials stay on each machine, and each clone runs its own agents and Git operations.

Each participant needs a separate clone, matching validated contracts and an `origin` remote that identifies the same repository. Keep one session per repository and team; revise the plan when scope changes instead of creating a new session.

## Run the server

Create an admin token file with a high-entropy secret, then start the server:

```sh
openssl rand -hex 32 > /path/to/admin-token
hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file /path/to/admin-token
curl --fail http://127.0.0.1:8787/api/health
```

`--listen` defaults to `127.0.0.1:8787` and `--db` to `sessions.sqlite`. The server listens on loopback only. Plain HTTP is accepted from loopback clients; for a team, publish HTTPS to the loopback origin with a tunnel such as Cloudflare Tunnel and never expose the origin directly.

## Create and join

On the host, in a terminal:

```sh
hypercoop session create --server https://<your-server> --name <session-name> --owner Host
```

On each participant clone, with a distinct owner:

```sh
hypercoop session join --server https://<your-server> --name <session-name> --owner Alice
```

The secret (admin token for create, invitation key for join) is typed at a hidden prompt, or read from a private file with `--secret-file <path>`. Share the server, name and invitation key privately; invitations expire. After success the CLI opens the signed-in dashboard unless you pass `--no-browser`.

Once linked, these commands and the matching MCP tools use the session:

```sh
hypercoop ready --json
hypercoop claim T001 --json
hypercoop release T001
```

A shared claim reserves ownership but creates no worktree or branch. Work on a local branch and share it through normal Git.

## Trusted servers

Loopback servers (`127.0.0.1`, `[::1]`, `localhost`) are always trusted. Any other server must use HTTPS and be listed in `<config>/hypercoop/trusted-servers`, one origin per line, where `<config>` is `$XDG_CONFIG_HOME` or `~/.config`.

```sh
hypercoop session trust https://<your-server>
```

Secret files must be regular files, not symlinks, owned by you, private (mode 600) and at most 4096 bytes. Hypercoop refuses anything else and never prints the file content. An agent that can write files can still edit these files, so give file-write access only to agents you trust with those secrets.

## Ask your agent

Agents use MCP tools so secrets stay out of chat: `session_connect` (preferred: opens a local browser form where you enter the session name, owner and secret), `session_create` and `session_join` (use a private secret file, otherwise return the terminal command), `session_plan`, `session_progress` and `open_dashboard`. Never paste tokens or invitation keys in chat.

## Dashboard

```sh
hypercoop session open
hypercoop session dashboard
```

`session open` opens the browser with a single-use sign-in ticket and prints no credential. `session dashboard` prints the address, session name and your credential, so run it yourself in a terminal. The dashboard is read-only for ordinary members and shows what needs attention, the team, the task graph with the critical path, a board and a task inspector. Changes arrive live; claims, releases and completions still go through the CLI or MCP.

When `hypercoop mcp` starts in a linked project it opens the dashboard at most once per session every 12 hours. It is skipped when `[dashboard] auto_open = false` is set in `.hypercoop/config.toml`, or when `HYPERCOOP_NO_BROWSER` or `CI` is set, or on Linux when neither `DISPLAY` nor `WAYLAND_DISPLAY` is set. `HYPERCOOP_BROWSER` selects the only browser launcher to try.

## Host controls

```sh
hypercoop session rotate
hypercoop session revoke MEMBER_ID
hypercoop session leave
```

`rotate` invalidates the old invitation and shows a new one. `revoke` invalidates a member credential and releases their reservations. `leave` removes the local link only; it does not release a server reservation. New sessions have five seats including the host, which the host can raise up to 64 from the dashboard.

## Revise the plan

The plan stays in Git; the session holds a validated snapshot. When requirements change, update the contracts, then:

```sh
hypercoop session plan check
hypercoop session plan push
```

`check` previews the change and `push` applies it. Integrated tasks cannot be changed. `--release-claims` also releases claimed tasks and requires the host. The same operations exist as the `session_plan` MCP tool.

## Progress and completion

```sh
hypercoop session progress T001 --percent 60 --note "limiter done"
hypercoop session complete T001 --commit <integrated-sha> --integration-ref refs/heads/main --qa-passed
```

`session progress` also accepts `--subtasks 1,2`. After review and QA the host merges locally, then records the integrated commit with `session complete`. `--qa-passed` is the host's declaration that QA passed; the CLI checks that the commit is reachable from the integration ref. Only a recorded completion unlocks dependent tasks.

## Admin dashboard

The server owner can list and delete sessions:

```sh
hypercoop admin list
hypercoop admin delete <name>
hypercoop admin dashboard
```

All three accept `--server <origin>` and `--secret-file <path>`; the secret file defaults to `<config>/hypercoop/admin-token`. `admin delete` asks you to type the session name on the terminal and is permanent. Keep the admin token private, including from agents that can read your files.

## systemd

A unit that keeps the database persistent and limits privileges:

```ini
[Unit]
Description=Hypercoop shared sessions
After=network.target

[Service]
DynamicUser=yes
StateDirectory=hypercoop
LoadCredential=admin-token:/etc/hypercoop/admin-token
WorkingDirectory=/var/lib/hypercoop
ExecStart=/usr/local/bin/hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file %d/admin-token
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Back up the database with `sqlite3 sessions.sqlite ".backup backup.sqlite"` and keep backups private. A restore revives credentials that were revoked or rotated after the backup, so reapply those revocations before reopening access.

## Upgrades

The HTTP API lives under `/api/v1` and the health check is `/api/health`. A newer client cannot talk to an older server or the reverse: upgrade the server and every participant binary together. The admin commands need the upgraded server.

## Platform support

| Capability | Linux | Windows 11 (amd64) |
| --- | --- | --- |
| Local contract workflow, `setup`, `doctor`, `update` | Yes | Yes |
| `session join`, `leave`, `dashboard`, `trust`, `plan`, `progress`, `complete` | Yes | Yes |
| `serve`, `admin`, `session create` | Yes | No, fails with a message |
| `session rotate`, `session revoke` | Host role | Host role |

macOS is unsupported. On Windows, install with `scripts/install.ps1` (read it first) or with `hypercoop update`, install Git for Windows, and pass the invitation key with `--secret-file` because there is no private terminal prompt. Credentials live under `%USERPROFILE%\.config\hypercoop`. Secret files must be accessible only to you, SYSTEM and Administrators. Each ACL check starts PowerShell and can take a few seconds, and gate commands there use `cmd` syntax.
