---
title: Panel local
description: Mira en el navegador tu grafo de tareas, el trabajo listo y las revisiones.
order: 11
group: Guías
---
El panel muestra qué está listo, en curso, bloqueado y hecho en tu proyecto.

```sh
hypercoop dashboard
```

Sirve el panel en `127.0.0.1` en un puerto libre, sin inicio de sesión ni servidor, y abre tu navegador. Solo lee tu proyecto. Sigue activo hasta que pulses Ctrl+C. También puedes pedir a tu agente que abra el panel.

```sh
hypercoop dashboard --no-browser
```

Así imprime la dirección sin abrir una pestaña. Para usar un navegador concreto, define `HYPERCOOP_BROWSER`.

## Qué muestra

- **Needs you:** tareas que merecen atención, cada una con su motivo, como una reclamación parada o trabajo listo en el camino crítico.
- **Tree:** las áreas de las rutas `milestone:` y sus tareas, con recuentos por área. Funcionan las flechas, Inicio, Fin e Intro.
- **Map:** el grafo de tareas de izquierda a derecha, con el camino crítico en trazo grueso. Selecciona una tarea para atenuar todo salvo aquello que espera y lo que desbloquea. El panel de equipo marca además las tareas añadidas o cambiadas en la última revisión del plan.
- **Board:** columnas Ready, In progress, Blocked e Integrated, con búsqueda y filtros. El panel local añade Ready to integrate para las tareas que pasaron la revisión.
- **Inspector:** descripción, estado, responsable, dependencias, criterios de aceptación y archivos de una tarea.

Se abre en Tree si alguna tarea tiene área y en Board si no, y recuerda tu elección. Cada arranque de `hypercoop dashboard` usa una dirección nueva, así que la elección y las tareas movidas se pierden.

Un valor `n/d` significa que el dato no está disponible. Los cambios aparecen solos y las tareas cambiadas siguen marcadas hasta que pasas el cursor, las enfocas o las seleccionas. Las animaciones respetan tu ajuste de movimiento reducido.

## Moverte por el mapa

- Arrastra el fondo para desplazarte y una tarea para moverla. Haz zoom con la rueda del 25% al 400%.
- **Fit** muestra el grafo entero. **Reset layout** deshace tus movimientos.
- Con el mapa enfocado, las flechas desplazan, `+` y `-` hacen zoom y `0` ajusta.
- En pantallas táctiles no hay gesto de pellizco.

Las tareas movidas se guardan solo en tu navegador, por dirección. El panel de equipo las conserva mientras la dirección del servidor no cambie.

## Sesiones de equipo

Un proyecto enlazado a una sesión de equipo tiene una segunda vista con inicio de sesión. Ábrela con `hypercoop session open`; mira [Sesiones de equipo](/hyperai/es/docs/coop/sessions/#seguir-el-trabajo).
