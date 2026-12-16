---
title: Instalación y configuración
description: Instala el binario hypercoop, regístralo en tu cliente de código y verifica la configuración.
order: 2
group: Inicio
---
## Requisitos

Linux en amd64 o arm64 con glibc 2.35 o superior, como Debian 12 o Ubuntu 22.04. Windows 11 en amd64 admite solo el lado cliente; el alojamiento y la administración requieren Linux. macOS no es compatible. También necesitas Git.

## Instalación

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh
```

El instalador descarga el último [release](https://github.com/Helix128/hypercoop/releases), verifica la suma SHA-256 del archivo, escribe `hypercoop` en `~/.local/bin` y configura tus clientes para todos los proyectos. También configura OpenCode cuando `opencode` está en tu `PATH` o existe `~/.config/opencode`. Agrega `$HOME/.local/bin` a tu `PATH` si hace falta y reinicia tu cliente.

| Variable | Efecto |
| --- | --- |
| `HYPERCOOP_VERSION` | Fija una etiqueta de release (una etiqueta `v*`). Predeterminado: la más reciente. |
| `HYPERCOOP_INSTALL_DIR` | Directorio de destino. Predeterminado: `~/.local/bin`. |
| `HYPERCOOP_SKIP_SETUP` | Si está definida, instala solo el binario y omite la configuración de clientes. |

Verifica el resultado en tu proyecto:

```sh
hypercoop doctor --target all
```

`--target all` cubre Codex, Claude y Antigravity. No incluye OpenCode.

## Solo un proyecto

Instala sin tocar la configuración de usuario y luego inicializa el repositorio. Este ejemplo usa Codex; usa `claude` para Claude Code.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | HYPERCOOP_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
hypercoop init --target codex
hypercoop setup --target codex --local
hypercoop doctor --target codex
```

Antigravity lee las reglas y skills del proyecto, pero necesita el registro MCP a nivel de usuario: ejecuta `hypercoop init --target agy` en el repositorio y `hypercoop setup --target agy --global` una sola vez.

## Todos los proyectos, o repetir la configuración

```sh
hypercoop setup --global --target all
hypercoop init --global --target all
hypercoop doctor --target all
```

La configuración global registra MCP en `~/.claude.json`, `~/.codex/config.toml` y `~/.gemini/config/mcp_config.json`. El init global instala reglas, skills y perfiles de agente para Claude Code y Codex. `setup` también acepta `--dry-run`, `--force` y `--optimize`.

## OpenCode

OpenCode es opcional.

```sh
hypercoop init --target opencode
hypercoop setup --target opencode
hypercoop doctor --target opencode
```

`setup --target opencode` registra el servidor en `opencode.jsonc` (o en un `opencode.json` existente); con `--global` edita `~/.config/opencode/`. Una entrada `hypercoop` distinta que ya exista se conserva, salvo que pases `--force`.

## Archivos de cliente

`init` administra el bloque entre `<!-- BEGIN hypercoop -->` y `<!-- END hypercoop -->` en las instrucciones del cliente. El texto fuera del bloque no se toca.

| Cliente | Archivos del proyecto | Configuración MCP |
| --- | --- | --- |
| Codex CLI | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.codex/agents/` | `.codex/config.toml` |
| Claude Code | `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/settings.json` | `.mcp.json` |
| Antigravity | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.agents/agents/` | `~/.gemini/config/mcp_config.json` |
| OpenCode | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.opencode/agents/` | `opencode.jsonc` o `opencode.json` |

`hypercoop status` informa los perfiles que difieren de los incluidos. Revisa los conflictos antes de reemplazar archivos personalizados con `init --force`.

## Desde el código fuente

```sh
cargo install --path . --locked
```

Ejecútalo en una copia del [repositorio](https://github.com/Helix128/hypercoop). Si ya tienes un release instalado, comprueba `command -v hypercoop` para que tu shell resuelva el binario que esperas.

## Actualización

```sh
hypercoop update
hypercoop update --version <TAG>
```

Para sesiones compartidas, el cliente y el servidor deben actualizarse juntos; consulta [Sesiones compartidas](/hyperai/es/docs/coop/sessions/#actualizaciones).

## Modelo y esfuerzo por rol

Cada rol tiene valores predeterminados que puedes sobrescribir en `.hypercoop/config.toml` y aplicar ejecutando `hypercoop init`. Consulta [Configuración](/hyperai/es/docs/coop/reference/cli-mcp/#ajustes-por-rol).
