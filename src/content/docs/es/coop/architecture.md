---
title: Cómo funciona
description: Cómo está hecho Hypercoop, de los contratos y el reparto a la integración y las sesiones de equipo.
order: 30
group: A fondo
---
Lee esto para entender qué guarda Hypercoop, qué decide y qué queda en manos de tu cliente y de Git. Hypercoop es un único binario en Rust con dos interfaces, una CLI y un servidor MCP por stdio.

```sh
hypercoop status
```

## Principios

- Los contratos son la fuente de verdad del trabajo.
- Hypercoop planifica, lleva la cuenta y comprueba. Tu cliente arranca los agentes.
- Git sigue al mando del código. El estado local vive en `.hypercoop/`.

## Contratos y reparto

`validate` comprueba las dependencias, los archivos declarados y las referencias a criterios. La huella usada para aprobar y para las sesiones ignora los finales de línea y las marcas de casilla, así que cerrar una tarea no la invalida. `dispatch` calcula el camino crítico y el mayor conjunto de tareas con archivos distintos.

## Worktrees y reclamaciones

Una reclamación anota una reserva en `.hypercoop/` y crea un worktree en una rama. Añade las carpetas de estado de Hypercoop a `.git/info/exclude`. En las tareas de investigación toma una foto del árbol de trabajo para detectar cambios posteriores.

## Comprobación de integración

`complete` predice el merge con `git merge-tree`, ejecuta los tests en un worktree temporal y confirma que ni `main` ni la rama de la tarea se han movido. Solo entonces integra el commit probado.

## Sesiones de equipo

`hypercoop serve` es un servidor HTTP con almacenamiento SQLite en loopback; un túnel aporta HTTPS. Una sesión guarda la identidad del repositorio y un plan validado. Cada miembro tiene su credencial y el servidor solo guarda resúmenes criptográficos de los secretos. Reclamar una tarea ocupada devuelve un conflicto. Los merges ocurren en el clon del anfitrión y `session complete` registra el commit.

## Organización del código

| Ruta | Función |
| --- | --- |
| `src/main.rs`, `src/mcp.rs` | Interfaces CLI y MCP |
| `src/specs.rs`, `src/contracts.rs` | Líneas de tarea y validación de contratos |
| `src/dispatch.rs`, `src/graph.rs` | Estrategia y grafo de tareas |
| `src/state.rs`, `src/worktree.rs` | Reclamaciones, revisiones, merges |
| `src/blueprints.rs`, `src/emitters/` | Habilidades y perfiles por cliente |
| `src/session_*.rs` | Sesiones de equipo |
| `src/local_board.rs`, `src/dashboard/` | Paneles |

El [ARCHITECTURE.md](https://github.com/Helix128/hypercoop/blob/main/ARCHITECTURE.md) del repositorio entra en más detalle para quien contribuye.
