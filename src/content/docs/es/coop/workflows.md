---
title: Flujos de trabajo
description: Entrevista, confirmación, grafo de tareas, reparto, worktrees, revisión y comprobación de integración.
order: 10
group: Guías
---
Dirige cómo tu agente planifica, construye y revisa. Casi siempre hablas con el agente; estos comandos muestran lo que ha decidido.

```sh
hypercoop validate
hypercoop dispatch
```

«Antes de construir» y las habilidades son instrucciones para tu cliente. `validate` no las comprueba. Después de actualizar, ejecuta de nuevo `hypercoop init`.

## Antes de construir

### Entrevista

Cuando tu petición puede dar dos resultados distintos, el agente pregunta primero. Lee el código, hace hasta cuatro preguntas cada vez con una opción recomendada y sigue hasta que no queda nada sin aclarar. Una petición con una sola lectura razonable no genera preguntas. Los detalles internos, como los nombres, los decide él.

Si usas una palabra con varios significados, como «más fluido» o «más rápido», el agente te ofrece las opciones precisas en palabras sencillas y recomienda una.

Di «decide tú el resto» para parar. El agente toma sus opciones recomendadas y las anota como supuestos en `.hypercoop/interview/<slug>.md`. Claude Code y OpenCode muestran las preguntas en un cuadro de diálogo; Codex CLI lo hace en modo Plan y, si no, pregunta en el chat.

La primera entrevista de un proyecto pregunta además por el presupuesto, los modelos preferidos, el tipo de proyecto y qué haría excelente el resultado. Las respuestas van a `.hypercoop/interview/project.md`. Edita o borra ese archivo para cambiarlas.

### Confirmación

Antes de editar, borrar, instalar, enviar o publicar algo, el agente resume qué va a construir, qué deja igual y cómo comprobará el resultado, y espera tu visto bueno. Un visto bueno cubre esa petición; si cambia el alcance, pide otro. Las preguntas y la investigación se hacen sin él. Pídele que desactive la confirmación y lo guardará en `.hypercoop/local/me.md`, una carpeta que Git ignora.

Un cambio pequeño y seguro se salta este paso: si la petición es clara, toca unas pocas líneas en un solo lugar y es fácil de deshacer, el agente lo hace directamente, sin contratos, worktree ni revisión aparte. Todo lo que afecte al inicio de sesión, pagos, datos, seguridad, dependencias o versiones sigue siempre el proceso completo.

El trabajo terminado acaba con algo que puedes probar y la oferta de deshacerlo. El agente lo deshace con commits nuevos, nunca reescribiendo el historial.

Cuando una decisión depende del aspecto o la sensación, el agente puede ofrecer tres versiones desechables. Viven en `.hypercoop/local/prototypes/` y nunca se integran.

### Explicaciones por área

La primera vez que una petición toca un área de tu proyecto, el agente pregunta si te resulta nueva, conocida o muy conocida. En las áreas nuevas explica brevemente términos y decisiones, en las conocidas solo lo poco habitual y en las muy conocidas nada. Sin respuesta, se toma como conocida.

### Lecciones

Cuando corriges algo que probablemente vuelva a ocurrir, el agente principal (el de tu conversación) añade una línea a `docs/LESSONS.md`. Haz commit para que tu equipo la reciba. Un cambio sin commit en ese archivo no bloquea una integración ni una tarea de investigación.

### Glosario

`docs/glossary/` guarda las palabras que usa tu proyecto, para que signifiquen lo mismo para ti y para todos los agentes. `INDEX.md` tiene una línea por término, y un término solo tiene página propia cuando necesita más. El agente propone los términos en su resumen de la petición y los guarda cuando das el visto bueno. `hypercoop validate` avisa de enlaces rotos y términos repetidos, sin bloquear el trabajo.

## Planificar el trabajo

Una línea de tarea en `docs/TASKS.md` tiene un ID, `depends:`, `accepts:` y normalmente `files:`:

```text
- [ ] T004: Check which limiter supports a test clock | depends: - | accepts: AC-001 | class: research
```

| Campo opcional | Significado |
| --- | --- |
| `files:` | Rutas que la tarea puede cambiar. |
| `class: research` | Investigación de solo lectura. |
| `milestone: app/auth` | Rama del árbol de áreas del proyecto. |
| `boost: 2` | Hasta ese número de rondas de reto, de 1 a 3. Solo implementación. |
| `subtasks: a; b` | Hasta 20 pasos de 200 caracteres como máximo, sin `\|`, usados para el avance en sesiones de equipo. |

Cada tarea debe dar un resultado que puedas probar, con los mínimos archivos y su propia comprobación. Añade una tarea de investigación cuando una incógnita pueda cambiar una decisión, y haz que otras dependan de ella solo si deben esperar. Deja los cambios muy acoplados en manos de un solo agente.

`hypercoop validate` comprueba las dependencias, las referencias a criterios y que cada criterio tenga una tarea. En modo `auto`, el predeterminado, los contratos válidos avanzan una vez que has confirmado la petición. En modo `strict` una persona debe además ejecutar `hypercoop approve` cuando cambian los contratos. Los agentes no deben aprobar por ti. Cambia con `hypercoop mode strict` o `hypercoop mode auto`.

## Reparto

```sh
hypercoop dispatch
hypercoop ready
```

`dispatch` recomienda un agente más un revisor para el trabajo pequeño, dependiente o sin archivos declarados, y oleadas en paralelo cuando las tareas tocan archivos distintos y eso acorta el plan. También indica límites de investigación y modelos de partida. Tu cliente puede permitir menos agentes que el plan.

