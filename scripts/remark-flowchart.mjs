// Build-time remark plugin: ```mermaid flowchart blocks -> <figure class="flow"> with inline SVG.
// Dependency-free. Supports `flowchart|graph LR|TD|TB|RL|BT(as LR/TD)`, rect `[]`/`()` and decision `{}` nodes,
// `-->` edges, `-- "label" -->` and `-->|label|` labels, chained statements, layered layout, routed back edges.

const CW = 7.8; // mono 13px advance
const LH = 17;
const FS = 13;
let counter = 0;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (n) => Math.round(n * 10) / 10;

function wrap(text, max) {
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

const NODE = /^\s*([A-Za-z_][\w-]*)\s*(?:\[\s*"?([^\]"]*)"?\s*\]|\{\s*"?([^}"]*)"?\s*\}|\(\s*"?([^)"]*)"?\s*\))?/;
const ARROW = /^\s*(?:--\s*"([^"]*)"\s*-->|--\s*([^"->][^>]*?)\s*-->|-->\s*\|\s*"?([^|"]*)"?\s*\||-->)/;

export function parseFlow(src) {
  const raw = src.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('%%'));
  const head = raw[0]?.match(/^(?:flowchart|graph)\s*(LR|RL|TD|TB|BT)?\s*;?$/i);
  if (!head) return null;
  const dir = /^(TD|TB|BT)$/i.test(head[1] ?? '') ? 'TD' : 'LR';
  const nodes = new Map();
  const edges = [];
  for (const line of raw.slice(1)) {
    let rest = line.replace(/;$/, '');
    let prev = null;
    while (rest.trim()) {
      const n = rest.match(NODE);
      if (!n) return null;
      const text = n[2] ?? n[3] ?? n[4];
      const prior = nodes.get(n[1]);
      if (!prior) nodes.set(n[1], { id: n[1], text: text ?? n[1], decision: n[3] !== undefined });
      else if (text !== undefined) Object.assign(prior, { text, decision: n[3] !== undefined });
      if (prev) edges.push({ from: prev.id, to: n[1], label: prev.label });
      rest = rest.slice(n[0].length);
      if (!rest.trim()) break;
      const a = rest.match(ARROW);
      if (!a) return null;
      prev = { id: n[1], label: a[1] ?? a[2] ?? a[3] ?? '' };
      rest = rest.slice(a[0].length);
      // trailing arrow target is parsed next loop; `prev` carries the source and label
    }
  }
  return nodes.size ? { dir, nodes: [...nodes.values()], edges } : null;
}

