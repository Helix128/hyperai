---
title: Arquitectura
description: "Cómo está construido Hypercoop: contratos, dispatch, worktrees, revisión, compuerta de merge y sesiones compartidas."
order: 30
group: Arquitectura
---
Hypercoop es un binario en Rust que expone un único conjunto de operaciones mediante dos interfaces: una CLI y un servidor MCP por stdio. El código está en [GitHub](https://github.com/Helix128/hypercoop).

## Principios

- Los contratos son la fuente de verdad: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`.
- Hypercoop no ejecuta clientes de IA. El cliente inicia a los agentes; Hypercoop planifica, registra y controla el paso.
- Git sigue siendo la autoridad sobre el código. El estado vive en `.hypercoop/`, y el servidor de una sesión compartida guarda solo metadatos de coordinación.

## Módulos

| Ruta | Función |
| --- | --- |
| `src/main.rs`, `src/mcp.rs` | Interfaces de CLI y MCP. |
| `src/specs.rs`, `src/contracts.rs` | Analizan las líneas de tareas, validan el grafo y calculan la huella de los contratos. |
| `src/dispatch.rs`, `src/graph.rs` | Estrategia, olas y modelo del grafo de tareas. |
| `src/state.rs`, `src/worktree.rs` | Reservas, registros de QA, worktrees en `hc/tXXX` e integración. |
| `src/config.rs`, `src/approval.rs` | `.hypercoop/config.toml` y aprobación en modo strict. |
| `src/blueprints.rs`, `src/emitters/` | Skills y perfiles de agente embebidos, generados por cliente. |
| `src/setup.rs`, `src/doctor.rs`, `src/update.rs` | Registro de clientes, verificaciones y autoactualización. |
| `src/session_store.rs`, `src/session_server.rs`, `src/session_client.rs` | Sesiones compartidas: estado, servidor HTTP y vínculo del cliente. |
| `src/dashboard/` | HTML, CSS y JavaScript sin frameworks, embebidos en el binario. |

## Flujo basado en contratos

Discovery produce los tres contratos; `validate` comprueba que las dependencias de las tareas, los alcances de archivos y las referencias `AC-XXX` sean coherentes. El modo strict agrega un paso de aprobación humana. El hash de los contratos normaliza los finales de línea e ignora las casillas marcadas, de modo que integrar una tarea no invalida el vínculo con una sesión.

## Dispatch

`dispatch` calcula la ruta crítica y el mayor conjunto de tareas con `files:` disjuntos. Elige entre un worker más un revisor, o bien olas paralelas en orden de productor a consumidor, limitadas por `impl_max_parallel`. Las tareas de investigación usan un tope distinto y más alto, modelos más económicos y contextos limpios. Las entradas de configuración prevalecen sobre la recomendación del plan.

## Worktrees y reservas

`claim` registra una reserva y crea un worktree bajo `worktree_dir` en la rama `hc/tXXX`. Se rechazan los alcances de archivos que se solapan entre reservas activas, salvo que se pase `--allow-overlap`. Las reservas de investigación toman una instantánea del árbol de trabajo, y `complete` rechaza la tarea si cambiaron archivos fuera de `.hypercoop/`.

## Revisión y compuerta de merge

El paquete de QA contiene los criterios, las pistas de pruebas y, en las tareas con boost, el plan de desafío. El revisor no ve ningún rastro del worker. Un resultado aprobado se registra con `record-qa`; los fallos devuelven los hallazgos al worker hasta alcanzar `max_qa_retries`, y entonces la tarea se escala.

`complete` predice el merge con `git merge-tree`, ejecuta el comando de pruebas opcional en un worktree temporal y solo entonces actualiza `main`. La integración local toma una instantánea de ambos IDs de commit bajo un bloqueo y vuelve a comprobar la referencia de la tarea antes de actualizar el checkout.

## Sesiones compartidas

`hypercoop serve` ejecuta un servidor HTTP de una sola instancia con almacenamiento SQLite en loopback; el HTTPS lo aporta un túnel delante. Una sesión tiene un nombre único, una identidad de repositorio normalizada y una instantánea validada de las tareas. Los miembros son host o participante, cada uno con su propia credencial. Solo se guardan los digests de los secretos aleatorios. Las reservas y las finalizaciones son transacciones, y una reserva devuelve un conflicto si otra máquina tiene la tarea.

La autoridad de merge permanece en Git: el host integra en local y luego registra el commit con `session complete --qa-passed`. El dashboard se autentica con una cookie `HttpOnly`, `SameSite=Strict` obtenida por inicio de sesión o con un ticket de un solo uso de 60 segundos incluido en el fragmento de la URL. El dashboard de administración es una superficie aparte, con su propio tipo de ticket y token CSRF. Consulta [Sesiones compartidas](/hyperai/es/docs/coop/sessions/) para la operación.

## Plataformas

Linux (amd64 y arm64, glibc 2.35 o superior) es la plataforma completa. Windows 11 en amd64 es una plataforma cliente; los comandos de servidor y administración se niegan a ejecutarse allí. macOS no es compatible.

## Siguiente

- [Flujos de trabajo](/hyperai/es/docs/coop/workflows/)
- [Referencia de CLI y MCP](/hyperai/es/docs/coop/reference/cli-mcp/)
