const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let isPaused = reducedMotionQuery.matches;

const liveStatus = document.getElementById('live-status');
const motionBtn = document.getElementById('motion-toggle') as HTMLButtonElement | null;

function syncPauseUI(announce = false): void {
  document.body.classList.toggle('is-paused', isPaused);
  if (motionBtn) {
    const fullEl = motionBtn.querySelector<HTMLElement>('.motion-label-full');
    const shortEl = motionBtn.querySelector<HTMLElement>('.motion-label-short');
    const pauseLabel = motionBtn.getAttribute('data-label-pause') ?? 'Pause motion';
    const resumeLabel = motionBtn.getAttribute('data-label-resume') ?? 'Resume motion';
    const pauseShort = motionBtn.getAttribute('data-label-pause-short') ?? 'Pause';
    const resumeShort = motionBtn.getAttribute('data-label-resume-short') ?? 'Resume';
    if (fullEl) fullEl.textContent = isPaused ? resumeLabel : pauseLabel;
    if (shortEl) shortEl.textContent = isPaused ? resumeShort : pauseShort;
    if (announce && liveStatus) {
      const pausedMsg = motionBtn.getAttribute('data-live-paused') ?? 'Motion paused';
      const resumedMsg = motionBtn.getAttribute('data-live-resumed') ?? 'Motion resumed';
      liveStatus.textContent = isPaused ? pausedMsg : resumedMsg;
    }
  }
}

if (motionBtn) {
  motionBtn.addEventListener('click', () => {
    isPaused = !isPaused;
    syncPauseUI(true);
  });
}

reducedMotionQuery.addEventListener('change', (event) => {
  isPaused = event.matches;
  syncPauseUI(false);
});

syncPauseUI(false);

/* ==========================================================================
   1. BELOW-THE-FOLD REVEALS (STATIC-FIRST SAFE)
   ========================================================================== */
function initScrollReveals(): void {
  const revealNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (revealNodes.length === 0) return;

  if (reducedMotionQuery.matches || !document.documentElement.classList.contains('has-motion')) {
    for (const node of revealNodes) {
      node.setAttribute('data-reveal', 'visible');
    }
    return;
  }

  const pending = new Set<HTMLElement>();
  const thresholdY = () => window.innerHeight * 0.98;

  const promote = (node: HTMLElement) => {
    node.setAttribute('data-reveal', 'visible');
    pending.delete(node);
  };

  for (const node of revealNodes) {
    if (node.getBoundingClientRect().top <= thresholdY()) {
      node.setAttribute('data-reveal', 'visible');
    } else {
      node.setAttribute('data-reveal', 'pending');
      pending.add(node);
    }
  }

  if (pending.size === 0) return;

  let observer: IntersectionObserver | null = null;

  const sweepPending = () => {
    const limit = thresholdY();
    for (const node of Array.from(pending)) {
      if (node.getBoundingClientRect().top <= limit) {
        promote(node);
        observer?.unobserve(node);
      }
    }
    if (pending.size === 0) {
      observer?.disconnect();
      window.removeEventListener('scroll', sweepPending);
    }
  };

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= thresholdY()) {
            const target = entry.target as HTMLElement;
            promote(target);
            observer?.unobserve(target);
          }
        }
        if (pending.size === 0) {
          observer?.disconnect();
          window.removeEventListener('scroll', sweepPending);
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -3% 0px' }
    );

    for (const node of pending) {
      observer.observe(node);
    }
  }

  window.addEventListener('scroll', sweepPending, { passive: true });
}

/* ==========================================================================
   2. ONE-CLICK CLIPBOARD COPY
   ========================================================================== */
