---
title: Sesiones de equipo
description: Únete a una sesión de equipo, reserva tareas, informa del avance y sigue al equipo.
order: 12
group: Guías
---
En una sesión de equipo, personas con clones separados reservan tareas y ven el avance de las demás. Es opcional. Para ejecutar el servidor o crear una sesión, mira [Alojar una sesión de equipo](/hyperai/es/docs/coop/hosting/).

```sh
hypercoop session join --server https://<your-server> --name <session-name> --owner Alice
```

## Qué necesitas

- Tu propio clon, con un remoto `origin` del mismo repositorio.
- Contratos válidos que coincidan con la sesión, en modo `auto`.
- La dirección del servidor, el nombre de la sesión y la clave de invitación que te da el anfitrión. Las invitaciones caducan a las 24 horas.

El servidor guarda el plan (descripciones, dependencias, archivos y texto de los criterios), las reclamaciones y el avance. El código, los tests y las credenciales de tu proveedor se quedan en tu máquina.

## Unirte

Pídeselo a tu agente:

> Join a session on https://coop.example.org for this project.

El agente abre un formulario local en tu navegador. Comprueba el proyecto y la dirección del servidor, y cancela si no la reconoces. El formulario no concede confianza permanente a ese servidor. Escribe el nombre de la sesión, tu nombre y la clave de invitación. Nunca pegues la clave en el chat. El formulario dura tres minutos. Mantén el agente en marcha en la máquina del navegador. Si cancelas el formulario o caduca, pide al agente que empiece de nuevo.

O ejecuta el comando de arriba en una terminal y escribe la clave en el campo oculto. Al unirte se abre el panel en el navegador; `--no-browser` lo evita. Si no arranca ningún navegador, se imprime el enlace. Sin terminal, y siempre en Windows, pasa `--secret-file <path>` o el comando falla. Tu credencial de miembro se guarda en tu configuración de usuario, fuera del repositorio.

Comprueba el enlace:

```sh
hypercoop ready
```

## Trabajar en una tarea

```sh
hypercoop claim T001
hypercoop release T001
```

Estos comandos y sus herramientas MCP usan ahora la sesión. Una reclamación de equipo reserva la tarea pero no crea worktree ni rama: crea tu rama y compártela con Git como siempre. Si el servidor no responde, el comando falla y no se reclama nada en local.

## Informar del avance

```sh
hypercoop session progress T001 --subtasks 0,1 --note "validation in review"
hypercoop session progress T002 --percent 40
```

Solo quien tiene la tarea puede informar. `--subtasks` recibe las subtareas terminadas contando desde 0 y sustituye la lista anterior. `--percent` solo sirve en tareas sin subtareas. Las notas tienen como máximo 140 caracteres. El avance se borra cuando la reclamación se libera, se revoca o se cierra, y cuando una revisión del plan cambia las subtareas. El panel marca estas cifras como declaradas por la persona.

## Seguir el trabajo

```sh
hypercoop session open
hypercoop session dashboard
```

`session open` te identifica con un enlace de un solo uso. `session dashboard` imprime tu credencial, así que ejecútalo tú y no la compartas. La sesión iniciada dura 12 horas.

El panel de equipo añade a las [vistas locales](/hyperai/es/docs/coop/dashboard/) la lista de miembros, el historial de revisiones del plan y los cambios en directo. Los cambios en directo llegan a un máximo de cuatro pestañas por miembro; abrir otra cierra la conexión más antigua. La vista Team muestra el cliente, la carga y las tareas completadas de cada miembro. Como miembro solo lo lees. El anfitrión tiene además [controles de miembros](/hyperai/es/docs/coop/hosting/#gestionar-miembros). Las reclamaciones y cierres van por la CLI o MCP.

Si no se abre, `session open` imprime `reason: not_linked` (únete primero) o `server_unreachable` (avisa a quien lleva el servidor).

## Cambiar el plan

Cualquier miembro puede revisar el plan compartido. Edita `docs/TASKS.md` y los demás contratos y ejecuta:

```sh
hypercoop session plan check
hypercoop session plan push
```

`check` lista lo que cambiaría y no escribe nada. `push` aplica la revisión entera o la rechaza. Rechaza un plan que:

- tenga un ciclo de dependencias o más de 200 tareas;
- tenga una tarea con más de 20 subtareas;
- quite una tarea de la que dependen otras;
- cambie una tarea integrada, o marque con `[x]` una que el servidor no ha integrado;
- quite una tarea reclamada o cambie su alcance o dependencias;
- solape los archivos de otra reclamación activa;
- sea idéntico al plan vigente, parta de una revisión antigua o sea de otro repositorio.

Solo el anfitrión puede añadir `--release-claims` para liberar las reclamaciones afectadas.

Desde el chat, la herramienta `session_plan` te pide aprobar el envío en el diálogo de tu cliente. El servidor conserva el historial de las últimas 50 revisiones. Mientras tu copia difiera del plan vigente, `hypercoop ready` muestra un aviso, y `claim`, `release`, `session progress` y `session complete` fallan e indican la revisión vigente. Trae antes los contratos nuevos.

## Cerrar una tarea

Tras la revisión, el anfitrión integra tu rama en `main` y lo registra:

```sh
hypercoop session complete T001 --commit <integrated-sha> --integration-ref refs/heads/main --qa-passed
```

El comando comprueba que el commit es alcanzable desde esa referencia. `--qa-passed` declara que la revisión pasó. Las tareas dependientes solo se desbloquean tras este registro. Si pierdes la conexión después de integrar, registra el commit cuando vuelva.

## Archivos privados y servidores de confianza

Las herramientas `session_create` y `session_join` aceptan una ruta `secret_file`, como `--secret-file`. Para automatizar, guarda la clave de invitación en `<config>/hypercoop/invitation` y no pases nada más; `<config>` es `$XDG_CONFIG_HOME` o `~/.config`, y `%USERPROFILE%\.config` en Windows. Sin archivo secreto, estas herramientas devuelven el comando de terminal para que lo ejecutes tú. El archivo secreto debe ser un archivo normal, tuyo, legible solo por ti (modo 600) y de 4096 bytes como máximo. Hypercoop rechaza lo demás y nunca imprime su contenido. En Windows el archivo debe ser tuyo o de Administrators y solo pueden acceder tú, SYSTEM y Administrators; lo mismo vale para la carpeta donde Hypercoop guarda las credenciales. Se rechazan los enlaces, los puntos de reanálisis y los volúmenes sin listas de control de acceso. Cada comprobación tarda unos segundos.

Antes de que Hypercoop envíe un archivo secreto a un servidor de otra máquina, confía en ese servidor una vez:

```sh
hypercoop session trust https://<your-server>
```

Si el servidor todavía no es de confianza y tu cliente admite diálogos, `session_create` y `session_join` te piden en su lugar que apruebes esa dirección exacta. Solo se añade si aceptas de forma explícita, y tienes 120 segundos, durante los cuales Hypercoop rechaza otras peticiones. Las direcciones de loopback siempre son de confianza. La lista es `<config>/hypercoop/trusted-servers`, un origen por línea y comentarios con `#`; una línea mal formada hace que se rechace el archivo entero. Admite hasta 64 KiB. Mira en [Seguridad](/hyperai/es/docs/coop/security/) qué protege.

## Salir

```sh
hypercoop session leave
```

Esto solo borra el enlace local. Libera antes tus reclamaciones o pide al anfitrión que las libere.
