---
title: Relay de API de Codex
description: Referencia de hypercomp proxy, el relay de loopback de la Responses API para sesiones de Codex que usan una clave de API.
order: 21
group: Referencia
---

`hypercomp proxy` ejecuta un relay HTTP de loopback para sesiones de Codex que usan una clave de API. Úsalo para medir el uso de tokens del proveedor o para acortar la salida de Cargo que se puede compactar en una petición a la Responses API. Para las sesiones normales de Codex con hooks instalados, ejecuta `codex` como de costumbre. Consulta la [guía de Codex](/hyperai/es/docs/compact/clients/codex/).

## Comandos

```text
hypercomp proxy run codex --profile api [--mode observe|compact] [--model MODEL] [--session ID] [--upstream URL] [--api-key-env VAR] [--router] [--] [args...]
hypercomp proxy run codex --profile native -- [args...]
hypercomp codex show ID [--lines FIRST:LAST] [--session ID]
hypercomp codex stats [--session ID]
hypercomp codex report [--session ID]
hypercomp codex doctor [codex]
hypercomp proxy facts <REF_ID>
hypercomp proxy search <REF_ID>
hypercomp proxy around <REF_ID>
```

`hypercomp codex --profile api` invoca el mismo lanzador. `show`, `search`, `around`, `facts`, `stats`, `report` y `doctor` también están disponibles bajo `hypercomp codex`.

| Flag | Significado |
| --- | --- |
| `--profile native\|api` | `native` usa el proveedor y la autenticación propios de Codex. `api` inicia el relay. |
| `--mode observe\|compact` | El valor por defecto del perfil api es `observe`. |
| `--model MODEL` | Modelo que se pasa a la sesión. |
| `--session ID` | ID de sesión del relay. |
| `--upstream URL` | URL base de la API upstream. Por defecto `https://api.openai.com/v1`. |
| `--api-key-env VAR` | Variable que contiene la clave de API. Por defecto `OPENAI_API_KEY`. |
| `--router` | Activa el router consciente del costo (equivale a `HC_ROUTER=1`). |

`report` lee una sesión almacenada, o JSON o SSE de la Responses API desde stdin. `doctor` revisa la disponibilidad de la CLI, la presencia de la clave de API y los ajustes de estado.

## Transporte

El relay se enlaza a `127.0.0.1` en un puerto efímero. Codex se autentica con él con un bearer token local aleatorio; el relay usa la clave de API upstream y elimina las cabeceras hop-by-hop. Acepta HTTP y SSE en `POST /v1/responses` y `POST /v1/responses/compact`, y permite upstreams HTTP planos para fixtures de loopback.

## Compactación y recuperación

El modo observe reenvía el cuerpo de la petición sin cambios y registra el uso disponible. El modo compact busca resultados exitosos de `cargo build`, `cargo check` y `cargo test` cuyos call IDs coincidan con llamadas de shell de una respuesta anterior. Los resultados con marcadores de truncamiento, modo TTY o permisos escalados quedan literales. El relay modifica solo las cadenas de salida seleccionadas y deja intactos los demás bytes de la petición.

El relay guarda cada decisión y cada original modificado antes de reenviar, de modo que los reintentos reutilizan las vistas guardadas, incluido `/v1/responses/compact`. Una discrepancia de modelo, un historial transformado divergente o un estado perdido devuelve HTTP 409 de forma local. Una sesión admite hasta 64 MiB y las sesiones cerradas expiran a las 24 horas.

Recupera con el ID de salida del marcador y el ID de sesión impreso en stderr al iniciar el relay:

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp proxy around REF_ID QUERY --context 2
```

## Estado y entorno

| Variable | Efecto |
| --- | --- |
| `HC_CODEX_STATE_DIR` | Directorio de estado del relay. Debe ser una ruta absoluta. Por defecto: `hypercompact/codex` dentro de `$XDG_STATE_HOME` (en Linux, `~/.local/state` si no está definida). |
| `OPENAI_API_KEY` | Clave upstream por defecto. |
| `HC_ROUTER` | Activa el router. |
| `HC_CODEX_SESSION` | Se define en el entorno de Codex lanzado; los subcomandos del relay la usan como ID de sesión por defecto cuando falta `--session`. |
