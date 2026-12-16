---
title: Hypercoop
description: Planificación de tareas basada en contratos, worktrees aislados y merges revisados para agentes de código, por MCP o por CLI.
order: 1
group: Inicio
---
Hypercoop convierte una solicitud de funcionalidad en criterios de aceptación, un grafo de tareas, worktrees de Git aislados y un paquete de revisión. Verifica el merge propuesto antes de actualizar `main`. Lo usas desde Claude Code, Codex CLI, Antigravity u OpenCode a través de MCP, o ejecutas la CLI `hypercoop` directamente. Tiene licencia GPL-3.0 y el código está en [GitHub](https://github.com/Helix128/hypercoop).

Hypercoop no inicia clientes de IA. Tu cliente lanza a los workers y controla sus permisos. Hypercoop aporta el plan, las reservas, el insumo de revisión y la compuerta de merge.

## Cómo funciona

1. **Contratos.** Discovery escribe tres archivos en el proyecto: `docs/PRD.md` con criterios de aceptación numerados (`AC-001`, `AC-002`, ...), `docs/ARCHITECTURE.md` con interfaces y límites, y `docs/TASKS.md` con un grafo de tareas.
2. **Dispatch.** `hypercoop dispatch` y `hypercoop ready` leen el grafo y recomiendan qué puede correr en paralelo y en qué orden.
3. **Worktrees.** Cada tarea de implementación reservada obtiene su propio worktree de Git en una rama llamada `hc/tXXX` (por ejemplo `hc/t001`).
4. **Revisión.** `hypercoop qa-packet` arma un paquete con los criterios, el diff y pistas de pruebas. Un revisor en un contexto limpio registra un veredicto.
5. **Compuerta de merge.** `hypercoop complete` verifica el merge propuesto con `git merge-tree`, ejecuta opcionalmente tu comando de pruebas y luego actualiza `main`.

Consulta [Flujos de trabajo](/hyperai/es/docs/coop/workflows/) para ver cada paso en detalle.

## Modos

| Modo | Comportamiento |
| --- | --- |
| `auto` | Predeterminado. Los contratos válidos avanzan sin un paso de aprobación humana. |
| `strict` | Una persona debe ejecutar `hypercoop approve` después de que cambien los contratos. |

Consulta o cambia el modo con `hypercoop mode [auto|strict]`. El modo se guarda como `mode` en `.hypercoop/config.toml`; consulta la [referencia](/hyperai/es/docs/coop/reference/cli-mcp/#configuración).

## Siguientes pasos

- [Instalación](/hyperai/es/docs/coop/install/): instalador, configuración por proyecto y archivos de cliente.
- [Flujos de trabajo](/hyperai/es/docs/coop/workflows/): discovery, dispatch, revisión e integración.
- [Sesiones compartidas](/hyperai/es/docs/coop/sessions/): reservas de equipo y un dashboard.
- [Referencia de CLI y MCP](/hyperai/es/docs/coop/reference/cli-mcp/).
- [Arquitectura](/hyperai/es/docs/coop/architecture/).

Hypercoop funciona por sí solo. Si además usas [Hypercompact](/hyperai/es/docs/compact/), un revisor puede adjuntar a una revisión una referencia de recuperación de Hypercompact con `--hc-ref`. Ninguna herramienta requiere a la otra.
