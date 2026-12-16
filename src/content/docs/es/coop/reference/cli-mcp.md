---
title: Referencia de CLI y MCP
description: "Comandos, flags, herramientas MCP, variables de entorno y claves de .hypercoop/config.toml."
order: 20
group: Referencia
---
Ejecuta `hypercoop <command> --help` para ver la línea de uso de un comando. `hypercoop --version` imprime la versión.

## Comandos de configuración

| Comando | Propósito |
| --- | --- |
| `hypercoop init --target <codex\|claude\|agy\|opencode\|all> [--mode <auto\|strict>] [--force] [--with-git-hook]` | Escribe reglas, skills, perfiles de agente y `.hypercoop/config.toml` en el proyecto. |
| `hypercoop init --global [--target <codex\|claude\|opencode\|all>] [--force]` | Instala reglas, skills y perfiles para todos los proyectos. |
| `hypercoop setup [--target <codex\|claude\|agy\|opencode\|all>] [--local\|--global] [--optimize] [--dry-run] [--force]` | Registra el servidor MCP en un cliente. |
| `hypercoop doctor [--target <codex\|claude\|agy\|opencode\|all>]` | Comprueba el registro y los perfiles. |
| `hypercoop status [--json]` | Informa el estado de contratos y perfiles, incluidos los perfiles modificados. |
| `hypercoop update [--version <TAG>]` | Reemplaza el binario con un release. |
| `hypercoop mcp` | Ejecuta el servidor MCP por stdio. Los clientes lo inician por ti. |

El destino `all` es Codex, Claude y Antigravity. OpenCode es opcional.

## Despacho y tareas

| Comando | Propósito |
| --- | --- |
| `hypercoop validate [--strict]` | Valida el PRD, la arquitectura y el grafo de tareas. El código de salida 0 significa que el trabajo puede continuar. |
| `hypercoop approve [--by <name>]` | Aprobación humana de los contratos en modo strict. |
| `hypercoop mode [<auto\|strict>]` | Muestra o define el modo de trabajo. |
| `hypercoop dispatch [--client <codex\|claude\|opencode\|agy>] [--client-limit <N>] [--priority <balanced\|time\|quota>] [--impl-max <N>] [--research-max <N>] [--json]` | Recomienda una estrategia y olas. |
| `hypercoop graph [--format mermaid] [--edges depends,files,ac,state]` | Imprime el grafo de tareas. Aristas por defecto: `depends`. |
| `hypercoop ready [--max <N>] [--json]` | Lista las tareas cuyas dependencias están terminadas. |
| `hypercoop claim <TASK_ID> [--owner <name>] [--no-worktree] [--allow-overlap] [--json]` | Reserva una tarea y crea su worktree en `hc/tXXX`. |
| `hypercoop release <TASK_ID> [--force] [--json]` | Libera una reserva. |
| `hypercoop qa-packet <TASK_ID> [--json]` | Arma el paquete de revisión. |
| `hypercoop record-qa <TASK_ID> --result <pass\|fail> --summary <text> [--tests <cmd>] [--findings <text>] [--hc-ref <SPEC>]... [--json]` | Registra un veredicto de revisión. |
| `hypercoop record-usage <TASK_ID> [--role] [--model] [--model-tier] [--effort] [--input-tokens N] [--output-tokens N] [--cache-read-tokens N] [--cache-creation-tokens N] [--usd F] [--quota F] [--json]` | Registra el uso medido. |
| `hypercoop usage [--task <TASK_ID>] [--json]` | Muestra el uso registrado. |
| `hypercoop complete <TASK_ID> [--no-merge] [--skip-qa] [--test-cmd <CMD>] [--json]` | Ejecuta la compuerta de merge e integra. |
| `hypercoop ab-eval [--save] [--json]` | Registra una comparación ciega en dos órdenes. |
| `hypercoop ab-eval show <DECISION_ID> [--json]` | Muestra una decisión guardada. |

## Comandos de sesión y servidor

| Comando | Propósito |
| --- | --- |
| `hypercoop serve [--listen <address>] [--db <path>] --admin-token-file <path>` | Ejecuta el servidor de sesiones compartidas (Linux). |
| `hypercoop session create\|join --server <origin> --name <name> --owner <owner> [--secret-file <path>] [--no-browser]` | Crea (Linux) o se une a una sesión. |
| `hypercoop session trust <origin>` | Agrega un origen HTTPS a la lista de confianza. |
| `hypercoop session leave\|rotate\|dashboard\|open` | Desvincula, rota la invitación, imprime las credenciales del dashboard o abre el dashboard. |
| `hypercoop session revoke <MEMBER_ID>` | Revoca a un miembro. |
| `hypercoop session plan check\|push [--release-claims] [--json]` | Previsualiza o envía una revisión del plan. |
| `hypercoop session progress <TASK_ID> [--subtasks 1,2] [--percent N] [--note TEXT] [--json]` | Informa el progreso de una tarea reservada. |
| `hypercoop session complete <TASK_ID> --commit <SHA> --integration-ref <ref> --qa-passed` | Registra un commit integrado. |
| `hypercoop admin list [--json]`, `admin delete <name>`, `admin dashboard`, cada uno con `[--server <origin>] [--secret-file <path>]` | Comandos del dueño del servidor (Linux). |

