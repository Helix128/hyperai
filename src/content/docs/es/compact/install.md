---
title: Instalar Hypercompact
description: Instala la versión publicada en Linux o Windows, configura tus clientes, actualiza, compila y desinstala.
order: 2
group: Inicio
---

Instala `hypercomp` y conéctalo con tus clientes de código. Hay versiones para Linux y Windows en x64 y ARM64. No hay versiones para macOS.

## Instalar en Linux

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh
export PATH="$HOME/.local/bin:$PATH"
hypercomp status
```

El script necesita `curl` o `wget`, y `sha256sum` o `shasum`. Deja `hypercomp` en `~/.local/bin` y ejecuta `hypercomp install`. Como el script llega por una tubería, ese paso no pregunta nada y escribe la configuración de los cuatro clientes, incluidos los que no tengas instalados.

`hypercomp status` muestra cada cliente con `INSTALLED`, `MCP`, `MODE` y la ruta de configuración. Después abre una sesión nueva del cliente. Si aparece un aviso sobre hooks, revísalo antes de aceptarlo: el comando debe ejecutar tu `hypercomp` con `handle` y el nombre del cliente.

La salida guardada puede contener datos sensibles. Lee la [página de seguridad](/hyperai/es/docs/compact/security/) antes de usarlo en trabajo privado.

El script comprueba la firma de la versión cuando `openssl` puede verificar Ed25519 (OpenSSL 3). Si no puede, avisa, comprueba solo la suma SHA-256 y conviene que ejecutes `hypercomp update`, que siempre verifica la firma.

## Elegir clientes y ámbito

Instala el binario sin tocar ningún cliente y configura después lo que quieras.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | HYPERCOMPACT_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
```

| Objetivo | Comando |
| --- | --- |
| Elegir en un menú | `hypercomp install` |
| Los cuatro clientes | `hypercomp install all` |
| Un cliente | `hypercomp install claude` (o `codex`, `agy`, `opencode`) |
| Solo este repositorio | `hypercomp install codex --scope project` |
| Registrar la salida apta sin cambiarla | `hypercomp install claude --mode observe` |

Con `--scope project`, ejecuta el comando desde la raíz del repositorio o pasa `--dir PATH`. Comprueba esa instalación con `hypercomp status --scope project`, porque `hypercomp status` a secas solo muestra la de tu usuario. Sin destino y en una terminal, `hypercomp install` abre un menú con los clientes que encuentra en `PATH`, la skill de respuesta (activada por defecto), el modo y el ámbito. Muévete con las flechas, marca con espacio, confirma con enter y sal con `q`.

## Qué escribe la instalación

Cada cliente recibe un hook o plugin y el servidor MCP `hypercompact-skills`. Tus hooks y ajustes se conservan.

| Cliente | Hook o plugin (usuario / proyecto) | Entrada del servidor MCP |
| --- | --- | --- |
| Claude Code | `~/.claude/skills/hypercompact/` / `.claude/settings.json` | En esa carpeta / `.mcp.json` |
| Codex CLI | `~/.codex/hooks.json` / `.codex/hooks.json` | `config.toml` en el mismo directorio |
| Antigravity | `~/.gemini/config/plugins/hypercompact/` / `.agents/plugins/hypercompact/` | `mcp_config.json` dentro del plugin, y `~/.gemini/settings.json` si existe (ámbito de usuario) |
| OpenCode | `~/.config/opencode/plugins/hypercompact.js` / `.opencode/plugins/hypercompact.js` | La añade el plugin al ejecutarse |

Para tu usuario, Claude Code recibe una carpeta de plugin propia y tus archivos de ajustes quedan como están. Si tu versión de Claude Code no muestra esa carpeta, o si `~/.claude/skills` es un enlace o es de solo lectura, la instalación añade sus entradas a `~/.claude/settings.json` y `~/.claude.json`. Con `--in-settings` lo hace siempre así.

En un archivo que compartes con otras herramientas, la instalación añade solo sus líneas y conserva tu orden, espacios y comentarios. Si no puede hacerlo de forma segura, no toca el archivo y te dice cuál es. Antes de cambiar uno de esos archivos por primera vez, guarda una copia privada, que borra cuando la desinstalación termina de limpiar el archivo.

