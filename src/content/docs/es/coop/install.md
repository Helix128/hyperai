---
title: Instalación y configuración
description: Instala el binario hypercoop, configura tu cliente y comprueba que funciona.
order: 2
group: Inicio
---
Con esta página dejas `hypercoop` funcionando en tu cliente, para todos tus proyectos o para uno.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh
```

## Qué necesitas

Git y una de estas plataformas:

| Plataforma | Soporte |
| --- | --- |
| Linux (amd64, arm64) con glibc 2.35 o posterior, como Debian 12 o Ubuntu 22.04 | Completo |
| Windows 11 (amd64) | Flujo local y unirse a sesiones de equipo. No puede ejecutar un servidor, crear una sesión ni administrarla. |
| macOS | Sin soporte |

## Instalar en Linux

El comando anterior descarga la última [versión](https://github.com/Helix128/hypercoop/releases), comprueba el archivo con su suma SHA-256, escribe `hypercoop` en `~/.local/bin` y configura Claude Code, Codex CLI y Antigravity para todos los proyectos. También configura OpenCode si `opencode` está en tu `PATH` o existe `~/.config/opencode`. Añade `$HOME/.local/bin` al `PATH` si hace falta y reinicia tu cliente.

Las [variables de entorno](/hyperai/es/docs/coop/reference/cli-mcp/#variables-de-entorno) fijan una versión, cambian el directorio u omiten la configuración del cliente.

## Instalar en Windows

Descarga [`scripts/install.ps1`](https://github.com/Helix128/hypercoop/blob/main/scripts/install.ps1), léelo y ejecútalo en PowerShell. Comprueba la suma, instala en `%LOCALAPPDATA%\Programs\hypercoop` y configura tus clientes. Instala también Git para Windows.

## Configurar un solo proyecto

Instala el binario sin tocar tu configuración de usuario y prepara el repositorio. El ejemplo usa Codex CLI; para Claude Code usa `claude`.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | HYPERCOOP_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
hypercoop init --target codex
hypercoop setup --target codex --local
hypercoop doctor --target codex
```

Antigravity lee las reglas y habilidades del proyecto, pero solo registra MCP para tu usuario. Ejecuta `hypercoop init --target agy` en el repositorio y `hypercoop setup --target agy --global` una vez.

## Repetir la configuración global

Úsalo después de compilar desde el código o para repetir la configuración.

```sh
hypercoop setup --global --target all
hypercoop init --global --target all
hypercoop doctor --target all
```

`setup` registra el servidor MCP. `init` instala reglas, habilidades y perfiles de agente; en modo global lo hace para Claude Code y Codex CLI. Reinicia el cliente y acepta sus avisos de confianza.

## OpenCode

El destino `all` cubre Claude Code, Codex CLI y Antigravity. OpenCode se pide por su nombre:

```sh
hypercoop init --target opencode
hypercoop setup --target opencode
hypercoop doctor --target opencode
```

`setup` escribe en el `opencode.jsonc` del proyecto, o en un `opencode.json` que ya exista. Con `--global` escribe en `~/.config/opencode/`. Conserva tus comentarios y las demás entradas, y también una entrada `hypercoop` distinta salvo que pases `--force`. La configuración global añade además `~/.agents/rules/workflow.md` a `instructions`, y el `init` global escribe esa regla y las habilidades en `~/.agents/`. El `init` global no escribe ningún `AGENTS.md`.

El `init` del proyecto escribe los [archivos de OpenCode](/hyperai/es/docs/coop/reference/cli-mcp/#archivos), con un agente por rol. Ningún rol puede lanzar subagentes. Solo el `worker` puede editar tu código, y solo él y el revisor pueden usar el shell. `doctor --target opencode` informa además de si está el plugin de Hypercompact.

## Comprobar que funciona

```sh
hypercoop doctor --target all
hypercoop status
```

Para cada cliente, `doctor` informa de los perfiles de agente y de si MCP está registrado. `status` informa de los archivos del proyecto y lista los perfiles que difieren de los incluidos.

`init` gestiona solo el bloque entre `<!-- BEGIN hypercoop -->` y `<!-- END hypercoop -->` de tus archivos de instrucciones. Conserva los archivos que editaste y te avisa. `init --force` los reemplaza, así que revísalos antes. La [referencia](/hyperai/es/docs/coop/reference/cli-mcp/#archivos) lista los archivos de cada cliente.

La configuración conserva la entrada MCP, los hooks y los plugins de Hypercompact. Unos marcadores rotos alrededor de su entrada en la configuración de Codex [detienen `setup`](/hyperai/es/docs/coop/troubleshooting/#configuración).

## Compilar desde el código

En una copia del [repositorio](https://github.com/Helix128/hypercoop), con un toolchain de Rust que admita la edición 2024:

```sh
cargo install --path . --locked
```

Si además tienes una versión publicada instalada, mira con `command -v hypercoop` cuál ejecuta tu shell.

## Actualizar

```sh
hypercoop update
hypercoop update --version <TAG>
```

`update` sustituye el binario y no toca la configuración del cliente. Ejecuta después `hypercoop init` para recibir las reglas y habilidades nuevas. La habilidad de entrevista se llama ahora `hypercoop-discovery`: `hypercoop init --force` borra la antigua `discovery` si nunca la editaste, y sin `--force` `init` te avisa de que sigue ahí. Con sesiones de equipo, sigue [Actualizar](/hyperai/es/docs/coop/hosting/#actualizar).

## Siguiente paso

[Construye tu primera función](/hyperai/es/docs/coop/usage/).