function initCopyButtons(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-copy]'));
  for (const btn of buttons) {
    const targetId = btn.getAttribute('data-copy');
    const codeEl = targetId ? document.getElementById(targetId) : null;
    const statusEl = btn.parentElement?.querySelector<HTMLOutputElement>('output.copy-status') ?? null;
    const textEl = btn.querySelector<HTMLElement>('.copy-text');
    const wellEl = btn.closest<HTMLElement>('.cmd-well');
    const isViolet = btn.classList.contains('copy-btn-violet');

    let timer: number | undefined;

    btn.addEventListener('click', async () => {
      if (timer !== undefined) window.clearTimeout(timer);

      const cmd = btn.getAttribute('data-cmd') ?? codeEl?.textContent?.trim() ?? '';
      const copyLabel = btn.getAttribute('data-label-copy') ?? 'Copy';
      const copiedLabel = btn.getAttribute('data-label-copied') ?? 'Copied';
      const failedLabel = btn.getAttribute('data-label-failed') ?? 'Select and copy';

      let ok = false;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(cmd);
          ok = true;
        } catch {
          ok = false;
        }
      }

      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = cmd;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand('copy');
          document.body.removeChild(ta);
        } catch {
          ok = false;
        }
      }

      if (ok) {
        btn.setAttribute('data-copied', 'true');
        if (textEl) textEl.textContent = copiedLabel;
        if (wellEl) wellEl.setAttribute('data-flash', isViolet ? 'violet' : 'mint');
        if (statusEl) statusEl.textContent = copiedLabel;
        if (liveStatus) liveStatus.textContent = copiedLabel;
      } else {
        btn.removeAttribute('data-copied');
        if (codeEl) {
          codeEl.focus();
          const sel = window.getSelection();
          if (sel) {
            const range = document.createRange();
            range.selectNodeContents(codeEl);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
        if (statusEl) statusEl.textContent = failedLabel;
      }

      timer = window.setTimeout(() => {
        btn.removeAttribute('data-copied');
        if (textEl) textEl.textContent = copyLabel;
        if (wellEl) wellEl.removeAttribute('data-flash');
        if (statusEl) statusEl.textContent = '';
      }, 1800);
    });
  }
}

/* ==========================================================================
   3. WEBGL2 DOMAIN-WARPED DARK SILK SHADER BACKDROP
   ========================================================================== */
