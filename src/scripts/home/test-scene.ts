// Stand-in scene for scripts/browser-check.mjs, only in a PUBLIC_SCENE_TEST=stub build.
// It records what motion.ts asks of it in window.sceneTest; sessionStorage picks how it misbehaves.
import type { SceneFactory, Size } from './motion';

interface Config {
  ms?: number; // init takes this long
  busy?: number; // each draw blocks this long
  rest?: boolean; // draw reports it is at rest
  wakeInDraw?: number; // draw calls wake() this many times while reporting rest
  needsContext?: boolean; // init fails when the context was lost meanwhile
  throwIn?: 'init' | 'draw';
}

export default (name: string): SceneFactory =>
  (host) => {
    const config: Config = JSON.parse(sessionStorage.getItem('sceneTest') ?? '{}')[name] ?? {};
    const record = {
      log: [] as string[],
      draws: 0,
      size: null as Size | null,
      gl: null as WebGL2RenderingContext | null,
      wasLost: false,
      host,
    };
    host.canvas.addEventListener('webglcontextlost', () => (record.wasLost = true));
    ((window as any).sceneTest ??= {})[name] = record;
    let wakes = config.wakeInDraw ?? 0;
    return {
      async init() {
        record.log.push('init');
        record.wasLost = false;
        if (config.throwIn === 'init') throw new Error('test scene: init');
        record.gl = host.canvas.getContext('webgl2');
        if (config.ms) await new Promise((done) => setTimeout(done, config.ms));
        return !!record.gl && !(config.needsContext && record.wasLost);
      },
      resize(size) {
        record.log.push('resize');
        record.size = size;
      },
      draw() {
        if (config.throwIn === 'draw') throw new Error('test scene: draw');
        if (!record.size) record.log.push('draw before resize');
        record.draws++;
        for (const end = performance.now() + (config.busy ?? 0); performance.now() < end; );
        if (wakes > 0) {
          wakes--;
          host.wake();
          return false;
        }
        return !config.rest && !config.wakeInDraw;
      },
      finish: () => void record.log.push('finish'),
      lost: () => void record.log.push('lost'),
    };
  };
