var e=window.matchMedia(`(prefers-reduced-motion: reduce)`),t=e.matches,n=document.getElementById(`live-status`),r=document.getElementById(`motion-toggle`);function i(e=!1){if(document.body.classList.toggle(`is-paused`,t),r){let i=r.querySelector(`.motion-label-full`),a=r.querySelector(`.motion-label-short`),o=r.getAttribute(`data-label-pause`)??`Pause motion`,s=r.getAttribute(`data-label-resume`)??`Resume motion`,c=r.getAttribute(`data-label-pause-short`)??`Pause`,l=r.getAttribute(`data-label-resume-short`)??`Resume`;if(i&&(i.textContent=t?s:o),a&&(a.textContent=t?l:c),e&&n){let e=r.getAttribute(`data-live-paused`)??`Motion paused`,i=r.getAttribute(`data-live-resumed`)??`Motion resumed`;n.textContent=t?e:i}}}r&&r.addEventListener(`click`,()=>{t=!t,i(!0)}),e.addEventListener(`change`,e=>{t=e.matches,i(!1)}),i(!1);function a(){let t=Array.from(document.querySelectorAll(`[data-reveal]`));if(t.length===0)return;if(e.matches||!document.documentElement.classList.contains(`has-motion`)){for(let e of t)e.setAttribute(`data-reveal`,`visible`);return}let n=new Set,r=()=>window.innerHeight*.98,i=e=>{e.setAttribute(`data-reveal`,`visible`),n.delete(e)};for(let e of t)e.getBoundingClientRect().top<=r()?e.setAttribute(`data-reveal`,`visible`):(e.setAttribute(`data-reveal`,`pending`),n.add(e));if(n.size===0)return;let a=null,o=()=>{let e=r();for(let t of Array.from(n))t.getBoundingClientRect().top<=e&&(i(t),a?.unobserve(t));n.size===0&&(a?.disconnect(),window.removeEventListener(`scroll`,o))};if(`IntersectionObserver`in window){a=new IntersectionObserver(e=>{for(let t of e)if(t.isIntersecting||t.boundingClientRect.top<=r()){let e=t.target;i(e),a?.unobserve(e)}n.size===0&&(a?.disconnect(),window.removeEventListener(`scroll`,o))},{threshold:.04,rootMargin:`0px 0px -3% 0px`});for(let e of n)a.observe(e)}window.addEventListener(`scroll`,o,{passive:!0})}function o(){let e=Array.from(document.querySelectorAll(`[data-copy]`));for(let t of e){let e=t.getAttribute(`data-copy`),r=e?document.getElementById(e):null,i=t.parentElement?.querySelector(`output.copy-status`)??null,a=t.querySelector(`.copy-text`),o=t.closest(`.cmd-well`),s=t.classList.contains(`copy-btn-violet`),c;t.addEventListener(`click`,async()=>{c!==void 0&&window.clearTimeout(c);let e=t.getAttribute(`data-cmd`)??r?.textContent?.trim()??``,l=t.getAttribute(`data-label-copy`)??`Copy`,u=t.getAttribute(`data-label-copied`)??`Copied`,d=t.getAttribute(`data-label-failed`)??`Select and copy`,f=!1;if(navigator.clipboard&&typeof navigator.clipboard.writeText==`function`)try{await navigator.clipboard.writeText(e),f=!0}catch{f=!1}if(!f)try{let t=document.createElement(`textarea`);t.value=e,t.style.position=`fixed`,t.style.opacity=`0`,document.body.appendChild(t),t.select(),f=document.execCommand(`copy`),document.body.removeChild(t)}catch{f=!1}if(f)t.setAttribute(`data-copied`,`true`),a&&(a.textContent=u),o&&o.setAttribute(`data-flash`,s?`violet`:`mint`),i&&(i.textContent=u),n&&(n.textContent=u);else{if(t.removeAttribute(`data-copied`),r){r.focus();let e=window.getSelection();if(e){let t=document.createRange();t.selectNodeContents(r),e.removeAllRanges(),e.addRange(t)}}i&&(i.textContent=d)}c=window.setTimeout(()=>{t.removeAttribute(`data-copied`),a&&(a.textContent=l),o&&o.removeAttribute(`data-flash`),i&&(i.textContent=``)},1800)})}}function s(){let e=document.getElementById(`silk-backdrop`);if(!e)return()=>{};let t={x:.5,y:.35},n={x:.5,y:.35};window.addEventListener(`pointermove`,e=>{t.x=e.clientX/Math.max(1,window.innerWidth),t.y=1-e.clientY/Math.max(1,window.innerHeight)},{passive:!0});let r=e.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`high-performance`});if(r){let i=(e,t)=>{let n=r.createShader(e);return n?(r.shaderSource(n,t),r.compileShader(n),r.getShaderParameter(n,r.COMPILE_STATUS)?n:(r.deleteShader(n),null)):null},a=i(r.VERTEX_SHADER,`#version 300 es
      precision highp float;
      const vec2 pos[3] = vec2[3](
        vec2(-1.0, -1.0),
        vec2( 3.0, -1.0),
        vec2(-1.0,  3.0)
      );
      void main() {
        gl_Position = vec4(pos[gl_VertexID], 0.0, 1.0);
      }
    `),o=i(r.FRAGMENT_SHADER,`#version 300 es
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
    `);if(a&&o){let i=r.createProgram();if(i&&(r.attachShader(i,a),r.attachShader(i,o),r.linkProgram(i),r.getProgramParameter(i,r.LINK_STATUS))){let a=r.getUniformLocation(i,`uRes`),o=r.getUniformLocation(i,`uTime`),s=r.getUniformLocation(i,`uScroll`),c=r.getUniformLocation(i,`uPointer`),l=()=>{let t=Math.min(window.devicePixelRatio||1,1.5);e.width=Math.max(1,Math.floor(window.innerWidth*t)),e.height=Math.max(1,Math.floor(window.innerHeight*t)),r.viewport(0,0,e.width,e.height)};return l(),window.addEventListener(`resize`,l),l=>{n.x+=(t.x-n.x)*.05,n.y+=(t.y-n.y)*.05;let u=Math.max(1,document.documentElement.scrollHeight-window.innerHeight),d=window.scrollY/u;r.useProgram(i),r.uniform2f(a,e.width,e.height),r.uniform1f(o,l),r.uniform1f(s,d),r.uniform2f(c,n.x,n.y),r.drawArrays(r.TRIANGLES,0,3)}}}}let i=e.getContext(`2d`),a=()=>{if(e.width=Math.max(1,window.innerWidth),e.height=Math.max(1,window.innerHeight),!i)return;let t=i.createRadialGradient(e.width*.25,e.height*.22,40,e.width*.55,e.height*.5,Math.max(e.width,e.height));t.addColorStop(0,`#0f1621`),t.addColorStop(.55,`#080a10`),t.addColorStop(1,`#050608`),i.fillStyle=t,i.fillRect(0,0,e.width,e.height)};return a(),window.addEventListener(`resize`,a),()=>{}}function c(){let n=document.getElementById(`compressor-canvas`),r=document.getElementById(`compact-fold`),i=document.querySelector(`[data-line-badge]`),a=+!r?.open,o=a,s=a*.45;if(r){let n=r.querySelector(`summary`),o=r.querySelector(`.fold-body`),s=()=>{if(a=+!r.open,i){let e=i.getAttribute(`data-open-label`),t=i.getAttribute(`data-closed-label`);r.open&&e?i.textContent=e:!r.open&&t&&(i.textContent=t)}};if(r.addEventListener(`toggle`,s),s(),n&&o){let i=null,c=`idle`;n.addEventListener(`click`,n=>{if(t||e.matches||typeof o.animate!=`function`)return;n.preventDefault();let l=!r.open||c===`closing`,u=r.open?o.offsetHeight:0,d=r.open?parseFloat(getComputedStyle(o).opacity||`1`):0;if(i&&=(i.cancel(),null),l){c=`opening`,r.open=!0,s();let e=Math.max(u,o.scrollHeight);i=o.animate([{maxHeight:`${u}px`,opacity:d},{maxHeight:`${e}px`,opacity:1}],{duration:260,easing:`cubic-bezier(0.16, 1, 0.3, 1)`,fill:`forwards`}),i.onfinish=()=>{i?.cancel(),i=null,c=`idle`}}else c=`closing`,a=1,i=o.animate([{maxHeight:`${u}px`,opacity:d},{maxHeight:`0px`,opacity:0}],{duration:190,easing:`cubic-bezier(0.4, 0, 1, 1)`,fill:`forwards`}),i.onfinish=()=>{i?.cancel(),i=null,r.open=!1,s(),c=`idle`}})}}if(!n)return()=>{};let c=n.getContext(`2d`);if(!c)return()=>{};let l=n.getAttribute(`data-folded-label`)??`0123456789ab · 2:249`,u=n.getAttribute(`data-open-label`)??`250 lines recalled`,d=n.getAttribute(`data-cache-caption`)??`local store · 0123456789ab`,f=new Float32Array(250);for(let e=0;e<250;e++){let t=Math.sin(e*12.9898)*43758.5453,n=t-Math.floor(t);f[e]=.34+n*.62}let p=620,m=224,h=()=>{let e=n.getBoundingClientRect(),t=Math.min(window.devicePixelRatio||1,2);p=Math.max(260,Math.round(e.width)),m=Math.max(180,Math.round(e.height)),n.width=Math.round(p*t),n.height=Math.round(m*t),c.setTransform(t,0,0,t,0,0)};return h(),window.addEventListener(`resize`,h),(n,r)=>{let i=t||e.matches?1:Math.min(1,n*6.5);o+=(a-o)*i;let h=t?0:Math.sin(r*2.1)*.12;s=o*(.42+h),c.clearRect(0,0,p,m);let g=m-26-30,_=26+g*.5,v=Math.min(118,p*.22),y=p*.54,b=p-22,x=o;c.strokeStyle=`rgba(255,255,255,0.045)`,c.lineWidth=1;for(let e of[22+v+12,y,b-104])c.beginPath(),c.moveTo(Math.round(e)+.5,10),c.lineTo(Math.round(e)+.5,m-22),c.stroke();let S=78+s*54,C=c.createRadialGradient(y,_,4,y,_,S);C.addColorStop(0,`rgba(30, 229, 168, ${(.14+s*.22).toFixed(3)})`),C.addColorStop(.58,`rgba(30, 229, 168, ${(.035+s*.05).toFixed(3)})`),C.addColorStop(1,`rgba(30, 229, 168, 0)`),c.fillStyle=C,c.beginPath(),c.arc(y,_,S,0,Math.PI*2),c.fill();let w=1-x*.24;[52,34,18].forEach((e,t)=>{c.beginPath(),c.ellipse(y,_,e*.4*w,e*1.32*w,0,0,Math.PI*2),c.strokeStyle=t===2?`rgba(30, 229, 168, ${(.36+s*.45).toFixed(3)})`:`rgba(255, 255, 255, ${(.06+t*.03).toFixed(3)})`,c.lineWidth=t===2?1.4:1,c.stroke()});for(let e=0;e<250;e++){let t=26+e/249*g,n=e===0,r=e===248,i=e===249,a=n||r||i,o=f[e]*v;if(a)c.fillStyle=i?`#ff6c65`:`rgba(243,246,251,0.9)`,c.fillRect(22,t-1.1,v*.94,2.2);else{let e=Math.max(.08,.28-x*.14);c.fillStyle=`rgba(168, 179, 196, ${e.toFixed(3)})`,c.fillRect(22,t,o,.9)}if(a||e%5==0){let e=22+(a?v*.96:o+4),s=a?n?34:m-30-(r?16:4):t+(_-t)*x;c.beginPath(),c.moveTo(e,t);let l=e+(y-e)*.52,u=y-(y-e)*.24;if(c.bezierCurveTo(l,t,u,s,y,s),a)c.strokeStyle=i?`rgba(255, 83, 73, 0.62)`:`rgba(243, 246, 251, 0.44)`,c.lineWidth=1.15;else{let e=.055+x*.135;c.strokeStyle=`rgba(30, 229, 168, ${e.toFixed(3)})`,c.lineWidth=.85}c.stroke(),a&&(c.beginPath(),c.moveTo(y,s),c.lineTo(b,s),c.strokeStyle=i?`rgba(255, 83, 73, 0.48)`:`rgba(243, 246, 251, 0.36)`,c.lineWidth=1.05,c.stroke())}}let T=.18+x*.82,E=c.createLinearGradient(y,_,b,_);if(E.addColorStop(0,`rgba(30, 229, 168, ${T.toFixed(3)})`),E.addColorStop(.65,`rgba(142, 245, 210, ${(T*.85).toFixed(3)})`),E.addColorStop(1,`rgba(30, 229, 168, ${(T*.32).toFixed(3)})`),c.strokeStyle=E,c.lineWidth=1.4+x*1.4,c.beginPath(),c.moveTo(y,_),c.lineTo(b,_),c.stroke(),x>.25){let e=r*.52%1,t=y+(b-y)*e,n=c.createRadialGradient(t,_,0,t,_,14);n.addColorStop(0,`rgba(30, 229, 168, ${(.85*x).toFixed(3)})`),n.addColorStop(1,`rgba(30, 229, 168, 0)`),c.fillStyle=n,c.beginPath(),c.arc(t,_,14,0,Math.PI*2),c.fill(),c.fillStyle=`#e6fff7`,c.beginPath(),c.arc(t,_,2.2,0,Math.PI*2),c.fill()}c.fillStyle=`rgba(218, 255, 243, ${(.4+s*.6).toFixed(3)})`,c.beginPath(),c.arc(y,_,2.8+s*1.8,0,Math.PI*2),c.fill();let D=x>.5?l:u;c.font=`500 10.5px "IBM Plex Mono", monospace`;let O=Math.ceil(c.measureText(D).width)+22,k=b-O,A=_-13;c.fillStyle=`rgba(7, 9, 14, 0.94)`,c.strokeStyle=x>.5?`rgba(30, 229, 168, 0.65)`:`rgba(255, 255, 255, 0.24)`,c.lineWidth=1,c.fillRect(k,A,O,26),c.strokeRect(k,A,O,26),c.fillStyle=x>.5?`#1ee5a8`:`#a8b3c4`,c.textAlign=`center`,c.textBaseline=`middle`,c.fillText(D,k+O/2,_+.5),c.font=`400 9.5px "IBM Plex Mono", monospace`,c.fillStyle=`rgba(134, 146, 166, 0.8)`,c.textAlign=`left`,c.fillText(`001`,22,16),c.fillText(`250`,22,m-10),c.textAlign=`center`,c.fillText(d,y,m-10)}}function l(){let e=document.getElementById(`coop-chamber`),n=document.getElementById(`dag-arena`),r=document.getElementById(`dag-wires`);if(!e||!n||!r)return()=>{};let i=Array.from(e.querySelectorAll(`[data-coop-phase]`)),a=document.getElementById(`coop-trace-cmd`),o=document.getElementById(`coop-trace-out`),s=document.getElementById(`t003-badge`),c=document.getElementById(`gate-badge`),l=document.getElementById(`main-badge`),u={prompt:document.getElementById(`node-prompt`),t001:document.getElementById(`node-t001`),t002:document.getElementById(`node-t002`),t003:document.getElementById(`node-t003`),gate:document.getElementById(`node-gate`),main:document.getElementById(`node-main`)},d=e.getAttribute(`data-badge-waiting`)??`WAITING`,f=e.getAttribute(`data-badge-ready`)??`READY`,p=e.getAttribute(`data-badge-qa`)??`VERIFY`,m=e.getAttribute(`data-badge-merged`)??`MERGED`,h=e.getAttribute(`data-badge-head`)??`HEAD`,g=[{id:`e-p-1`,from:`prompt-out`,to:`t001-in`,color:`#9074ff`,delay:0},{id:`e-p-2`,from:`prompt-out`,to:`t002-in`,color:`#9074ff`,delay:.22},{id:`e-1-3`,from:`t001-out`,to:`t003-in`,color:`#9074ff`,delay:0},{id:`e-2-3`,from:`t002-out`,to:`t003-in`,color:`#9074ff`,delay:.18},{id:`e-3-g`,from:`t003-out`,to:`gate-in`,color:`#1ee5a8`,delay:0},{id:`e-g-m`,from:`gate-out`,to:`main-in`,color:`#1ee5a8`,delay:.35}],_=[{active:[`prompt`],done:[],mint:[],activeEdges:[],pastEdges:[],cmd:e.getAttribute(`data-trace-0-cmd`)??`hypercoop validate`,out:e.getAttribute(`data-trace-0-out`)??``},{active:[`prompt`,`t001`,`t002`],done:[],mint:[],activeEdges:[`e-p-1`,`e-p-2`],pastEdges:[],cmd:e.getAttribute(`data-trace-1-cmd`)??`hypercoop dispatch`,out:e.getAttribute(`data-trace-1-out`)??``},{active:[`t003`],done:[`prompt`,`t001`,`t002`],mint:[`gate`,`main`],activeEdges:[`e-1-3`,`e-2-3`,`e-3-g`,`e-g-m`],pastEdges:[`e-p-1`,`e-p-2`],cmd:e.getAttribute(`data-trace-2-cmd`)??`hypercoop ready`,out:e.getAttribute(`data-trace-2-out`)??``}],v=new Map,y=1,b=0,x=5.2,S=(t,n=!1)=>{y=t,b=0,x=n?9.5:5.2,e.setAttribute(`data-phase`,String(t));let r=_[t];i.forEach((e,n)=>{let r=n===t;e.classList.toggle(`is-active`,r),e.setAttribute(`aria-selected`,String(r))}),Object.entries(u).forEach(([e,t])=>{t&&(t.classList.remove(`is-dim`,`is-done`,`is-active`,`is-mint-active`,`is-sweeping`),r.mint.includes(e)?t.classList.add(`is-mint-active`):r.active.includes(e)?t.classList.add(`is-active`):r.done.includes(e)?t.classList.add(`is-done`):t.classList.add(`is-dim`))}),t===2&&u.gate&&u.gate.classList.add(`is-sweeping`),s&&(s.textContent=t>=2?f:d),c&&(c.textContent=t>=2?p:d),l&&(l.textContent=t>=2?m:h),a&&(a.innerHTML=`<span class="trace-prompt" aria-hidden="true">$</span> ${r.cmd}`),o&&(o.textContent=r.out),v.forEach((e,t)=>{let n=r.activeEdges.includes(t),i=r.pastEdges.includes(t);e.glowPath.style.opacity=n?`1`:i?`0.35`:`0.08`,e.packet.style.opacity=n?`1`:`0`,e.halo.style.opacity=n?`0.68`:`0`})};i.forEach(e=>{e.addEventListener(`click`,()=>{let t=Number(e.getAttribute(`data-coop-phase`));Number.isNaN(t)||S(t,!0)})});let C=()=>{let e=n.getBoundingClientRect();if(e.width<10||window.innerWidth<=1020){r.innerHTML=``,v.clear();return}r.setAttribute(`viewBox`,`0 0 ${e.width} ${e.height}`),r.innerHTML=``,v.clear();let t=`http://www.w3.org/2000/svg`,i=document.createElementNS(t,`defs`);i.innerHTML=`<filter id="pkt-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.5" /></filter>`,r.appendChild(i);for(let i of g){let a=n.querySelector(`[data-pin="${i.from}"]`),o=n.querySelector(`[data-pin="${i.to}"]`);if(!a||!o)continue;let s=a.getBoundingClientRect(),c=o.getBoundingClientRect(),l=s.left-e.left+s.width/2,u=s.top-e.top+s.height/2,d=c.left-e.left+c.width/2,f=c.top-e.top+c.height/2,p=Math.max(28,(d-l)*.52),m=`M ${l.toFixed(1)} ${u.toFixed(1)} C ${(l+p).toFixed(1)} ${u.toFixed(1)}, ${(d-p).toFixed(1)} ${f.toFixed(1)}, ${d.toFixed(1)} ${f.toFixed(1)}`,h=document.createElementNS(t,`path`);h.setAttribute(`d`,m),h.setAttribute(`fill`,`none`),h.setAttribute(`stroke`,`rgba(255,255,255,0.08)`),h.setAttribute(`stroke-width`,`1.2`),r.appendChild(h);let g=document.createElementNS(t,`path`);g.setAttribute(`d`,m),g.setAttribute(`fill`,`none`),g.setAttribute(`stroke`,i.color),g.setAttribute(`stroke-width`,`1.75`),g.style.transition=`opacity 320ms ease`,r.appendChild(g);let _=document.createElementNS(t,`circle`);_.setAttribute(`r`,`6.5`),_.setAttribute(`fill`,i.color),_.setAttribute(`filter`,`url(#pkt-glow)`),r.appendChild(_);let y=document.createElementNS(t,`circle`);y.setAttribute(`r`,`2.8`),y.setAttribute(`fill`,`#ffffff`),r.appendChild(y),v.set(i.id,{...i,glowPath:g,packet:y,halo:_,length:g.getTotalLength()})}S(y,!1)};return C(),`ResizeObserver`in window&&new ResizeObserver(C).observe(n),window.addEventListener(`resize`,C),S(1,!1),(e,n)=>{t||(b+=e,b>=x&&S((y+1)%_.length,!1));let r=_[y];v.forEach((e,t)=>{if(!r.activeEdges.includes(t))return;let i=(n*.62+e.delay)%1,a=i<.5?2*i*i:1-(-2*i+2)**2/2,o=e.glowPath.getPointAtLength(a*e.length);e.packet.setAttribute(`cx`,o.x.toFixed(1)),e.packet.setAttribute(`cy`,o.y.toFixed(1)),e.halo.setAttribute(`cx`,o.x.toFixed(1)),e.halo.setAttribute(`cy`,o.y.toFixed(1))})}}a(),o();var u=s(),d=c(),f=l(),p=performance.now(),m=1.6;u(m),d(.016,m),f(0,m);function h(e){let n=Math.min(.05,Math.max(.001,(e-p)/1e3));p=e,t||(m+=n,u(m)),d(t?0:n,m),f(t?0:n,m),window.requestAnimationFrame(h)}window.requestAnimationFrame(h);