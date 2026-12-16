---
title: Sesiones compartidas
description: "Coordina reservas de tareas entre clones con hypercoop serve, sesiones, el dashboard y los comandos de administración."
order: 4
group: Guías
---
El uso local no necesita servidor. Una sesión compartida permite que compañeros en clones distintos reserven tareas y sigan el progreso en un dashboard. El servidor guarda solo metadatos de coordinación. El código, los comandos de pruebas y las credenciales de los proveedores permanecen en cada máquina, y cada clon ejecuta sus propios agentes y operaciones de Git.

Cada participante necesita un clon independiente, contratos validados que coincidan y un remoto `origin` que identifique el mismo repositorio. Mantén una sesión por repositorio y equipo; revisa el plan cuando cambie lo que se quiere construir en lugar de crear una sesión nueva.

## Ejecutar el servidor

Crea un archivo de token de administrador con un secreto de alta entropía y luego inicia el servidor:

```sh
openssl rand -hex 32 > /path/to/admin-token
hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file /path/to/admin-token
curl --fail http://127.0.0.1:8787/api/health
```

`--listen` es `127.0.0.1:8787` por defecto y `--db` es `sessions.sqlite`. El servidor escucha solo en loopback. Se acepta HTTP plano desde clientes en loopback; para un equipo, publica HTTPS hacia el origen en loopback con un túnel como Cloudflare Tunnel y nunca expongas el origen directamente.

## Crear y unirse

En el host, en una terminal:

```sh
hypercoop session create --server https://<your-server> --name <session-name> --owner Host
```

En el clon de cada participante, con un owner distinto:

```sh
hypercoop session join --server https://<your-server> --name <session-name> --owner Alice
```

El secreto (token de administrador para crear, clave de invitación para unirse) se escribe en un prompt oculto, o se lee de un archivo privado con `--secret-file <path>`. Comparte el servidor, el nombre y la clave de invitación de forma privada; las invitaciones expiran. Tras el éxito, la CLI abre el dashboard con la sesión iniciada, salvo que pases `--no-browser`.

Una vez vinculados, estos comandos y las herramientas MCP equivalentes usan la sesión:

```sh
hypercoop ready --json
hypercoop claim T001 --json
hypercoop release T001
```

Una reserva compartida asegura la titularidad, pero no crea worktree ni rama. Trabaja en una rama local y compártela con Git de la forma habitual.

## Servidores de confianza

Los servidores en loopback (`127.0.0.1`, `[::1]`, `localhost`) son siempre de confianza. Cualquier otro servidor debe usar HTTPS y estar incluido en `<config>/hypercoop/trusted-servers`, un origen por línea, donde `<config>` es `$XDG_CONFIG_HOME` o `~/.config`.

```sh
hypercoop session trust https://<your-server>
```

Los archivos de secretos deben ser archivos regulares, no enlaces simbólicos, de tu propiedad, privados (modo 600) y de 4096 bytes como máximo. Hypercoop rechaza cualquier otro caso y nunca imprime el contenido del archivo. Un agente que pueda escribir archivos aún puede editar estos archivos, así que da acceso de escritura solo a agentes en los que confíes con esos secretos.

## Pídeselo a tu agente

Los agentes usan herramientas MCP para que los secretos no pasen por el chat: `session_connect` (preferida: abre un formulario local en el navegador donde ingresas el nombre de la sesión, el owner y el secreto), `session_create` y `session_join` (usan un archivo de secreto privado; de lo contrario devuelven el comando para la terminal), `session_plan`, `session_progress` y `open_dashboard`. Nunca pegues tokens ni claves de invitación en el chat.

## Dashboard

```sh
hypercoop session open
hypercoop session dashboard
```

`session open` abre el navegador con un ticket de inicio de sesión de un solo uso y no imprime ninguna credencial. `session dashboard` imprime la dirección, el nombre de la sesión y tu credencial, así que ejecútalo tú mismo en una terminal. El dashboard es de solo lectura para los miembros comunes y muestra lo que requiere atención, el equipo, el grafo de tareas con la ruta crítica, un tablero y un inspector de tareas. Los cambios aparecen al instante; las reservas, liberaciones y finalizaciones siguen pasando por la CLI o MCP.