`CLAUDE_CONFIG_DIR`, `CODEX_HOME` y `XDG_CONFIG_HOME` cambian las rutas de usuario de su cliente. El [aviso de sesión](/hyperai/es/docs/compact/reference/hooks-cli/) que añade la instalación cambia además la forma en que el agente carga las skills.

`--skill` instala la skill de respuesta de Hypercompact, que pide al agente respuestas más cortas. Va a `skills/hypercompact/SKILL.md` dentro de `~/.claude`, `~/.agents` (Codex), `~/.gemini/config` (Antigravity) o `~/.config/opencode`. Con ámbito de proyecto va dentro de `.claude`, `.agents` u `.opencode`.

## Instalar en Windows

Ejecuta esto en PowerShell. Necesita OpenSSL 3, que viene con Git for Windows.

```powershell
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.ps1 -OutFile "$env:TEMP\hypercompact-install.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\hypercompact-install.ps1"
$env:Path = "$env:LOCALAPPDATA\Hypercompact\bin;$env:Path"
hypercomp --version
```

Añade `%LOCALAPPDATA%\Hypercompact\bin` al `Path` de tu usuario para las terminales nuevas. El script acepta `-Version <tag>`, `-InstallDir <path>` y `-SkipSetup`. Si `hypercomp.exe` ya existe, se detiene: usa `hypercomp update`.

## Variables del instalador (Linux)

| Variable | Efecto |
| --- | --- |
| `HYPERCOMPACT_VERSION` | Etiqueta de la versión a instalar. Por defecto `latest`. |
| `HYPERCOMPACT_INSTALL_DIR` | Directorio de instalación. Por defecto `~/.local/bin`. |
| `HYPERCOMPACT_BASE_URL` | URL base de las versiones. |
| `HYPERCOMPACT_SKIP_SETUP` | Con cualquier valor no vacío, no toca la configuración de los clientes. |

El script admite también `--dry-run` y `--help`.

## Actualizar

```sh
hypercomp update
```

Instala la última versión estable sobre el binario que estás ejecutando. `hypercomp update channel nightly` instala una vez la última versión nightly. La elección no se guarda, así que el siguiente `hypercomp update` vuelve a la estable. Usa `--version TAG` para una versión concreta, `--dir PATH` para otro directorio y `--dry-run` para ver antes las URL de descarga.

`update` solo sustituye el binario. Ejecuta después `hypercomp install all`, o indica los clientes que usas, con las mismas opciones `--scope` y `--dir` que la primera vez. El modo se conserva. En Claude Code, esto pasa una instalación anterior de tus archivos de ajustes a la carpeta de plugin. Después reinicia tus clientes.

## Compilar desde el código

Necesitas Go 1.24 o posterior.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact && ./install.sh
hypercomp install
```

`./install.sh [bin-directory]` compila en `~/.local/bin` por defecto. En Windows:

```powershell
Set-Location hypercompact
$bin = "$env:LOCALAPPDATA\Hypercompact\bin"
New-Item -ItemType Directory -Force -Path $bin | Out-Null
go build -o "$bin\hypercomp.exe" ./cmd/hypercomp
$env:Path = "$bin;$env:Path"
hypercomp install
```

## Desinstalar

```sh
hypercomp uninstall claude
```

Quita los hooks, la entrada MCP y la skill de un cliente. Las entradas que editaste se quedan y el comando te dice cuáles son. Añade `--scope project` si la instalación era de proyecto. `hypercomp uninstall` sin destino, o con `all`, quita los cuatro clientes y borra el binario después de que confirmes; `-y` o `--yes` omite la pregunta. Si no se pudo limpiar un cliente, el binario se queda. Los [originales guardados](/hyperai/es/docs/compact/security/) y las estadísticas se conservan, salvo que añadas `--purge`.

El [instalador de HyperAI](/hyperai/es/) también puede actualizar, reparar o quitar una herramienta instalada. Antes te muestra el plan.

Siguiente: [uso diario](/hyperai/es/docs/compact/usage/).
