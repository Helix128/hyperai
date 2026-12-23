---
title: OpenCode
description: Instala el plugin de Hypercompact para OpenCode y recupera los resultados acortados.
order: 12
group: Guías
---

Acorta lo que OpenCode lee del shell, las búsquedas y las herramientas MCP. Necesitas `hypercomp` [instalado](/hyperai/es/docs/compact/install/).

## Configurarlo

```sh
hypercomp install opencode
hypercomp status
```

OpenCode no tiene hooks de comandos, así que esto escribe un único archivo de plugin, `hypercompact.js`, en el directorio `plugins/` de tu usuario o del proyecto. No se edita ningún archivo de configuración de OpenCode. Añade `--scope project` o `--mode observe` si los necesitas y reinicia OpenCode. Si la instalación es de proyecto, compruébala con `hypercomp status --scope project`.

## Qué cambia en tus sesiones

- Cuando termina `shell`, `grep`, `glob` o una herramienta MCP, el plugin puede sustituir el texto que lee el agente por una vista más corta. En `shell` se conserva el estado de salida. Los resultados de `webfetch` y `websearch` se quedan enteros.
- Los resultados de `hypercompact-skills` nunca se acortan. Las llamadas fallidas solo actualizan los contadores.
- Las llamadas hechas dentro de un script de Code Mode no se tocan, porque el script puede interpretarlas.
- Las instrucciones de sistema ganan una nota sobre recuperación y skills, y las peticiones de compactación, otra sobre lo que el resumen debe conservar.
- La nota de sesión se carga una vez por sesión. Si la carga falla por un motivo distinto del tiempo de espera, el plugin lo reintenta una vez.
- El plugin añade el servidor MCP `hypercompact-skills`, salvo que ya hayas definido uno con ese nombre. Sin acceso al shell, el agente recupera la salida con la herramienta `artifact_evidence` de ese servidor.

Si defines `hypercompact-skills` por tu cuenta, añade `--evidence-workspace .` para conservar esa herramienta. Si `hypercomp` falla o tarda más de 10 segundos, el agente lee el original.

## Comprobar que funciona

```sh
hypercomp opencode stats
hypercomp opencode sessions
hypercomp show 0123456789ab --lines 2:41
```

Después de que el agente ejecute un comando con salida larga, un `changed_bash_events` mayor que 0 indica que al menos un resultado se acortó, y `show` con su ID de recuperación imprime las líneas originales. Si sigue en 0, consulta la [solución de problemas](/hyperai/es/docs/compact/troubleshooting/).

## Límites

- La salida se acorta cuando el comando ya ha terminado.
- Si lo instalas a la vez en usuario y en proyecto, el plugin se ejecuta dos veces: elige uno.
- Solo se atienden las sesiones del directorio donde se ejecuta OpenCode.
- No se acortan los servidores MCP que OpenCode añade después de arrancar el plugin.

## Quitarlo

```sh
hypercomp uninstall opencode
```

Borra `hypercompact.js` solo si lo escribió Hypercompact. Reinstalar sobrescribe el archivo, así que guarda tus cambios en otro plugin.
