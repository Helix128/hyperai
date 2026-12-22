---
title: Antigravity
description: Instala el plugin de Hypercompact para la CLI de Antigravity y conoce qué te pide aprobar.
order: 13
group: Guías
---

Acorta lo que Antigravity lee de los comandos de shell. Necesitas `hypercomp` [instalado](/hyperai/es/docs/compact/install/) y, para comprobarlo, el comando `agy` en el `PATH`.

## Configurarlo

```sh
hypercomp install agy
hypercomp status
```

Añade `--scope project` para el repositorio actual. El directorio del plugin es `~/.gemini/config/plugins/hypercompact/` para tu usuario y `.agents/plugins/hypercompact/` para un proyecto. Abre una sesión nueva. Si la instalación es de proyecto, compruébala con `hypercomp status --scope project`.

## Qué cambia en tus sesiones

- Las llamadas a `run_command` que cumplen las condiciones se reescriben para pasar por `hypercomp exec`.
- El hook responde `ask` a todas las llamadas a `run_command`, reescritas o no, así que el cliente puede pedirte que apruebes comandos. Sus reglas de sandbox y permisos siguen vigentes.
- Los comandos en segundo plano (daemon) y los que omiten el sandbox no se reescriben.
- El agente recibe una nota sobre recuperación y skills, y tú ves una insignia de actividad con los bytes ahorrados.

## Comprobar que funciona

```sh
hypercomp agy stats
hypercomp agy sessions
hypercomp agy show 0123456789ab --lines 2:41
```

Después de que el agente ejecute un comando con salida larga, un `changed_bash_events` mayor que 0 indica que al menos una salida se acortó. Si sigue en 0, consulta la [solución de problemas](/hyperai/es/docs/compact/troubleshooting/).

`hypercomp agy` sin más inicia `agy` sin modificar. Si el cliente no carga el plugin, revisa el directorio anterior.

## Quitarlo

```sh
hypercomp uninstall agy
```

Añade `--scope project` si la instalación era de proyecto. Los archivos que hayas añadido al directorio del plugin se conservan.
