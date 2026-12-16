---
title: Flujos de trabajo
description: Discovery, grafo de tareas, dispatch, worktrees, revisión aislada y compuerta de merge.
order: 3
group: Guías
---
Esta página sigue una funcionalidad desde la solicitud hasta el merge. Las skills de agente que aparecen abajo son instrucciones que tu cliente carga; no agregan subcomandos a la CLI. Después de actualizar, ejecuta `hypercoop init` de nuevo para que tu cliente las reciba.

## Contratos

Discovery te entrevista en rondas cortas y escribe tres archivos:

| Archivo | Contenido |
| --- | --- |
| `docs/PRD.md` | Criterios de aceptación numerados, `AC-001`, `AC-002`, etcétera. |
| `docs/ARCHITECTURE.md` | Interfaces y límites. |
| `docs/TASKS.md` | Una tarea por línea, con dependencias y alcances de archivos. |

Una línea de tarea se ve así:

```text
- [ ] T001: Add token-bucket limiter | depends: - | accepts: AC-001 | files: src/limiter.rs
- [ ] T002: Wire limiter into middleware | depends: T001 | accepts: AC-002 | files: src/middleware.rs
- [ ] T003: Document limits in the API guide | depends: - | accepts: AC-003 | files: docs/api.md
- [ ] T004: Survey existing limiter crates | depends: - | accepts: AC-001 | class: research
```

Campos opcionales: `class: research` (tarea de solo lectura), `milestone: <name>`, `boost: N` (de 1 a 3, no permitido en tareas de investigación) y `subtasks:` (hasta 20 textos separados por `;`).

Ejecuta `hypercoop validate` para comprobar el grafo y las referencias a criterios. Usa `hypercoop validate --strict` para aplicar las reglas del modo strict.

## Modo auto y modo strict

En modo `auto` (el predeterminado), los contratos válidos avanzan de inmediato. En modo `strict`, una persona debe ejecutar `hypercoop approve [--by <name>]` cuando a los contratos les falta aprobación o han cambiado. Los agentes no deben aprobar en tu nombre. Cambia de modo con `hypercoop mode strict` o `hypercoop mode auto`.

## Despacho

```sh
hypercoop dispatch
hypercoop ready
```

`dispatch` clasifica las tareas pendientes y recomienda una estrategia. Salida típica:

```text
priority: balanced | tasks: 4/4 | critical_path: 2 | waves: 2
impl: strategy=parallel_waves, order=producer_to_consumer, cap=4, tasks=3, max_width=2, gain=1
impl_tiers: worker=standard, qa=standard, escalation=strong, worker_effort=medium, qa_effort=medium
research: cap=12, tasks=1, model_tier=cheapest_viable, effort=low, context=fresh_clean, no_heavy_fork=true
```

