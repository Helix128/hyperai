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

`setup` registra el servidor MCP. En Claude Code crea una carpeta de plugin, `~/.claude/skills/hypercoop/`, y añade una línea para los subagentes a `~/.claude/settings.json`. Si tu versión de Claude Code no muestra esa carpeta, o si `~/.claude/skills` es un enlace o es de solo lectura, añade una entrada a `~/.claude.json`. Con `--in-settings` lo hace siempre así. En un archivo que compartes con otras herramientas, `setup` añade solo sus líneas y conserva tu orden, espacios y comentarios. Antes de cambiar uno de esos archivos por primera vez, guarda una copia privada en `~/.config/hypercoop/backups/`, que borra cuando la desinstalación termina de limpiar el archivo.

Con la carpeta de plugin, las herramientas MCP se llaman `mcp__plugin_hypercoop_hypercoop__<tool>`. Si una regla de permisos o un hook tuyo usa `mcp__hypercoop__<tool>`, `setup` te dice el nombre nuevo. No cambia tu regla.

`init` instala reglas, habilidades y perfiles de agente; en modo global lo hace para Claude Code y Codex CLI. Reinicia el cliente y acepta sus avisos de confianza.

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

`update` sustituye el binario y no toca la configuración del cliente. Después ejecuta `hypercoop setup --global` y `hypercoop init --global` con el mismo `--target` que la primera vez, y reinicia el cliente. Los archivos globales que no editaste se renuevan; los que editaste se quedan y el comando te dice cuáles son. En un proyecto con su propia configuración, vuelve a ejecutar allí `hypercoop init`. La habilidad de entrevista se llama ahora `hypercoop-discovery`: `hypercoop init --force` borra la antigua `discovery` si nunca la editaste, y sin `--force` `init` te avisa de que sigue ahí. Con sesiones de equipo, sigue [Actualizar](/hyperai/es/docs/coop/hosting/#actualizar).

En Windows, la versión 2.0.1 y las anteriores no pueden actualizarse desde PowerShell 7: el comando se detiene con un mensaje sobre `Get-FileHash` y conserva el programa que tenías. Haz esa actualización desde el Símbolo del sistema o Windows PowerShell. Las versiones posteriores se actualizan desde cualquiera de ellos.

## Desinstalar

```sh
hypercoop uninstall --dry-run
hypercoop uninstall
```

`--dry-run` muestra el plan y no cambia nada. Sin esa opción, el comando lista lo que va a borrar y pregunta. Quita lo que Hypercoop instaló para tu usuario en los cuatro clientes y después el programa. Los archivos y entradas que editaste se quedan y el comando te dice cuáles son. Tus proyectos no se tocan.

| Opción | Efecto |
| --- | --- |
| `--target <cliente>` | Limpia un cliente y conserva el programa. |
| `--force` | Quita también los archivos que editaste. |
| `--purge` | Borra también los enlaces y credenciales de sesión, pero nunca la base de datos de una sesión que alojas. |
| `--yes` | Omite la pregunta. |

El [instalador de HyperAI](/hyperai/es/) también puede actualizar, reparar o quitar una herramienta instalada. Antes te muestra el plan.

## Siguiente paso

[Construye tu primera función](/hyperai/es/docs/coop/usage/).
