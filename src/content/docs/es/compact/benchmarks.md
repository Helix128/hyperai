---
title: Benchmarks
description: El benchmark local de recuperación de los hooks de Hypercompact, con su alcance, método y límites.
order: 40
group: Benchmarks
---

## Benchmark local de recuperación

En el benchmark local de recuperación, 27 fixtures de Claude Code y Codex pasaron de **221,953 a 55,534 bytes** en conjunto, es decir, 74.98 % más pequeños. Los 27 originales se recuperaron exactamente y cuatro controles quedaron intactos.

### Alcance

- Mide únicamente los bytes de salida de las herramientas.
- No hizo llamadas a modelos ni recopiló datos de facturación del proveedor ni de caché.
- Usó payloads de hooks sintéticos de Claude y Codex, cinco iteraciones por caso.
- Compara la compilación integrada en modo compact con la compilación previa a la integración del commit `b869f3e`, que devolvió 79,260 bytes (64.29 % más pequeños) con los mismos fixtures.

No mide el éxito de las tareas, el costo en tokens ni la latencia. Tampoco se mide aquí la entrega interactiva de la compactación ni su efecto en el éxito de las tareas.

### Resultados

| Fixture | Bytes originales | Bytes de la vista previa a la integración | Bytes de la vista integrada |
| --- | ---: | ---: | ---: |
| Los 27 fixtures acortados | 221,953 | 79,260 (64.29 % más pequeños) | 55,534 (74.98 % más pequeños) |
| pytest, por cliente | 7,641 | 5,791 | 470 |
| Vitest, por cliente | 5,581 | 4,250 | 209 |
| JSON de `gh`, por cliente | 6,882 | 2,574 | 2,402 |
| JSON de MCP de Claude | 15,062 | 8,530 | 3,872 |

Las filas por fixture se citan del [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md#local-native-hook-comparison) del repositorio.

## Reproducir

En Linux con Python 3, desde un checkout del repositorio:

```sh
go build -o /tmp/hypercomp ./cmd/hypercomp
python3 tests/hooks_bench.py /tmp/hypercomp
```

El harness genera los fixtures, envía los payloads de hooks y comprueba la recuperación con `show`. Los tiempos varían según la máquina. Para la comparación con la línea base, compila el binario del commit `b869f3e` en un checkout aparte y pasa su ruta al mismo harness.

## Otras evaluaciones

El repositorio también contiene evaluaciones en vivo anteriores (Claude Opus 5.5, Claude Sonnet 5.5, Codex CLI) que usaron compilaciones distintas y muestras pequeñas para medir el éxito de las tareas y el costo estimado de API. No se reproducen aquí. Consulta el [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md) completo para ver sus datos y limitaciones.
