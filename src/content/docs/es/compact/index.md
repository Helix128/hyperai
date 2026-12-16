---
title: Hypercompact
description: Descripción general de Hypercompact, una herramienta de línea de comandos que acorta la salida repetitiva de las herramientas para agentes de código y mantiene recuperable el original.
order: 1
group: Inicio
---

Hypercompact (`hypercomp`) acorta la salida repetitiva de las herramientas en Claude Code, Codex CLI, Antigravity y OpenCode. Guarda el original exacto en disco, de modo que el agente puede recuperar cualquier línea omitida con `hypercomp show`, incluso después de que el código haya cambiado.

Funciona por sí solo. También se puede combinar con Hypercoop; ninguna de las dos herramientas requiere a la otra.

## Cómo funciona

1. El cliente ejecuta una herramienta y llama a `hypercomp` mediante un hook o plugin.
2. Si la salida es elegible y la vista más corta ahorra al menos 512 bytes y 20 %, Hypercompact escribe el original en el estado local (modo `0600`).
3. El agente lee la vista más corta, que termina con un puntero de recuperación como `hypercomp show 0123456789ab --lines 2:249`.
4. Cuando el agente necesita las líneas omitidas, ejecuta el puntero. La salida se verifica contra el original guardado.

Si la salida no es elegible o no ahorra lo suficiente, el original pasa sin cambios.

## Ejemplo ilustrativo

Una suite de pruebas imprime 250 pruebas aprobadas y un fallo. Esta es una vista ilustrativa, no una medición.

```text
tests/test_calc.py::test_regular_000 PASSED
[hypercompact: omitted 248 passing test lines (original lines 2-249); recover: hypercomp show 0123456789ab --lines 2:249]
tests/test_calc.py::test_regular_249 PASSED
FAILED tests/test_calc.py::test_vip_discount_exact - AssertionError: expected 80 got 100
```

## Siguientes pasos

| Página | Contenido |
| --- | --- |
| [Instalación](/hyperai/es/docs/compact/install/) | Instalador de releases, configuración por alcance, Windows, actualizaciones, compilación desde el código fuente |
| [Uso](/hyperai/es/docs/compact/usage/) | Qué se compacta, comandos de recuperación, contadores |
| [Claude Code](/hyperai/es/docs/compact/clients/claude/) | Hooks y lanzador de una sola ejecución |
| [Codex CLI](/hyperai/es/docs/compact/clients/codex/) | Wrapper de comandos y relay de API opcional |
| [OpenCode](/hyperai/es/docs/compact/clients/opencode/) | Plugin de servidor |
| [Antigravity](/hyperai/es/docs/compact/clients/antigravity/) | Hooks de plugin |
| [CLI de hooks](/hyperai/es/docs/compact/reference/hooks-cli/) | Comandos, flags, rutas de estado |
| [Arquitectura](/hyperai/es/docs/compact/architecture/) | Estructura de paquetes y flujo de datos |
| [Benchmarks](/hyperai/es/docs/compact/benchmarks/) | Benchmark local de recuperación y su alcance |

Código fuente: [github.com/Helix128/hypercompact](https://github.com/Helix128/hypercompact). Licencia GPL-3.0.
