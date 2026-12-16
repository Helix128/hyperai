---
title: OpenCode
description: Instala el plugin de servidor de Hypercompact para OpenCode, que no tiene hooks de comandos.
order: 12
group: Clientes
---

OpenCode no tiene hooks de comandos, así que Hypercompact instala un pequeño archivo de plugin.

```sh
hypercomp install opencode
```

Agrega `--scope project` para un repositorio o `--mode observe` para medir sin cambiar la salida. Reinicia OpenCode después.

| Alcance | Archivo del plugin |
| --- | --- |
| Usuario | `~/.config/opencode/plugins/hypercompact.js` (o `$XDG_CONFIG_HOME/opencode/plugins/`) |
| Proyecto | `.opencode/plugins/hypercompact.js` |

OpenCode detecta ambas ubicaciones por sí mismo; no se edita ningún archivo de configuración.

## Qué ve OpenCode

Cuando termina `shell`, `grep`, `glob`, `webfetch`, `websearch` o una herramienta MCP, el plugin envía el resultado a `hypercomp handle opencode`. La salida compactable vuelve como una vista más corta con un puntero `hypercomp show`. En `shell`, solo cambia la parte de salida; la parte del código de salida se mantiene. Las llamadas fallidas solo actualizan los contadores. Las llamadas hechas dentro de un script de Code Mode no se tocan. Si el binario falla o tarda más de 10 segundos, la salida original pasa sin cambios.

Además, cada petición recibe una breve nota de sistema sobre la recuperación. Las peticiones de compactación reciben una guía para preservar el enfoque, las decisiones, las restricciones y los resultados de pruebas.

El plugin registra un servidor MCP local `hypercompact-skills`, iniciado como `hypercomp skills mcp --evidence-workspace .`, salvo que tu configuración ya defina uno con ese nombre. Cuando `shell` no está disponible, el modelo recupera los resultados plegados con la herramienta `artifact_evidence` de ese servidor, pasando el ID de recuperación como `ref`. Una entrada de servidor que definas tú mismo necesita el mismo flag `--evidence-workspace` para ofrecer esa herramienta.

## Recuperar y medir

```sh
hypercomp show 0123456789ab --lines 2:41
hypercomp opencode stats
hypercomp opencode sessions
```

## Eliminar

```sh
hypercomp uninstall opencode
```

La desinstalación borra únicamente un `hypercompact.js` escrito por Hypercompact. Reinstalar lo sobrescribe, así que conserva tus propios cambios en un archivo de plugin aparte.

## Limitaciones

- La compactación se aplica después de que se ejecuta la herramienta; nada envuelve el comando antes.
- Instalar en los ámbitos de usuario y de proyecto a la vez ejecuta el plugin dos veces. Elige uno.
- El plugin solo reenvía las sesiones iniciadas en el workspace donde se ejecuta OpenCode.
