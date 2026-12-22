const SITE_URL = 'https://helix128.github.io/hyperai';

export const INSTALL = {
  /** The HyperAI installer: the main action of the home page. */
  linux: `curl -fsSL ${SITE_URL}/install.sh | sh`,
  windows: `irm ${SITE_URL}/install.ps1 | iex`,
  /** Each tool by itself. */
  hypercompact:
    'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh',
  hypercoop:
    'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh',
} as const;

export const REPO = {
  hypercompact: 'https://github.com/Helix128/hypercompact',
  hypercoop: 'https://github.com/Helix128/hypercoop',
} as const;

// The illustrative test run: 250 passing lines and one failure. It is tool output, so it stays in English.
export const EXAMPLE_LINES: readonly string[] = [
  ...Array.from({ length: 250 }, (_, i) => `tests/test_calc.py::test_regular_${String(i).padStart(3, '0')} PASSED`),
  'FAILED tests/test_calc.py::test_vip_discount_exact - AssertionError: expected 80 got 100',
];

export type Lang = 'en' | 'es';

const en = {
  meta: {
    title: 'HyperAI · Hypercompact and Hypercoop for coding agents',
    description: 'Two open-source command-line tools for Claude Code, Codex CLI, OpenCode and Antigravity.',
  },
  skip: 'Skip to content',
  nav: {
    label: 'Primary',
    docs: 'Docs',
    lang: 'Language',
    github: 'GitHub',
    reposLabel: 'GitHub repositories',
    pauseMotion: 'Pause motion',
    resumeMotion: 'Resume motion',
  },
  copy: {
    copy: 'Copy',
    copied: 'Copied',
    failed: 'Select and copy',
  },
  hero: {
    title: 'Make your AI coding agent read less and check its work.',
    lede: 'Hypercompact shortens long terminal output to the lines that matter and keeps the rest on your disk. Hypercoop splits a big request into tasks and has each one reviewed before it joins your code. Both are free and open source.',
    system: 'System',
    platforms: 'Runs on Linux and Windows. macOS is not supported, and Hypercoop is not available on Windows ARM64.',
    installDocs: 'Install guides:',
    benchmarks: 'Benchmarks',
    sensitive: 'Saved output may hold sensitive data',
    readDocs: 'Read the docs',
    how: 'How it works',
    agentSees: 'What the agent sees: 4 lines of 251',
    illustrative: 'Illustrative example',
    show: 'Show the hidden lines',
    hide: 'Hide them again',
    touch: 'or touch the water',
    restored: 'All lines of the original run are back. The full text is also in the Hypercompact section.',
    preview: 'installer preview',
    previewLabel: 'The HyperAI installer: choose tools, choose clients, review, install, result',
    replay: 'Replay',
  },
  compact: {
    title: 'Long output, folded to what matters.',
    steps: [
      { h: 'Your tests print 251 lines.', p: '250 pass and one fails.' },
      { h: 'Your agent reads four.', p: 'The first pass, a note about the folded lines, the last pass, and the failure in full.' },
      { h: 'The rest stays on your disk.', p: 'opens the exact lines again, even after the code changes.' },
    ],
    illustrative: 'Illustrative example.',
    range: 'lines {from}–{to}',
    saved: 'Saved on disk',
    packs: 'Lines 2 to 249, saved on disk',
    show: 'Show the hidden lines',
    showSaved: 'Show where the lines are saved',
    refold: 'Fold the lines again',
    original: 'Read the original run as text (illustrative)',
  },
  coop: {
    title: 'Big requests, split and reviewed.',
    intro: ['Hypercoop writes acceptance criteria and a task graph, gives each task its own Git worktree, and reviews every change before it joins ', '.'],
    request: { h: 'Your request', p: 'Plan a rate limit: 60 requests per minute per account, HTTP 429 on the next.' },
    two: { h: 'Two tasks start', p: 'Limiter (T001) and API guide (T002) run side by side, each in its own worktree.' },
    review: { h: 'Review', p: 'Each change is checked against the acceptance criteria before it joins.' },
    then: { h: 'Then Middleware', p: 'T003 needs the first two, so it starts only after both pass review.' },
    merge: ['The merge is checked before ', ' moves.'],
    limiter: 'Limiter',
    guide: 'API guide',
    middleware: 'Middleware',
    gate: 'review',
    aside: 'Illustrative example. Each tool works alone. Paired, a review packet can carry a Hypercompact recovery ID, so the reviewer opens the exact failing lines.',
  },
  install: {
    title: 'Install',
    navLabel: 'Documentation',
    start: 'Start',
    recover: 'Recover output',
    guide: 'Install guide',
    repo: 'Repository',
    intro: ['Each tool installs on its own, and neither requires the other. Each command downloads the tool, puts it in ', ' and connects it to the clients you already have.'],
    commands: 'Commands',
    note: ['Start a new client session and review any hook prompts. Saved output may contain sensitive data; read ', ' before using it on private logs.'],
    security: 'the security page',
    platforms: 'Platforms',
    cols: ['Tool', 'Command', 'Runs on'],
    compactRuns: 'Linux and Windows, x64 and ARM64',
    coopRuns: 'Linux amd64 and arm64 (glibc 2.35+), Windows 11 amd64 client. macOS unsupported.',
  },
  footer: {
    credit: 'HyperAI · Hypercompact and Hypercoop by Helix128 · GPL-3.0 open source',
    install: 'Install',
    compactRepo: 'Hypercompact GitHub',
    coopRepo: 'Hypercoop GitHub',
  },
};

