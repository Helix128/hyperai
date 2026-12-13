export const INSTALL = {
  hypercompact: 'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh',
  hypercoop: 'curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh',
} as const;

export const REPO = {
  hypercompact: 'https://github.com/Helix128/hypercompact',
  hypercoop: 'https://github.com/Helix128/hypercoop',
} as const;

export type Lang = 'en' | 'es';

const en = {
  meta: {
    title: 'HyperAI · Hypercompact and Hypercoop for coding agents',
    description:
      'Two open-source tools for coding agents. Hypercompact folds repetitive tool output and keeps the original. Hypercoop plans work as reviewable tasks.',
  },
  nav: { label: 'Main', compact: 'Hypercompact', coop: 'Hypercoop', together: 'Together', install: 'Install', lang: 'Language' },
  hero: {
    title: 'Your agent’s output, filed. Not thrown away.',
    lede: 'HyperAI is two open-source tools for Claude Code, Codex CLI, and Antigravity. Hypercompact folds repetitive output and keeps every original line on disk. Hypercoop turns a request into tasks with acceptance criteria, Git worktrees, and a review before merge. Use one, or both.',
    slip: 'Install on Linux',
    slipNote: 'Each installer puts its binary in ~/.local/bin and configures installed clients.',
    gridLabel: 'A fiche of saved tool output. Frame C3 is enlarged.',
    frame: 'Frame C3 · pytest run',
    illustrative: 'Illustrative',
    folded: '248 passing lines folded',
    recall: 'Recall lines 2–249',
    refold: 'Fold again',
    recallHint: 'The agent runs this call number to get the exact lines back.',
  },
  copy: { copy: 'Copy', copied: 'Copied', failed: 'Select and copy' },
  compact: {
    title: 'Hypercompact',
    strip: 'Tool output · folded and kept',
    body: 'A test suite prints 250 passes and one failure. The agent sees four lines: the edges, the fold with its recovery ID, and the failure. The original stays on your machine, so the agent can read lines 2 to 249 later, even after the code changed.',
    before: 'Original output',
    after: 'What the agent sees',
    lines: 'lines',
    benchTitle: 'Local recovery benchmark',
    benchBody: '27 Claude Code and Codex fixtures, five iterations each. All 27 originals recovered exactly; four controls left untouched.',
    benchBefore: 'Before',
    benchAfter: 'After',
    benchSmaller: 'smaller',
    benchScope: 'Measures tool output size in bytes. No model calls. Savings on your bill depend on your workflow.',
    benchLink: 'Fixture results and method',
    then: 'Then check the hooks:',
    security: 'Saved output may contain sensitive data. Read the storage notes before using it on private logs.',
    securityLink: 'Storage and security',
    platforms: 'Linux and Windows, x64 and ARM64.',
  },
  coop: {
    title: 'Hypercoop',
    strip: 'Work · filed as reviewable tasks',
    body: 'Ask your agent to plan a rate limit: 60 requests per minute per account, HTTP 429 on the next one. Discovery writes the criteria, the interfaces, and a task graph. Tasks that touch separate files start together; the rest wait for what they depend on.',
    prompt: 'Use Hypercoop discovery to plan a rate limit for our API. Allow 60 requests per minute per account. Return HTTP 429 on the next request.',
    graphLabel: 'Task graph for the rate-limit example',
    tasks: {
      t1: 'Limiter',
      t2: 'API guide',
      t3: 'Middleware',
    },
    legend: { done: 'Integrated', claimed: 'Claimed', ready: 'Ready', blocked: 'Waiting' },
    files: 'Contracts',
    commands: 'Inspect the plan from the project root:',
    review: 'Each task gets its own worktree. A reviewer sees only the criteria, the diff, and the tests. The proposed merge is checked before main moves.',
    platforms: 'Linux amd64 and arm64 (glibc 2.35+). Windows 11 client on amd64. macOS is not supported.',
    doctor: 'Then check registration:',
  },
  together: {
    title: 'Together',
    strip: 'Cross-reference',
    body: 'A Hypercoop review can carry a Hypercompact recovery reference. Whoever checks the task opens the exact failing lines instead of rerunning the suite. Neither tool requires the other.',
    packet: 'Review packet',
    criterion: 'Returns HTTP 429 after 60 requests in one minute',
    evidence: 'Evidence',
    verdict: 'Fail: expected 429, got 200',
  },
  close: {
    title: 'Pick a tool. Copy one line.',
    license: 'Both projects are open source under GPL-3.0.',
    source: 'Source',
  },
  footer: 'HyperAI · Hypercompact and Hypercoop by Helix128',
} as const;

type Strings = typeof en;
type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

