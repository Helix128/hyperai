export type DocsLang = 'en' | 'es';
export type Product = 'compact' | 'coop';

export const PRODUCT_NAME: Record<Product, string> = {
  compact: 'Hypercompact',
  coop: 'Hypercoop',
};

const en = {
  htmlTitle: (t: string) => `${t} · HyperAI docs`,
  skip: 'Skip to content',
  nav: {
    label: 'Docs primary',
    home: 'Home',
    docs: 'Docs',
    lang: 'Language',
    menu: 'Menu',
    menuClose: 'Close menu',
  },
  sidebar: 'Documentation',
  onThisPage: 'On this page',
  pager: { label: 'Previous and next pages', prev: 'Previous', next: 'Next' },
  copy: { label: 'Copy code', done: 'Copied', failed: 'Copy failed' },
  home: {
    title: 'Documentation',
    description:
      'How to install and use Hypercompact and Hypercoop with Claude Code, Codex CLI, OpenCode and Antigravity.',
    lead: 'Install steps, client setup and command reference for Hypercompact and Hypercoop.',
    cards: {
      compact: {
        role: 'Folds repetitive tool output on disk',
        body: 'Install the hooks, connect your client, and recover folded output with hypercomp show.',
      },
      coop: {
        role: 'Isolated Git worktrees for parallel tasks',
        body: 'Validate contracts, run workers in parallel, review with isolated QA, merge through a gate.',
      },
    },
  },
};

const es: typeof en = {
  htmlTitle: (t: string) => `${t} · Docs de HyperAI`,
  skip: 'Saltar al contenido',
  nav: {
    label: 'Navegación de las docs',
    home: 'Inicio',
    docs: 'Docs',
    lang: 'Idioma',
    menu: 'Menú',
    menuClose: 'Cerrar menú',
  },
  sidebar: 'Documentación',
  onThisPage: 'En esta página',
  pager: { label: 'Página anterior y siguiente', prev: 'Anterior', next: 'Siguiente' },
  copy: { label: 'Copiar código', done: 'Copiado', failed: 'No se pudo copiar' },
  home: {
    title: 'Documentación',
    description:
      'Cómo instalar y usar Hypercompact y Hypercoop con Claude Code, Codex CLI, OpenCode y Antigravity.',
    lead: 'Instalación, conexión con tu cliente y referencia de comandos de Hypercompact y Hypercoop.',
    cards: {
      compact: {
        role: 'Pliega en disco la salida repetitiva de herramientas',
        body: 'Instala los hooks, conecta tu cliente y recupera la salida plegada con hypercomp show.',
      },
      coop: {
        role: 'Worktrees de Git aislados para tareas en paralelo',
        body: 'Valida contratos, reparte el trabajo en paralelo, revisa con QA aislado y fusiona con una compuerta de merge.',
      },
    },
  },
};

export const docsStrings = { en, es };
