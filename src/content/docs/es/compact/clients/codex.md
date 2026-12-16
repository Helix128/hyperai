---
title: Codex CLI
description: Registra los hooks de Hypercompact para Codex CLI y, opcionalmente, enruta las sesiones con clave de API por el relay de loopback.
order: 11
group: Clientes
---

```sh
hypercomp hooks install codex
hypercomp hooks status
```

Agrega `--scope project` o `--mode observe` según necesites. La configuración de usuario es `~/.codex/hooks.json` (o `$CODEX_HOME/hooks.json` si está definida); la de proyecto es `.codex/hooks.json`. Abre una nueva sesión y revisa los avisos de hooks que aparezcan.

## Cómo funciona el hook

Los hooks de Codex no pueden reescribir la salida de una herramienta de shell después de que se ejecuta. En su lugar, el hook `PreToolUse` envuelve los comandos de shell compactables con `hypercomp exec`. El wrapper ejecuta el comando, guarda la salida original y devuelve una vista más corta cuando se cumple el umbral de ahorro. Si el sandbox de solo lectura de Codex bloquea el guardado, imprime la salida literal.

El wrapper conserva el código de salida y registra las salidas distintas de cero cuando el estado local es escribible. Tras la compactación, `SessionStart` con `source: compact` puede restaurar hasta ocho IDs de recuperación y ocho salidas registradas de la misma sesión.

```sh
hypercomp show 0123456789ab
hypercomp hooks stats --agent codex
```

## Relay de API opcional

Para sesiones con clave de API, `hypercomp codex --profile api` inicia un relay de loopback y hace que Codex lo use durante esa sesión. Define `OPENAI_API_KEY` o pasa `--api-key-env VAR`.

Registra la salida compactable y el uso del proveedor sin cambiar la petición:

```sh
hypercomp codex --profile api --mode observe -- exec "Run cargo test"
```

Acorta en la petición la salida exitosa de `cargo build`, `cargo check` y `cargo test`:

```sh
hypercomp codex --profile api --mode compact -- exec "Run cargo test"
```

`hypercomp codex` a secas lanza Codex de forma nativa. Los hooks y el relay mantienen almacenes de artefactos separados. Para las sesiones de relay, usa el `SESSION_ID` que se imprime en stderr al iniciar el relay:

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp codex stats --session SESSION_ID
```

Detalles: [referencia del relay](/hyperai/es/docs/compact/reference/proxy/).