Los dos comandos miden tu ordenador y dicen en una línea qué fija el límite: un agente de implementación por cada 4 GB de memoria disponible, y tantas copias de tus carpetas de compilación como quepan dejando 10 GB de disco libres. En WSL leen la unidad de Windows que contiene el disco virtual. También cuentan el límite configurado y el de tu cliente, y siempre hay al menos un agente. `--impl-max`, o `ready --max`, sustituye el límite medido y el configurado. La investigación no tiene este límite.

En un cliente que ejecuta subagentes en segundo plano, como OpenCode, el agente principal lanza la oleada entera y espera el aviso de finalización.

## Worktrees e investigación

`hypercoop claim T001` crea un worktree en una rama `hc/t001`. Una reclamación se rechaza si sus archivos se solapan con otra activa, o si alguna de las dos tareas no declara archivos. Te avisa cuando ya hay otro worktree de tarea abierto y en tu ordenador no cabe uno más. Cada worktree cuesta una compilación, así que los cambios pequeños que no se tocan entre sí van en una sola tarea.

Una tarea de investigación no tiene worktree. Quien la hace escribe sus hallazgos en `.hypercoop/artifacts/<TASK_ID>.md`, y `complete` la rechaza si cambiaron otros archivos fuera de `.hypercoop/`. Ponle un plazo y anota conclusión, fuentes, límites y siguiente comprobación.

## Revisión e integración

```mermaid
flowchart LR
    Spec["PRD + TASKS (validados)"] --> Disp["dispatch"]
    Disp --> Work["agentes (un worktree cada uno)"]
    Work --> QA["revisión: criterios + diff"]
    QA -- "falla, hasta max_qa_retries" --> Work
    QA -- "pasa" --> Gate{"merge-tree + tests opcionales"}
    Gate -- "limpio" --> Main["merge a main y marcar tarea"]
    Gate -- "conflicto o rojo" --> Work
```

`hypercoop qa-packet T001` da al revisor los criterios y las pistas de test. Añade el diff real o el archivo de investigación, el comando de tests y su salida, y usa un contexto limpio sin la conversación de quien implementó. Las comprobaciones omitidas o simuladas necesitan una justificación en el PRD. Si no hay un revisor independiente, la tarea queda abierta.

`record-qa` registra el veredicto. Si falla, el agente principal reanuda la misma sesión de quien implementó con los hallazgos, salvo que la revisión pida [subir un escalón](#modelo-y-esfuerzo). Tras `max_qa_retries` fallos (3 por defecto) la tarea se escala a ti y las tareas independientes siguen.

`hypercoop complete T001 --test-cmd 'cargo test'` comprueba la integración con `git merge-tree`, ejecuta el comando en un worktree temporal y solo entonces actualiza `main`. En un proyecto de Cargo, ese worktree se queda con la caché de compilación de la tarea, así que las dependencias no se compilan otra vez. Los programas ya compilados se dejan fuera, para que los tests ejecuten el código integrado. Sin `--test-cmd` ni `integration_test_cmd`, no se ejecuta ningún test.

Al final de cada oleada el agente principal escribe `.hypercoop/handoff/wave-N.md` con lo hecho, las decisiones y los riesgos. La siguiente oleada parte de ese archivo.

## Modelo y esfuerzo

El agente principal elige modelo y esfuerzo para cada tarea y empieza por abajo: un modelo pequeño para buscar y editar de forma mecánica, uno estándar para implementar y revisar, uno fuerte para revisar contratos. Sube un escalón solo con pruebas: `record-qa` devuelve `step_up: true` (en la segunda revisión fallida, o antes si queda un intento), un veredicto se discute o la tarea tiene un riesgo concreto, como una migración de datos. La siguiente tarea vuelve a empezar abajo. Un presupuesto `save` guardado empieza el trabajo bien especificado con un modelo pequeño; `best quality` empieza la implementación con uno fuerte.

```sh
hypercoop record-usage T001 --model sonnet --effort high --reason "second failed review"
hypercoop usage --task T001
```

Para fijar el modelo de un rol, mira la [configuración por rol](/hyperai/es/docs/coop/reference/cli-mcp/#configuración-por-rol).

## Retar un cambio

Con `boost: 2`, un segundo agente en un contexto limpio intenta romper el cambio y devuelve un test que reproduce el fallo. Se detiene cuando una ronda no encuentra nada nuevo o tras dos rondas.

## Ver el grafo

`hypercoop graph --format tree` muestra el avance por área. `hypercoop graph --edges depends,files,ac,state` imprime un grafo Mermaid con dependencias, archivos compartidos, criterios compartidos y estados. Solo `depends:` decide el orden. El [panel](/hyperai/es/docs/coop/dashboard/) muestra el mismo grafo.

## Habilidades

Pide una habilidad por su nombre completo.

| Habilidad | Para qué |
| --- | --- |
| `hypercoop-discovery` | Hacer la entrevista y escribir los contratos. Pide el modo grill para ir pregunta a pregunta. |
| `hypercoop-grill-me` | Cerrar un diseño pregunta a pregunta. |
| `hypercoop-teamwork` | Llevar una función desde los requisitos hasta la revisión. |
| `hypercoop-swarm` | Ejecutar en paralelo un plan validado. |

> Usa hypercoop-grill-me para poner a prueba el diseño de nuestro límite de peticiones.

> Usa hypercoop-swarm con el plan validado. Informa de lo que deba esperar.
