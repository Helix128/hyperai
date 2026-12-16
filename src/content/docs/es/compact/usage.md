---
title: Uso diario
description: Qué compacta Hypercompact, cómo recuperar la salida omitida con hypercomp show y cómo leer los contadores.
order: 3
group: Inicio
---

Tras la instalación el cliente llama a Hypercompact, así que casi nunca lo ejecutas a mano. Tú y el agente usan los comandos de recuperación cuando necesitan las líneas omitidas.

## Qué se compacta

Hypercompact pliega logs de compilación repetitivos, ejecuciones de pruebas aprobadas (conservando todos los fallos y stack traces), resultados de búsqueda, payloads JSON y el contenido repetitivo de navegación web.

No toca los fallos que no son de pruebas, los diffs, los lectores de archivos como `cat` y `sed`, los flags de salida cruda como `--nocapture` y `--verbose`, ni los comandos interactivos. Una vista plegada debe ahorrar al menos 512 bytes y 20 %; de lo contrario, el original pasa sin cambios.

Cada vista compactada incluye una referencia de recuperación de 12 dígitos hexadecimales.

## Recuperar la salida

Ejecuta los comandos de recuperación desde el mismo workspace.

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
```

`--lines FIRST:LAST` es un rango inclusivo basado en 1. La referencia puede ser cualquier prefijo único de al menos 8 dígitos hexadecimales. Un prefijo ambiguo falla con un error; indica más dígitos o usa `--session`.

Para inspeccionar un artefacto sin imprimirlo completo:

```sh
hypercomp facts 0123456789ab
hypercomp search 0123456789ab "FAILED"
hypercomp around 0123456789ab --context 2 "FAILED"
```

Los resultados son JSON con rangos de líneas basados en 1. Consulta la [referencia de la CLI de hooks](/hyperai/es/docs/compact/reference/hooks-cli/) para ver todas las opciones.

## Contadores

```sh
hypercomp hooks stats
hypercomp hooks stats --agent claude
hypercomp hooks sessions
```

Los contadores incluyen eventos que se pueden compactar, eventos modificados y los bytes antes y después.

## Modo observe

`--mode observe` registra la salida que se puede compactar y los contadores sin cambiar lo que lee el modelo. El modo por defecto es `compact`.

```sh
hypercomp install --mode observe
```

## Funciones opcionales

- Router según el costo (experimental): define `HC_ROUTER=1` o pasa `--router` a `hypercomp handle` o `hypercomp exec`. Desactivado por defecto.
- Fallback con Haiku: en modo compact con el router activado, `HC_AI_FALLBACK=1` junto con `ANTHROPIC_API_KEY` permite enviar a Anthropic la salida compactable que quedó literal. La ruta por defecto es local.
- Skill de respuesta: el repositorio incluye una skill en `skills/hypercompact`. Cópiala en `.agents/skills/` (Codex) o `.claude/skills/` (Claude Code) y pide al agente que la use.

## Verificar la configuración

```sh
hypercomp hooks status
hypercomp hooks doctor
```

`doctor` comprueba que `claude`, `codex`, `agy` y `opencode` estén disponibles e informa el directorio de estado.
