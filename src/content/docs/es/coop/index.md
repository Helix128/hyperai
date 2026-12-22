---
title: Hypercoop
description: Planifica una función con tu agente, constrúyela en worktrees aislados e intégrala tras revisarla.
order: 1
group: Inicio
---
Con Hypercoop conviertes una petición en tareas que tus agentes pueden hacer y un revisor puede comprobar. Lo usas desde Claude Code, Codex CLI, Antigravity u OpenCode mediante MCP, o ejecutas tú la CLI `hypercoop`.

```sh
hypercoop dispatch
hypercoop ready
```

Estos dos comandos muestran qué tareas pueden empezar ya y cuántas pueden ir a la vez.

## Cómo funciona

1. Tu agente pregunta lo que no puede deducir del código y escribe tres archivos del proyecto, los contratos: `docs/PRD.md` con criterios de aceptación numerados, `docs/ARCHITECTURE.md` con las interfaces y `docs/TASKS.md` con un grafo de tareas.
2. Cada tarea de implementación se reclama en su propio worktree de Git.
3. Un revisor que no ha visto la conversación de quien implementa compara el diff con los criterios de aceptación.
4. `hypercoop complete` comprueba la integración propuesta, ejecuta tus tests si se los das y actualiza `main`.

Tu cliente arranca los agentes y controla sus permisos. Hypercoop guarda el plan y las reclamaciones, prepara la revisión y hace la comprobación de integración. Nunca arranca un cliente.

Todo funciona en una sola máquina sin servidor. La [sesión de equipo](/hyperai/es/docs/coop/sessions/) es opcional.

Hypercoop tiene licencia GPL-3.0 y su código está en [GitHub](https://github.com/Helix128/hypercoop). Funciona por sí solo. Si además usas [Hypercompact](/hyperai/es/docs/compact/), una revisión puede llevar el ID de recuperación de un original guardado.

## Siguiente paso

[Instala Hypercoop](/hyperai/es/docs/coop/install/).
