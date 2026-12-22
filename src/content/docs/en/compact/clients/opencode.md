---
title: OpenCode
description: Install the Hypercompact plugin for OpenCode and recover shortened results.
order: 12
group: Guides
---

Shorten what OpenCode reads from the shell, search, web and MCP tools. You need `hypercomp` [installed](/hyperai/docs/compact/install/).

## Set it up

```sh
hypercomp install opencode
hypercomp status
```

OpenCode has no command hooks, so this writes one plugin file, `hypercompact.js`, in your user or project `plugins/` directory. No OpenCode configuration file is edited. Add `--scope project` or `--mode observe` as needed, then restart OpenCode.

## What changes in your sessions

- After `shell`, `grep`, `glob`, `webfetch`, `websearch` or an MCP tool finishes, the plugin can replace the text the agent reads with a shorter view. For `shell`, the exit status is kept.
- Calls made inside a Code Mode script are left alone, because the script may parse them.
- The system instructions gain a note about recovery and skills, and compaction requests gain a note about what the summary must keep.
- The plugin adds the `hypercompact-skills` MCP server unless you already defined one with that name. Without shell access, the agent recovers output with that server's `artifact_evidence` tool.

If you define `hypercompact-skills` yourself, add `--evidence-workspace .` to keep that tool. If `hypercomp` fails or takes more than 10 seconds, the agent reads the original.

## Check that it works

```sh
hypercomp opencode stats
hypercomp opencode sessions
hypercomp show 0123456789ab --lines 2:41
```

## Limits

- Output is shortened after the command finishes.
- Installing at both user and project scope runs the plugin twice, so pick one.
- Only sessions in the directory where OpenCode runs are handled.

## Remove it

```sh
hypercomp uninstall opencode
```

This deletes `hypercompact.js` only if Hypercompact wrote it. Reinstalling overwrites the file, so keep your own changes in another plugin.
