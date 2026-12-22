---
title: Relay de la API de Codex
description: Pasa una sesión de Codex con clave de API por un relay local que registra el consumo y acorta la salida de Cargo.
order: 21
group: Referencia
---

El relay se coloca entre Codex CLI y la Responses API de OpenAI durante una sesión. Úsalo para registrar el consumo de tokens del proveedor o para acortar la salida de Cargo. Para el día a día bastan los [hooks de Codex](/hyperai/es/docs/compact/clients/codex/).

```sh
OPENAI_API_KEY=sk-... hypercomp codex --profile api --mode compact -- exec "Run cargo test"
```

Al arrancar imprime `HC_CODEX_SESSION=<id>` en stderr. Guarda ese ID para recuperar salida más tarde.

## Iniciar una sesión

```text
hypercomp codex [--profile native|api] [--mode observe|compact] [--model MODEL] [--session ID] [--upstream URL] [--api-key-env VAR] [--router] [--] [codex args...]
```

`hypercomp proxy run codex` admite las mismas opciones.

| Opción | Significado |
| --- | --- |
| `--profile` | `native` (por defecto) inicia Codex con su propio proveedor e inicio de sesión. `api` arranca el relay. |
| `--mode` | Solo con `api`. `observe` (por defecto) registra; `compact` además acorta. |
| `--model MODEL` | Fija el modelo de la sesión. |
| `--session ID` | Retoma una sesión de relay existente. |
| `--upstream URL` | Por defecto `https://api.openai.com/v1`. Solo `api.openai.com` por HTTPS o una dirección de loopback por HTTP. |
| `--api-key-env VAR` | Variable con la clave. Por defecto `OPENAI_API_KEY`. |
| `--router` | Router experimental, como `HC_ROUTER=1`. |

El perfil `api` rechaza `--oss`, `--local-provider` y los cambios del proveedor de modelos.

## Recuperar y medir

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp codex stats --session SESSION_ID
```

`search`, `around` y `facts` funcionan igual, con las [opciones de búsqueda](/hyperai/es/docs/compact/reference/hooks-cli/) y `--session`. No admiten `--dir` ni `--agent`. Dentro de la sesión iniciada `HC_CODEX_SESSION` está definida, así que `--session` es opcional. Ejecútalos desde el mismo repositorio.

- `hypercomp codex report [--session ID]` muestra una sesión guardada, o lee JSON o SSE de Responses desde stdin.
- `hypercomp codex doctor` indica si están Codex y una clave de API, y dónde va el estado.
- En `stats`, `cache_hit_ratio` cuenta solo la entrada de las respuestas que informaron de una cifra en caché. `tools_change_warnings` cuenta las peticiones cuyo `tools` cambia respecto a la anterior de la sesión. Un cambio que llega con una compactación nueva no cuenta, y ninguna petición se rechaza.

## Qué se modifica

En modo `observe`, el cuerpo de la petición se reenvía sin cambios. En modo `compact`, el relay acorta solo la salida de llamadas correctas a `cargo build`, `cargo check` y `cargo test` que el modelo hizo antes en la sesión. La salida truncada, las llamadas con terminal (TTY) y las que piden permisos extra quedan como están. El resto de la petición no se toca.

El relay guarda cada original antes de reenviar, y los reintentos reutilizan la misma vista, también en `/v1/responses/compact`.

## Límites y errores

| Caso | Resultado |
| --- | --- |
| El modelo difiere del fijado o falta una vista guardada | HTTP 409 |
| `previous_response_id` después de haber acortado salida | HTTP 409 |
| Más de 8 peticiones a la vez | HTTP 429 |
| Petición de más de 64 MiB | HTTP 413 |
| Petición de más de 4 MiB | Se reenvía sin cambios, o HTTP 413 si la sesión ya acortó salida |

Una sesión almacena hasta 64 MiB. Consulta [cuánto tiempo se conserva](/hyperai/es/docs/compact/security/).

## Red

El relay escucha en `127.0.0.1` en un puerto aleatorio. Codex se autentica con un token local aleatorio y el relay añade tu clave real al reenviar. El proceso de Codex iniciado no recibe la variable de la clave. Acepta `POST /v1/responses` y `/v1/responses/compact`. No expongas el relay ni su token a procesos que no sean de confianza.