function createSilkBackdrop(): (elapsed: number) => void {
  const canvas = document.getElementById('silk-backdrop') as HTMLCanvasElement | null;
  if (!canvas) return () => {};

  const pointerTarget = { x: 0.5, y: 0.35 };
  const pointerSmooth = { x: 0.5, y: 0.35 };

  window.addEventListener(
    'pointermove',
    (e) => {
      pointerTarget.x = e.clientX / Math.max(1, window.innerWidth);
      pointerTarget.y = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    },
    { passive: true }
  );

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });

  if (gl) {
    const vsSource = `#version 300 es
      precision highp float;
      const vec2 pos[3] = vec2[3](
        vec2(-1.0, -1.0),
        vec2( 3.0, -1.0),
        vec2(-1.0,  3.0)
      );
      void main() {
        gl_Position = vec4(pos[gl_VertexID], 0.0, 1.0);
      }
    `;

    const fsSource = `#version 300 es
      precision highp float;
      out vec4 fragColor;

      uniform vec2 uRes;
      uniform float uTime;
      uniform float uScroll;
      uniform vec2 uPointer;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      const mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 6; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + vec2(11.3, 7.1);
          a *= 0.5;
        }
        return v;
      }

      float silkHeight(vec2 p, float t) {
        vec2 q = vec2(
          fbm(p + vec2(0.0, t * 0.065)),
          fbm(p + vec2(5.2, 1.3 - t * 0.052))
        );
        vec2 r = vec2(
          fbm(p + 3.2 * q + vec2(1.7, 9.2) + 0.048 * t),
          fbm(p + 3.2 * q + vec2(8.3, 2.8) - 0.042 * t)
        );
        return fbm(p + 2.6 * r);
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / uRes;
        vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
        p *= 0.94;
        p.y += uScroll * 0.32;

        float eps = 0.015;
        float h0 = silkHeight(p, uTime * 0.8);
        float hx = silkHeight(p + vec2(eps, 0.0), uTime * 0.8);
        float hy = silkHeight(p + vec2(0.0, eps), uTime * 0.8);

        vec3 n = normalize(vec3((h0 - hx) * 3.6, (h0 - hy) * 3.6, 0.44));

        vec3 mintDir = normalize(vec3(-0.68 + (uPointer.x - 0.5) * 0.2, 0.50 + (uPointer.y - 0.5) * 0.16, 0.54));
        vec3 violetDir = normalize(vec3(0.74 - (uPointer.x - 0.5) * 0.16, -0.44, 0.50));
        vec3 viewDir = vec3(0.0, 0.0, 1.0);

        float diffMint = max(dot(n, mintDir), 0.0);
        float diffViolet = max(dot(n, violetDir), 0.0);

        vec3 halfMint = normalize(mintDir + viewDir);
        vec3 halfViolet = normalize(violetDir + viewDir);

        float specMint = pow(max(dot(n, halfMint), 0.0), 30.0);
        float specViolet = pow(max(dot(n, halfViolet), 0.0), 26.0);

        vec3 base = mix(vec3(0.018, 0.022, 0.032), vec3(0.040, 0.048, 0.072), smoothstep(0.24, 0.86, h0));
        vec3 mintCol = vec3(0.118, 0.898, 0.659);
        vec3 violetCol = vec3(0.565, 0.455, 1.0);

        vec3 col = base;
        col += mintCol * (diffMint * 0.022 + specMint * 0.082) * smoothstep(0.12, 0.92, 1.0 - uv.x * 0.45);
        col += violetCol * (diffViolet * 0.027 + specViolet * 0.090) * smoothstep(0.14, 0.96, uv.x * 0.72 + 0.28);

        float ridge = smoothstep(0.496, 0.504, h0) - smoothstep(0.504, 0.512, h0);
        col += vec3(0.15, 0.20, 0.29) * ridge * 0.05;

        float dist = length((uv - vec2(0.5, 0.46)) * vec2(1.18, 1.08));
        col *= smoothstep(1.20, 0.16, dist);

        float g = (hash(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5) * 0.008;
        col += g;

        fragColor = vec4(max(col, vec3(0.018, 0.020, 0.028)), 1.0);
      }
    `;

    const compile = (type: number, src: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);

    if (vs && fs) {
      const prog = gl.createProgram();
      if (prog) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          const uRes = gl.getUniformLocation(prog, 'uRes');
          const uTime = gl.getUniformLocation(prog, 'uTime');
          const uScroll = gl.getUniformLocation(prog, 'uScroll');
          const uPointer = gl.getUniformLocation(prog, 'uPointer');

          const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
            canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
            gl.viewport(0, 0, canvas.width, canvas.height);
          };

          resize();
          window.addEventListener('resize', resize);

          return (elapsed: number) => {
            pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.05;
            pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.05;
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const scrollNorm = window.scrollY / maxScroll;

            gl.useProgram(prog);
            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, elapsed);
            gl.uniform1f(uScroll, scrollNorm);
            gl.uniform2f(uPointer, pointerSmooth.x, pointerSmooth.y);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          };
        }
      }
    }
  }

  // Graceful Canvas2D radial-gradient fallback
  const ctx2d = canvas.getContext('2d');
  const drawFallback = () => {
    canvas.width = Math.max(1, window.innerWidth);
    canvas.height = Math.max(1, window.innerHeight);
    if (!ctx2d) return;
    const grad = ctx2d.createRadialGradient(
      canvas.width * 0.25,
      canvas.height * 0.22,
      40,
      canvas.width * 0.55,
      canvas.height * 0.5,
      Math.max(canvas.width, canvas.height)
    );
    grad.addColorStop(0, '#0f1621');
    grad.addColorStop(0.55, '#080a10');
    grad.addColorStop(1, '#050608');
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);
  };
  drawFallback();
  window.addEventListener('resize', drawFallback);
  return () => {};
}

/* ==========================================================================
   4. HYPERCOMPACT — OPTICAL COMPRESSOR FUNNEL + NATIVE <DETAILS> DISCLOSURE
   ========================================================================== */
