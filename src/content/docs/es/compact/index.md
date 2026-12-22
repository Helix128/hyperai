---
title: Hypercompact
description: Acorta lo que tu agente de código lee de los comandos y recupera el original exacto cuando haga falta.
order: 1
group: Inicio
---

Hypercompact acorta la salida repetitiva de herramientas antes de que la lea tu agente de código y guarda el original exacto en tu disco. El agente, o tú, puede recuperar cualquier línea omitida sin volver a ejecutar el comando.

```sh
hypercomp show 0123456789ab --lines 2:249
```

Funciona con Claude Code, Codex CLI, Antigravity y OpenCode. El comando es `hypercomp`.

## Qué lee el agente

Una ejecución de tests imprime 250 tests correctos y un fallo, y termina con estado 1. El comando pasó por `hypercomp exec`, así que la línea de salida va al final. Esta vista es ilustrativa y el ID de recuperación es inventado.

```text
tests/test_calc.py::test_regular_000 PASSED
[hypercompact: omitted 248 passing test lines (original lines 2-249); recover: hypercomp show 0123456789ab --lines 2:249]
tests/test_calc.py::test_regular_249 PASSED
FAILED tests/test_calc.py::test_vip_discount_exact - AssertionError: expected 80 got 100
[hypercompact: exit=1]
```

El fallo se queda. Las líneas correctas están en disco, así que siguen describiendo aquella ejecución aunque cambies el código.

## Cómo funciona

1. Un hook o plugin de tu cliente entrega a `hypercomp` el comando o su salida.
2. Si la salida cumple las condiciones y la vista corta ahorra lo suficiente, `hypercomp` guarda el original en el estado local de tu usuario.
3. El agente lee la vista corta, que incluye el comando para recuperar las líneas omitidas.
4. La salida que no cumple las condiciones llega al agente sin cambios.

Los límites exactos están en [qué se acorta](/hyperai/es/docs/compact/usage/). El acortado se hace en tu máquina. La [página de seguridad](/hyperai/es/docs/compact/security/) indica en qué casos salen datos de ella.

## Por dónde seguir

| Quieres | Página |
| --- | --- |
| Instalarlo y configurar tus clientes | [Instalación](/hyperai/es/docs/compact/install/) |
| Recuperar salida y ver el ahorro | [Uso diario](/hyperai/es/docs/compact/usage/) |
| Saber qué cambia en tu cliente | [Claude Code](/hyperai/es/docs/compact/clients/claude/), [Codex CLI](/hyperai/es/docs/compact/clients/codex/), [OpenCode](/hyperai/es/docs/compact/clients/opencode/), [Antigravity](/hyperai/es/docs/compact/clients/antigravity/) |
| Consultar un comando o una opción | [Referencia de comandos](/hyperai/es/docs/compact/reference/hooks-cli/) |
| Resolver un problema | [Solución de problemas](/hyperai/es/docs/compact/troubleshooting/) |

Hypercompact funciona por sí solo. Para planificar y revisar los cambios que hace tu agente, consulta [Hypercoop](/hyperai/es/docs/coop/). El código está en [github.com/Helix128/hypercompact](https://github.com/Helix128/hypercompact) bajo GPL-3.0.
