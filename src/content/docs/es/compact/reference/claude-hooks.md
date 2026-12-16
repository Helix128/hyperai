---
title: Contrato de los hooks de Claude Code
description: Comportamiento evento por evento de hypercomp handle claude y reglas de elegibilidad para comandos de shell.
order: 22
group: Referencia
---

Claude Code llama a `hypercomp handle claude` en sus eventos de ciclo de vida. Una sesión normal carga la configuración escrita por `hypercomp hooks install claude`; el lanzador de una sola ejecución pasa un conjunto más pequeño mediante `--settings`. Consulta la [guía de Claude Code](/hyperai/es/docs/compact/clients/claude/).

## Contrato de eventos

| Evento | Comportamiento |
| --- | --- |
| `SessionStart` | En un inicio normal, añade una pista de recuperación. Con `source: compact`, restaura hasta ocho IDs de recuperación locales y ocho salidas distintas de cero de shell registradas, cuando están disponibles. |
| `PreToolUse` para `Bash` | Reescribe un comando elegible en primer plano mediante `updatedInput.command` para que la salida pase por `hypercomp exec`. Los comandos con efectos persistentes quedan sin envolver para que `PostToolUse` vea el comando y el código de salida. |
| `PostToolUse` para `Bash` | Puede reemplazar el campo `stdout` de un comando elegible en primer plano y conserva stderr y los demás campos. Cuando `exitCode` está presente y es distinto de cero, la vista plegada comienza con `[hypercompact: exit=N]`; los códigos de 128 o más añaden `terminated by signal; output may be partial`. |
| `PostToolUse` para `Grep`, `Glob`, `WebFetch`, `WebSearch`, `mcp__*` | Extrae el texto compatible, lo compacta si la vista cumple los umbrales y lo devuelve con la forma reconocida correspondiente. |
| `PostToolUseFailure` | Registra el fallo y captura un `Exit code N` informado para `Bash`. El contexto restaurado omite comandos, texto de error y salida. |
| `PreCompact` | Registra el evento y emite una guía en texto plano para mantener el enfoque, las decisiones, las restricciones y los resultados de pruebas. |
| `PostCompact` | Registra el evento y devuelve `{}`. |

Ante eventos malformados o no compatibles, el manejador devuelve `{}`. Necesita un ID de sesión y un directorio de trabajo coincidente antes de tocar el estado de la sesión. Claude Code conserva el control de los permisos, la ejecución, la autenticación y su propia compactación.

## Elegibilidad y seguridad

La salida de shell se considera solo para llamadas en primer plano cuyo comando pasa la política de comandos. La política rechaza:

- comandos multilínea, heredocs y tareas en segundo plano;
- herramientas interactivas, lectores de archivos y comandos de diff;
- comandos que mencionan `hypercomp`.

Las llamadas en segundo plano, las interrumpidas y las respuestas con formas desconocidas pasan sin cambios. La salida queda literal si está fuera del rango de bytes, contiene UTF-8 inválido o no ahorra lo suficiente. La agrupación de suites aprobadas y las referencias repetidas exigen un reporte completo en verde y un stderr separado vacío.

Un comando exitoso con efectos persistentes (instalación de dependencias, compilaciones, `git add`, `commit`, `fetch`, `pull`, `push` y similares) se pliega en una línea de estado más un puntero de recuperación, conservando las líneas de diagnóstico y de código de salida, y el resumen final. Esto aplica solo cuando `exitCode` está presente y es 0, y la vista conserva todos los invariantes protegidos; de lo contrario, se aplica el plegado normal.

Cada vista compactada incluye una referencia de recuperación de 12 dígitos hexadecimales. `hypercomp show` verifica y devuelve el original.
