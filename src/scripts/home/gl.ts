// What every scene needs once: programs, textures and text drawn for them.
// Clamp, smoother and springs are in motion.ts.

/** One triangle that covers the canvas; draw it with drawArrays(TRIANGLES, 0, 3). */
export const FULLSCREEN_VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0, 1); }`;

/** Compiles and links, with uniform locations cached by name. Null when the context is lost; throws on a bad shader. */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader)!);
    gl.attachShader(p, shader);
  }
  gl.linkProgram(p);
  if (gl.isContextLost()) return null;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)!);
  const found = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    u(name: string) {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(p, name));
      return found.get(name)!;
    },
  };
}

/** A 2D canvas of `width` x `height` CSS px at `ratio`, already scaled so you draw in CSS px. */
export function textCanvas(width: number, height: number, ratio: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.scale(canvas.width / width, canvas.height / height);
  return context;
}

/** A linear, clamped texture. */
export function texture(gl: WebGL2RenderingContext) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  return t;
}

export function upload(gl: WebGL2RenderingContext, target: WebGLTexture, source: TexImageSource) {
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

/** Waits for the fonts canvas text needs, but not forever. Each entry is a CSS font, e.g. "700 12px 'Spline Sans Mono'". */
export const fontsReady = (fonts: string[]) =>
  Promise.race([Promise.allSettled(fonts.map((f) => document.fonts.load(f))), new Promise((done) => setTimeout(done, 1200))]);
