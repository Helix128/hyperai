---
title: Codex CLI
description: Configura los hooks de Hypercompact en Codex CLI y usa el relay en sesiones con clave de API.
order: 11
group: Guías
---

Acorta lo que Codex CLI lee de los comandos de shell. Necesitas `hypercomp` [instalado](/hyperai/es/docs/compact/install/).

## Configurarlo

```sh
hypercomp install codex
hypercomp status
```

Añade `--scope project` o `--mode observe` si los necesitas. Si la instalación es de proyecto, compruébala con `hypercomp status --scope project`. Después abre una sesión nueva de Codex, porque una que ya está en marcha no carga los hooks. Si muestra un aviso sobre hooks, revísalo antes de aceptarlo: el comando debe ejecutar tu `hypercomp` con `handle codex`.

## Qué cambia en tus sesiones

Los hooks de Codex no pueden reescribir la salida cuando un comando ya se ejecutó, así que el hook cambia antes el comando. Pasa por `hypercomp exec`, que guarda el original e imprime la vista corta. El estado de salida se conserva.

El hook además devuelve la decisión `allow` con cada comando que reescribe. Lee [qué implica](/hyperai/es/docs/compact/security/) antes de usarlo con aprobaciones.

Si el sandbox de solo lectura de Codex impide guardar el original, recibes la salida completa. En Windows solo se envuelven los comandos simples: sin comillas, tuberías, redirecciones, variables ni `;` y `&`.

Los hooks también dan al agente y a sus subagentes un [aviso breve](/hyperai/es/docs/compact/reference/hooks-cli/), y después de compactar el contexto le entregan los 8 IDs de recuperación más recientes de la sesión y códigos de salida fallidos.

## Comprobar que funciona

```sh
hypercomp stats --agent codex
```

Si `changed_bash_events` es mayor que 0, al menos una salida se acortó. Recupera líneas con `hypercomp show`, como en [uso diario](/hyperai/es/docs/compact/usage/).

## Usar una clave de API

Si usas Codex con una clave de API, puedes pasar una sesión por un relay local que registra el consumo de tokens del proveedor y puede acortar la salida de Cargo.

```sh
hypercomp codex --profile api --mode observe -- exec "Run cargo test"
```

El relay guarda sus originales por separado. Consulta la [referencia del relay](/hyperai/es/docs/compact/reference/proxy/).

Para quitar los hooks, ejecuta `hypercomp uninstall codex`.
