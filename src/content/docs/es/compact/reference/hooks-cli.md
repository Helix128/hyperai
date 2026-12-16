---
title: CLI de hooks
description: Comandos, flags, superficies de hooks, rutas de estado y variables de entorno de la CLI hypercomp hooks.
order: 20
group: Referencia
---

`hypercomp hooks` instala y administra las integraciones para Claude Code, Codex CLI, Antigravity y OpenCode. Cada verbo de `hooks` también está disponible en el nivel superior; por ejemplo, `hypercomp status` y `hypercomp hooks status` son el mismo comando.

## Comandos de nivel superior

| Comando | Propósito |
| --- | --- |
| `install`, `uninstall` | Agregar o quitar integraciones. |
| `status`, `doctor` | Estado de la instalación y comprobaciones de clientes y estado. |
| `show`, `search`, `around`, `facts` | Recuperar e inspeccionar los originales guardados. |
| `stats`, `sessions` | Contadores y sesiones registradas. |
| `skills` | Índice de skills, búsqueda, cargador, vault y servidor MCP por stdio (`sync`, `list`, `search`, `tree`, `open`, `mcp`, `vault`, `unvault`). |
| `update` | Actualizar desde GitHub Releases. |
| `claude`, `codex`, `agy`, `opencode` | Lanzar un cliente o administrar su integración. |
| `proxy` | Subcomandos del relay de Codex. Consulta la [referencia del relay](/hyperai/es/docs/compact/reference/proxy/). |
| `version` | Imprimir la versión (`-v`, `--version`). |

`handle` y `exec` son piezas internas que llaman los hooks.

## Comandos de hooks

```text
hypercomp install [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [--mode observe|compact] [--skill] [--tui]
hypercomp uninstall <claude|codex|agy|opencode|all> [--scope user|project] [--dir PATH]
hypercomp status [--scope user|project] [--dir PATH] [--json]
hypercomp doctor [--json]
hypercomp stats [--session ID] [--agent AGENT] [--dir PATH]
hypercomp sessions [--agent AGENT] [--dir PATH] [--json]
```

| Flag | Significado |
| --- | --- |
| `--scope user\|project` | Escribe en la configuración de la cuenta o en el checkout actual. |
| `--dir PATH` | Apunta a otro checkout. |
| `--mode observe\|compact` | `observe` registra la salida elegible sin modificarla. El valor por defecto es `compact`. |
| `--skill` | Instala además el `SKILL.md` de Hypercompact para los agentes de destino. |
| `--tui` | Instalador interactivo. |
| `--json` | Salida legible por máquinas. |
| `--agent` | Uno de `claude`, `codex`, `agy`, `opencode`. |

Install y uninstall solo modifican las entradas propias de Hypercompact y conservan tus hooks y ajustes existentes.

## Superficies de hooks compatibles

| Agente | Eventos y mecanismos | Configuración de usuario / proyecto |
| --- | --- | --- |
| Claude Code (`claude`) | `SessionStart`, `PreToolUse` para `Bash`, `PostToolUse` (`Bash`, `Grep`, `Glob`, `WebFetch`, `WebSearch`, `mcp__*`), `PostToolUseFailure`, `PreCompact`, `PostCompact` | `~/.claude/settings.json` / `.claude/settings.json` |
| Codex CLI (`codex`) | `SessionStart`, `SubagentStart`, `PreToolUse`, `PreCompact`, `PostCompact` | `~/.codex/hooks.json` (o `$CODEX_HOME/hooks.json`) / `.codex/hooks.json` |
| Antigravity (`agy`) | `SessionStart`, `PreToolUse`, `PostInvocation` | `~/.gemini/config/plugins/hypercompact/` / `.agents/plugins/hypercompact/` |
| OpenCode (`opencode`) | herramienta `execute.after`, sesión `context`, sesión `compaction` | `~/.config/opencode/plugins/hypercompact.js` (o `$XDG_CONFIG_HOME/opencode/...`) / `.opencode/plugins/hypercompact.js` |