Consulta [Sesiones compartidas](/hyperai/es/docs/coop/sessions/) para ver el comportamiento.

## Herramientas MCP

Registra el servidor con `hypercoop setup`. `hypercoop mcp` lista estas herramientas:

| Herramienta | Equivalente en la CLI |
| --- | --- |
| `validate_specs` | `validate` |
| `get_next_task` | siguiente tarea disponible |
| `get_ready_tasks` | `ready` |
| `dispatch_plan` | `dispatch` |
| `evaluate_ab` | `ab-eval` |
| `claim_task` | `claim` |
| `get_qa_packet` | `qa-packet` |
| `record_qa` | `record-qa` |
| `record_usage` | `record-usage` |
| `complete_task` | `complete` |
| `release_task` | `release` |
| `session_create`, `session_join` | `session create`, `session join` |
| `session_connect` | formulario local en el navegador para crear o unirse (`action` es `create`, `join` o `status`) |
| `session_plan` | `session plan` |
| `session_progress` | `session progress` |
| `open_dashboard` | `session open` |

Con una sesión vinculada, `get_ready_tasks`, `claim_task` y `release_task` usan el estado compartido.

## Configuración

`init` crea `.hypercoop/config.toml`. Las claves desconocidas se rechazan.

```toml
schema_version = 1
mode = "auto"
max_parallel = 6
max_qa_retries = 3
worktree_dir = ".hypercoop/worktrees"
impl_max_parallel = 4
research_max_parallel = 12
dispatch_priority = "balanced"
# client_concurrency_limit = 8
# integration_test_cmd = "cargo test"
```

| Clave | Valor por defecto | Significado |
| --- | --- | --- |
| `schema_version` | `1` | Debe ser `1`. |
| `mode` | `auto` | `auto` o `strict`. |
| `max_parallel` | `6` | Tope heredado; debe ser mayor que 0. |
| `max_qa_retries` | `3` | Revisiones fallidas antes de escalar; debe ser mayor que 0. |
| `worktree_dir` | `.hypercoop/worktrees` | Ruta relativa para los worktrees de tareas; sin `..`. |
| `impl_max_parallel` | `4` | Tope de workers de implementación en paralelo, de 1 a 4. |
| `research_max_parallel` | `12` | Tope de workers de investigación, de 1 a 16. |
| `dispatch_priority` | `balanced` | `balanced`, `time` o `quota`. |
| `client_concurrency_limit` | sin definir | Límite de clientes activos, al menos 1. |
| `integration_test_cmd` | sin definir | Comando que ejecuta la compuerta de merge; no debe estar vacío. |
| `[dashboard] auto_open` | `true` | Abre el dashboard cuando `hypercoop mcp` inicia en un proyecto vinculado. |

### Ajustes por rol

Sobrescribe el modelo y el esfuerzo por rol y cliente. Los roles son `architect`, `qa-auditor`, `worker`, `product-analyst` y `researcher`; los clientes son `claude`, `codex` y `opencode`. Ambos campos son opcionales. `effort` es `low`, `medium`, `high`, `xhigh` o `max`.

```toml
[roles.worker.claude]
model = "sonnet"
effort = "medium"

[roles.worker.opencode]
model = "anthropic/claude-sonnet-5-5"
effort = "medium"
```

Los nombres de modelo de Claude y Codex usan de 1 a 64 letras ASCII, dígitos, `.`, `-` o `_`. Los modelos de OpenCode usan `provider/model` con un máximo de 96 caracteres. Los valores no válidos hacen que `init` y `status` fallen sin escribir archivos. Ejecuta `init` del proyecto para aplicar los cambios. El `init` global ignora las elecciones del proyecto.

## Variables de entorno

| Variable | Usada por |
| --- | --- |
| `HYPERCOOP_VERSION`, `HYPERCOOP_INSTALL_DIR`, `HYPERCOOP_SKIP_SETUP` | `scripts/install.sh` |
| `HYPERCOOP_NO_BROWSER` | Omite la apertura automática del dashboard. |
| `HYPERCOOP_BROWSER` | Único lanzador de navegador que se intentará. |
| `XDG_CONFIG_HOME` | Ubicación de `<config>/hypercoop/`; si no está definida, se usa `~/.config`. |
