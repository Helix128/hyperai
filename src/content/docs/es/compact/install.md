---
title: Instalación
description: Instala Hypercompact en Linux o Windows, elige dónde se instalan los hooks, actualiza o compila desde el código fuente.
order: 2
group: Inicio
---

Hay releases para Linux y Windows en x64 y ARM64. En Linux, el instalador de releases coloca `hypercomp` en `~/.local/bin` y registra los hooks de los clientes que encuentra.

## Instalación rápida en Linux

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh
export PATH="$HOME/.local/bin:$PATH"
hypercomp hooks status
```

Inicia una nueva sesión del cliente y revisa los avisos de hooks que aparezcan. La salida guardada puede contener datos sensibles; consulta [SECURITY.md](https://github.com/Helix128/hypercompact/blob/main/SECURITY.md) antes de usarla con logs privados.

### Variables de entorno del instalador

| Variable | Efecto |
| --- | --- |
| `HYPERCOMPACT_VERSION` | Tag del release a instalar (por defecto `latest`). |
| `HYPERCOMPACT_INSTALL_DIR` | Directorio de instalación (por defecto `~/.local/bin`). |
| `HYPERCOMPACT_BASE_URL` | URL base de los releases (por defecto, los releases de GitHub de `Helix128/hypercompact`). |
| `HYPERCOMPACT_SKIP_SETUP` | Si está definida, instala el binario y deja intacta la configuración de los clientes. |

El script también acepta `--dry-run` y `--help`.

## Elegir el ámbito manualmente

Instala el binario sin configurar clientes y luego configura solo lo que necesites. Para el ámbito de proyecto, ejecuta el comando desde la raíz del repositorio.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | HYPERCOMPACT_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
```

| Objetivo | Comando |
| --- | --- |
| Configurar todos los clientes instalados | `hypercomp install` |
| Solo Claude Code | `hypercomp install claude` |
| Solo OpenCode | `hypercomp install opencode` |
| Solo Codex en este repositorio | `hypercomp install codex --scope project` |
| Medir la salida que se puede compactar sin modificarla | `hypercomp install --mode observe` |

`hypercomp install` sin indicar cliente abre una TUI interactiva en una terminal y, en caso contrario, configura todos los clientes. Ejecuta `hypercomp hooks status` para comprobar el registro y luego reinicia el cliente. Para quitar un registro de proyecto, usa el mismo destino y alcance:

```sh
hypercomp hooks uninstall codex --scope project
```

## Windows

Ejecuta esto en PowerShell. El instalador usa OpenSSL 3 (también incluido con Git for Windows) para verificar los checksums firmados.

```powershell
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.ps1 -OutFile "$env:TEMP\hypercompact-install.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\hypercompact-install.ps1"
$env:Path = "$env:LOCALAPPDATA\Hypercompact\bin;$env:Path"
hypercomp --version
```

Agrega `%LOCALAPPDATA%\Hypercompact\bin` al `Path` de tu usuario para las próximas terminales. Pasa `-Version <tag>` para un release específico o `-SkipSetup` para dejar intacta la configuración de los clientes.

## Actualizar

```sh
hypercomp update
hypercomp update channel stable
hypercomp update channel nightly
hypercomp update --version <tag>
```

`hypercomp update` usa por defecto el canal stable. Opciones: `--version TAG`, `--dir PATH`, `--dry-run`. `--version` no se puede combinar con `channel`. El actualizador verifica la firma Ed25519 de la lista de checksums y el SHA-256 del archivo antes de instalar.

## Compilar desde el código fuente

Requiere Go 1.24 o superior.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact && ./install.sh
```

`./install.sh [bin-directory]` compila `hypercomp` en `~/.local/bin` por defecto. Luego ejecuta `hypercomp install`.

## Desinstalar

`hypercomp uninstall <claude|codex|agy|opencode>` elimina la integración de un cliente. Sin destino o con `all`, pide confirmación (`-y` o `--yes` la omite) y además borra el binario `hypercomp`.

Siguiente: [uso](/hyperai/es/docs/compact/usage/).