function createCompactInstrument(): (dt: number, elapsed: number) => void {
  const canvas = document.getElementById('compressor-canvas') as HTMLCanvasElement | null;
  const details = document.getElementById('compact-fold') as HTMLDetailsElement | null;
  const badge = document.querySelector<HTMLElement>('[data-line-badge]');

  let targetCompression = details?.open ? 0 : 1;
  let compression = targetCompression;
  let fusionGlow = targetCompression * 0.45;

  if (details) {
    const summary = details.querySelector<HTMLElement>('summary');
    const foldBody = details.querySelector<HTMLElement>('.fold-body');

    const syncFromDetails = () => {
      targetCompression = details.open ? 0 : 1;
      if (badge) {
        const openText = badge.getAttribute('data-open-label');
        const closedText = badge.getAttribute('data-closed-label');
        if (details.open && openText) badge.textContent = openText;
        else if (!details.open && closedText) badge.textContent = closedText;
      }
    };

    details.addEventListener('toggle', syncFromDetails);
    syncFromDetails();

    if (summary && foldBody) {
      let activeAnim: Animation | null = null;
      let animState: 'idle' | 'opening' | 'closing' = 'idle';

      summary.addEventListener('click', (event) => {
        if (isPaused || reducedMotionQuery.matches || typeof foldBody.animate !== 'function') {
          return;
        }
        event.preventDefault();
        const shouldOpen = !details.open || animState === 'closing';
        const curH = details.open ? foldBody.offsetHeight : 0;
        const curOp = details.open ? parseFloat(getComputedStyle(foldBody).opacity || '1') : 0;

        if (activeAnim) {
          activeAnim.cancel();
          activeAnim = null;
        }

        if (shouldOpen) {
          animState = 'opening';
          details.open = true;
          syncFromDetails();
          const targetH = Math.max(curH, foldBody.scrollHeight);
          activeAnim = foldBody.animate(
            [
              { maxHeight: `${curH}px`, opacity: curOp },
              { maxHeight: `${targetH}px`, opacity: 1 },
            ],
            { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
          );
          activeAnim.onfinish = () => {
            activeAnim?.cancel();
            activeAnim = null;
            animState = 'idle';
          };
        } else {
          animState = 'closing';
          targetCompression = 1;
          activeAnim = foldBody.animate(
            [
              { maxHeight: `${curH}px`, opacity: curOp },
              { maxHeight: '0px', opacity: 0 },
            ],
            { duration: 190, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
          );
          activeAnim.onfinish = () => {
            activeAnim?.cancel();
            activeAnim = null;
            details.open = false;
            syncFromDetails();
            animState = 'idle';
          };
        }
      });
    }
  }

  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const foldedLabel = canvas.getAttribute('data-folded-label') ?? '0123456789ab · 2:249';
  const openLabel = canvas.getAttribute('data-open-label') ?? '250 lines recalled';
  const cacheCaption = canvas.getAttribute('data-cache-caption') ?? 'local store · 0123456789ab';

  const LINE_COUNT = 250;
  const lineWidths = new Float32Array(LINE_COUNT);
  for (let i = 0; i < LINE_COUNT; i++) {
    const rawHash = Math.sin(i * 12.9898) * 43758.5453;
    const frac = rawHash - Math.floor(rawHash);
    lineWidths[i] = 0.34 + frac * 0.62;
  }

  let width = 620;
  let height = 224;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(260, Math.round(rect.width));
    height = Math.max(180, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  return (dt: number, elapsed: number) => {
    const snap = isPaused || reducedMotionQuery.matches ? 1 : Math.min(1, dt * 6.5);
    compression += (targetCompression - compression) * snap;

    const breathe = isPaused ? 0 : Math.sin(elapsed * 2.1) * 0.12;
    fusionGlow = compression * (0.42 + breathe);

    ctx.clearRect(0, 0, width, height);

    const padX = 22;
    const padTop = 26;
    const padBot = 30;
    const usableH = height - padTop - padBot;
    const centerY = padTop + usableH * 0.5;

    const intakeX = padX;
    const intakeW = Math.min(118, width * 0.22);
    const lensX = width * 0.54;
    const outX = width - padX;
    const c = compression;

    // Subtle vertical datum hairlines
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (const gx of [intakeX + intakeW + 12, lensX, outX - 104]) {
      ctx.beginPath();
      ctx.moveTo(Math.round(gx) + 0.5, 10);
      ctx.lineTo(Math.round(gx) + 0.5, height - 22);
      ctx.stroke();
    }

    // Ambient mint glow behind aperture
    const glowRadius = 78 + fusionGlow * 54;
    const lensGlow = ctx.createRadialGradient(lensX, centerY, 4, lensX, centerY, glowRadius);
    lensGlow.addColorStop(0, `rgba(30, 229, 168, ${(0.14 + fusionGlow * 0.22).toFixed(3)})`);
    lensGlow.addColorStop(0.58, `rgba(30, 229, 168, ${(0.035 + fusionGlow * 0.05).toFixed(3)})`);
    lensGlow.addColorStop(1, 'rgba(30, 229, 168, 0)');
    ctx.fillStyle = lensGlow;
    ctx.beginPath();
    ctx.arc(lensX, centerY, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Concentric optical aperture rings
    const irisScale = 1 - c * 0.24;
    [52, 34, 18].forEach((r, idx) => {
      ctx.beginPath();
      ctx.ellipse(lensX, centerY, r * 0.4 * irisScale, r * 1.32 * irisScale, 0, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 2
          ? `rgba(30, 229, 168, ${(0.36 + fusionGlow * 0.45).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.06 + idx * 0.03).toFixed(3)})`;
      ctx.lineWidth = idx === 2 ? 1.4 : 1;
      ctx.stroke();
    });

    // 250 test-output intake lines + convergence streams
    for (let i = 0; i < LINE_COUNT; i++) {
      const frac = i / (LINE_COUNT - 1);
      const y0 = padTop + frac * usableH;
      const isFirst = i === 0;
      const isLastPass = i === LINE_COUNT - 2;
      const isFail = i === LINE_COUNT - 1;
      const isAnchor = isFirst || isLastPass || isFail;
      const lw = lineWidths[i] * intakeW;

      if (isAnchor) {
        ctx.fillStyle = isFail ? '#ff6c65' : 'rgba(243,246,251,0.9)';
        ctx.fillRect(intakeX, y0 - 1.1, intakeW * 0.94, 2.2);
      } else {
        const alpha = Math.max(0.08, 0.28 - c * 0.14);
        ctx.fillStyle = `rgba(168, 179, 196, ${alpha.toFixed(3)})`;
        ctx.fillRect(intakeX, y0, lw, 0.9);
      }

      if (isAnchor || i % 5 === 0) {
        const startX = intakeX + (isAnchor ? intakeW * 0.96 : lw + 4);
        const targetY = isAnchor
          ? isFirst
            ? padTop + 8
            : height - padBot - (isLastPass ? 16 : 4)
          : y0 + (centerY - y0) * c;

        ctx.beginPath();
        ctx.moveTo(startX, y0);
        const cp1x = startX + (lensX - startX) * 0.52;
        const cp2x = lensX - (lensX - startX) * 0.24;
        ctx.bezierCurveTo(cp1x, y0, cp2x, targetY, lensX, targetY);

        if (isAnchor) {
          ctx.strokeStyle = isFail ? 'rgba(255, 83, 73, 0.62)' : 'rgba(243, 246, 251, 0.44)';
          ctx.lineWidth = 1.15;
        } else {
          const lineAlpha = 0.055 + c * 0.135;
          ctx.strokeStyle = `rgba(30, 229, 168, ${lineAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.85;
        }
        ctx.stroke();

        if (isAnchor) {
          ctx.beginPath();
          ctx.moveTo(lensX, targetY);
          ctx.lineTo(outX, targetY);
          ctx.strokeStyle = isFail ? 'rgba(255, 83, 73, 0.48)' : 'rgba(243, 246, 251, 0.36)';
          ctx.lineWidth = 1.05;
          ctx.stroke();
        }
      }
    }

    // Fused mint signal beam
    const beamAlpha = 0.18 + c * 0.82;
    const beamGrad = ctx.createLinearGradient(lensX, centerY, outX, centerY);
    beamGrad.addColorStop(0, `rgba(30, 229, 168, ${beamAlpha.toFixed(3)})`);
    beamGrad.addColorStop(0.65, `rgba(142, 245, 210, ${(beamAlpha * 0.85).toFixed(3)})`);
    beamGrad.addColorStop(1, `rgba(30, 229, 168, ${(beamAlpha * 0.32).toFixed(3)})`);
    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = 1.4 + c * 1.4;
    ctx.beginPath();
    ctx.moveTo(lensX, centerY);
    ctx.lineTo(outX, centerY);
    ctx.stroke();

    // Luminous photon pulse along beam when folded
    if (c > 0.25) {
      const pulseU = (elapsed * 0.52) % 1;
      const px = lensX + (outX - lensX) * pulseU;
      const pg = ctx.createRadialGradient(px, centerY, 0, px, centerY, 14);
      pg.addColorStop(0, `rgba(30, 229, 168, ${(0.85 * c).toFixed(3)})`);
      pg.addColorStop(1, 'rgba(30, 229, 168, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, centerY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6fff7';
      ctx.beginPath();
      ctx.arc(px, centerY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Focal core sparkle
    ctx.fillStyle = `rgba(218, 255, 243, ${(0.4 + fusionGlow * 0.6).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(lensX, centerY, 2.8 + fusionGlow * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Output recovery badge inside canvas
    const pillText = c > 0.5 ? foldedLabel : openLabel;
    ctx.font = '500 10.5px "IBM Plex Mono", monospace';
    const pillW = Math.ceil(ctx.measureText(pillText).width) + 22;
    const pillH = 26;
    const pillX = outX - pillW;
    const pillY = centerY - pillH / 2;

    ctx.fillStyle = 'rgba(7, 9, 14, 0.94)';
    ctx.strokeStyle = c > 0.5 ? 'rgba(30, 229, 168, 0.65)' : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeRect(pillX, pillY, pillW, pillH);

    ctx.fillStyle = c > 0.5 ? '#1ee5a8' : '#a8b3c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW / 2, centerY + 0.5);

    // Subtle calibration labels
    ctx.font = '400 9.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(134, 146, 166, 0.8)';
    ctx.textAlign = 'left';
    ctx.fillText('001', intakeX, padTop - 10);
    ctx.fillText('250', intakeX, height - 10);

    ctx.textAlign = 'center';
    ctx.fillText(cacheCaption, lensX, height - 10);
  };
}

/* ==========================================================================
   5. HYPERCOOP — SCATTER-GATHER WORKTREE PIPELINE + STAGING
   ========================================================================== */
interface EdgeHandle {
  id: string;
  from: string;
  to: string;
  color: string;
  delay: number;
  glowPath: SVGPathElement;
  packet: SVGCircleElement;
  halo: SVGCircleElement;
  length: number;
}

function createCoopPipeline(): (dt: number, elapsed: number) => void {
  const chamber = document.getElementById('coop-chamber');
  const arena = document.getElementById('dag-arena');
  const svg = document.getElementById('dag-wires') as SVGSVGElement | null;
  if (!chamber || !arena || !svg) return () => {};

  const tabs = Array.from(chamber.querySelectorAll<HTMLButtonElement>('[data-coop-phase]'));
  const traceCmd = document.getElementById('coop-trace-cmd');
  const traceOut = document.getElementById('coop-trace-out');
  const t003Badge = document.getElementById('t003-badge');
  const gateBadge = document.getElementById('gate-badge');
  const mainBadge = document.getElementById('main-badge');

  const nodeEls: Record<string, HTMLElement | null> = {
    prompt: document.getElementById('node-prompt'),
    t001: document.getElementById('node-t001'),
    t002: document.getElementById('node-t002'),
    t003: document.getElementById('node-t003'),
    gate: document.getElementById('node-gate'),
    main: document.getElementById('node-main'),
  };

  const badgeWaiting = chamber.getAttribute('data-badge-waiting') ?? 'WAITING';
  const badgeReady = chamber.getAttribute('data-badge-ready') ?? 'READY';
  const badgeQa = chamber.getAttribute('data-badge-qa') ?? 'VERIFY';
  const badgeMerged = chamber.getAttribute('data-badge-merged') ?? 'MERGED';
  const badgeHead = chamber.getAttribute('data-badge-head') ?? 'HEAD';

  const EDGE_DEFS = [
    { id: 'e-p-1', from: 'prompt-out', to: 't001-in', color: '#9074ff', delay: 0.0 },
    { id: 'e-p-2', from: 'prompt-out', to: 't002-in', color: '#9074ff', delay: 0.22 },
    { id: 'e-1-3', from: 't001-out', to: 't003-in', color: '#9074ff', delay: 0.0 },
    { id: 'e-2-3', from: 't002-out', to: 't003-in', color: '#9074ff', delay: 0.18 },
    { id: 'e-3-g', from: 't003-out', to: 'gate-in', color: '#1ee5a8', delay: 0.0 },
    { id: 'e-g-m', from: 'gate-out', to: 'main-in', color: '#1ee5a8', delay: 0.35 },
  ];

  const PHASES = [
    {
      active: ['prompt'],
      done: [] as string[],
      mint: [] as string[],
      activeEdges: [] as string[],
      pastEdges: [] as string[],
      cmd: chamber.getAttribute('data-trace-0-cmd') ?? 'hypercoop validate',
      out: chamber.getAttribute('data-trace-0-out') ?? '',
    },
    {
      active: ['prompt', 't001', 't002'],
      done: [] as string[],
      mint: [] as string[],
      activeEdges: ['e-p-1', 'e-p-2'],
      pastEdges: [] as string[],
      cmd: chamber.getAttribute('data-trace-1-cmd') ?? 'hypercoop dispatch',
      out: chamber.getAttribute('data-trace-1-out') ?? '',
    },
    {
      active: ['t003'],
      done: ['prompt', 't001', 't002'],
      mint: ['gate', 'main'],
      activeEdges: ['e-1-3', 'e-2-3', 'e-3-g', 'e-g-m'],
      pastEdges: ['e-p-1', 'e-p-2'],
      cmd: chamber.getAttribute('data-trace-2-cmd') ?? 'hypercoop ready',
      out: chamber.getAttribute('data-trace-2-out') ?? '',
    },
  ];

  const edges = new Map<string, EdgeHandle>();
  let activePhase = 1;
  let phaseElapsed = 0;
  let holdDuration = 5.2;

  const applyPhase = (idx: number, manual = false) => {
    activePhase = idx;
    phaseElapsed = 0;
    holdDuration = manual ? 9.5 : 5.2;
    chamber.setAttribute('data-phase', String(idx));

    const cfg = PHASES[idx];

    tabs.forEach((tab, i) => {
      const on = i === idx;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    });

    Object.entries(nodeEls).forEach(([key, el]) => {
      if (!el) return;
      el.classList.remove('is-dim', 'is-done', 'is-active', 'is-mint-active', 'is-sweeping');
      if (cfg.mint.includes(key)) {
        el.classList.add('is-mint-active');
      } else if (cfg.active.includes(key)) {
        el.classList.add('is-active');
      } else if (cfg.done.includes(key)) {
        el.classList.add('is-done');
      } else {
        el.classList.add('is-dim');
      }
    });

    if (idx === 2 && nodeEls.gate) {
      nodeEls.gate.classList.add('is-sweeping');
    }

    if (t003Badge) t003Badge.textContent = idx >= 2 ? badgeReady : badgeWaiting;
    if (gateBadge) gateBadge.textContent = idx >= 2 ? badgeQa : badgeWaiting;
    if (mainBadge) mainBadge.textContent = idx >= 2 ? badgeMerged : badgeHead;

    if (traceCmd) {
      traceCmd.innerHTML = `<span class="trace-prompt" aria-hidden="true">$</span> ${cfg.cmd}`;
    }
    if (traceOut) {
      traceOut.textContent = cfg.out;
    }

    edges.forEach((edge, id) => {
      const isAct = cfg.activeEdges.includes(id);
      const isPast = cfg.pastEdges.includes(id);
      edge.glowPath.style.opacity = isAct ? '1' : isPast ? '0.35' : '0.08';
      edge.packet.style.opacity = isAct ? '1' : '0';
      edge.halo.style.opacity = isAct ? '0.68' : '0';
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const idx = Number(tab.getAttribute('data-coop-phase'));
      if (!Number.isNaN(idx)) applyPhase(idx, true);
    });
  });

  const buildWires = () => {
    const rect = arena.getBoundingClientRect();
    if (rect.width < 10 || window.innerWidth <= 1020) {
      svg.innerHTML = '';
      edges.clear();
      return;
    }

    svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    svg.innerHTML = '';
    edges.clear();

    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = `<filter id="pkt-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.5" /></filter>`;
    svg.appendChild(defs);

    for (const def of EDGE_DEFS) {
      const fromPin = arena.querySelector<HTMLElement>(`[data-pin="${def.from}"]`);
      const toPin = arena.querySelector<HTMLElement>(`[data-pin="${def.to}"]`);
      if (!fromPin || !toPin) continue;

      const r1 = fromPin.getBoundingClientRect();
      const r2 = toPin.getBoundingClientRect();
      const x1 = r1.left - rect.left + r1.width / 2;
      const y1 = r1.top - rect.top + r1.height / 2;
      const x2 = r2.left - rect.left + r2.width / 2;
      const y2 = r2.top - rect.top + r2.height / 2;
      const dx = Math.max(28, (x2 - x1) * 0.52);
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;

      const basePath = document.createElementNS(ns, 'path');
      basePath.setAttribute('d', d);
      basePath.setAttribute('fill', 'none');
      basePath.setAttribute('stroke', 'rgba(255,255,255,0.08)');
      basePath.setAttribute('stroke-width', '1.2');
      svg.appendChild(basePath);

      const glowPath = document.createElementNS(ns, 'path');
      glowPath.setAttribute('d', d);
      glowPath.setAttribute('fill', 'none');
      glowPath.setAttribute('stroke', def.color);
      glowPath.setAttribute('stroke-width', '1.75');
      glowPath.style.transition = 'opacity 320ms ease';
      svg.appendChild(glowPath);

      const halo = document.createElementNS(ns, 'circle');
      halo.setAttribute('r', '6.5');
      halo.setAttribute('fill', def.color);
      halo.setAttribute('filter', 'url(#pkt-glow)');
      svg.appendChild(halo);

      const packet = document.createElementNS(ns, 'circle');
      packet.setAttribute('r', '2.8');
      packet.setAttribute('fill', '#ffffff');
      svg.appendChild(packet);

      edges.set(def.id, {
        ...def,
        glowPath,
        packet,
        halo,
        length: glowPath.getTotalLength(),
      });
    }

    applyPhase(activePhase, false);
  };

  buildWires();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(buildWires);
    ro.observe(arena);
  }
  window.addEventListener('resize', buildWires);

  applyPhase(1, false);

  return (dt: number, elapsed: number) => {
    if (!isPaused) {
      phaseElapsed += dt;
      if (phaseElapsed >= holdDuration) {
        applyPhase((activePhase + 1) % PHASES.length, false);
      }
    }

    const cfg = PHASES[activePhase];
    edges.forEach((edge, id) => {
      if (!cfg.activeEdges.includes(id)) return;
      const u = (elapsed * 0.62 + edge.delay) % 1;
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const pt = edge.glowPath.getPointAtLength(eased * edge.length);
      edge.packet.setAttribute('cx', pt.x.toFixed(1));
      edge.packet.setAttribute('cy', pt.y.toFixed(1));
      edge.halo.setAttribute('cx', pt.x.toFixed(1));
      edge.halo.setAttribute('cy', pt.y.toFixed(1));
    });
  };
}

/* ==========================================================================
   6. BOOTSTRAP + MASTER SINGLE-CLOCK RAF LOOP
   ========================================================================== */
initScrollReveals();
initCopyButtons();

const renderSilk = createSilkBackdrop();
const renderCompact = createCompactInstrument();
const renderCoop = createCoopPipeline();

let lastTs = performance.now();
let simTime = 1.6;

// Paint rich first frame immediately (even under reduced-motion or pause)
renderSilk(simTime);
renderCompact(0.016, simTime);
renderCoop(0, simTime);

function tick(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (!isPaused) {
    simTime += dt;
    renderSilk(simTime);
  }

  renderCompact(isPaused ? 0 : dt, simTime);
  renderCoop(isPaused ? 0 : dt, simTime);

  window.requestAnimationFrame(tick);
}

window.requestAnimationFrame(tick);
