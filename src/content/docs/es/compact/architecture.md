---
title: Arquitectura
description: Estructura de paquetes, reglas de dependencia y flujo de peticiones de los hooks de Hypercompact y del relay de Codex.
order: 30
group: Arquitectura
---

Hypercompact es un único binario, `hypercomp`, con dos puntos de entrada que comparten las mismas reglas de compactación y de sesión:

- Hooks: el cliente llama a `hypercomp` cada vez que emite un evento de ciclo de vida.
- Relay: en las sesiones de Codex con clave de API, `hypercomp proxy` compacta la salida compactable dentro de la petición saliente a la Responses API.

El sistema de archivos, los protocolos de los agentes y HTTP viven en adaptadores en el borde. El núcleo no realiza E/S.

## Estructura de paquetes

| Capa | Paquete | Rol |
| --- | --- | --- |
| Dominio | `internal/domain/compact` | Pliega la salida reconocida en vistas deterministas y reversibles; codecs versionados `codec/v1/*`, invariantes protegidos, política de costo, replay. |
| | `internal/domain/evidence` | Busca en originales verificados y construye vistas acotadas por rango de líneas. |
| | `internal/domain/policy` | Decide qué comandos se pueden compactar o envolver. |
| | `internal/domain/session` | Identidad de sesión, estado, decisiones de proyección, historial, estadísticas. |
| | `internal/domain/skills` | Definiciones de skills que se sirven a los agentes. |
| | `internal/domain/trajectory` | Planificación por presión de capacidad y checkpoints. |
| Aplicación | `internal/application/hooks` | Envoltura de comandos, proyección de salida, eventos, búsqueda de recuperación, estadísticas. |
| | `internal/application/proxy` | Manejo de peticiones y respuestas con interfaces de codec y almacén. |
| | `internal/application/update` | Resuelve un release, verifica el SHA-256 y valida el paquete. |
| Adaptadores | `internal/adapters/storage/fs` | Persiste los datos de sesión. |
| | `internal/adapters/protocol/{claude,codex,agy,opencode}` | Analizan el formato de cada hook y dan forma a su respuesta. |
| | `internal/adapters/protocol/responses` | Inspecciona y modifica el JSON de la Responses API. |
| | `internal/adapters/protocol/mcp` | Servidor MCP para `hypercompact-skills` y `artifact_evidence`. |
| | `internal/adapters/{runner,installer,release,httpproxy,hookenv}` | Ejecución de comandos, instalación de hooks, acceso a releases, relay HTTP local, búsqueda de sesión. |
| | `internal/adapters/cli/*` | Despachador, hooks, proxy y comandos de evidencia. |
| Punto de entrada | `cmd/hypercomp` | Raíz de composición. |

Los paquetes de dominio solo importan otros paquetes de dominio. Los paquetes de aplicación importan de las capas de dominio y de aplicación. Una prueba de imports (`internal/arch_test.go`) hace cumplir ambas reglas y rechaza los imports directos de `os`, `os/exec`, `syscall` y `net/http` en esas capas.

## PostToolUse de Claude Code

Para un resultado exitoso de Bash:

1. Claude Code envía el evento y la salida de la herramienta al adaptador de protocolo de Claude.
2. El adaptador consulta a `domain/policy` si el comando se puede compactar.
3. El adaptador llama a `application/hooks` para proyectar la salida.
4. El almacén de sesión produce una vista compactada reversible y guarda el original.
5. El adaptador devuelve la vista como `updatedToolOutput`.

Las demás herramientas reconocidas siguen la misma ruta de proyección una vez extraída su salida.

## Wrapper PreToolUse de Codex y Antigravity

Estos clientes no pueden reescribir la salida después de que se ejecuta la herramienta. El adaptador revisa el evento y `application/hooks` planifica el comando con `domain/policy`. Si el comando se puede compactar, el adaptador devuelve un comando actualizado que se ejecuta con `hypercomp exec`. El runner lo ejecuta, captura la salida, proyecta la salida compactable, persiste la decisión e imprime la salida compactada o la original. Los comandos no compactables reciben una respuesta neutra.

## Relay

El relay local autentica al cliente, pide al coordinador de aplicación que valide y prepare el JSON de la petición, lo reenvía al upstream y luego registra la respuesta.

1. Codex envía `POST /v1/responses` con el bearer token local.
2. El relay valida el host, el token, la ruta y el tamaño del cuerpo (límite de 64 MiB).
3. El coordinador verifica el estado almacenado y el codec de Responses modifica solo las cadenas de salida seleccionadas.
4. Una petición inválida o una sesión inconsistente devuelve un error JSON (petición incorrecta o conflicto). En caso contrario, el relay reenvía con la clave de API upstream y devuelve la respuesta en streaming.
5. El coordinador registra las llamadas, los límites y las estadísticas.

En modo compact, perder el estado transformado devuelve un conflicto en lugar de enviar bytes distintos. El almacén mantiene estable el formato JSON de la sesión, la recuperación comprueba las vistas guardadas contra el original, y el replay del relay conserva cada byte fuera de los campos proyectados.

## Router

Cuando se define `--router` o `HC_ROUTER=1`, `CostPolicy` selecciona entre candidatos versionados `codec/v1/*` y `VerifyProtectedInvariants` debe pasar; de lo contrario, la salida queda literal. Está desactivado por defecto. Las versiones de codec futuras desconocidas fallan de forma cerrada durante el replay.

Código fuente: [ARCHITECTURE.md](https://github.com/Helix128/hypercompact/blob/main/ARCHITECTURE.md).
