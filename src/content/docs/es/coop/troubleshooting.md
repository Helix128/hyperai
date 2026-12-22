---
title: Solución de problemas
description: Arregla los problemas habituales de configuración, contratos, reclamaciones, integración y sesiones.
order: 40
group: Ayuda
---
Busca el mensaje que te ha salido y qué hacer. Empieza por:

```sh
hypercoop doctor --target all
hypercoop status
```

## Configuración

**No se encuentra `hypercoop`.** Añade `$HOME/.local/bin` al `PATH` y reinicia tu cliente.

**`doctor` dice `MCP: not registered or disabled`.** Ejecuta `hypercoop setup --target <client>` con `--local` o `--global` y reinicia el cliente.

**`init` conserva un archivo que esperabas que cambiara.** Lo editaste. Revísalo y ejecuta `init --force`.

**`malformed # BEGIN/END hypercompact-skills MCP markers`.** `setup` se detuvo sin escribir. En `.codex/config.toml`, deja una línea `BEGIN` seguida de una `END`, o ninguna, y ejecuta `setup` de nuevo.

## Contratos

**`empty section: Objective` y similares.** `init` crea contratos vacíos. Haz la entrevista para rellenarlos.

**`criterion AC-003 is not covered by any task`.** Añádelo al `accepts:` de una tarea o quítalo.

**`request human approval with hypercoop approve`.** El proyecto está en modo strict. Revisa los contratos y apruébalos tú.

## Reclamaciones y revisiones

**`overlaps files with active task T001`.** Termina o libera esa tarea, o pasa `--allow-overlap` si aceptas el riesgo de conflicto.

**`cannot record QA` o `cannot be claimed` con estado `escalated`.** La tarea agotó sus intentos. Lee los hallazgos. Si su worktree no tiene commits ni cambios, ejecuta `hypercoop release T001` y reclámala de nuevo. Si no, solo la libera `release T001 --force`, que borra la rama y los archivos sin commit. Guárdalos antes en otra rama. Omite las dos primeras líneas si no hay nada que confirmar o la carpeta del worktree ya no existe.

```sh
git -C .hypercoop/worktrees/T001 add -A
git -C .hypercoop/worktrees/T001 commit -m "Save unfinished work"
git branch saved/T001 hc/t001
hypercoop release T001 --force
hypercoop claim T001
git -C .hypercoop/worktrees/T001 merge saved/T001
```

**`release` falla con `branch ... is not fully merged`.** La tarea tiene commits que no están en `main`. La carpeta del worktree ya se ha borrado, pero la rama y la reclamación siguen. Para descartar los commits, ejecuta `hypercoop release T001 --force`. Para conservarlos y seguir, `git worktree add .hypercoop/worktrees/T001 hc/t001`. Si la tarea está `escalated`, sigue la entrada anterior.

## Integración

**`worktree has uncommitted changes; commit them before completing`.** Haz commit en el worktree de la tarea.

**`main repository has uncommitted changes to tracked files`.** Haz commit, o ejecuta `git stash`, cierra la tarea y ejecuta `git stash pop`, que puede dar conflicto si la tarea cambió las mismas líneas. Se permiten cambios en `docs/TASKS.md`, `docs/LESSONS.md`, `.hypercoop/config.toml` y `.hypercoop/approval.toml` si la tarea no tocó esos archivos.

**`integration gate failed for T001`.** Los tests fallaron sobre el resultado integrado y `main` no cambió. Arréglalo en el worktree, haz commit, pide que revisen el arreglo y ejecuta `complete` otra vez.

**`merge conflict completing T001`.** `main` no cambió. En el worktree de la tarea ejecuta `git merge main`, resuelve y haz commit. Pide que revisen el resultado, regístralo con `hypercoop record-qa T001 --result pass --summary '<summary>'` y ejecuta otra vez `hypercoop complete T001`.

**`cannot record a pass for task T001: its worktree has uncommitted changes`.** Haz commit de esos cambios en el worktree de la tarea y revisa el resultado.

**`branch hc/t001 has commits that are not merged`** o **`the task worktree has commits that are not merged`.** `release` lo conservó todo. Ejecuta `hypercoop release T001 --force` solo si quieres descartar ese trabajo.

**`the task worktree is not on the tip of hc/t001`.** El worktree está en otro commit, así que `complete` se detuvo antes de fusionar. Lleva sus commits a `hc/t001`, activa esa rama en el worktree y, si el resultado cambió, pide otra revisión.

## Sesiones de equipo

**`shared sessions require the repository to use auto mode`.** Ejecuta `hypercoop mode auto`.

**`the session credentials were rejected or expired` al unirte.** La invitación [caducó](/hyperai/es/docs/coop/sessions/#qué-necesitas) o se ha rotado. El anfitrión ejecuta `hypercoop session rotate` en una terminal y te envía la clave nueva.

**El servidor no es de confianza.** Ejecuta `hypercoop session trust <origin>`.

**Se rechaza un archivo secreto.** Debe ser un archivo normal, tuyo, con modo 600. En Windows, el modo de lenguaje restringido de PowerShell bloquea la comprobación y Hypercoop rechaza el archivo.

**El panel no se abre.** Ejecuta `hypercoop session dashboard` en una terminal y entra a mano.

**Los comandos fallan tras actualizar.** Mira [Actualizar](/hyperai/es/docs/coop/hosting/#actualizar).
