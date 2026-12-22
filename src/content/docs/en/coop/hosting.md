---
title: Host a team session
description: Run the session server, create a session, manage members and keep backups.
order: 13
group: Guides
---
Run the server so your team can share task claims, then create the session and manage it. The server and `session create` need Linux. Members follow [Team sessions](/hyperai/docs/coop/sessions/).

## Run the server

```sh
openssl rand -hex 32 > admin-token
chmod 600 admin-token
hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file admin-token
curl --fail http://127.0.0.1:8787/api/health
```

`--listen` defaults to `127.0.0.1:8787` and `--db` to `sessions.sqlite`. The server listens on loopback only. You can ask your agent to start it; have it create the token file without printing it.

## Try it alone

```sh
hypercoop session create --server http://127.0.0.1:8787 --name my-project --owner Me
```

Type the admin token at the hidden prompt, or pass `--secret-file <path>`. Plain HTTP works because the server is on your machine.

## Publish it for a team

Members need HTTPS. Put a tunnel, such as Cloudflare Tunnel, in front of `http://127.0.0.1:8787` on the server, and check `/api/health` through it. The server trusts the tunnel and does not authenticate it, so restrict local access and never expose the origin directly.

## Create the session

From your clone, with the repository in `auto` mode:

```sh
hypercoop session create --server https://<your-server> --name <session-name> --owner Host
```

You become the host. The terminal shows an invitation key; share it with the server and name through a private channel. Without a terminal it is saved to `<config>/hypercoop/last-invitation`. [Invitations expire](/hyperai/docs/coop/sessions/#what-you-need).

From chat, ask "Create a session on https://coop.example.org". The agent can read the admin token from a private file. On your machine, with a copy of the server's `admin-token` in the current folder:

```sh
mkdir -p ~/.config/hypercoop
chmod 700 ~/.config/hypercoop
(umask 077; cat admin-token > ~/.config/hypercoop/admin-token)
```

With that file and a [trusted server](/hyperai/docs/coop/sessions/#private-files-and-trusted-servers), the agent can create it without the browser form.

Keep one session per repository and team. [Revise its plan](/hyperai/docs/coop/sessions/#change-the-plan) instead of creating another.

## Manage members

```sh
hypercoop session rotate
hypercoop session revoke <MEMBER_ID>
hypercoop release T001
```

`rotate` and `revoke` need the host role and also work from Windows. `rotate` cancels the old invitation and shows a new one; existing members stay. `revoke` cancels a member's credential and frees their claims. The host also has these actions on the web dashboard: **Remove member**, **Release** next to a claim, **Rotate invitation** and **Member limit**. Members find their ID with `hypercoop ready --json`. `release` frees one abandoned claim. Agree first, because local edits stay on the member's machine.

A new session has five seats, including yours. Raise the limit up to 64 with **Member limit**. Clients in worktrees of one linked clone share a seat; another clone takes a new one. A shared seat also shares its permissions, so give each concurrent editor its own worktree and branch. Sessions created by older releases keep a limit of 64.

## Administer the server

Whoever holds the admin token can list and delete sessions:

```sh
hypercoop admin dashboard
hypercoop admin list
hypercoop admin delete <name>
```

All three accept `--server <origin>` and `--secret-file <path>`. The server defaults to the linked session's, and the file to `<config>/hypercoop/admin-token`. `admin delete` asks you to type the session name. It fails without a terminal, and no flag skips the confirmation. Deletion removes the session, members and credentials, ends its open dashboards and cannot be undone.

The admin page lives at `/admin`, lists, like `admin list`, each session's repository, members, integrated tasks, plan revision, size, last activity and status, plus the total database size. Status follows the last change to the session (`active` within 24 hours, `idle` within 7 days, then `dormant`); reads do not count. The page and signs in for up to one hour. Reloading keeps the list but disables Delete; run `admin dashboard` again. The list refreshes every 30 seconds and sorts by name, size or activity. Outside loopback it needs HTTPS.

## Run it with systemd

Install the binary at `/usr/local/bin/hypercoop` and the token at `/etc/hypercoop/admin-token`. Save this unit as `/etc/systemd/system/hypercoop.service`:

```ini
[Unit]
Description=Hypercoop team sessions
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

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now hypercoop
systemctl status hypercoop
curl --fail http://127.0.0.1:8787/api/health
```

Restart it with `sudo systemctl restart hypercoop`. Keep the state directory and token.

When a linked session uses a loopback address, `hypercoop session open` restarts a stopped server with the settings of its last start and logs to `<db>.log`.

## Back up and restore

```sh
sqlite3 sessions.sqlite ".backup backup.sqlite"
```

Keep backups private. A restore brings back credentials and invitations you revoked after the backup, and loses later claims and completions. Before reopening access:

1. Stop the service, keep the public address disabled, restore with mode 0600 and check `PRAGMA integrity_check` returns `ok`.
2. Start on loopback with the same token file.
3. Repeat later revocations and run `hypercoop session rotate`.
4. Compare claims and completed tasks with Git, and release or record them again.
5. Check an authenticated read from a member clone with `hypercoop ready`.

## Upgrade

Upgrade the server and every member's `hypercoop` at the same time. Mixed versions cannot talk to each other. You keep the session.

## Check your deployment

- Health answers both locally and through the public address.
- Two clones race to claim one task, and only one wins.
- A claim survives a server restart. With the server down, a claim fails and a member's branch and commits stay intact.
- A reviewed task merged and recorded with `session complete --qa-passed` makes its dependent task ready on both clients.
- A revoked member loses access, their open dashboard returns to sign-in, and an old invitation fails after `rotate`.
- The dashboard updates through the tunnel without a reload.
- A rehearsed restore of a backup copy, followed by the revocations, works.