export function layoutFlow(g) {
  const TD = g.dir === 'TD';
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  // node sizes; m = main axis (flow direction), c = cross axis
  for (const n of g.nodes) {
    n.lines = wrap(n.text, n.decision ? 16 : 18);
    const tw = Math.max(...n.lines.map((l) => l.length)) * CW;
    const th = n.lines.length * LH;
    n.w = n.decision ? tw * 1.8 + 24 : tw + 28;
    n.h = n.decision ? th * 2 + 28 : Math.max(44, th + 22);
    n.ms = TD ? n.h : n.w;
    n.cs = TD ? n.w : n.h;
  }
  // back edges via DFS
  const out = new Map(g.nodes.map((n) => [n.id, []]));
  g.edges.forEach((e, i) => out.get(e.from).push(i));
  const state = new Map();
  const back = new Set();
  const dfs = (id) => {
    state.set(id, 1);
    for (const i of out.get(id)) {
      const t = g.edges[i].to;
      if (state.get(t) === 1 || t === id) back.add(i);
      else if (!state.get(t)) dfs(t);
    }
    state.set(id, 2);
  };
  for (const n of g.nodes) if (!state.get(n.id)) dfs(n.id);
  // longest-path layering over forward edges
  g.nodes.forEach((n) => (n.layer = 0));
  for (let pass = 0; pass < g.nodes.length; pass++)
    g.edges.forEach((e, i) => {
      if (!back.has(i)) byId.get(e.to).layer = Math.max(byId.get(e.to).layer, byId.get(e.from).layer + 1);
    });
  const L = Math.max(...g.nodes.map((n) => n.layer)) + 1;
  const layers = Array.from({ length: L }, (_, l) => g.nodes.filter((n) => n.layer === l));
  const lw = (e) => (e.label ? (TD ? 20 : e.label.length * CW + 12) : 0);
  const layerMs = layers.map((ns) => Math.max(...ns.map((n) => n.ms)));
  const gaps = Array.from({ length: Math.max(L - 1, 0) }, () => (TD ? 44 : 40));
  g.edges.forEach((e, i) => {
    const a = byId.get(e.from).layer, b = byId.get(e.to).layer;
    if (b === a + 1 && !back.has(i)) gaps[a] = Math.max(gaps[a], lw(e) + (TD ? 24 : 28));
  });
  const isAround = (i, e) => back.has(i) || byId.get(e.to).layer - byId.get(e.from).layer > 1;
  // around-edges need horizontal span for their labels
  g.edges.forEach((e, i) => {
    if (!isAround(i, e)) return;
    const a = byId.get(e.from).layer, b = byId.get(e.to).layer;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    let span = layerMs[lo] / 2 + layerMs[hi] / 2;
    for (let l = lo; l < hi; l++) span += gaps[l];
    for (let l = lo + 1; l < hi; l++) span += layerMs[l];
    const need = lw(e) + (TD ? 24 : 32);
    if (span < need) gaps[hi - 1] += need - span;
  });
  // positions
  let m = 0;
  layers.forEach((ns, l) => {
    const total = ns.reduce((s, n) => s + n.cs, 0) + (ns.length - 1) * 28;
    let c = -total / 2;
    for (const n of ns) {
      n.m = m + layerMs[l] / 2;
      n.c = c + n.cs / 2;
      c += n.cs + 28;
    }
    m += layerMs[l] + (gaps[l] ?? 0);
  });
  const maxC = Math.max(...g.nodes.map((n) => n.c + n.cs / 2));
  const minC = Math.min(...g.nodes.map((n) => n.c - n.cs / 2));
  // route edges (abstract coords)
  const bottomCount = new Map(), topCount = new Map();
  let bk = 0, tk = 0;
  const around = g.edges.map((e, i) => (isAround(i, e) ? i : -1)).filter((i) => i >= 0);
  // inner routes = shorter span
  around.sort((x, y) => Math.abs(byId.get(g.edges[x].from).m - byId.get(g.edges[x].to).m) - Math.abs(byId.get(g.edges[y].from).m - byId.get(g.edges[y].to).m));
  const side = new Map();
  for (const i of around) {
    const e = g.edges[i];
    const s = back.has(i) ? 'b' : 't';
    side.set(i, { s, k: s === 'b' ? bk++ : tk++ });
    for (const id of [e.from, e.to]) {
      const key = id + s;
      (s === 'b' ? bottomCount : topCount).set(key, ((s === 'b' ? bottomCount : topCount).get(key) ?? 0) + 1);
    }
  }
  const used = new Map();
  const slot = (id, s) => {
    const key = id + s;
    const n = (s === 'b' ? bottomCount : topCount).get(key);
    const k = used.get(key) ?? 0;
    used.set(key, k + 1);
    return (k - (n - 1) / 2) * 16;
  };
  const routes = [];
  g.edges.forEach((e, i) => {
    const S = byId.get(e.from), T = byId.get(e.to);
    let pts, lab;
    if (side.has(i)) {
      const { s, k } = side.get(i);
      const dirc = s === 'b' ? 1 : -1;
      const lane = s === 'b' ? maxC + 26 + k * 30 : minC - 26 - k * 30;
      const sm = S.m + slot(S.id, s), tm = T.m + slot(T.id, s);
      pts = [[sm, S.c + (dirc * S.cs) / 2], [sm, lane], [tm, lane], [tm, T.c + (dirc * T.cs) / 2]];
      if (S === T) pts = pts;
      lab = [(sm + tm) / 2, lane];
    } else {
      const a = [S.m + S.ms / 2, S.c], b = [T.m - T.ms / 2, T.c];
      if (Math.abs(a[1] - b[1]) < 0.5) {
        pts = [a, b];
        lab = [(a[0] + b[0]) / 2, a[1]];
      } else {
        const mid = (a[0] + b[0]) / 2;
        pts = [a, [mid, a[1]], [mid, b[1]], b];
        lab = [(mid + b[0]) / 2, b[1]];
      }
    }
    routes.push({ e, pts, lab });
  });
  return { TD, routes, back, byId };
}

export function renderFlow(src, lang = 'en', maxWidth = 940) {
  const g = parseFlow(src);
  if (!g) return null;
  let r = measure(g);
  if (g.dir === 'LR' && r.W > maxWidth) {
    g.dir = 'TD';
    r = measure(g);
  }
  return draw(g, r, lang);
}

