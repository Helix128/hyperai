---
title: Local dashboard
description: See your task graph, ready work and reviews in the browser.
order: 11
group: Guides
---
The dashboard shows what is ready, in progress, blocked and done in your project.

```sh
hypercoop dashboard
```

It serves the dashboard on `127.0.0.1` on a free port, needs no login and no server, and opens your browser. It only reads your project. It runs until you press Ctrl+C. You can also ask your agent to open the dashboard.

```sh
hypercoop dashboard --no-browser
```

This prints the address without opening a tab. To use one browser program, set `HYPERCOOP_BROWSER`.

## What it shows

- **Needs you:** tasks that deserve attention, each with its reason, such as a stalled claim or ready work on the critical path.
- **Tree:** areas from `milestone:` paths and their tasks, with counts per area. Arrow keys, Home, End and Enter work.
- **Map:** the task graph from left to right, with the critical path drawn thick. Select a task to dim everything except what it waits on and what it unlocks. The team dashboard also marks tasks added or changed in the latest plan revision.
- **Board:** Ready, In progress, Blocked and Integrated columns, with search and filters. The local dashboard adds Ready to integrate for tasks that passed review.
- **Inspector:** a task's description, state, owner, dependencies, acceptance criteria and files.

It opens on Tree when a task has an area and on Board otherwise, then remembers your choice. Each start of `hypercoop dashboard` uses a new address, so choices and moved tasks reset.

A value of `n/d` means the data is not available. Changes appear on their own, and changed tasks stay marked until you hover, focus or select them. Animations follow your reduced-motion setting.

## Move around the map

- Drag the background to pan and a task to move it. Zoom with the wheel from 25% to 400%.
- **Fit** shows the whole graph. **Reset layout** undoes your moves.
- With the map focused, arrow keys pan, `+` and `-` zoom and `0` fits.
- There is no pinch gesture on touch screens.

Moved tasks are stored in your browser only, per address. The team dashboard keeps them while its server address stays the same.

## Team sessions

A project linked to a team session has a second, signed-in view. Open it with `hypercoop session open`; see [Team sessions](/hyperai/docs/coop/sessions/#follow-the-work).
