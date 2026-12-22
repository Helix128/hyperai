# HyperAI

The website, documentation and installer for two free tools for coding agents:

- [Hypercompact](https://github.com/Helix128/hypercompact) shortens long terminal output to the lines that matter and keeps the rest on your disk.
- [Hypercoop](https://github.com/Helix128/hypercoop) splits a big request into tasks and has each one reviewed before it joins your code.

[Website](https://helix128.github.io/hyperai/) · [Documentation](https://helix128.github.io/hyperai/docs/) · [Español](https://helix128.github.io/hyperai/es/)

## Install the tools

Linux:

```sh
curl -fsSL https://helix128.github.io/hyperai/install.sh | sh
```

Windows (PowerShell):

```powershell
irm https://helix128.github.io/hyperai/install.ps1 | iex
```

The installer asks which tools and clients to set up before it writes anything. macOS is not supported, and Hypercoop is not available on Windows ARM64.

## Work on the site

You need Node.js 22 or newer and pnpm.

```sh
pnpm install
pnpm dev
pnpm build && pnpm check
```

`node scripts/browser-check.mjs` tests the home page in an installed Chrome or Chromium. The installer is a Go program in `installer/`; run `go test ./...` there.

Every push to `main` deploys the site. A `v*` tag builds and releases the installer.

## License

[GPL-3.0](LICENSE). The fonts in `public/fonts/` have their own licenses, next to them.
