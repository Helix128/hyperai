---
title: Eventos de hooks de Claude Code
description: Qué hace hypercomp en cada evento del ciclo de vida de Claude Code.
order: 22
group: Referencia
---

Usa esta página para saber exactamente qué hace Hypercompact dentro de una sesión de Claude Code. Claude Code llama a un mismo comando en todos los eventos:

```sh
hypercomp handle claude --mode compact
```

## Eventos

| Evento | Qué ocurre |
| --- | --- |
| `SessionStart` | Añade el [aviso de sesión](/hyperai/es/docs/compact/reference/hooks-cli/). Tras compactar añade solo los 8 IDs de recuperación registrados más recientemente en la sesión y los códigos de salida fallidos registrados. |
| `PreToolUse` (`Bash`) | Reescribe un comando permitido en primer plano para que pase por `hypercomp exec`. |
| `PostToolUse` (`Bash`) | Acorta `stdout` de un comando permitido que no se reescribió. `stderr` y los demás campos se quedan. Un código de salida distinto de cero añade primero la línea `[hypercompact: exit=N]`; a partir de 128, esa línea dice además `terminated by signal; output may be partial`. |
| `PostToolUse` (`Grep`, `Glob`, `mcp__*`) | Acorta el resultado de texto sin cambiar su forma, si el mismo agente ya hizo una llamada a `Bash` en la sesión. La conversación principal y cada subagente cuentan por separado. |
| `PostToolUseFailure` | Registra el fallo y, en `Bash`, el código de salida. No se guarda el texto del comando ni de la salida. |
| `PreCompact` | Pide que el resumen conserve tu objetivo, decisiones, restricciones, archivos, próximos pasos y resultados de tests. El enfoque que indiques al compactar tiene prioridad. |
| `PostCompact` | Registra el evento. |

El arranque con `--settings` usa los mismos eventos, con `SessionStart` solo después de compactar.

## Qué pasa sin cambios

Los resultados de `WebFetch` y `WebSearch` se quedan siempre enteros. El hook responde `{}` ante eventos desconocidos o mal formados, sin ID de sesión o de otro directorio. Las llamadas en segundo plano o interrumpidas y las formas de resultado desconocidas no se tocan. Qué comandos y salidas cumplen las condiciones se explica en [qué se acorta](/hyperai/es/docs/compact/usage/).