function measure(g) {
  const { TD, routes } = layoutFlow(g);
  const P = ([m, c]) => (TD ? [c, m] : [m, c]);
  // bounds
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, rx = 0, ry = 0) => {
    x0 = Math.min(x0, x - rx); x1 = Math.max(x1, x + rx);
    y0 = Math.min(y0, y - ry); y1 = Math.max(y1, y + ry);
  };
  for (const n of g.nodes) { const [x, y] = P([n.m, n.c]); grow(x, y, n.w / 2, n.h / 2); }
  const labels = routes.map((r) => {
    if (!r.e.label) return null;
    const [x, y] = P(r.lab);
    const w = r.e.label.length * CW + 12;
    grow(x, y, w / 2, 10);
    return { x, y, w, t: r.e.label };
  });
  for (const r of routes) for (const p of r.pts) { const [x, y] = P(p); grow(x, y); }
  const pad = 16;
  const W = Math.ceil(x1 - x0 + pad * 2), H = Math.ceil(y1 - y0 + pad * 2);
  return { TD, routes, labels, P, x0, y0, pad, W, H };
}

function draw(g, { TD, routes, labels, P, x0, y0, pad, W, H }, lang) {
  const tx = (x) => f(x - x0 + pad), ty = (y) => f(y - y0 + pad);
  const id = `flow-arrow-${++counter}`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="min-width:${W}px;max-width:${W}px" font-size="${FS}" role="img" aria-label="${esc(lang === 'es' ? `Diagrama de flujo con ${g.nodes.length} pasos. La lista de conexiones sigue después del diagrama.` : `Flowchart with ${g.nodes.length} steps. The list of connections follows the diagram.`)}">`;
  svg += `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path class="flow-head" d="M0 0 L10 5 L0 10 z"/></marker></defs>`;
  for (const r of routes) {
    const d = r.pts.map((p, i) => { const [x, y] = P(p); return `${i ? 'L' : 'M'}${tx(x)} ${ty(y)}`; }).join(' ');
    svg += `<path class="flow-edge" d="${d}" marker-end="url(#${id})"/>`;
  }
  for (const l of labels) {
    if (!l) continue;
    svg += `<rect class="flow-lbl-bg" x="${tx(l.x - l.w / 2)}" y="${ty(l.y - 10)}" width="${f(l.w)}" height="20" rx="3"/>`;
    svg += `<text class="flow-lbl" x="${tx(l.x)}" y="${ty(l.y + 4.5)}" text-anchor="middle">${esc(l.t)}</text>`;
  }
  for (const n of g.nodes) {
    const [cx, cy] = P([n.m, n.c]);
    const X = tx(cx), Y = ty(cy);
    svg += n.decision
      ? `<polygon class="flow-node flow-decision" points="${X},${f(Y - n.h / 2)} ${f(X + n.w / 2)},${Y} ${X},${f(Y + n.h / 2)} ${f(X - n.w / 2)},${Y}"/>`
      : `<rect class="flow-node" x="${f(X - n.w / 2)}" y="${f(Y - n.h / 2)}" width="${f(n.w)}" height="${f(n.h)}" rx="3"/>`;
    const y0l = Y - ((n.lines.length - 1) * LH) / 2 + 4.5;
    svg += `<text class="flow-text" text-anchor="middle">${n.lines.map((ln, i) => `<tspan x="${X}" y="${f(y0l + i * LH)}">${esc(ln)}</tspan>`).join('')}</text>`;
  }
  svg += '</svg>';
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const leads = lang === 'es' ? 'lleva a' : 'leads to';
  const items = g.edges.map((e) => `<li>${esc(byId.get(e.from).text)} ${leads} ${esc(byId.get(e.to).text)}${e.label ? ` (${esc(e.label)})` : ''}</li>`).join('');
  return `<figure class="flow" tabindex="0">${svg}<ul class="flow-edges">${items}</ul></figure>`;
}

function walk(node, fn) {
  if (!node.children) return;
  node.children.forEach((c, i) => {
    if (c.type === 'code' && c.lang === 'mermaid') {
      const r = fn(c);
      if (r) node.children[i] = { type: 'html', value: r };
    } else walk(c, fn);
  });
}

export default function remarkFlowchart() {
  return (tree, file) => {
    const lang = /[\\/]es[\\/]/.test(String(file?.path ?? '')) ? 'es' : 'en';
    walk(tree, (c) => renderFlow(c.value, lang));
  };
}

// Sätteri (Astro 7 default Markdown processor) mdast plugin: same renderer, same output.
export const satteriFlowchart = {
  name: 'flowchart',
  code(node, ctx) {
    if (node.lang !== 'mermaid') return;
    const html = renderFlow(node.value, /[\\/]es[\\/]/.test(String(ctx?.fileURL?.pathname ?? '')) ? 'es' : 'en');
    if (html) ctx.replaceNode(node, { type: 'html', value: html });
  },
};
