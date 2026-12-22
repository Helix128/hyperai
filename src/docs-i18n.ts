export type DocsLang = 'en' | 'es';
export type Product = 'compact' | 'coop';

/** The HyperAI installer, which installs either tool or both. */
export const HYPERAI_INSTALL = {
  linux: 'curl -fsSL https://helix128.github.io/hyperai/install.sh | sh',
  windows: 'irm https://helix128.github.io/hyperai/install.ps1 | iex',
} as const;

/** Soft hyphens for long title words, used only where a narrow column needs them. */
export const hyphenate = (title: string) =>
  title.replace(/Hypercompact|Documentation|Documentación|Troubleshooting|Architecture/g, (w) =>
    ({ Hypercompact: 'Hyper\u00adcompact', Documentation: 'Documen\u00adtation', Documentación: 'Documen\u00adtación', Troubleshooting: 'Trouble\u00adshooting', Architecture: 'Archi\u00adtecture' })[w] ?? w);

export const PRODUCT_NAME: Record<Product, string> = {
  compact: 'Hypercompact',
  coop: 'Hypercoop',
};

const en = {
  htmlTitle: (t: string) => `${t} · HyperAI docs`,
  skip: 'Skip to content',
  nav: {
    label: 'Docs primary',
    docs: 'Docs',
    lang: 'Language',
    menu: 'Menu',
    menuClose: 'Close menu',
  },
  sidebar: 'Documentation',
  onThisPage: 'On this page',
  pager: { label: 'Previous and next pages', prev: 'Previous', next: 'Next' },
  copy: { label: 'Copy', name: 'Copy code', done: 'Copied', failed: 'Copy failed' },
  home: {
    title: 'Documentation',
    description:
      'How to install and use Hypercompact and Hypercoop with Claude Code, Codex CLI, OpenCode and Antigravity.',
    lead: 'Install Hypercompact or Hypercoop, set up your client and look up any command. Each tool works on its own, and both have the same sections: Start, Guides, Reference, Background and Help.',
    install: {
      title: 'Install with one command',
      intro: 'The HyperAI installer installs Hypercompact, Hypercoop or both, and sets them up for your clients. It runs on Linux and Windows. macOS is not supported.',
      linux: 'Linux',
      windows: 'Windows (PowerShell)',
      asks: 'In a terminal it asks what to install before it writes anything.',
      dryRun: 'prints the plan and changes nothing.',
      yes: 'installs without asking.',
      pass: 'To pass a flag, end the command like this:',
    },
    cards: {
      compact: {
        role: 'Shorter tool output, with the original saved',
        body: 'Shorten what your agent reads from commands, and recover the exact original with hypercomp show.',
      },
      coop: {
        role: 'A feature as tasks, each in its own worktree',
        body: 'Plan a feature with your agent, build it in separate worktrees, and merge it after review and the merge check.',
      },
    },
  },
};

const es: typeof en = {
  htmlTitle: (t: string) => `${t} · Docs de HyperAI`,
  skip: 'Saltar al contenido',
  nav: {
    label: 'Navegación de las docs',
    docs: 'Docs',
    lang: 'Idioma',
    menu: 'Menú',
    menuClose: 'Cerrar menú',
  },
  sidebar: 'Documentación',
  onThisPage: 'En esta página',
  pager: { label: 'Página anterior y siguiente', prev: 'Anterior', next: 'Siguiente' },
  copy: { label: 'Copiar', name: 'Copiar código', done: 'Copiado', failed: 'No se pudo copiar' },
  home: {
    title: 'Documentación',
    description:
      'Cómo instalar y usar Hypercompact y Hypercoop con Claude Code, Codex CLI, OpenCode y Antigravity.',
    lead: 'Instala Hypercompact o Hypercoop, configura tu cliente y consulta cualquier comando. Cada herramienta funciona por sí sola y las dos tienen las mismas secciones: Inicio, Guías, Referencia, A fondo y Ayuda.',
    install: {
      title: 'Instala con un comando',
      intro: 'El instalador de HyperAI instala Hypercompact, Hypercoop o ambos, y los configura para tus clientes. Funciona en Linux y Windows. No es compatible con macOS.',
      linux: 'Linux',
      windows: 'Windows (PowerShell)',
      asks: 'En una terminal pregunta qué instalar antes de escribir nada.',
      dryRun: 'muestra el plan y no cambia nada.',
      yes: 'instala sin preguntar.',
      pass: 'Para pasar una opción, termina el comando así:',
    },
    cards: {
      compact: {
        role: 'Salida de herramientas más corta, con el original guardado',
        body: 'Acorta lo que tu agente lee de los comandos y recupera el original exacto con hypercomp show.',
      },
      coop: {
        role: 'Una función en tareas, cada una en su worktree',
        body: 'Planifica una función con tu agente, constrúyela en worktrees separados e intégrala tras la revisión y la comprobación de integración.',
      },
    },
  },
};

export const docsStrings = { en, es };
