---
title: Cómo funciona
description: Sigue la salida de una herramienta desde el cliente hasta la vista corta y mira cómo está organizado el código.
order: 30
group: A fondo
---

Entiende dónde actúa Hypercompact para poder prever lo que lee tu agente. Un solo binario, `hypercomp`, atiende a todos los clientes.

```sh
hypercomp doctor
```

## Tres vías de entrada

| Vía | Clientes | Cuándo se acorta la salida |
| --- | --- | --- |
| Envoltorio de comandos (`hypercomp exec`) | Claude Code, Codex CLI, Antigravity | Cuando el comando termina |
| Hook o plugin de resultado | Claude Code, OpenCode | Cuando la herramienta devuelve |
| [Relay de API](/hyperai/es/docs/compact/reference/proxy/) | Codex CLI con clave de API | En la petición saliente |

## Qué le pasa a una salida

```mermaid
flowchart TD
    In["Salida de herramienta"] --> Gate{"¿Permitida y lo bastante grande?"}
    Gate -- "No" --> Keep["Sin cambios"]
    Gate -- "Sí" --> Fit{"¿Ahorra 512 B y 20 %?"}
    Fit -- "No" --> Keep
    Fit -- "Sí" --> Save["Guardar original"]
    Save --> View["Vista corta con ID de recuperación"]
```

El original se guarda antes de que el agente vea la vista. Si no se puede guardar, los hooks imprimen el original. Las vistas son deterministas: la recuperación puede contrastarlas con el original guardado y una llamada repetida recibe los mismos bytes. Un informe de tests correctos idéntico, más adelante en la sesión, puede remitir al anterior.

La vista depende de la salida: las líneas de progreso repetidas conservan la primera y la última, los tests correctos se agrupan por nombre, los arrays JSON uniformes comparten los nombres de columna, los resultados de búsqueda se agrupan y los listados de `ls -la`, `ps aux` y `kubectl get pods` conservan las filas anómalas.

Con `HC_ROUTER=1` compiten más candidatas y solo se usa una si conserva rutas, números, errores y códigos de salida. Está desactivado por defecto.

Un original guardado en tu disco no es un acierto de la caché del proveedor. Reescribir turnos anteriores puede romper la caché de prompts, y por eso una vista ya mostrada no cambia.

## Organización del código

| Directorio | Contiene |
| --- | --- |
| `cmd/hypercomp` | El punto de entrada del programa |
| `internal/domain` | Acortado, búsqueda, política de comandos y reglas de sesión, sin entrada ni salida |
| `internal/application` | Casos de uso de hooks, relay y actualización |
| `internal/adapters` | Formatos de cliente, almacenamiento, instalador, red y línea de comandos |

Un test de importaciones mantiene las capas de dominio y aplicación sin acceso a archivos, procesos ni red. Los detalles para colaborar están en [ARCHITECTURE.md](https://github.com/Helix128/hypercompact/blob/main/ARCHITECTURE.md) del repositorio.
