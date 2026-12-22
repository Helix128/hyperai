---
title: Alternativas
description: Elige una herramienta según tu problema de contexto, con qué probar en cada una.
order: 33
group: A fondo
---

Elige según el problema que puedas reproducir. Ejecuta la misma tarea, modelo y salida con cada configuración, y activa un solo envoltorio de comandos cada vez.

```sh
hypercomp install claude --mode observe
```

Así registras cuánta salida apta tienes antes de cambiar nada.

| Si necesitas | Empieza por | Qué probar |
| --- | --- | --- |
| Filtrar comandos de terminal habituales y ver el ahorro por comando | [RTK](https://github.com/rtk-ai/rtk) | Ejecuta tus comandos de compilación y Git y lee `rtk gain`. |
| Acortar las respuestas del agente y la salida de herramientas | [Caveman](https://github.com/JuliusBrussee/caveman) | Compara sus estilos de respuesta y su hook de recorte en una tarea con formato estricto. |
| Comprimir prompts dentro de tu propia aplicación | [LLMLingua](https://github.com/microsoft/LLMLingua) | Mide la inferencia adicional y qué detalles sobreviven. |
| Recuperar líneas exactas de una ejecución anterior en una sesión de código | Hypercompact | Cambia el código tras un fallo y recupera las líneas originales sin volver a ejecutar. |

[Context Mode](https://github.com/mksglu/context-mode) sigue otro camino: ejecuta las herramientas en un sandbox e indexa su salida para buscar en ella. Aparece aparte porque su [Elastic License 2.0](https://github.com/mksglu/context-mode/blob/main/LICENSE) es distinta de las demás.

Sigue el éxito de la tarea, el coste de volver a leer resultados, el tiempo y si la evidencia original se puede recuperar. Un resultado menor puede salir más caro si el agente repite el trabajo. No hay una comparación equivalente de las versiones actuales; consulta los [benchmarks](/hyperai/es/docs/compact/benchmarks/) fechados.
