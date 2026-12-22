---
title: Tu primera función
description: Lleva una función desde la petición hasta la integración con Hypercoop.
order: 3
group: Inicio
---
Sigue esta página para planificar un límite de peticiones con tu agente, construirlo e integrarlo tras revisarlo. Necesitas [Hypercoop instalado](/hyperai/es/docs/coop/install/) y un repositorio Git con al menos un commit. La función es un ejemplo ilustrativo.

## Pide la función

Abre tu cliente en el proyecto y escribe:

> Usa hypercoop-discovery para planificar un límite de peticiones en nuestra API. Permite 60 peticiones por minuto por cuenta. Devuelve HTTP 429 en la siguiente. Incluye tests y documentación de la API.

El agente lee el código, pregunta lo que siga abierto y resume lo que va a construir. Responde y da tu visto bueno.

## Lee el plan

El agente escribe los tres contratos. `docs/TASKS.md` queda así:

```text
- [ ] T001: Add the limiter and return HTTP 429 | depends: - | accepts: AC-001 | files: src/limiter.rs
- [ ] T002: Wire the limiter into middleware | depends: T001 | accepts: AC-002 | files: src/middleware.rs
- [ ] T003: Document the limits | depends: - | accepts: AC-003 | files: docs/api.md
```

Revisa el plan y haz commit. Cada worktree parte de tu último commit.

```sh
hypercoop validate
hypercoop dispatch
hypercoop ready
git add docs
git commit -m "Plan the API rate limit"
```

`validate` imprime `Contracts are valid (auto mode).` y `ready` lista T001 y T003. T002 espera a T001.

## Construye y revisa

Tu agente hace estos pasos mediante MCP. Para hacer uno a mano:

```sh
hypercoop claim T001
```

Esto crea el worktree `.hypercoop/worktrees/T001` en la rama `hc/t001`. Quien implementa edita y hace commit ahí. Después un revisor recibe los criterios, el diff real y la salida de los tests:

```sh
hypercoop qa-packet T001
hypercoop record-qa T001 --result pass --summary "criteria met" --tests "cargo test"
```

## Integra

```sh
hypercoop complete T001 --test-cmd 'cargo test'
```

Usa el comando de tests de tu proyecto. Se ejecuta sobre el resultado integrado antes de que `main` cambie.

## Comprueba que ha funcionado

`complete` imprime el commit de merge y las tareas que quedan listas, aquí T002. Borra el worktree y la rama y marca T001 como hecha en `docs/TASKS.md`. Haz commit de ese cambio.

```sh
hypercoop status
```

Si algún paso falla, mira [Solución de problemas](/hyperai/es/docs/coop/troubleshooting/). [Flujos de trabajo](/hyperai/es/docs/coop/workflows/) explica cada paso.
