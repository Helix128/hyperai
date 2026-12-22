---
title: Alternativas
description: Compara Hypercoop con GitHub Spec Kit y Agent Orchestrator.
order: 33
group: A fondo
---
Usa esta página para elegir desde dónde quieres gestionar el trabajo de tus agentes. Las tres herramientas permiten planificar y se diferencian en cómo supervisas la ejecución. La comparación sigue su documentación a diciembre de 2026 y no ordena por velocidad ni coste.

| Empieza por | Cuando quieres | Prueba |
| --- | --- | --- |
| [GitHub Spec Kit](https://github.com/github/spec-kit) (MIT) | Una especificación que guíe la planificación y la implementación, con flujos y extensiones a medida | `specify init` y su [flujo guiado por especificación](https://github.com/github/spec-kit#readme) |
| [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) (Apache-2.0) | Un espacio propio para lanzar y vigilar agentes hasta la revisión del pull request | Su [flujo de escritorio](https://github.com/OrchestratorInc/agent-orchestrator#readme) |
| Hypercoop (GPL-3.0) | Seguir con tu cliente al mando y revisar el grafo de tareas, la entrada de revisión y el merge propuesto desde la CLI o MCP | [Tu primera función](/hyperai/es/docs/coop/usage/) |

## Compáralas en tu proyecto

```sh
hypercoop dispatch
```

Usa el mismo commit, tarea, modelo y tests con cada herramienta. Incluye dos cambios independientes y uno que dependa de ambos. Anota el tiempo, las intervenciones, el consumo total del modelo con reintentos y si un revisor nuevo puede reproducir un test que falla. Repite con un cambio que choque a propósito.
