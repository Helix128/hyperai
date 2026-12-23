---
title: OpenCode
description: Install the Hypercompact plugin for OpenCode and recover shortened results.
order: 12
group: Guides
---

Shorten what OpenCode reads from the shell, search and MCP tools. You need `hypercomp` [installed](/hyperai/docs/compact/install/).

## Set it up

```sh
hypercomp install opencode
hypercomp status
```

OpenCode has no command hooks, so this writes one plugin file, `hypercompact.js`, in your user or project `plugins/` directory. No OpenCode configuration file is edited. Add `--scope project` or `--mode observe` as needed, then restart OpenCode. For a project setup, check it with `hypercomp status --scope project`.

## What changes in your sessions

- After `shell`, `grep`, `glob` or an MCP tool finishes, the plugin can replace the text the agent reads with a shorter view. For `shell`, the exit status is kept. Results of `webfetch` and `websearch` stay whole.
- Results from `hypercompact-skills` are never shortened. Failed calls only update counters.
- Calls made inside a Code Mode script are left alone, because the script may parse them.
- The system instructions gain a note about recovery and skills, and compaction requests gain a note about what the summary must keep.
- The session note is loaded once per session. If loading it fails for a reason other than a timeout, the plugin retries once.
- The plugin adds the `hypercompact-skills` MCP server unless you already defined one with that name. Without shell access, the agent recovers output with that server's `artifact_evidence` tool.

If you define `hypercompact-skills` yourself, add `--evidence-workspace .` to keep that tool. If `hypercomp` fails or takes more than 10 seconds, the agent reads the original.

## Check that it works

```sh
hypercomp opencode stats
hypercomp opencode sessions
hypercomp show 0123456789ab --lines 2:41
```

After the agent runs a command with long output, `changed_bash_events` above 0 means at least one result was shortened, and `show` with its recovery ID prints the original lines. If it stays at 0, see [troubleshooting](/hyperai/docs/compact/troubleshooting/).

## Limits

- Output is shortened after the command finishes.
- Installing at both user and project scope runs the plugin twice, so pick one.
- Only sessions in the directory where OpenCode runs are handled.
- MCP servers that OpenCode adds after the plugin starts are not shortened.

## Remove it

```sh
hypercomp uninstall opencode
```

This deletes `hypercompact.js` only if Hypercompact wrote it. Reinstalling overwrites the file, so keep your own changes in another plugin.
