---
title: Alojar una sesión de equipo
description: Ejecuta el servidor de sesiones, crea una sesión, gestiona miembros y guarda copias.
order: 13
group: Guías
---
Ejecuta el servidor para que tu equipo comparta reclamaciones de tareas, crea la sesión y adminístrala. El servidor y `session create` necesitan Linux. Los miembros siguen [Sesiones de equipo](/hyperai/es/docs/coop/sessions/).

## Ejecutar el servidor

```sh
openssl rand -hex 32 > admin-token
chmod 600 admin-token
hypercoop serve --listen 127.0.0.1:8787 --db sessions.sqlite --admin-token-file admin-token
curl --fail http://127.0.0.1:8787/api/health
```

`--listen` vale `127.0.0.1:8787` por defecto y `--db`, `sessions.sqlite`. El servidor solo escucha en loopback. Puedes pedir a tu agente que lo arranque y que cree el archivo del token sin imprimirlo.

## Probarlo tú solo

```sh
hypercoop session create --server http://127.0.0.1:8787 --name my-project --owner Me
```

Escribe el token de administración en el campo oculto o pasa `--secret-file <path>`. HTTP sin cifrar vale porque el servidor está en tu máquina.

## Publicarlo para un equipo

Los miembros necesitan HTTPS. Pon en el servidor un túnel, como Cloudflare Tunnel, delante de `http://127.0.0.1:8787` y comprueba `/api/health` a través de él. El servidor se fía del túnel y no lo autentica, así que restringe el acceso local y nunca expongas el origen directamente.

## Crear la sesión

Desde tu clon, con el repositorio en modo `auto`:

```sh
hypercoop session create --server https://<your-server> --name <session-name> --owner Host
```

Pasas a ser el anfitrión. La terminal muestra una clave de invitación; compártela por un canal privado junto con el servidor y el nombre. Sin terminal se guarda en `<config>/hypercoop/last-invitation`. [Las invitaciones caducan](/hyperai/es/docs/coop/sessions/#qué-necesitas).

Desde el chat, pide «Create a session on https://coop.example.org». El agente puede leer el token de un archivo privado. En tu máquina, con una copia del `admin-token` del servidor en la carpeta actual:

```sh
mkdir -p ~/.config/hypercoop
chmod 700 ~/.config/hypercoop
(umask 077; cat admin-token > ~/.config/hypercoop/admin-token)
```

Con ese archivo y un [servidor de confianza](/hyperai/es/docs/coop/sessions/#archivos-privados-y-servidores-de-confianza), el agente puede crearla sin el formulario.

Mantén una sesión por repositorio y equipo. [Revisa su plan](/hyperai/es/docs/coop/sessions/#cambiar-el-plan) en vez de crear otra.

## Gestionar miembros

```sh
hypercoop session rotate
hypercoop session revoke <MEMBER_ID>
hypercoop release T001
```

`rotate` y `revoke` requieren el rol de anfitrión y también funcionan desde Windows. `rotate` anula la invitación anterior y muestra una nueva; los miembros actuales siguen. `revoke` anula la credencial de un miembro y libera sus reclamaciones. El anfitrión tiene también estas acciones en el panel web: **Remove member**, **Release** junto a una reclamación, **Rotate invitation** y **Member limit**. Cada miembro ve su ID con `hypercoop ready --json`. `release` libera una reclamación abandonada. Acordadlo antes, porque los cambios locales siguen en la máquina de esa persona.

Una sesión nueva tiene cinco plazas, incluida la tuya. Puedes subir el límite hasta 64 con **Member limit**. Los clientes en worktrees de un mismo clon enlazado comparten plaza; otro clon ocupa una nueva. Compartir plaza es compartir permisos, así que da a cada persona o agente que edite a la vez su propio worktree y rama. Las sesiones creadas con versiones antiguas conservan el límite de 64.

## Administrar el servidor

Quien tiene el token de administración puede listar y borrar sesiones:

```sh
hypercoop admin dashboard
hypercoop admin list
hypercoop admin delete <name>
```

Los tres aceptan `--server <origin>` y `--secret-file <path>`. El servidor es por defecto el de la sesión enlazada y el archivo, `<config>/hypercoop/admin-token`. `admin delete` pide escribir el nombre de la sesión. Falla sin terminal y ninguna opción omite la confirmación. Borrar elimina la sesión, sus miembros y credenciales, corta sus paneles abiertos y no se puede deshacer.

La página de administración está en `/admin`. Muestra, como `admin list`, el repositorio, los miembros, las tareas integradas, la revisión del plan, el tamaño, la última actividad y el estado de cada sesión, además del tamaño total de la base de datos. El estado depende del último cambio en la sesión (`active` en 24 horas, `idle` en 7 días, después `dormant`); las lecturas no cuentan. La página mantiene el acceso hasta una hora. Al recargar se conserva la lista pero Delete queda desactivado; ejecuta `admin dashboard` otra vez. La lista se actualiza cada 30 segundos y se ordena por nombre, tamaño o actividad. Fuera de loopback necesita HTTPS.

## Ejecutarlo con systemd

Instala el binario en `/usr/local/bin/hypercoop` y el token en `/etc/hypercoop/admin-token`. Guarda esta unidad como `/etc/systemd/system/hypercoop.service`:

```ini
[Unit]
Description=Hypercoop team sessions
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

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now hypercoop
systemctl status hypercoop
curl --fail http://127.0.0.1:8787/api/health
```

Reinícialo con `sudo systemctl restart hypercoop`. Conserva el directorio de estado y el token.

Cuando una sesión enlazada usa una dirección de loopback, `hypercoop session open` reinicia un servidor parado con los ajustes de su último arranque y registra en `<db>.log`.

## Copias y restauración

```sh
sqlite3 sessions.sqlite ".backup backup.sqlite"
```

Guarda las copias en privado. Restaurar recupera credenciales e invitaciones que anulaste después de la copia, y pierde reclamaciones y cierres posteriores. Antes de reabrir el acceso:

1. Para el servicio, mantén desactivada la dirección pública, restaura con modo 0600 y comprueba que `PRAGMA integrity_check` devuelve `ok`.
2. Arranca en loopback con el mismo archivo de token.
3. Repite las revocaciones posteriores y ejecuta `hypercoop session rotate`.
4. Compara reclamaciones y tareas cerradas con Git, y libéralas o regístralas de nuevo.
5. Comprueba una lectura autenticada desde el clon de un miembro con `hypercoop ready`.

## Actualizar

Actualiza a la vez el servidor y el `hypercoop` de todos los miembros. Versiones distintas no se entienden. La sesión se conserva.

## Comprobar el despliegue

- El estado de salud responde en local y por la dirección pública.
- Dos clones compiten por una tarea y solo uno la consigue.
- Una reclamación sobrevive a un reinicio. Con el servidor caído, reclamar falla y la rama y los commits del miembro siguen intactos.
- Una tarea revisada, integrada y registrada con `session complete --qa-passed` deja lista su tarea dependiente en ambos clientes.
- Un miembro revocado pierde el acceso, su panel abierto vuelve al inicio de sesión y una invitación antigua falla tras `rotate`.
- El panel se actualiza a través del túnel sin recargar.
- Un ensayo de restauración con una copia, seguido de las revocaciones, funciona.
