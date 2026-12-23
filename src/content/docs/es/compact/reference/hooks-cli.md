---
title: Referencia de comandos
description: Todos los comandos y opciones de hypercomp, el servidor de skills, el aviso de sesión y las variables de entorno.
order: 20
group: Referencia
---

Consulta qué admite cada comando de `hypercomp`. Los mismos comandos sirven para los cuatro clientes.

```sh
hypercomp status --json
```

## Comandos

| Comando | Para qué sirve |
| --- | --- |
| `install`, `uninstall` | Añadir o quitar la configuración de un cliente. |
| `status`, `doctor` | Ver qué está instalado y dónde se guarda el estado. |
| `show`, `search`, `around`, `facts` | Recuperar e inspeccionar originales guardados. |
| `stats`, `sessions` | Contadores y sesiones registradas. |
| `skills` | Buscar y cargar skills; ejecutar el servidor MCP. |
| `update`, `version` | Actualizar, o mostrar la versión (`-v`, `--version`). |
| `claude`, `codex`, `agy`, `opencode` | Iniciar un cliente o ejecutar para él los comandos anteriores. |
| `proxy` | [Relay de la API de Codex](/hyperai/es/docs/compact/reference/proxy/). |

Las integraciones llaman a `handle` y `exec`. `hooks` es un alias que se mantiene por compatibilidad: `hypercomp hooks status` es lo mismo que `hypercomp status`.

Sin argumentos, o con `all`, `uninstall` quita todos los clientes y el binario, como se explica en la [instalación](/hyperai/es/docs/compact/install/).

## Instalación y estado

```text
hypercomp install [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [--mode observe|compact] [--skill] [--tui] [--in-settings]
hypercomp uninstall [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [-y|--yes] [--purge]
hypercomp status [--scope user|project] [--dir PATH] [--json]
hypercomp doctor [--json]
hypercomp stats [--session ID] [--agent AGENT] [--dir PATH]
hypercomp sessions [--agent AGENT] [--dir PATH] [--json]
```

| Opción | Significado |
| --- | --- |
| `--scope` | `user` (por defecto) o `project`. |
| `--dir PATH` | Trabajar sobre otro directorio. |
| `--mode` | `compact` (por defecto) acorta. `observe` solo cuenta. Sin esta opción, una instalación existente conserva su modo. |
| `--in-settings` | En Claude Code, usar los archivos de ajustes en lugar de la carpeta de plugin. |
| `--skill` | Instalar también la skill de respuesta. |
| `--tui` | Abrir el menú de instalación. |
| `-y`, `--yes` | Omitir la confirmación al desinstalar todo. |
| `--purge` | Al desinstalar todo, borrar también los originales guardados y las estadísticas. |
| `--json` | Salida para máquinas. |
| `--agent` | `claude`, `codex`, `agy` u `opencode`. |

## Recuperación y búsqueda

```text
hypercomp show <REF_ID> [--lines FIRST:LAST] [--session ID] [--agent AGENT] [--dir PATH]
hypercomp facts <REF_ID> [--dir PATH] [--session ID] [--agent AGENT]
hypercomp search <REF_ID> [--dir PATH] [--regex|--related] [--kind diagnostics|paths|symbols] [--limit N] [--after LINE] [--] [QUERY]
hypercomp around <REF_ID> [--dir PATH] [--context N] [search options] [--] [QUERY]
```

- `search` busca texto literal y distingue mayúsculas. `--regex` usa RE2. `--related` ordena las líneas según las palabras de una pregunta. `--kind` sin consulta lista las líneas candidatas de ese tipo. Las deduce del texto de cada línea, así que para encontrar un identificador exacto o un formato poco habitual, búscalo literalmente o con `--regex`.
- `around` añade 2 líneas a cada lado; `--context` admite de 0 a 20.
- Una página tiene hasta 10 coincidencias (`--limit` de 1 a 50) y 8 KiB de texto. Pasa el `next_after` devuelto a `--after` para continuar.
- Si un rango de líneas no cabe en una página, se indican sus límites; léelo con `show --lines`.
- Pon `--` antes de una consulta que empiece por guion.

## El servidor de skills

La instalación registra `hypercompact-skills`, un servidor MCP con `skill_search` y `skill_open`. Carga solo las partes de una skill que pide el agente.

```text
hypercomp skills <sync|list|search|tree|open> [--roots CSV] [--db PATH] [--json]
hypercomp skills mcp [--roots CSV] [--db PATH] [--evidence-workspace DIR]
hypercomp skills vault [--roots CSV] [--keep CSV] [--vault-dir PATH] [--dry-run]
hypercomp skills unvault [--vault-dir PATH]
```

Por defecto lee `.claude/skills`, `.agents/skills`, `.gemini/skills` y `skills` en el proyecto, y `.claude/skills`, `.agents/skills`, `.gemini/skills` y `.gemini/config/skills` en tu directorio personal. `search` admite `--limit` (por defecto 5); `open` admite `--nodes` y `--max-tokens`.

`skills vault` **mueve** los directorios de skills de esos lugares a `~/.hypercompact/skills-vault`, de modo que los clientes dejan de listarlas y el servidor las sigue encontrando. Ejecútalo antes con `--dry-run`. `skills unvault` las devuelve a su sitio.

Con `--evidence-workspace`, el servidor ofrece además una herramienta `artifact_evidence` de solo lectura para ese proyecto. Lee los originales que guardan los hooks y plugins; para la salida del relay usa `hypercomp codex show`, `search`, `around` o `facts`. Pasa el ID de recuperación como `ref`, y opcionalmente `query`, `regex`, `related`, `kind`, `context` o `after`.

```sh
hypercomp skills mcp --evidence-workspace /absolute/path/to/project
```

## El aviso de sesión

Al empezar una sesión se indica al agente cómo recuperar salida y que use `skill_search` y `skill_open` para las skills, también las que nombres, en lugar de la lista de skills del cliente o de leer `SKILL.md`. A los agentes de Claude Code y Codex CLI se les pide además que empiecen por el resultado y respondan con concisión.

## Variables de entorno

| Variable | Efecto |
| --- | --- |
| `HC_HOOKS_STATE_DIR` | Dónde van los originales guardados. Ruta absoluta. |
| `HC_CODEX_STATE_DIR` | Lo mismo para el relay. Ruta absoluta. |
| `XDG_STATE_HOME` | Base de la ruta de estado por defecto. |
| `HC_ROUTER` | `1` activa el router experimental, como `--router`. |
| `HC_AI_FALLBACK` | `1` permite el [respaldo con Haiku](/hyperai/es/docs/compact/usage/). |
| `HYPERCOMP_SKILLS_DB` | Archivo del índice de skills. Por defecto `hypercompact/skills-index.json` en tu directorio de caché de usuario. |
| `HYPERCOMP_SKILLS_VAULT` | Directorio al que `skills vault` mueve las skills. |
| `HYPERCOMPACT_VERSION`, `HYPERCOMPACT_INSTALL_DIR`, `HYPERCOMPACT_BASE_URL` | Valores por defecto de `update`, como en la [instalación](/hyperai/es/docs/compact/install/). |
| `HYPERCOMPACT_RELEASES_API_URL` | API de versiones que usa `update`. |

## Actualizar

```text
hypercomp update [--version TAG | channel stable|nightly] [--dir PATH] [--dry-run]
```

`--version` y `channel` no se pueden combinar.
