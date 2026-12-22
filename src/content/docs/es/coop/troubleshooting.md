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

## Contratos

**`empty section: Objective` y similares.** `init` crea contratos vacíos. Haz la entrevista para rellenarlos.

**`criterion AC-003 is not covered by any task`.** Añádelo al `accepts:` de una tarea o quítalo.

**`request human approval with hypercoop approve`.** El proyecto está en modo strict. Revisa los contratos y apruébalos tú.

## Reclamaciones y revisiones

**`overlaps files with active task T001`.** Termina o libera esa tarea, o pasa `--allow-overlap` si aceptas el riesgo de conflicto.

**`cannot record QA ... in status 'escalated'`.** La tarea agotó sus intentos. Lee los hallazgos, ejecuta `hypercoop release T001` y reclámala de nuevo.

**`release` falla con `branch ... is not fully merged`.** La tarea tiene commits que no están en `main`. La carpeta del worktree ya se ha borrado, pero la rama y la reclamación siguen. Para descartar los commits, ejecuta `hypercoop release T001 --force`. Para conservarlos, `git worktree add .hypercoop/worktrees/T001 hc/t001`.

## Integración

**`worktree has uncommitted changes; commit them before completing`.** Haz commit en el worktree de la tarea.

**`main repository has uncommitted changes to tracked files`.** Haz commit o guárdalos con stash. Se permiten cambios en `docs/TASKS.md`, `docs/LESSONS.md`, `.hypercoop/config.toml` y `.hypercoop/approval.toml` si la tarea no tocó esos archivos.

**`integration gate failed for T001`.** Los tests fallaron sobre el resultado integrado y `main` no cambió. Arréglalo en el worktree, haz commit y ejecuta `complete` otra vez.

**`merge conflict completing T001`.** `main` no cambió. En el worktree de la tarea ejecuta `git merge main`, resuelve y haz commit. Hypercoop no puede registrar una revisión nueva en este estado, así que pide que revisen el resultado y ejecuta `hypercoop complete T001 --skip-qa --test-cmd '<your tests>'`.

## Sesiones de equipo

**`shared sessions require the repository to use auto mode`.** Ejecuta `hypercoop mode auto`.

**La invitación se rechaza.** Caduca a las 24 horas o se ha rotado. Pide otra al anfitrión.

**El servidor no es de confianza.** Ejecuta `hypercoop session trust <origin>`.

**Se rechaza un archivo secreto.** Debe ser un archivo normal, tuyo, con modo 600. En Windows, el modo de lenguaje restringido de PowerShell bloquea la comprobación y Hypercoop rechaza el archivo.

**El panel no se abre.** Ejecuta `hypercoop session dashboard` en una terminal y entra a mano.

**Los comandos fallan tras actualizar.** El servidor y todos los miembros necesitan la misma versión.