En OpenCode, install y uninstall se niegan a tocar un `hypercompact.js` que Hypercompact no haya escrito.

## Comandos de recuperación y evidencia

```text
hypercomp show <REF_ID> [--lines FIRST:LAST] [--session ID] [--agent AGENT] [--dir PATH]
hypercomp facts <REF_ID> [--dir PATH] [--session ID] [--agent AGENT]
hypercomp search <REF_ID> [--dir PATH] [--regex|--related] [--kind diagnostics|paths|symbols] [--limit N] [--after LINE] [--] [QUERY]
hypercomp around <REF_ID> [--dir PATH] [--context N] [search options] [--] [QUERY]
```

- `show` devuelve el original exacto o un rango de líneas inclusivo basado en 1. `REF_ID` puede ser cualquier prefijo único de al menos 8 dígitos hexadecimales; los IDs antiguos de 32 dígitos hexadecimales siguen funcionando. Un prefijo ambiguo falla; indica más dígitos o usa `--session`.
- `facts` informa los conteos de bytes y líneas y los conteos heurísticos de evidencia, sin texto fuente.
- `search` encuentra líneas originales exactas mediante una consulta literal, o RE2 con `--regex`. `--related` ordena las líneas según las palabras de una pregunta en lenguaje natural. `--kind` por sí solo explora la evidencia candidata. Las búsquedas distinguen mayúsculas de minúsculas; usa `--` antes de una consulta que empiece con guion.
- `around` devuelve las coincidencias con su contexto (por defecto, dos líneas a cada lado).

Los resultados son JSON con rangos de líneas basados en 1. Cada página devuelve hasta 10 coincidencias y hasta 8 KiB de texto fuente; pasa el `next_after` devuelto como `--after` para continuar. Los clasificadores heurísticos indexan solo líneas candidatas, así que usa búsqueda literal o regex para identificadores exactos.

Cuando `hypercomp exec` imprime una vista plegada de una salida distinta de cero, termina con `[hypercompact: exit=N]`; los códigos de 128 o más añaden `terminated by signal; output may be partial`.

## Evidencia por MCP

```sh
hypercomp skills mcp --evidence-workspace /absolute/path/to/project
```

Esto añade una herramienta `artifact_evidence` de solo lectura, fijada a ese workspace. La ruta puede ser relativa y se resuelve respecto al directorio de trabajo del servidor. Pasa el ID de recuperación como `ref`; usa `query`, `regex: true`, `kind`, `context` y `after` para replicar la CLI. Omite `query` y `kind` para obtener los conteos del artefacto. Lee el almacén de hooks; los artefactos del relay se leen mediante `hypercomp proxy`.

## Actualizar

```text
hypercomp update [--version TAG | channel stable|nightly] [--dir PATH] [--dry-run]
```

## Estado local

Ejecuta los comandos de recuperación desde el mismo workspace. El almacén de hooks es `$HC_HOOKS_STATE_DIR` si está definida; si no, `$XDG_STATE_HOME/hypercompact/hooks` (por defecto `~/.local/state/hypercompact/hooks`). El estado se separa por agente y workspace. Los directorios usan modo `0700`, los archivos `0600`, y las sesiones cerradas expiran a las 24 horas.

## Variables de entorno

| Variable | Efecto |
| --- | --- |
| `HC_HOOKS_STATE_DIR` | Directorio de estado de los hooks. |
| `XDG_STATE_HOME` | Base de la ruta de estado por defecto. |
| `HC_ROUTER` | `1` activa el router experimental consciente del costo. Equivale a `--router` en `handle` y `exec`. |
| `HC_AI_FALLBACK` | Junto con `ANTHROPIC_API_KEY`, permite que la salida literal elegible vaya a Anthropic en modo compact con el router activado. |
| `HC_CODEX_STATE_DIR` | Directorio de estado del relay (ruta absoluta). Consulta la [referencia del relay](/hyperai/es/docs/compact/reference/proxy/). |
| `CODEX_HOME` | Reemplaza el directorio de configuración de usuario de Codex. |
