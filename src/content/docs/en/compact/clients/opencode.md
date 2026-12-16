---
title: OpenCode
description: Install the Hypercompact server plugin for OpenCode, which has no command hooks.
order: 12
group: Clients
---

OpenCode has no command hooks, so Hypercompact installs a small plugin file.

```sh
hypercomp install opencode
```

Add `--scope project` for one repository or `--mode observe` to measure without changing output. Restart OpenCode afterward.

| Scope | Plugin file |
| --- | --- |
| User | `~/.config/opencode/plugins/hypercompact.js` (or `$XDG_CONFIG_HOME/opencode/plugins/`) |
| Project | `.opencode/plugins/hypercompact.js` |

OpenCode discovers both locations itself; no config file is edited.

## What OpenCode sees

After `shell`, `grep`, `glob`, `webfetch`, `websearch` or an MCP tool completes, the plugin sends the result to `hypercomp handle opencode`. Eligible output returns as a shorter view with a `hypercomp show` pointer. For `shell`, only the output part changes; the exit code part stays. Failed calls only update counters. Calls made inside a Code Mode script are left alone. If the binary fails or takes more than 10 seconds, the original output passes through.

Each request also gets a short system note about recovery. Compaction requests get guidance to preserve focus, decisions, constraints and test outcomes.

The plugin registers a local MCP server `hypercompact-skills`, started as `hypercomp skills mcp --evidence-workspace .`, unless your config already defines one with that name. When `shell` is unavailable, the model recovers folded results with that server's `artifact_evidence` tool, passing the recovery ID as `ref`. A server entry you define yourself needs the same `--evidence-workspace` flag to offer that tool.

## Recover and measure

```sh
hypercomp show 0123456789ab --lines 2:41
hypercomp opencode stats
hypercomp opencode sessions
```

## Remove

```sh
hypercomp uninstall opencode
```

Uninstall deletes only a `hypercompact.js` that Hypercompact wrote. Reinstalling overwrites it, so keep your own changes in a separate plugin file.

## Limitations

- Compaction applies after the tool runs; nothing wraps the command beforehand.
- Installing at both user and project scope runs the plugin twice. Pick one.
- The plugin forwards only sessions started in the workspace where OpenCode runs.
