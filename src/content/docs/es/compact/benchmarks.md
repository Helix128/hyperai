---
title: Benchmarks
description: Lee qué se midió, en qué versiones y con qué límites, y reprodúcelo.
order: 32
group: A fondo
---

Valora cuánto puede ahorrarte Hypercompact y mide después tu propio trabajo con `hypercomp stats`.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact
go build -o /tmp/hypercomp ./cmd/hypercomp
python3 tests/hooks_bench.py /tmp/hypercomp
```

Ninguna de estas ejecuciones usó la v1.1.0. Miden versiones anteriores sobre los casos de prueba del propio repositorio.

## Tamaño de la salida, en local

27 casos de Claude Code y Codex pasaron de 221.953 a 55.534 bytes en total, un 74,98 % menos. Una compilación anterior (`b869f3e`) devolvió 79.260 bytes (un 64,29 % menos). Las dos recuperaron exactamente los 27 originales y dejaron intactos 4 casos de control. Eventos de hooks sintéticos, 5 ejecuciones por caso, sin llamadas a modelos.

| Caso | Original | Compilación anterior | Compilación posterior |
| --- | ---: | ---: | ---: |
| pytest, por cliente | 7.641 | 5.791 | 470 |
| Vitest, por cliente | 5.581 | 4.250 | 209 |
| JSON de `gh`, por cliente | 6.882 | 2.574 | 2.402 |
| JSON de MCP en Claude | 15.062 | 8.530 | 3.872 |

## Ejecuciones reales, v0.2.0 (3 de diciembre de 2026)

Coste de API estimado, no una factura. Cuatro tareas de un solo comando, ejecutadas dos veces; todas las configuraciones superaron 8 de 8.

| Modelo | Nativo | Con hooks v0.2.0 |
| --- | ---: | ---: |
| Claude Opus 5.5 | $0,335 | $0,187 |
| Claude Sonnet 5.5 | $0,164 | $0,085 |

En cinco escenarios de varios turnos con Sonnet 5.5, el cliente nativo superó 3 de 5 por $0,380 y los hooks 3 de 5 por $0,184, con un turno agotado por tiempo. En Codex CLI (`gpt-6.2-sol`), ambos superaron 2 de 5, por $1,33 a $2,95 en nativo y $1,26 a $2,80 con hooks. El router experimental costó más con Sonnet y superó 1 de 5 en Codex.

## Skill de respuesta y Caveman (2 de diciembre de 2026)

Se usó la v0.1.x. Con la skill de respuesta, los tokens de salida bajaron un 60,5 % en Opus 5.5 y un 38,6 % en Sonnet 5.5, superando 8 de 8 (la skill de Caveman superó 7 de 8). En comandos sueltos, el hook de recorte de Caveman costó menos que Hypercompact ($0,106 frente a $0,179 en Opus) y no conserva el original. En cuatro sesiones largas con Sonnet, los hooks de Hypercompact costaron $0,201, los de Caveman $0,244 y el cliente nativo $0,334, todos con 4 de 4.

## Límites de estas cifras

- Las muestras son pequeñas, así que las diferencias no son estadísticamente significativas.
- Las ejecuciones reales usaron sesiones ya iniciadas, por lo que el estado de la caché de prompts varió. El coste asume el precio de escritura de caché de 1 hora.
- Las configuraciones reales no tenían un hook `SessionStart` que las versiones actuales sí tienen.
- Los bytes de salida no son tokens ni dinero, y superar la tarea importa más.

## Reproducirlo

Los comandos del principio de la página compilan la copia actual y ejecutan el benchmark local. Necesitan Git, Go y Python 3.

Para la comparación, compila `b869f3e` en otra copia y pasa su ruta. Los datos completos, los comandos de ejecuciones reales y las demás pruebas están en [results.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/results.md) y [evaluation.md](https://github.com/Helix128/hypercompact/blob/main/docs/benchmarks/evaluation.md). Las ejecuciones reales consumen tu cuota de suscripción o de API.
