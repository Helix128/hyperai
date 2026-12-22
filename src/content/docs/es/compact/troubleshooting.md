---
title: Solución de problemas
description: Arregla un comando que falta, salida que no se acorta, recuperaciones fallidas y errores del relay.
order: 40
group: Ayuda
---

Busca tu síntoma y aplica la solución. Empieza por:

```sh
hypercomp status
hypercomp doctor
```

`status` muestra qué está configurado en cada cliente. `doctor` muestra qué clientes están en el `PATH` y el directorio de estado.

## `hypercomp: command not found`

Añade el directorio de instalación al `PATH`: `~/.local/bin` en Linux, `%LOCALAPPDATA%\Hypercompact\bin` en Windows.

## No se acorta nada

1. En `status`, comprueba que `INSTALLED` es `yes` y que `MODE` es `compact`, no `observe`. Si la instalación es de proyecto, ejecuta `hypercomp status --scope project`.
2. Abre una sesión nueva del cliente. Revisa cualquier aviso sobre hooks antes de aceptarlo: el comando debe ejecutar tu `hypercomp` con `handle` y el nombre del cliente.
3. Comprueba que la salida cumple las condiciones: al menos 4 KiB, un comando permitido y suficiente ahorro. Consulta [qué se acorta](/hyperai/es/docs/compact/usage/).
4. Si la instalación es de proyecto, ejecuta `hypercomp status --scope project` desde la raíz de ese repositorio, o añade `--dir PATH`.

## Falla la recuperación

| Mensaje | Solución |
| --- | --- |
| `reference unavailable` | Ejecuta desde el mismo repositorio o pasa `--dir PATH`. La sesión puede haber [caducado](/hyperai/es/docs/compact/security/). Para salida del relay, usa `hypercomp codex show ID --session SESSION_ID`. |
| `ambiguous reference prefix; pass more hex digits or --session` | Escribe más caracteres del ID o añade `--session ID`. |
| `session already in use` | Espera a que termine el otro proceso. |

## Errores de instalación y estado

| Mensaje | Solución |
| --- | --- |
| `... was not written by Hypercompact; move it before installing` | Saca tu propio `hypercompact.js` del directorio `plugins/` de OpenCode. |
| `HC_HOOKS_STATE_DIR must be absolute` | Usa una ruta absoluta. |
| `symlink in session root` | Apunta el directorio de estado a una ruta real, no a un enlace. |
| `interactive terminal required` | Indica un destino: `hypercomp install all`. |

## Errores al instalar y actualizar

| Mensaje | Solución |
| --- | --- |
| `macOS releases are not available` | Usa Linux o Windows. |
| `OpenSSL with Ed25519 support is required` | En Windows, instala OpenSSL 3 o Git for Windows. |
| `Already installed at ...` | Ejecuta `hypercomp update`. |
| `checksums.txt signature does not match any trusted key` | No se instaló nada. Vuelve a intentarlo y descarga solo de las versiones oficiales. |

## Errores del relay

| Mensaje | Solución |
| --- | --- |
| `OPENAI_API_KEY is required for --profile api` | Defínela, o indica otra variable con `--api-key-env`. |
| `--mode requires --profile api` | Añade `--profile api`. |
| `HC_CODEX_SESSION or --session is required` | Añade `--session` con el ID que se imprimió al arrancar. |
| `session replay differs; start a new session` o HTTP 409 | Inicia una sesión de relay nueva. |

Los demás límites están en la [referencia del relay](/hyperai/es/docs/compact/reference/proxy/). Para cualquier otra cosa, abre una [issue](https://github.com/Helix128/hypercompact/issues) sin salida privada.
