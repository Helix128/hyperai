---
title: Claude Code
description: Registra los hooks de Hypercompact para Claude Code, pruébalos en una sola ejecución y recupera la salida compactada.
order: 10
group: Clientes
---

El instalador por defecto registra los hooks de los clientes instalados. Si omitiste la configuración:

```sh
hypercomp hooks install claude
hypercomp hooks status
```

Agrega `--scope project` para un repositorio o `--mode observe` para medir sin cambiar la salida. Abre una nueva sesión y revisa los avisos de hooks que aparezcan.

La configuración de usuario es `~/.claude/settings.json`; la de proyecto es `.claude/settings.json`.

## Qué ve Claude

Después de que se ejecuta una herramienta, el hook `PostToolUse` puede reemplazar la salida elegible por una vista más corta. En Bash modifica el campo `stdout` reconocido y no toca stderr. También procesa la salida compatible de `Grep`, `Glob`, `WebFetch`, `WebSearch` y `mcp__*`. Claude Code conserva el control de los permisos y la ejecución.

Antes de la compactación nativa, `PreCompact` añade una guía en texto plano para preservar tu enfoque, decisiones, restricciones y resultados de pruebas. Cuando una sesión se reanuda tras la compactación, `SessionStart` puede restaurar hasta ocho IDs de recuperación locales y ocho salidas distintas de cero de shell registradas. `PostCompact` solo registra el evento.

Consulta el [contrato de los hooks](/hyperai/es/docs/compact/reference/claude-hooks/).

## Probar los hooks en una sola ejecución

El lanzador pasa una configuración temporal mediante `--settings` sin modificar la configuración persistente.

```sh
hypercomp claude --mode compact
hypercomp claude --mode observe
```

`hypercomp claude` a secas abre Claude Code como de costumbre. Otra opción del lanzador: `--model MODEL`.

## Recuperar la salida

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
hypercomp search 0123456789ab "FAILED"
hypercomp hooks stats --agent claude
```

Rutas de estado y permisos: [estado local](/hyperai/es/docs/compact/reference/hooks-cli/#estado-local).