const es: Widen<Strings> = {
  meta: {
    title: 'HyperAI · Hypercompact y Hypercoop para agentes de código',
    description:
      'Dos herramientas de código abierto para agentes de código. Hypercompact pliega la salida repetitiva y guarda el original. Hypercoop planifica el trabajo como tareas revisables.',
  },
  nav: { label: 'Principal', compact: 'Hypercompact', coop: 'Hypercoop', together: 'Juntas', install: 'Instalar', lang: 'Idioma' },
  hero: {
    title: 'La salida de tu agente, archivada. No descartada.',
    lede: 'HyperAI son dos herramientas de código abierto para Claude Code, Codex CLI y Antigravity. Hypercompact pliega la salida repetitiva y guarda cada línea original en tu equipo. Hypercoop convierte un pedido en tareas con criterios de aceptación, worktrees de Git y una revisión antes de integrar. Puedes usar una o las dos.',
    slip: 'Instalar en Linux',
    slipNote: 'Cada instalador deja el binario en ~/.local/bin y configura los clientes que tengas instalados.',
    gridLabel: 'Una ficha con salidas guardadas. El fotograma C3 aparece ampliado.',
    frame: 'Fotograma C3 · ejecución de pytest',
    illustrative: 'Ilustrativo',
    folded: '248 líneas que pasan, plegadas',
    recall: 'Recuperar líneas 2–249',
    refold: 'Volver a plegar',
    recallHint: 'El agente ejecuta esta referencia para recuperar las líneas exactas.',
  },
  copy: { copy: 'Copiar', copied: 'Copiado', failed: 'Selecciona y copia' },
  compact: {
    title: 'Hypercompact',
    strip: 'Salida de herramientas · plegada y guardada',
    body: 'Una suite de pruebas imprime 250 aciertos y un fallo. El agente ve cuatro líneas: los extremos, el pliegue con su ID de recuperación y el fallo. El original queda en tu equipo, así que el agente puede leer las líneas 2 a 249 más tarde, aunque el código haya cambiado.',
    before: 'Salida original',
    after: 'Lo que ve el agente',
    lines: 'líneas',
    benchTitle: 'Benchmark local de recuperación',
    benchBody: '27 casos de Claude Code y Codex, cinco iteraciones por caso. Se recuperaron los 27 originales completos y los cuatro controles quedaron intactos.',
    benchBefore: 'Antes',
    benchAfter: 'Después',
    benchSmaller: 'menos',
    benchScope: 'Mide el tamaño de la salida en bytes, sin llamadas a modelos. El impacto en la factura depende de tu flujo de trabajo.',
    benchLink: 'Resultados y método',
    then: 'Después revisa los hooks:',
    security: 'La salida guardada puede contener datos sensibles. Lee las notas de almacenamiento antes de usarlo con logs privados.',
    securityLink: 'Almacenamiento y seguridad',
    platforms: 'Linux y Windows, x64 y ARM64.',
  },
  coop: {
    title: 'Hypercoop',
    strip: 'Trabajo · archivado como tareas revisables',
    body: 'Pídele a tu agente que planifique un límite de peticiones: 60 por minuto por cuenta y HTTP 429 en la siguiente. Discovery escribe los criterios, las interfaces y un grafo de tareas. Las tareas que tocan archivos distintos empiezan juntas; el resto espera a sus dependencias.',
    prompt: 'Usa Hypercoop discovery para planificar un límite de peticiones en nuestra API. Permite 60 peticiones por minuto por cuenta. Devuelve HTTP 429 en la siguiente.',
    graphLabel: 'Grafo de tareas del ejemplo del límite de peticiones',
    tasks: {
      t1: 'Limitador',
      t2: 'Guía de la API',
      t3: 'Middleware',
    },
    legend: { done: 'Integrada', claimed: 'Reservada', ready: 'Lista', blocked: 'En espera' },
    files: 'Contratos',
    commands: 'Revisa el plan desde la raíz del proyecto:',
    review: 'Cada tarea tiene su propio worktree. Quien revisa ve solo los criterios, el diff y las pruebas. La integración propuesta se comprueba antes de mover main.',
    platforms: 'Linux amd64 y arm64 (glibc 2.35 o superior). Cliente para Windows 11 en amd64. macOS no está soportado.',
    doctor: 'Después comprueba el registro:',
  },
  together: {
    title: 'Juntas',
    strip: 'Referencia cruzada',
    body: 'Una revisión de Hypercoop puede llevar una referencia de recuperación de Hypercompact. Quien revisa la tarea abre las líneas exactas del fallo sin volver a ejecutar la suite. Ninguna de las dos necesita a la otra.',
    packet: 'Paquete de revisión',
    criterion: 'Devuelve HTTP 429 tras 60 peticiones en un minuto',
    evidence: 'Evidencia',
    verdict: 'Falla: se esperaba 429 y llegó 200',
  },
  close: {
    title: 'Elige una herramienta. Copia una línea.',
    license: 'Los dos proyectos son de código abierto con licencia GPL-3.0.',
    source: 'Código',
  },
  footer: 'HyperAI · Hypercompact y Hypercoop por Helix128',
};

export const strings: Record<Lang, Widen<Strings>> = { en, es };
