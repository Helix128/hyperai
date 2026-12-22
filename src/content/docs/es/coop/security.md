---
title: Seguridad
description: Qué protege Hypercoop, qué no protege y cómo configurarlo con cuidado.
order: 31
group: A fondo
---
Comprueba aquí qué aísla Hypercoop y dónde te sigue tocando tener cuidado.

```sh
hypercoop session trust https://<your-server>
```

## Agentes y código

- Un worktree aísla solo una rama. El agente sigue pudiendo hacer todo lo que permita tu cliente.
- El comando de tests de la comprobación de integración se ejecuta con los permisos de tu usuario.
- Una revisión vale lo que valga el revisor. `--skip-qa` y `--qa-passed` se aceptan tal como llegan.
- La entrevista, la confirmación y el modo strict en el chat son instrucciones para el agente. Hypercoop exige la aprobación strict al reclamar una tarea, pero un agente con acceso a la shell podría ejecutar `approve`.

No pongas credenciales en las respuestas de la entrevista, las lecciones ni el texto de las tareas.

## Sesiones de equipo

- Los secretos se escriben en un campo oculto, en un formulario local del navegador o se leen de un archivo privado. No van en el chat.
- Hypercoop solo envía un archivo secreto a loopback o a un servidor de tu lista de confianza, que amplías con un comando o aceptando el diálogo de tu cliente.
- Esa lista impide que una inyección de instrucciones por MCP desvíe tu token. No frena a un agente que puede escribir archivos: puede editar la lista o leer el secreto. Da acceso a archivos solo a agentes a los que confíes esos secretos.
- Un cliente que acepta diálogos automáticamente anula los diálogos de aprobación.
- Los planes, incluidas las descripciones de tareas y el texto de los criterios, se guardan en el servidor.

## Servidor

- El servidor escucha en loopback y se fía del túnel que tiene delante. Nunca lo expongas directamente.
- Las cookies del panel son `HttpOnly`, `Secure` y `SameSite=Strict`. Los enlaces de acceso funcionan una vez y duran 60 segundos.
- Borrar como administrador exige escribir el nombre de la sesión, un token por inicio de sesión y un origen coincidente, y deja una línea en el registro de errores del servidor.
- La confirmación en terminal no frena a un proceso que se ejecute como tu usuario. Si eso importa, ejecuta el servidor con una cuenta aparte.

## Descargas

Los instaladores y `update` comprueban el SHA-256 del archivo con el `checksums.txt` de la misma versión. Eso detecta una descarga dañada, no una versión comprometida. Para avisar de una vulnerabilidad, usa el [repositorio](https://github.com/Helix128/hypercoop).