- Las tareas de implementación pequeñas, acopladas o secuenciales, o con `files:` vacío, reciben un worker más un revisor aislado (`s_plus_v`).
- Las olas de archivos disjuntos con una ganancia real en la ruta crítica corren en paralelo (`parallel_waves`), en orden de productor a consumidor, limitadas por `impl_max_parallel` (1 a 4).
- Las tareas de investigación corren en contextos limpios y nuevos, limitadas por `research_max_parallel` (1 a 16).
- `--client`, `--client-limit`, `--priority`, `--impl-max` y `--research-max` ajustan el plan; consulta la [referencia de la CLI](/hyperai/es/docs/coop/reference/cli-mcp/#despacho-y-tareas).

Tu cliente puede imponer límites más estrictos que los que recomienda el plan.

## Worktrees

```sh
hypercoop claim T001
```

Reservar una tarea de implementación crea un worktree de Git bajo `worktree_dir` (por defecto `.hypercoop/worktrees`) en una rama llamada `hc/t001`. El worker edita solo ese worktree y hace commit allí. `--no-worktree` reserva sin crear uno, y `--allow-overlap` permite alcances de archivos que se solapan. `hypercoop release T001` devuelve una tarea.

Las tareas de investigación no usan worktree. Su worker escribe los hallazgos en `.hypercoop/artifacts/<TASK_ID>.md`. Al reservar, Hypercoop toma una instantánea del árbol de trabajo fuera de `.hypercoop/`, y `complete` rechaza la tarea si cambiaron otros archivos.

## Revisión

```mermaid
flowchart LR
    Spec["PRD + TASKS (validated)"] --> Disp["dispatch"]
    Disp --> Work["workers (one worktree each)"]
    Work --> QA["QA packet: criteria + diff only"]
    QA -- "fail, up to max_qa_retries" --> Work
    QA -- "pass" --> Gate{"git merge-tree + optional test cmd"}
    Gate -- "clean" --> Main["merge to main, check off task"]
    Gate -- "conflict or red" --> Work
```

```sh
hypercoop qa-packet T001
hypercoop record-qa T001 --result pass --summary "criteria met" --tests "cargo test"
```

El paquete contiene los criterios de aceptación y las pistas de pruebas de la tarea. Entrégale al revisor el diff real (o el artefacto de investigación) junto con el paquete, en un contexto limpio que no incluya la conversación del worker. El revisor debe tener el comando de pruebas exacto y su salida real; las verificaciones omitidas, ignoradas o simuladas necesitan justificación en el PRD.

`record-qa` acepta `--result <pass|fail>`, `--summary` y, opcionalmente, `--tests`, `--findings` y `--hc-ref` repetido. Una revisión fallida devuelve la tarea al worker con los hallazgos. Tras `max_qa_retries` fallos (3 por defecto), la tarea se escala a ti mientras las tareas independientes continúan.

## Compuerta de merge

```sh
hypercoop complete T001 --test-cmd 'cargo test'
```

En las tareas con worktree, `complete` verifica el merge propuesto con `git merge-tree`. Con `--test-cmd` (o `integration_test_cmd` en la configuración) ejecuta el comando en un worktree temporal antes de actualizar `main`. Sin comando, se omite el paso de pruebas. Si todo sale bien, hace el merge, elimina el worktree y la rama, y marca la tarea como hecha en `docs/TASKS.md`. Un conflicto de merge o una prueba fallida deja `main` sin cambios. `--no-merge` y `--skip-qa` están disponibles para casos excepcionales; consulta la [referencia](/hyperai/es/docs/coop/reference/cli-mcp/#despacho-y-tareas).

En cada límite de ola, el lead escribe `.hypercoop/handoff/wave-N.md` (hecho, decisiones, riesgos abiertos, siguiente ola). La siguiente ola parte de ese archivo.

## Skills

| Skill | Uso |
| --- | --- |
| `discovery` | Entrevista y redacta los contratos. Admite un modo grill que registra en `.hypercoop/interview/<slug>.md`. |
| `hypercoop-grill-me` | Resuelve una decisión de diseño a la vez. |
| `hypercoop-teamwork` | Lleva una funcionalidad de punta a punta con un revisor independiente. |
| `hypercoop-swarm` | Reparte entre workers un plan ya validado. |

Pide una skill por su nombre completo:

> Use hypercoop-teamwork to implement account-level rate limits, test HTTP 429 responses and update the guide. Have a separate reviewer check the result.

Roles de agente incluidos con las skills: `architect`, `worker`, `qa-auditor`, `researcher` y `product-analyst`.

## Boost, grafo y decisiones

- **Boost.** Agrega `| boost: 2` a una tarea de implementación para obtener hasta dos rondas de desafío. Un retador en un contexto limpio devuelve una reproducción ejecutable; detente cuando una ronda no encuentre nueva evidencia de fallo. `boost_tasks` aparece en `hypercoop dispatch --json`.
- **Grafo.** `hypercoop graph --edges depends,files,ac,state` imprime un grafo Mermaid. Por defecto, solo dependencias.
- **Decisiones A/B.** `hypercoop ab-eval --save` registra la comparación de dos posiciones juzgadas en ambos órdenes de presentación. Un veredicto que se invierte pasa a ser un empate.
- **Uso.** `hypercoop record-usage` guarda los tokens y el costo medidos; `hypercoop usage` y `hypercoop status` informan los totales.

## Subagentes en segundo plano

Algunos clientes, como OpenCode, ejecutan subagentes en segundo plano. El lead inicia a todos los workers de una ola en un solo lote, espera el aviso de finalización en lugar de sondear, y retoma una tarea fallida continuando la misma sesión hija con los hallazgos de la revisión. Los roles de worker tienen prohibido iniciar más subagentes.
