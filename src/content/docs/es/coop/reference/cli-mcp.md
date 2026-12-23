---
title: Referencia de CLI y MCP
description: Comandos, opciones, herramientas MCP, claves de configuración, variables de entorno y archivos.
order: 20
group: Referencia
---
Consulta aquí cualquier comando, herramienta, clave o archivo. `hypercoop --help` imprime las líneas de uso y `hypercoop --version`, la versión.

```sh
hypercoop --help
hypercoop session --help
```

## Comandos de configuración

| Comando | Para qué |
| --- | --- |
| `init --target <codex\|claude\|agy\|opencode\|all> [--mode <auto\|strict>] [--force] [--with-git-hook]` | Escribe reglas, habilidades, perfiles, contratos iniciales y configuración en el proyecto. `--with-git-hook` añade un hook pre-commit que ejecuta `validate`. |
| `init --global [--target <codex\|claude\|opencode\|all>] [--force]` | Los instala para todos los proyectos. |
| `setup [--target <codex\|claude\|agy\|opencode\|all>] [--local\|--global] [--in-settings] [--optimize] [--dry-run] [--force]` | Registra el servidor MCP. `--in-settings` usa los archivos de ajustes de Claude Code en lugar de una carpeta de plugin. `--optimize` además limpia worktrees obsoletos y configura las cachés de compilación que encuentre. |
| `doctor [--target <codex\|claude\|agy\|opencode\|all>]` | Comprueba el registro y los perfiles. |
| `status [--json]` | Muestra contratos, perfiles y tareas. |
| `update [--version <TAG>]` | Sustituye el binario por una versión publicada. |
| `uninstall [--target <codex\|claude\|agy\|opencode\|all>] [--dry-run] [--yes] [--force] [--purge]` | Quita lo que Hypercoop instaló para tu usuario. Consulta [Desinstalar](/hyperai/es/docs/coop/install/#desinstalar). |
| `mcp` | Ejecuta el servidor MCP por stdio. Lo arranca tu cliente. |

Todos los comandos empiezan por `hypercoop`. El destino `all` no incluye OpenCode, salvo en `uninstall`.

## Comandos de tareas

| Comando | Para qué |
| --- | --- |
| `validate [--strict]` | Comprueba los contratos. El código de salida 0 indica que se puede avanzar. |
| `approve [--by <name>]` | Una persona aprueba los contratos en modo strict. |
| `mode [<auto\|strict>]` | Muestra o cambia el modo. |
| `dispatch [--client <codex\|claude\|opencode\|agy>] [--client-limit <N>] [--priority <balanced\|time\|quota>] [--impl-max <N>] [--research-max <N>] [--json]` | Recomienda estrategia y oleadas. |
| `graph [--format <mermaid\|tree>] [--edges depends,files,ac,state]` | Imprime el grafo. `--edges` vale para Mermaid; por defecto `depends`. |
| `ready [--max <N>] [--json]` | Lista las tareas con dependencias hechas. |
| `claim <TASK_ID> [--owner <name>] [--no-worktree] [--allow-overlap] [--json]` | Reclama una tarea y crea su worktree. |
| `release <TASK_ID> [--force] [--json]` | Libera una reclamación. Se niega si hay trabajo sin commit o sin integrar; `--force` lo descarta. |
| `qa-packet <TASK_ID> [--json]` | Prepara la entrada de la revisión. |
| `record-qa <TASK_ID> --result <pass\|fail> --summary <text> [--tests <cmd>] [--findings <text>] [--hc-ref <SPEC>]... [--json]` | Registra un veredicto. `SPEC` es un ID de recuperación de Hypercompact, `<id>:<first>:<last>` o JSON. |
| `record-usage <TASK_ID> [--role <name>] [--model <name>] [--model-tier <tier>] [--effort <level>] [--reason <text>] [--input-tokens N] [--output-tokens N] [--cache-read-tokens N] [--cache-creation-tokens N] [--usd F] [--quota F] [--json]` | Registra el consumo medido. |
| `usage [--task <TASK_ID>] [--json]` | Muestra el consumo registrado. |
| `complete <TASK_ID> [--no-merge] [--skip-qa] [--test-cmd <CMD>] [--json]` | Comprueba e integra. `--no-merge` solo marca la tarea; `--skip-qa` omite la revisión obligatoria. |
| `dashboard [--no-browser]` | Sirve el panel local. |

## Comandos de sesión y servidor

| Comando | Para qué |
| --- | --- |
| `serve [--listen <address>] [--db <path>] --admin-token-file <path>` | Ejecuta el servidor. |
| `session create\|join --server <origin> --name <name> --owner <owner> [--secret-file <path>] [--no-browser]` | Crea o se une a una sesión. |
| `session trust <origin>` | Confía en un servidor HTTPS. |
| `session leave\|rotate\|dashboard\|open` | Desenlaza, rota la invitación, imprime credenciales o abre el panel. |
| `session revoke <MEMBER_ID>` | Revoca a un miembro. |
| `session plan check\|push [--release-claims] [--json]` | Previsualiza o aplica una revisión del plan. |
| `session progress <TASK_ID> [--subtasks 1,2] [--percent N] [--note TEXT] [--json]` | Informa del avance. |
| `session complete <TASK_ID> --commit <SHA> --integration-ref <ref> --qa-passed` | Registra una tarea integrada. |
| `admin list [--json]`, `admin delete <name>`, `admin dashboard`, con `[--server <origin>] [--secret-file <path>]` | Administra sesiones. |

## Herramientas MCP

| Herramienta | Equivalente en CLI |
| --- | --- |
| `validate_specs` | `validate` |
| `get_next_task` | avance y primera tarea pendiente que puede empezar |
| `get_ready_tasks` | `ready` |
| `dispatch_plan` | `dispatch` |
| `claim_task` | `claim` |
| `get_qa_packet` | `qa-packet` |
| `record_qa` | `record-qa` |
| `record_usage` | `record-usage` |
| `complete_task` | `complete` |
| `release_task` | `release` |
| `open_dashboard` | abre el panel local |
| `session_connect` | formulario en el navegador para crear o unirse (`action`: `create`, `join`, `status`) |
| `session_create`, `session_join` | `session create`, `session join` |
| `session_plan` | `session plan` |
| `session_progress` | `session progress` |

Las tres últimas filas aparecen cuando el servidor ha visto un proyecto enlazado. Funcionan si se llaman por su nombre.

## Configuración

`init` crea `.hypercoop/config.toml`. Las claves desconocidas se rechazan.

| Clave | Por defecto | Significado |
| --- | --- | --- |
| `schema_version` | `1` | Debe ser `1`. |
| `mode` | `auto` | `auto` o `strict`. |
| `max_parallel` | `6` | Límite heredado, mayor que 0. |
| `max_qa_retries` | `3` | Revisiones fallidas antes de escalar, mayor que 0. |
| `worktree_dir` | `.hypercoop/worktrees` | Ruta relativa de los worktrees, sin `..`. |
| `impl_max_parallel` | `3` | Agentes de implementación en paralelo, de 1 a 4. Tu ordenador puede [bajarlo](/hyperai/es/docs/coop/workflows/#reparto). Antes de la 2.1.0 el valor era `4`, y los archivos existentes lo conservan. |
| `research_max_parallel` | `12` | Agentes de investigación, de 1 a 16. |
| `dispatch_priority` | `balanced` | `balanced`, `time` o `quota`. |
| `client_concurrency_limit` | sin definir | Límite de agentes de tu cliente, mínimo 1. |
| `integration_test_cmd` | sin definir | Comando de tests de la comprobación de integración. En Windows usa sintaxis `cmd`. |
| `[dashboard] auto_open` | `true` | Se acepta, sin efecto. |

### Configuración por rol

Los roles son `architect`, `qa-auditor`, `worker`, `product-analyst` y `researcher`. Los clientes son `claude`, `codex` y `opencode`.

```toml
[roles.worker.claude]
model = "sonnet"
effort = "medium"

[roles.worker.codex]
model = "gpt-6.1-terra"
effort = "medium"

[roles.worker.opencode]
model = "anthropic/claude-sonnet-5-6"
effort = "medium"
```

Los dos campos son opcionales. `effort` es `low`, `medium`, `high`, `xhigh` o `max`. Los nombres de modelo de Claude Code y Codex CLI tienen de 1 a 64 letras, dígitos, `.`, `-` o `_`; OpenCode usa `provider/model`, hasta 96 caracteres. Un valor no válido en cualquier parte del archivo detiene los comandos que lo leen, como `validate`, `ready`, `status` e `init`. Ejecuta `init` en el proyecto para aplicar cambios; el `init` global los ignora.

Sin configuración, los perfiles de Claude Code y OpenCode parten de Opus para `architect`, Haiku para `researcher` y Sonnet para el resto, todos en `medium`, y el agente principal puede cambiarlos por tarea. En OpenCode se escriben como `anthropic/claude-opus-5-6`, `anthropic/claude-haiku-5-5` y `anthropic/claude-sonnet-5-6`. Los perfiles de Codex CLI no fijan modelo ni esfuerzo, porque Codex aplica el perfil por encima de la petición: una entrada `[roles.<id>.codex]` lo deja fijo. Codex usa entonces `agents.default_subagent_model` de su propia configuración, que muestra `hypercoop doctor --target codex`, o el modelo de la sesión. Esa clave es el valor por defecto de todos los subagentes de Codex, no solo de los de Hypercoop, así que Hypercoop nunca la escribe. Los perfiles de versiones antiguas pueden seguir fijando el esfuerzo; `hypercoop init --target codex --force` los reemplaza, junto con tus otras ediciones en archivos de Hypercoop. En OpenCode, `effort` pasa a ser la variante del modelo (`model#effort`) y se ignora sin `model`.

## Variables de entorno

| Variable | Efecto |
| --- | --- |
| `HYPERCOOP_VERSION` | Instalador: una etiqueta `v*`. Por defecto, la última. |
| `HYPERCOOP_INSTALL_DIR` | Instalador y `update` en Linux: directorio de destino. |
| `HYPERCOOP_SKIP_SETUP` | Instalador: instala solo el binario. |
| `HYPERCOOP_REPO` | Instalador: `owner/repo` del que descargar. |
| `HYPERCOOP_HOME` | Directorio personal usado en la configuración global. |
| `HYPERCOOP_BROWSER` | El único navegador que se intenta abrir. |
| `XDG_CONFIG_HOME` | Base de `<config>/hypercoop/`. Por defecto `~/.config`. |

## Archivos

| Cliente | Archivos del proyecto | Configuración MCP |
| --- | --- | --- |
| Codex CLI | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.codex/agents/` | `.codex/config.toml`; global: `~/.codex/config.toml` |
| Claude Code | `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/settings.json` | `.mcp.json`; global: `~/.claude/skills/hypercoop/`, o `~/.claude.json` |
| Antigravity | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.agents/agents/` | `~/.gemini/config/mcp_config.json` |
| OpenCode | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.opencode/agents/` | `opencode.jsonc` u `opencode.json` |

Dentro de `.hypercoop/`, `interview/` guarda las notas de entrevista, `artifacts/` los resultados de investigación, `worktrees/` los worktrees de tareas, `handoff/` las notas de oleada y `local/` los archivos personales.
