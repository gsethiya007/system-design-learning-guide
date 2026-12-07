// V2 concept-animation player.
// A scene is a set of nodes (boxes, databases, circles, lists) and a list of frames.
// Each frame can show/hide/move nodes, change labels and colours, draw links,
// and send "packets" (labelled messages) between nodes, with a caption.

const NS = 'http://www.w3.org/2000/svg';
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const motionOK = () => !mq.matches && document.documentElement.dataset.motion !== 'off';

const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const escHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DEF = { box: [120, 48], db: [110, 70], circle: [60, 60], list: [180, 110], text: [120, 24], ring: [220, 220] };

export function mountScene(host, sc) {
  const W = sc.w || 680, H = sc.h || 300;
  const fig = document.createElement('figure');
  fig.className = 'anim';
  fig.innerHTML = `
    <div class="anim-head"><span class="anim-badge">Animation</span><span class="anim-title">${escHTML(sc.title)}</span></div>
    <div class="anim-stage"></div>
    <div class="anim-cap" aria-live="polite"></div>
    <div class="anim-ctrl">
      <button class="ab" data-a="restart" title="Restart" aria-label="Restart">⟲</button>
      <button class="ab" data-a="prev" title="Previous step" aria-label="Previous step">‹</button>
      <button class="ab play" data-a="play" title="Play / pause" aria-label="Play or pause">▶</button>
      <button class="ab" data-a="next" title="Next step" aria-label="Next step">›</button>
      <div class="anim-dots">${sc.frames.map((_, i) => `<button class="dot-btn" data-i="${i}" aria-label="Step ${i + 1}"></button>`).join('')}</div>
      <span class="anim-count"></span>
    </div>`;
  host.appendChild(fig);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': sc.title });
  fig.querySelector('.anim-stage').appendChild(svg);
  const defs = el('defs', {}, svg);
  const mk = el('marker', { id: `ah-${sc.id}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', class: 'an-arrow' }, mk);
  const gLinks = el('g', { class: 'an-links' }, svg);
  const gNodes = el('g', { class: 'an-nodes' }, svg);
  const gPk = el('g', { class: 'an-packets' }, svg);

  // ---------- model ----------
  let model; // { nodes: {id: {...}}, links: Map }
  const init = () => {
    const nodes = {};
    for (const [id, n] of Object.entries(sc.nodes)) {
      const [dw, dh] = DEF[n.kind || 'box'];
      nodes[id] = { kind: 'box', tone: 'base', w: dw, h: dh, ...n, id, visible: !n.hidden };
    }
    const links = new Map();
    for (const l of sc.links || []) links.set(`${l[0]}>${l[1]}`, { a: l[0], b: l[1], style: l[2] || '' });
    model = { nodes, links };
  };

  // ---------- drawing ----------
  const nodeEls = {};
  function drawNode(n) {
    let g = nodeEls[n.id];
    if (!g) { g = el('g', { class: 'an-node' }, gNodes); nodeEls[n.id] = g; }
    g.setAttribute('class', `an-node k-${n.kind} t-${n.tone}`);
    g.setAttribute('transform', `translate(${n.x},${n.y})`);
    g.style.display = n.visible ? '' : 'none';
    g.innerHTML = '';
    const w = n.w, h = n.h;
    if (n.kind === 'box' || n.kind === 'list') el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: n.kind === 'list' ? 6 : 10, class: 'shape' }, g);
    else if (n.kind === 'circle') el('circle', { r: w / 2, class: 'shape' }, g);
    else if (n.kind === 'ring') el('circle', { r: w / 2, class: 'ring' }, g);
    else if (n.kind === 'db') {
      const e = 9;
      el('path', { class: 'shape', d: `M${-w / 2},${-h / 2 + e} A${w / 2},${e} 0 0 0 ${w / 2},${-h / 2 + e} V${h / 2 - e} A${w / 2},${e} 0 0 1 ${-w / 2},${h / 2 - e} Z` }, g);
      el('ellipse', { class: 'shape top', cx: 0, cy: -h / 2 + e, rx: w / 2, ry: e }, g);
    }
    if (n.head) {
      const t = el('text', { class: 'an-head', x: 0, y: -h / 2 - 8, 'text-anchor': 'middle' }, g);
      t.textContent = n.head;
    }
    const lines = String(n.label ?? '').split('\n');
    const isList = n.kind === 'list';
    const lh = isList ? 17 : 16;
    const top = isList ? -h / 2 + 20 : -((lines.length - 1) * lh) / 2 + 4.5 + (n.kind === 'db' ? 6 : 0);
    lines.forEach((ln, i) => {
      const t = el('text', {
        class: `an-label${isList && i === 0 ? ' first' : ''}${isList ? ' mono' : ''}`,
        x: isList ? -w / 2 + 12 : 0, y: top + i * lh, 'text-anchor': isList ? 'start' : 'middle',
      }, g);
      t.textContent = ln;
    });
  }
  function edgePoint(n, tx, ty) {
    const dx = tx - n.x, dy = ty - n.y;
    if (!dx && !dy) return [n.x, n.y];
    if (n.kind === 'circle' || n.kind === 'ring') { const r = n.w / 2, d = Math.hypot(dx, dy); return [n.x + (dx / d) * r, n.y + (dy / d) * r]; }
    if (n.kind === 'text') return [n.x, n.y];
    const hw = n.w / 2 + 2, hh = n.h / 2 + 2;
    const s = Math.min(Math.abs(dx) ? hw / Math.abs(dx) : Infinity, Math.abs(dy) ? hh / Math.abs(dy) : Infinity);
    return [n.x + dx * s, n.y + dy * s];
  }
  function drawLinks() {
    gLinks.innerHTML = '';
    for (const l of model.links.values()) {
      const a = model.nodes[l.a], b = model.nodes[l.b];
      if (!a?.visible || !b?.visible) continue;
      const [x1, y1] = edgePoint(a, b.x, b.y), [x2, y2] = edgePoint(b, a.x, a.y);
      el('line', { x1, y1, x2, y2, class: `an-link ${l.style}`, 'marker-end': l.style.includes('nohead') ? '' : `url(#ah-${sc.id})` }, gLinks);
    }
  }
  const drawAll = () => { for (const n of Object.values(model.nodes)) drawNode(n); drawLinks(); };

  // ---------- frame application ----------
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const raf = new Set();
  function stopAll() { timers.forEach(clearTimeout); timers.clear(); raf.forEach(cancelAnimationFrame); raf.clear(); gPk.innerHTML = ''; }

  function applyStatic(f) {
    for (const id of f.show || []) model.nodes[id].visible = true;
    for (const id of f.hide || []) model.nodes[id].visible = false;
    for (const [id, v] of Object.entries(f.set || {})) model.nodes[id].label = v;
    for (const [id, v] of Object.entries(f.tone || {})) model.nodes[id].tone = v;
    for (const [id, [x, y]] of Object.entries(f.move || {})) Object.assign(model.nodes[id], { x, y });
    for (const l of f.link || []) model.links.set(`${l[0]}>${l[1]}`, { a: l[0], b: l[1], style: l[2] || '' });
    for (const l of f.unlink || []) model.links.delete(`${l[0]}>${l[1]}`);
  }

  function sendPacket(a, b, label, tone, delay) {
    const A = model.nodes[a], B = model.nodes[b];
    const lost = /✕/.test(label || '');
    const g = el('g', { class: `an-pk t-${tone || 'pk'}${label ? '' : ' dotpk'}`, opacity: 0 }, gPk);
    if (label) {
      const t = el('text', { 'text-anchor': 'middle', y: 4.5 }, g);
      t.textContent = label;
      const tw = Math.max(26, label.length * 7 + 16);
      g.insertBefore(el('rect', { x: -tw / 2, y: -11, width: tw, height: 22, rx: 11 }), t);
    } else el('circle', { r: 7 }, g);
    const [x1, y1] = edgePoint(A, B.x, B.y), [x2, y2] = edgePoint(B, A.x, A.y);
    const dur = 950, stopAt = lost ? 0.6 : 1;
    later(() => {
      const t0 = performance.now();
      const step = (now) => {
        let p = Math.min(1, (now - t0) / dur);
        const q = ease(p) * stopAt;
        g.setAttribute('transform', `translate(${x1 + (x2 - x1) * q},${y1 + (y2 - y1) * q})`);
        g.setAttribute('opacity', p < 0.08 ? p / 0.08 : lost && p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1);
        if (p < 1) { const id = requestAnimationFrame(step); raf.add(id); }
        else later(() => g.remove(), lost ? 0 : 250);
      };
      const id = requestAnimationFrame(step); raf.add(id);
    }, delay);
  }

  function tweenMoves(moves, delay) {
    const from = {};
    for (const id of Object.keys(moves)) from[id] = [model.nodes[id].x, model.nodes[id].y];
    applyStatic({ move: moves });
    const targets = Object.fromEntries(Object.keys(moves).map((id) => [id, [model.nodes[id].x, model.nodes[id].y]]));
    for (const [id, [x, y]] of Object.entries(from)) Object.assign(model.nodes[id], { x, y });
    later(() => {
      const t0 = performance.now(), dur = 700;
      const step = (now) => {
        const p = ease(Math.min(1, (now - t0) / dur));
        for (const id of Object.keys(targets)) {
          const [fx, fy] = from[id], [tx, ty] = targets[id];
          Object.assign(model.nodes[id], { x: fx + (tx - fx) * p, y: fy + (ty - fy) * p });
          nodeEls[id].setAttribute('transform', `translate(${model.nodes[id].x},${model.nodes[id].y})`);
        }
        drawLinks();
        if (p < 1) { const id = requestAnimationFrame(step); raf.add(id); }
      };
      const id = requestAnimationFrame(step); raf.add(id);
    }, delay);
  }

  let cur = -1, playing = false, finished = false;
  const capEl = fig.querySelector('.anim-cap'), countEl = fig.querySelector('.anim-count');
  const dots = [...fig.querySelectorAll('.dot-btn')];
  const playBtn = fig.querySelector('[data-a="play"]');

  function frameDuration(f) {
    const maxOrder = Math.max(0, ...(f.send || []).map((s) => s[4] || 0));
    return Math.max(2600, 1500 + (maxOrder + 1) * 650 + (f.cap?.length || 0) * 22);
  }

  function go(i, animate = true) {
    stopAll();
    i = Math.max(0, Math.min(sc.frames.length - 1, i));
    init();
    for (let k = 0; k < i; k++) applyStatic(sc.frames[k]);
    const f = sc.frames[i];
    const anim = animate && motionOK();
    const shown = new Set((f.show || []).filter((id) => !model.nodes[id].visible));
    const changed = new Set([...Object.keys(f.set || {}), ...Object.keys(f.tone || {})]);
    const before = {};
    changed.forEach((id) => { before[id] = { label: model.nodes[id].label, tone: model.nodes[id].tone }; });
    if (anim && f.move) {
      applyStatic({ ...f, move: undefined });
      drawAll();
      tweenMoves(f.move, 150);
    } else { applyStatic(f); drawAll(); }
    if (anim) {
      const baseDelay = (f.send || []).length ? (Math.max(0, ...(f.send || []).map((s) => s[4] || 0)) + 1) * 650 : 0;
      shown.forEach((id) => { nodeEls[id].classList.add('pop'); });
      // label/tone changes land after the packets that cause them arrive
      changed.forEach((id) => {
        if (shown.has(id)) return;
        const n = model.nodes[id];
        if (!baseDelay) { nodeEls[id].classList.add('flash'); return; }
        // show the pre-change state while packets travel, then switch
        const after = { label: n.label, tone: n.tone };
        Object.assign(n, before[id]); drawNode(n);
        later(() => { Object.assign(n, after); drawNode(n); nodeEls[id].classList.add('flash'); }, baseDelay);
      });
      for (const id of f.hl || []) later(() => nodeEls[id]?.classList.add('pulse'), baseDelay + 60);
      (f.send || []).forEach(([a, b, label, tone, order]) => sendPacket(a, b, label, tone, (order || 0) * 650 + 120));
    } else {
      for (const id of f.hl || []) nodeEls[id]?.classList.add('hl-static');
    }
    cur = i;
    capEl.innerHTML = `<span class="anim-step">${i + 1}/${sc.frames.length}</span> ${escHTML(f.cap || '')}`;
    countEl.textContent = '';
    dots.forEach((d, k) => d.classList.toggle('on', k <= i));
    finished = i === sc.frames.length - 1;
    if (playing) {
      if (finished) later(() => { setPlaying(false); }, frameDuration(f));
      else later(() => go(cur + 1), frameDuration(f));
    }
    updatePlay();
  }
  function updatePlay() { playBtn.textContent = playing ? '❚❚' : finished ? '↻' : '▶'; }
  function setPlaying(p) { playing = p; if (!p) timers.forEach(clearTimeout); updatePlay(); }

  fig.querySelector('.anim-ctrl').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i != null) { setPlaying(false); go(Number(b.dataset.i)); return; }
    const a = b.dataset.a;
    if (a === 'restart') { playing = true; go(0); }
    if (a === 'prev') { setPlaying(false); go(cur - 1); }
    if (a === 'next') { setPlaying(false); go(cur + 1); }
    if (a === 'play') {
      if (playing) { setPlaying(false); return; }
      playing = true;
      go(finished ? 0 : cur < 0 ? 0 : cur + 1);
    }
  });

  init(); drawAll(); go(0, false);
  // autoplay the first time it scrolls into view; pause when it leaves
  let started = false, autoPaused = false, userTouched = false;
  fig.querySelector('.anim-ctrl').addEventListener('pointerdown', () => { userTouched = true; autoPaused = false; });
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) {
      const visible = en.isIntersecting && en.intersectionRatio > 0.55;
      if (visible && motionOK() && !userTouched && !playing) {
        if (!started) { started = true; playing = true; go(0); }
        else if (autoPaused && !finished) { autoPaused = false; playing = true; go(cur); }
      }
      if (!en.isIntersecting && playing) { setPlaying(false); autoPaused = !userTouched; }
    }
  }, { threshold: [0, 0.3, 0.6, 0.9] });
  io.observe(fig);
  return { destroy: () => { stopAll(); io.disconnect(); } };
}

// helper: place ids evenly on a circle (angles clockwise from 12 o'clock)
export function ring(cx, cy, r, items) {
  const out = {};
  items.forEach(([id, deg, extra]) => {
    const a = ((deg - 90) * Math.PI) / 180;
    out[id] = { x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)), ...extra };
  });
  return out;
}
