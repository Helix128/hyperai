---
title: Seguridad
description: Qué guarda Hypercompact, quién puede leerlo, qué aprueba y cuándo salen datos de tu máquina.
order: 31
group: A fondo
---

Decide si usar Hypercompact en trabajo sensible. Guarda en tu disco la salida original de las herramientas, que puede incluir código fuente, rutas y todo lo que haya impreso un comando.

```sh
hypercomp doctor
```

Imprime el directorio de estado.

## Originales guardados

| Ajuste | Valor |
| --- | --- |
| Estado de los hooks | `$HC_HOOKS_STATE_DIR`, o `hypercompact/hooks` bajo la base de estado |
| Estado del relay | `$HC_CODEX_STATE_DIR`, o `hypercompact/codex` bajo la base de estado |
| Base de estado | `$XDG_STATE_HOME`, o `~/.local/state` (`%LOCALAPPDATA%` en Windows) |
| Permisos | Directorios `0700`, archivos `0600`. En Windows, tu usuario, SYSTEM y los administradores |
| Límite | 64 MiB por sesión |
| Conservación | Se borran 24 horas después de cerrar la sesión, en una limpieza posterior |

El estado se separa por cliente y repositorio. Los archivos no están cifrados. No expongas el [relay de API](/hyperai/es/docs/compact/reference/proxy/) ni su token a procesos que no sean de confianza.

Para borrar ya la salida guardada, detén los procesos que usan Hypercompact y borra el directorio de la sesión dentro del directorio de estado. Esa salida ya no se podrá recuperar. Desinstalar la conserva, salvo que ejecutes `hypercomp uninstall --purge`.

## Qué aprueban los hooks

Hypercompact reescribe los comandos antes de ejecutarlos y su lista de comandos excluidos es una lista de bloqueo: casi todos los demás se envuelven, incluidos los que modifican o borran archivos.

- **Codex CLI:** el hook devuelve `permissionDecision: "allow"` en cada comando reescrito, porque Codex solo acepta un comando reescrito con `allow`. Comprueba que encaje con tus ajustes de aprobación.
- **Antigravity:** el hook devuelve `ask` en cada `run_command`.
- **Claude Code:** el hook devuelve el comando reescrito sin decisión de permisos.

## Cuándo salen datos de tu máquina

- Por defecto, acortar no envía nada.
- El [relay de API](/hyperai/es/docs/compact/reference/proxy/) reenvía tus peticiones al proveedor, con la salida acortada en modo `compact`.
- El [respaldo con Haiku](/hyperai/es/docs/compact/usage/), que es opcional, envía salida de herramientas a Anthropic.
- `install-release` y `hypercomp update` descargan desde GitHub.

## Actualizaciones y firmas

Cada versión publica `checksums.txt` y su firma Ed25519. `hypercomp update` verifica la firma con las claves incluidas en el binario antes de leer ninguna suma, y después comprueba el SHA-256 del archivo. Una firma incorrecta detiene la actualización. Los scripts de instalación hacen lo mismo, salvo que el de Linux se queda solo con la suma, avisando, cuando `openssl` no puede verificar Ed25519. La confianza en la primera instalación depende del script que descargaste.

## Comunicar una vulnerabilidad

El repositorio todavía no tiene un canal privado. No publiques detalles de un exploit ni datos sensibles en una issue pública; contacta antes en privado con quien lo mantiene para acordar un canal. Consulta [SECURITY.md](https://github.com/Helix128/hypercompact/blob/main/SECURITY.md).
