---
title: Antigravity
description: Instala el plugin de Hypercompact para la CLI de Antigravity (agy).
order: 13
group: Clientes
---

```sh
hypercomp install agy
```

Agrega `--scope project` para el repositorio actual. `hypercomp hooks install agy` es equivalente.

| Alcance | Directorio del plugin |
| --- | --- |
| Usuario | `~/.gemini/config/plugins/hypercompact/` |
| Proyecto | `.agents/plugins/hypercompact/` |

El plugin incluye `plugin.json` y `hooks.json`.

## Comportamiento de los hooks

| Evento | Comportamiento |
| --- | --- |
| `SessionStart` | Inyecta una pista de recuperación mediante `injectSteps`. |
| `PreToolUse` | Envuelve las llamadas elegibles a `run_command` con `hypercomp exec` mediante `overwrite.CommandLine`, con `"decision": "ask"`. El cliente puede pedir aprobación; sus avisos de permisos y reglas de sandbox siguen vigentes. |
| `PostInvocation` | Informa los bytes en una insignia de actividad (`user_markdown`). |

Si el cliente no detecta el cambio, revisa el directorio del plugin indicado arriba.

## Recuperar y medir

`hypercomp agy` lanza el binario `agy` sin modificar; `agy` debe estar en el `PATH`. Las utilidades replican las de los otros clientes:

```sh
hypercomp agy status
hypercomp agy show 0123456789ab --lines 2:41
hypercomp agy stats
hypercomp agy sessions
```

Para eliminarlo, usa `hypercomp uninstall agy` (agrega `--scope project` si fue una instalación de proyecto).