const es: typeof en = {
  meta: {
    title: 'HyperAI · Hypercompact y Hypercoop para agentes de código',
    description: 'Dos herramientas de línea de comandos de código abierto para Claude Code, Codex CLI, OpenCode y Antigravity.',
  },
  skip: 'Saltar al contenido',
  nav: {
    label: 'Principal',
    docs: 'Docs',
    lang: 'Idioma',
    github: 'GitHub',
    reposLabel: 'Repositorios en GitHub',
    pauseMotion: 'Pausar movimiento',
    resumeMotion: 'Reanudar movimiento',
  },
  copy: {
    copy: 'Copiar',
    copied: 'Copiado',
    failed: 'Selecciona y copia',
  },
  hero: {
    title: 'Haz que tu agente de IA lea menos y revise su trabajo.',
    lede: 'Hypercompact acorta la salida larga de la terminal a las líneas que importan y guarda el resto en tu disco. Hypercoop divide una petición grande en tareas y hace que cada una pase una revisión antes de entrar en tu código. Las dos son gratuitas y de código abierto.',
    system: 'Sistema',
    platforms: 'Funciona en Linux y Windows. macOS no es compatible y Hypercoop no está disponible en Windows ARM64.',
    installDocs: 'Guías de instalación:',
    benchmarks: 'Benchmarks',
    sensitive: 'La salida guardada puede contener datos sensibles',
    readDocs: 'Leer la documentación',
    how: 'Cómo funciona',
    agentSees: 'Lo que ve el agente: 4 líneas de 251',
    illustrative: 'Ejemplo ilustrativo',
    show: 'Mostrar las líneas ocultas',
    hide: 'Volver a ocultarlas',
    touch: 'o toca el agua',
    restored: 'Han vuelto todas las líneas de la ejecución original. El texto completo también está en la sección de Hypercompact.',
    preview: 'vista del instalador',
    previewLabel: 'El instalador de HyperAI: elegir herramientas, elegir clientes, revisar, instalar, resultado',
    replay: 'Repetir',
  },
  compact: {
    title: 'La salida larga, plegada a lo que importa.',
    steps: [
      { h: 'Tus pruebas imprimen 251 líneas.', p: '250 pasan y una falla.' },
      { h: 'Tu agente lee cuatro.', p: 'La primera prueba que pasa, un aviso sobre las líneas plegadas, la última que pasa y el fallo completo.' },
      { h: 'El resto se queda en tu disco.', p: 'vuelve a abrir las líneas exactas, incluso después de que el código cambie.' },
    ],
    illustrative: 'Ejemplo ilustrativo.',
    range: 'líneas {from}–{to}',
    saved: 'Guardado en disco',
    packs: 'Líneas 2 a 249, guardadas en disco',
    show: 'Mostrar las líneas ocultas',
    showSaved: 'Ver dónde se guardan las líneas',
    refold: 'Volver a plegar las líneas',
    original: 'Leer la ejecución original como texto (ilustrativo)',
  },
  coop: {
    title: 'Peticiones grandes, divididas y revisadas.',
    intro: ['Hypercoop escribe criterios de aceptación y un grafo de tareas, da a cada tarea su propio worktree de Git y revisa cada cambio antes de que entre en ', '.'],
    request: { h: 'Tu petición', p: 'Planifica un límite de peticiones: 60 por minuto por cuenta y HTTP 429 en la siguiente.' },
    two: { h: 'Empiezan dos tareas', p: 'El limitador (T001) y la guía de la API (T002) avanzan a la vez, cada una en su worktree.' },
    review: { h: 'Revisión', p: 'Cada cambio se comprueba contra los criterios de aceptación antes de entrar.' },
    then: { h: 'Después, el middleware', p: 'T003 necesita las dos primeras, así que empieza cuando ambas superan la revisión.' },
    merge: ['La integración se comprueba antes de mover ', '.'],
    limiter: 'Limitador',
    guide: 'Guía de la API',
    middleware: 'Middleware',
    gate: 'revisión',
    aside: 'Ejemplo ilustrativo. Cada herramienta funciona sola. Juntas, un paquete de revisión puede llevar un ID de recuperación de Hypercompact para que quien revisa abra las líneas exactas del fallo.',
  },
  install: {
    title: 'Instalación',
    navLabel: 'Documentación',
    start: 'Inicio',
    recover: 'Recuperar la salida',
    guide: 'Guía de instalación',
    repo: 'Repositorio',
    intro: ['Cada herramienta se instala por separado y ninguna necesita a la otra. Cada comando descarga la herramienta, la deja en ', ' y la conecta con los clientes que ya tienes.'],
    commands: 'Comandos',
    note: ['Abre una sesión nueva en tu cliente y revisa los avisos de hooks. La salida guardada puede contener datos sensibles; lee ', ' antes de usarla con registros privados.'],
    security: 'la página de seguridad',
    platforms: 'Plataformas',
    cols: ['Herramienta', 'Comando', 'Funciona en'],
    compactRuns: 'Linux y Windows, x64 y ARM64',
    coopRuns: 'Linux amd64 y arm64 (glibc 2.35+), cliente Windows 11 amd64. macOS no es compatible.',
  },
  footer: {
    credit: 'HyperAI · Hypercompact y Hypercoop por Helix128 · Código abierto GPL-3.0',
    install: 'Instalar',
    compactRepo: 'Hypercompact GitHub',
    coopRepo: 'Hypercoop GitHub',
  },
};

export const strings: Record<Lang, typeof en> = { en, es };
