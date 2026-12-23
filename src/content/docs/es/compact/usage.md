---
title: Uso diario
description: Mira qué se acorta, recupera la salida omitida y comprueba cuánto has ahorrado.
order: 3
group: Inicio
---

Con tu cliente configurado, el acortado ocurre solo. Usa estos comandos para recuperar líneas omitidas y ver lo que se ahorró.

```sh
hypercomp show 0123456789ab --lines 2:249
```

## Qué se acorta

Los casos habituales son la salida repetitiva de compilación, los tests correctos (todos los fallos y trazas se quedan), los resultados de búsqueda y el JSON. Cuando falla una ejecución de tests, no se listan los nombres de los que pasaron, para que los fallos se encuentren fácilmente. Una salida se acorta cuando se cumple todo esto:

- Es UTF-8 válido y ocupa entre 4 KiB y 1 MiB.
- La vista corta es al menos 512 bytes y un 20 % menor.
- El comando está permitido.

Un comando de shell se deja como está cuando:

- ocupa varias líneas, usa un heredoc, termina en `&`, supera los 4.096 bytes o menciona `hypercomp`;
- es interactivo, como `vim`, `less`, `top`, `ssh` o `sudo`, o usa `eval`, `exec` o `source`;
- lee archivos (`cat`, `head`, `tail`, `sed`, `nl`, `bat`, `xxd`, `hexdump`, `base64`), aunque sí se admite un `| head` o `| tail` final que solo lleve una cantidad de líneas o bytes, como en `npm test 2>&1 | tail -50`;
- muestra diferencias (`diff`, `git diff`, `git show`, `git apply`, `git format-patch`);
- es un test o una compilación con opciones de salida completa como `--nocapture`, `--verbose` o `-vv`.

Un comando correcto cuyo efecto queda en disco, como `npm install`, `cargo build` o `git commit`, se reduce a una línea de estado, sus avisos, errores y la línea final. Esto vale en todos los clientes para un solo comando: con una tubería, una cadena de comandos, una redirección, `$` o las opciones `-v`, `-vv`, `--verbose`, `-n` o `--dry-run`, el comando no recibe esta vista. La única excepción es un `2>&1` final en un comando que el hook ejecuta directamente, como `npm install 2>&1` o `cargo build 2>&1` en Claude Code, Codex CLI y Antigravity. Cuando un comando falla, la vista conserva los fallos e indica `[hypercompact: exit=N]`.

## Recuperar la salida original

Cada vista corta lleva un ID de recuperación de 12 caracteres. Ejecuta estos comandos desde el mismo repositorio; todos sus worktrees comparten los originales guardados. Fuera de Git, usa el mismo directorio.

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
```

`--lines FIRST:LAST` cuenta desde 1 e incluye ambos extremos. Puedes escribir cualquier prefijo único de al menos 8 caracteres.

Para mirar dentro de un original grande sin imprimirlo entero:

```sh
hypercomp facts 0123456789ab
hypercomp search 0123456789ab "FAILED"
hypercomp around 0123456789ab --context 2 "FAILED"
```

Imprimen JSON. `facts` da tamaños y recuento de líneas, `search` devuelve las líneas que coinciden y `around` añade las líneas cercanas a cada coincidencia. Todas sus opciones están en la [referencia de comandos](/hyperai/es/docs/compact/reference/hooks-cli/).

Los originales guardados son temporales. Consulta [cuánto tiempo se conservan](/hyperai/es/docs/compact/security/).

## Ver lo que ahorraste

```sh
hypercomp stats
hypercomp stats --agent claude
hypercomp sessions
```

`stats` imprime JSON. `eligible_stdout_bytes` es lo que imprimieron los comandos y `presented_stdout_bytes` es lo que leyó el agente. `sessions` muestra lo mismo por sesión.

## Medir antes de cambiar nada

```sh
hypercomp install claude --mode observe
```

En modo `observe`, Hypercompact cuenta la salida apta y el agente la lee sin cambios. El modo por defecto es `compact`.

## Funciones opcionales

Las dos están desactivadas por defecto.

- **Router experimental.** Define `HC_ROUTER=1` para probar otras vistas cortas y quedarte con una solo si conserva rutas, números, errores y detalles parecidos. Si no, la salida queda como estaba.
- **Respaldo con Haiku.** Con el router activo y en modo `compact`, `HC_AI_FALLBACK=1` junto con `ANTHROPIC_API_KEY` envía a Anthropic (`claude-haiku-5-5`) la salida apta que no se pudo acortar en local para obtener un resumen. El original sigue siendo recuperable. Esto saca la salida de tus herramientas de tu máquina.

La [skill de respuesta](/hyperai/es/docs/compact/install/) actúa en el otro sentido: pide al agente que escriba respuestas más cortas.