Cuando `hypercoop mcp` inicia en un proyecto vinculado, abre el dashboard como máximo una vez por sesión cada 12 horas. Se omite si `[dashboard] auto_open = false` está definido en `.hypercoop/config.toml`, si `HYPERCOOP_NO_BROWSER` o `CI` están definidas, o, en Linux, si no hay `DISPLAY` ni `WAYLAND_DISPLAY`. `HYPERCOOP_BROWSER` selecciona el único lanzador de navegador que se intentará.

## Controles del host

```sh
hypercoop session rotate
hypercoop session revoke MEMBER_ID
hypercoop session leave
```

`rotate` invalida la invitación anterior y muestra una nueva. `revoke` invalida la credencial de un miembro y libera sus reservas. `leave` elimina solo el vínculo local; no libera una reserva en el servidor. Las sesiones nuevas tienen cinco lugares, incluido el host, que este puede aumentar hasta 64 desde el dashboard.

## Revisar el plan

El plan permanece en Git; la sesión guarda una instantánea validada. Cuando cambien los requisitos, actualiza los contratos y luego:

```sh
hypercoop session plan check
hypercoop session plan push
```

`check` muestra una vista previa del cambio y `push` lo aplica. Las tareas integradas no pueden modificarse. `--release-claims` también libera las tareas reservadas y requiere ser el host. Las mismas operaciones existen como la herramienta MCP `session_plan`.

## Progreso y finalización

```sh
hypercoop session progress T001 --percent 60 --note "limiter done"
hypercoop session complete T001 --commit <integrated-sha> --integration-ref refs/heads/main --qa-passed
```

`session progress` también acepta `--subtasks 1,2`. Tras la revisión y el QA, el host hace el merge en local y luego registra el commit integrado con `session complete`. `--qa-passed` es la declaración del host de que el QA pasó; la CLI comprueba que el commit sea alcanzable desde la referencia de integración. Solo una finalización registrada desbloquea las tareas dependientes.

## Dashboard de administración

El dueño del servidor puede listar y eliminar sesiones:

```sh
hypercoop admin list
hypercoop admin delete <name>
hypercoop admin dashboard
```

Los tres aceptan `--server <origin>` y `--secret-file <path>`; el archivo de secreto es `<config>/hypercoop/admin-token` por defecto. `admin delete` te pide escribir el nombre de la sesión en la terminal y es permanente. Mantén privado el token de administrador, también frente a agentes que puedan leer tus archivos.

## systemd

Una unidad que mantiene la base de datos persistente y limita los privilegios:

```ini
[Unit]
Description=Hypercoop shared sessions
After=network.target

[Service]
DynamicUser=yes
StateDirectory=hypercoop
LoadCredential=admin-token:/etc/hypercoop/admin-token
WorkingDirectory=/var/lib/hypercoop
ExecStart=/usr/local/bin/hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file %d/admin-token
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Respalda la base de datos con `sqlite3 sessions.sqlite ".backup backup.sqlite"` y mantén los respaldos en privado. Una restauración reactiva credenciales que se revocaron o rotaron después del respaldo, así que vuelve a aplicar esas revocaciones antes de reabrir el acceso.

## Actualizaciones

La API HTTP vive bajo `/api/v1` y la comprobación de salud es `/api/health`. Un cliente más nuevo no puede comunicarse con un servidor más antiguo, ni al revés: actualiza juntos el servidor y el binario de cada participante. Los comandos de administración requieren el servidor actualizado.

## Compatibilidad de plataformas

| Capacidad | Linux | Windows 11 (amd64) |
| --- | --- | --- |
| Flujo local de contratos, `setup`, `doctor`, `update` | Sí | Sí |
| `session join`, `leave`, `dashboard`, `trust`, `plan`, `progress`, `complete` | Sí | Sí |
| `serve`, `admin`, `session create` | Sí | No, falla con un mensaje |
| `session rotate`, `session revoke` | Rol de host | Rol de host |

macOS no es compatible. En Windows, instala con `scripts/install.ps1` (léelo antes) o con `hypercoop update`, instala Git for Windows y pasa la clave de invitación con `--secret-file`, porque no hay un prompt de terminal privado. Las credenciales viven en `%USERPROFILE%\.config\hypercoop`. Los archivos de secretos deben ser accesibles solo para ti, SYSTEM y Administrators. Cada comprobación de ACL inicia PowerShell y puede tardar unos segundos, y los comandos de compuerta allí usan la sintaxis de `cmd`.
