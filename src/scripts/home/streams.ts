// The streams scene. Contract: motion.ts. Until it is built, the still picture stays.
import type { SceneFactory } from './motion';

const scene: SceneFactory = () => ({
  init: () => false,
  resize() {},
  draw: () => false,
  finish() {},
  lost() {},
});

export default scene;
