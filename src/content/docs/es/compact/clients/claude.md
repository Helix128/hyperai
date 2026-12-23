---
title: Claude Code
description: Configura Hypercompact en Claude Code, pruébalo en una sesión y conoce qué cambia.
order: 10
group: Guías
---

Acorta lo que Claude Code lee de comandos, búsquedas y herramientas MCP. Necesitas `hypercomp` [instalado](/hyperai/es/docs/compact/install/).

## Configurarlo

```sh
hypercomp install claude
hypercomp status
```

Añade `--scope project` para un solo repositorio, o `--mode observe` para medir sin cambiar la salida. Para tu usuario, escribe una sola carpeta de plugin, `~/.claude/skills/hypercompact/`, y no toca tus archivos de ajustes si Claude Code [puede cargarla](/hyperai/es/docs/compact/install/#qué-escribe-la-instalación). Después abre una sesión nueva. Si Claude Code muestra un aviso sobre hooks, revísalo antes de aceptarlo: el comando debe ejecutar tu `hypercomp` con `handle claude`. En `hypercomp status`, la fila `claude` muestra `yes` en `INSTALLED` y en `MCP`. Si la instalación es de proyecto, usa `hypercomp status --scope project`.

## Probarlo en una sola sesión

```sh
hypercomp claude --mode compact
```

Inicia Claude Code con hooks temporales que recibe por `--settings` y no modifica ningún archivo de configuración. `--mode observe` solo mide. `--model MODEL` se pasa a Claude Code, igual que los demás argumentos. Sin `--mode`, `hypercomp claude` inicia Claude Code como siempre.

## Qué cambia en tus sesiones

- Antes de ejecutar un comando de shell, el hook lo reescribe para que pase por `hypercomp exec`, así que el comando que se ejecuta es más largo que el que escribió el agente. Conserva su estado de salida.
- Después de `Grep`, `Glob` y las herramientas `mcp__*`, el hook puede sustituir el resultado por una vista más corta. Solo lo hace si ese agente ya usó el shell en la sesión, porque lo necesita para recuperar el original. Las páginas y búsquedas web se quedan enteras.
- Al empezar la sesión, el agente recibe un [aviso breve](/hyperai/es/docs/compact/reference/hooks-cli/) sobre recuperación, skills y respuestas concisas.
- Cuando Claude Code compacta su contexto, los hooks piden que el resumen conserve tus decisiones y los resultados de los tests, y después entregan al agente los 8 IDs de recuperación más recientes de la sesión.

Claude Code sigue decidiendo los permisos y ejecutando los comandos. Cada evento está descrito en [eventos de hooks de Claude Code](/hyperai/es/docs/compact/reference/claude-hooks/).

## Comprobar que funciona

Pide al agente que ejecute una batería de tests larga y luego:

```sh
hypercomp stats --agent claude
```

Si `changed_bash_events` es mayor que 0, al menos una salida se acortó. Si sigue en 0, consulta la [solución de problemas](/hyperai/es/docs/compact/troubleshooting/).

Para quitar la configuración, ejecuta `hypercomp uninstall claude`.

## Reglas de permisos para las herramientas MCP

Con la carpeta de plugin, las herramientas MCP se llaman `mcp__plugin_hypercompact_hypercompact-skills__<tool>` en lugar de `mcp__hypercompact-skills__<tool>`. Si una regla de permisos o un hook tuyo usa el nombre anterior, la instalación te dice el nuevo. No cambia tu regla.
