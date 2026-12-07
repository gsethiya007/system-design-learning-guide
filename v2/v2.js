// V2 enhancements: learning-flow aids and lecture-wide animations.
import { mountScene, motionOK } from './anim.js';
import { SCENES } from './scenes.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------------------------------------------ */
/* Module intros, outcomes and bridge notes                           */
/* ------------------------------------------------------------------ */
export const MODULE_INFO = [
  { goal: 'How one database finds data fast on one machine.', outcomes: ['Explain why indexes speed reads but slow writes', 'Compare hash, B-tree and LSM indexes', 'Choose an index for point vs. range queries'], why: 'Everything later (replication, sharding, search, caches) builds on these storage engines.' },
  { goal: 'How a database stays correct when many users write at once.', outcomes: ['Name the ACID properties and what breaks each', 'Spot dirty reads, read skew, write skew and phantoms', 'Contrast locking (2PL) with optimistic SSI'], why: 'Isolation levels decide which bugs your app can have, and they explain the MySQL vs. Postgres choice in L33.' },
  { goal: 'How data is laid out and encoded on disk and on the wire.', outcomes: ['Explain why analytics prefers column storage', 'Pick a serialization format (JSON, Protobuf, Avro)'], why: 'The course briefly returns to single-node storage before going distributed. Connect L14 back to L2–L6.' },
  { goal: 'How to keep copies of data on many machines, and what goes wrong.', outcomes: ['Contrast single-leader, multi-leader and leaderless setups', 'Explain stale reads and the fixes for them', 'Resolve write conflicts with LWW, version vectors or CRDTs', 'Apply the quorum rule W + R > N'], why: 'Replication is the first step from one box to many; L24 is the built-in recap.' },
  { goal: 'How to split data across machines and still agree on things.', outcomes: ['Choose range vs. hash partitioning and avoid hot spots', 'Explain 2PC and why it is slow', 'Explain consistent hashing', 'Walk through a Raft election and write'], why: 'Partitioning creates multi-shard transactions (2PC), and keeping replicas in exact agreement needs consensus (Raft, ZooKeeper).' },
  { goal: 'How real databases combine the mechanisms you have learned.', outcomes: ['Map each database to its index, replication and partitioning choices', 'Make an SQL vs. NoSQL call with reasons', 'Explain what HDFS and HBase are for'], why: 'Each comparison here is a remix of Modules 1–5. Ask "which index, which replication, which partitioning?" for every system.' },
  { goal: 'How to process huge datasets in bulk and as live streams.', outcomes: ['Trace MapReduce map → shuffle → reduce', 'Pick a batch join strategy', 'Contrast Kafka with RabbitMQ', 'Explain exactly-once with checkpoints'], why: 'Builds on HDFS (L37) for batch and on logs (L5, L18) for streams.' },
  { goal: 'Stores built for one query shape: text, time, graphs, maps.', outcomes: ['Explain inverted indexes', 'Say why time-series and graph stores are fast', 'Use geohashes for proximity queries'], why: 'Each one is a specialised index from Module 1, scaled out with Module 4–5 techniques.' },
  { goal: 'How to serve reads fast and close to users.', outcomes: ['Choose a cache write policy', 'Pick an eviction policy', 'Explain push vs. pull CDNs and object stores'], why: 'Caches are the "trade write cost for read speed" idea again, applied across the network.' },
  { goal: 'How requests reach your servers and how services are deployed.', outcomes: ['Choose a load-balancing policy', 'Contrast TCP and UDP', 'Pick polling, WebSockets or SSE', 'Explain microservices, Docker and Kubernetes'], why: 'The outermost layer of every design: this is where an interview answer starts.' },
];

const BRIDGES = {
  14: 'The playlist returns to single-machine storage here, after transactions. Read this alongside L2–L6: column storage is another way of trading write cost for read speed.',
  26: 'Don\'t confuse 2PC with 2PL (L12). Two-phase locking isolates transactions on one database; two-phase commit makes one transaction atomic across many shards.',
  27: 'Consistent hashing is the rebalancing piece of partitioning (L25), and it comes back for caches (L51) and load balancers (L57).',
  28: 'Linearizability is the goal; Raft (L29–L30) is how you reach it. Quorums (L23) look similar but do not guarantee it.',
  31: 'ZooKeeper packages the consensus from L29–L30 as a service, so other systems (HDFS L37, Kafka L43) don\'t have to build it.',
  37: 'HDFS is introduced here among the databases, but its real role is as the storage layer for batch processing (L39–L41).',
  40: 'Batch joins depend on how data is partitioned (L25). The same three strategies return for stream joins in L44.',
  44: 'Compare with batch joins (L40): same goal, but streams need state kept in memory.',
  48: 'Time-series stores reuse column storage (L14) and LSM buffers (L5).',
  52: 'Write-back caching has the same durability risk as asynchronous replication (L16).',
  54: 'Redis\'s fixed hash slots are a variant of the partitioning in L25 and L27.',
};

const MODULE_STARTS = [1, 7, 14, 16, 25, 32, 39, 46, 51, 57];

/* ------------------------------------------------------------------ */
/* Cross-references                                                    */
/* ------------------------------------------------------------------ */
let REFS = null; // n -> Set of referenced lecture numbers
function refsIn(text) {
  const out = new Set();
  const re = /\bL(\d{1,2})(?:\s*(?:to|–|-)\s*L(\d{1,2}))?\b(?!\s*cache)/g;
  let m;
  while ((m = re.exec(text))) {
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let k = a; k <= b && k <= 60; k++) if (k >= 1) out.add(k);
  }
  return out;
}
function buildRefs(LECTURES) {
  REFS = {};
  for (const l of LECTURES) { REFS[l.n] = refsIn(l.body); REFS[l.n].delete(l.n); }
}
export function relations(n, LECTURES) {
  if (!REFS) buildRefs(LECTURES);
  const builds = [...REFS[n]].filter((k) => k < n).sort((a, b) => a - b);
  const later = new Set([...REFS[n]].filter((k) => k > n));
  for (const [k, set] of Object.entries(REFS)) if (Number(k) > n && set.has(n)) later.add(Number(k));
  return { builds, later: [...later].sort((a, b) => a - b) };
}

function linkify(root, LECTURES) {
  const titles = Object.fromEntries(LECTURES.map((l) => [l.n, l.title]));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (t) => (t.parentElement.closest('a, code, pre, svg, .mermaid, .anim, .v2ui') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const todo = [];
  let t;
  while ((t = walker.nextNode())) if (/\bL\d{1,2}\b/.test(t.nodeValue)) todo.push(t);
  for (const node of todo) {
    const frag = document.createDocumentFragment();
    let last = 0;
    const s = node.nodeValue;
    const re = /\bL(\d{1,2})\b(?!\s*cache)/g;
    let m;
    while ((m = re.exec(s))) {
      const k = Number(m[1]);
      if (!titles[k]) continue;
      frag.append(s.slice(last, m.index));
      const a = document.createElement('a');
      a.href = `#/lecture/${k}`; a.className = 'lref'; a.textContent = m[0]; a.title = `L${k}. ${titles[k]}`;
      frag.append(a);
      last = m.index + m[0].length;
    }
    if (!last) continue;
    frag.append(s.slice(last));
    node.replaceWith(frag);
  }
}

/* ------------------------------------------------------------------ */
/* Lecture header + intro callouts                                     */
/* ------------------------------------------------------------------ */
export function lectureTopHTML(n, LECTURES, MODULES) {
  const mi = MODULES.findIndex((m) => n >= m.from && n <= m.to);
  const m = MODULES[mi], info = MODULE_INFO[mi];
  const { builds, later } = relations(n, LECTURES);
  const t = (k) => LECTURES.find((l) => l.n === k)?.title || '';
  const chip = (k) => `<a class="rel-chip" href="#/lecture/${k}" title="${esc(t(k))}"><b>L${k}</b> ${esc(t(k).length > 34 ? t(k).slice(0, 32) + '…' : t(k))}</a>`;
  let html = '';
  if (MODULE_STARTS.includes(n) && info) {
    html += `<section class="v2ui callout module-intro rv">
      <div class="ci-k">Module ${mi + 1} of ${MODULES.length} · L${m.from}–L${m.to}</div>
      <h3>${esc(m.name)}</h3>
      <p>${esc(info.goal)}</p>
      <div class="ci-cols"><div><div class="ci-sub">By the end you can</div><ul>${info.outcomes.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>
      <div><div class="ci-sub">Why it comes here</div><p>${esc(info.why)}</p></div></div></section>`;
  }
  if (BRIDGES[n]) html += `<section class="v2ui callout bridge rv"><span class="ci-icon">⇄</span><p><b>How this connects.</b> ${esc(BRIDGES[n])}</p></section>`;
  if (builds.length || later.length) {
    html += `<section class="v2ui relations rv">
      ${builds.length ? `<div class="rel-row"><span class="rel-k">Builds on</span>${builds.slice(-5).map(chip).join('')}</div>` : ''}
      ${later.length ? `<div class="rel-row"><span class="rel-k">Comes back in</span>${later.slice(0, 5).map(chip).join('')}</div>` : ''}
    </section>`;
  }
  return html;
}

/* ------------------------------------------------------------------ */
/* Recall cards from the trade-off table                               */
/* ------------------------------------------------------------------ */
export function recallCards(body) {
  // parse the markdown table under "### Trade-offs"
  const sec = body.split(/^### /m).find((s) => s.startsWith('Trade-offs'));
  if (!sec) return [];
  const rows = sec.split('\n').filter((l) => l.trim().startsWith('|'));
  if (rows.length < 3) return [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  const head = cells(rows[0]);
  return rows.slice(2).map((r) => {
    const c = cells(r);
    const split = head.length >= 4 ? 2 : 1;
    return {
      front: head.slice(0, split).map((h, i) => ({ h, v: c[i] || '' })),
      back: head.slice(split).map((h, i) => ({ h, v: c[i + split] || '' })),
      ask: head.slice(split).join(' & '),
    };
  });
}
function cardHTML(card, key, md, known) {
  const kv = (arr) => arr.map((x) => `<div class="kv"><span>${esc(x.h)}</span>${md(x.v)}</div>`).join('');
  return `<div class="rc ${known === 1 ? 'known' : known === 0 ? 'again' : ''}" data-key="${key}">
    <button class="rc-inner" aria-label="Flip card">
      <div class="rc-face rc-front">${kv(card.front)}<div class="rc-ask">Recall: ${esc(card.ask)}?</div><div class="rc-hint">Tap to flip</div></div>
      <div class="rc-face rc-back">${kv(card.back)}</div>
    </button>
    <div class="rc-act"><button class="btn small" data-k="1">Knew it ✓</button><button class="btn small" data-k="0">Review again</button></div></div>`;
}
export function recallSectionHTML(n, body, state, md) {
  const cards = recallCards(body);
  if (!cards.length) return '';
  const rec = state.recall || {};
  const known = cards.filter((_, i) => rec[`${n}:${i}`] === 1).length;
  return `<section class="v2ui recall" id="recall">
    <div class="recall-head"><div><div class="eyebrow">Active recall</div><h2>Check yourself</h2>
    <p class="muted">Cards come from this lecture's trade-off table. Try to answer before flipping.</p></div>
    <div class="recall-score"><b>${known}</b>/${cards.length} known</div></div>
    <div class="rc-grid">${cards.map((c, i) => cardHTML(c, `${n}:${i}`, md, rec[`${n}:${i}`])).join('')}</div></section>`;
}
export function bindRecall(root, state, save, onChange) {
  $$('.rc', root).forEach((card) => {
    card.querySelector('.rc-inner').addEventListener('click', () => card.classList.toggle('flipped'));
    card.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
      state.recall = state.recall || {};
      state.recall[card.dataset.key] = Number(b.dataset.k);
      card.classList.toggle('known', b.dataset.k === '1');
      card.classList.toggle('again', b.dataset.k === '0');
      save(); onChange?.();
    }));
  });
}

/* ------------------------------------------------------------------ */
/* Module review (one card at a time)                                  */
/* ------------------------------------------------------------------ */
export function renderReview(main, mi, ctx) {
  const { LECTURES, MODULES, state, save, md } = ctx;
  const m = MODULES[mi];
  let all = [];
  for (const l of LECTURES.filter((x) => x.n >= m.from && x.n <= m.to)) recallCards(l.body).forEach((c, i) => all.push({ ...c, key: `${l.n}:${i}`, lec: l }));
  let onlyMissed = false, order = [], pos = 0;
  const reshuffle = () => {
    const rec = state.recall || {};
    order = all.filter((c) => !onlyMissed || rec[c.key] !== 1);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    pos = 0;
  };
  reshuffle();
  const draw = () => {
    const rec = state.recall || {};
    const known = all.filter((c) => rec[c.key] === 1).length;
    const c = order[pos];
    main.innerHTML = `<div class="review"><div><div class="eyebrow">Module ${mi + 1} review</div><h1>${esc(m.name)}</h1>
      <p class="muted">${known} of ${all.length} cards known across L${m.from}–L${m.to}.</p></div>
      <div class="rv-bar"><span class="bar"><span style="width:${(known / Math.max(1, all.length)) * 100}%"></span></span>
      <label class="muted"><input type="checkbox" id="rv-missed" ${onlyMissed ? 'checked' : ''}> Only cards I haven't marked known</label></div>
      ${c ? `<div class="rv-card">${cardHTML(c, c.key, md, rec[c.key])}<div class="rv-src">From <a href="#/lecture/${c.lec.n}">L${c.lec.n}. ${esc(c.lec.title)}</a> · card ${pos + 1} of ${order.length}</div></div>
      <div class="rv-nav"><button class="btn" id="rv-prev" ${pos ? '' : 'disabled'}>← Previous</button><button class="btn" id="rv-shuffle">Shuffle</button><button class="btn primary" id="rv-next">${pos < order.length - 1 ? 'Next card →' : 'Finish'}</button></div>`
        : '<div class="card"><h2>All done</h2><p>Every card in this module is marked known. Untick the filter to go through them again.</p></div>'}
      </div>`;
    bindRecall(main, state, save, () => { setTimeout(() => { if (pos < order.length - 1) { pos++; draw(); } else draw(); }, 350); });
    $('#rv-missed', main).addEventListener('change', (e) => { onlyMissed = e.target.checked; reshuffle(); draw(); });
    $('#rv-prev', main)?.addEventListener('click', () => { pos--; draw(); });
    $('#rv-next', main)?.addEventListener('click', () => { if (pos < order.length - 1) { pos++; draw(); } else { location.hash = '#/dashboard'; } });
    $('#rv-shuffle', main)?.addEventListener('click', () => { reshuffle(); draw(); });
  };
  draw();
}

/* ------------------------------------------------------------------ */
/* In-article enhancements                                             */
/* ------------------------------------------------------------------ */
const scenesFor = (n) => SCENES.filter((s) => s.lec === n);
export const hasScene = (n) => SCENES.some((s) => s.lec === n);
export const sceneCount = SCENES.length;

function stepBlocks(article) {
  // group the "Detailed technical breakdown" section into steps
  const h = $$('h3', article).find((x) => /^Detailed technical breakdown/i.test(x.textContent));
  if (!h) return [];
  const steps = [];
  let cur = null;
  for (let e = h.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) {
    if (e.tagName === 'P' && /^Step \d+/.test(e.textContent.trim())) { cur = { head: e, els: [] }; steps.push(cur); continue; }
    if (cur) cur.els.push(e);
  }
  return steps;
}

let mounted = [];
export function enhanceArticle(article, n, LECTURES) {
  mounted.forEach((m) => m.destroy()); mounted = [];
  linkify(article, LECTURES);

  // problem / fix badges on points
  $$('li', article).forEach((li) => {
    const t = li.textContent.trim();
    if (/^(Broken|But|Problem|Catch|Downside|Risk|Cons|Cost|Con)\b/i.test(t)) li.classList.add('pt-bad');
    else if (/^(The fix|Fix|Solution|Pros|Pro)\b/i.test(t) || /\bThe fix (is|was)\b/.test(t)) li.classList.add('pt-fix');
  });

  // insert concept animations after the step they illustrate
  const steps = stepBlocks(article);
  steps.forEach((s, i) => { s.head.classList.add('step-head'); s.head.dataset.step = i + 1; });
  for (const sc of scenesFor(n)) {
    const s = steps[(sc.step || 1) - 1];
    const host = document.createElement('div');
    host.className = 'anim-host v2ui';
    const lists = s ? s.els.filter((e) => e.tagName === 'OL' || e.tagName === 'UL') : [];
    const after = lists.at(-1) || s?.head;
    if (after) after.after(host); else article.append(host);
    if (s) s.els.splice(s.els.indexOf(after) + 1, 0, host);
    mounted.push(mountScene(host, sc));
  }
  return steps;
}

/* scroll-reveal: points fade up as they enter the view */
let revealIO;
export function reveal(root) {
  revealIO?.disconnect();
  if (!motionOK() || !('IntersectionObserver' in window)) return;
  const items = [];
  for (const e of root.children) {
    if (e.matches('ol, ul')) [...e.children].forEach((li, i) => { li.classList.add('rv'); li.style.setProperty('--d', `${Math.min(i, 6) * 70}ms`); items.push(li); });
    else if (e.matches('table')) [...e.querySelectorAll('tbody tr')].forEach((tr, i) => { tr.classList.add('rv'); tr.style.setProperty('--d', `${Math.min(i, 8) * 60}ms`); items.push(tr); });
    else if (!e.matches('.anim-host, .mermaid')) { e.classList.add('rv'); items.push(e); }
  }
  $$('.rv', root.parentElement).forEach((e) => items.includes(e) || items.push(e));
  revealIO = new IntersectionObserver((ents) => {
    for (const en of ents) if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  items.forEach((e) => revealIO.observe(e));
}

/* ------------------------------------------------------------------ */
/* Guided mode: reveal the technical breakdown one point at a time     */
/* ------------------------------------------------------------------ */
export function guided(article, steps, on, onExit) {
  const units = [];
  steps.forEach((s, si) => {
    units.push({ el: s.head, step: si });
    for (const e of s.els) {
      if (e.matches('ol, ul')) [...e.children].forEach((li) => units.push({ el: li, step: si }));
      else units.push({ el: e, step: si });
    }
  });
  const old = $('.guide-bar', article.parentElement); old?.remove();
  $$('.g-hide, .g-new, .g-cur', article).forEach((e) => e.classList.remove('g-hide', 'g-new', 'g-cur'));
  if (!on || !units.length) return null;
  let cur = 0;
  const bar = document.createElement('div');
  bar.className = 'guide-bar v2ui';
  const lastStepEl = steps.at(-1).els.at(-1) || steps.at(-1).head;
  lastStepEl.after(bar);
  const apply = (scroll) => {
    units.forEach((u, i) => { u.el.classList.toggle('g-hide', i > cur); u.el.classList.toggle('g-cur', i === cur); });
    const u = units[cur];
    u.el.classList.remove('g-new'); void u.el.offsetWidth; u.el.classList.add('g-new');
    const done = cur >= units.length - 1;
    bar.innerHTML = `<div class="gb-prog"><span style="width:${((cur + 1) / units.length) * 100}%"></span></div>
      <div class="gb-row"><span class="gb-k">Guided · Step ${u.step + 1} of ${steps.length} · point ${cur + 1}/${units.length}</span>
      <span class="grow"></span>
      <button class="btn small" data-g="back" ${cur ? '' : 'disabled'}>← Back</button>
      <button class="btn small" data-g="all">Show all</button>
      <button class="btn small primary" data-g="next">${done ? 'Done ✓' : 'Next point →'}</button></div>
      <div class="gb-tip muted">Space or → for the next point</div>`;
    if (scroll) u.el.scrollIntoView({ block: 'center', behavior: motionOK() ? 'smooth' : 'auto' });
  };
  const api = {
    next() { if (cur < units.length - 1) { cur++; apply(true); return true; } api.exit(); return false; },
    back() { if (cur > 0) { cur--; apply(true); } },
    exit() { units.forEach((u) => u.el.classList.remove('g-hide', 'g-cur')); bar.remove(); onExit?.(); },
  };
  bar.addEventListener('click', (e) => {
    const g = e.target.closest('[data-g]')?.dataset.g;
    if (g === 'next') api.next(); else if (g === 'back') api.back(); else if (g === 'all') api.exit();
  });
  apply(false);
  return api;
}

/* ------------------------------------------------------------------ */
/* Diagram animations: build the flow edge by edge                      */
/* ------------------------------------------------------------------ */
export function animateDiagrams(root) {
  for (const box of $$('.mermaid', root)) {
    const svg = $('svg', box);
    if (!svg || box.dataset.anim) continue;
    box.dataset.anim = '1';
    const kind = svg.getAttribute('aria-roledescription') || '';
    const btn = document.createElement('button');
    btn.className = 'diag-replay v2ui'; btn.title = 'Replay diagram animation'; btn.textContent = '↻ Replay';
    box.style.position = 'relative'; box.append(btn);
    const plan = kind.includes('sequence') ? seqPlan(svg) : kind.includes('flowchart') ? flowPlan(svg) : genericPlan(svg);
    if (!plan) continue;
    const run = () => plan.play();
    btn.addEventListener('click', run);
    if (!motionOK()) continue;
    plan.hide();
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) { io.disconnect(); run(); }
    }, { threshold: 0.35 });
    io.observe(box);
  }
}
function stagedPlan(stages, after) {
  // stages: array of { show: [elements], edges: [paths] }
  const all = stages.flatMap((s) => [...s.show, ...s.edges]);
  const hide = () => {
    for (const s of stages) {
      s.show.forEach((e) => { e.style.transition = 'none'; e.style.opacity = '0'; });
      s.edges.forEach((p) => {
        const len = p.getTotalLength ? p.getTotalLength() : 0;
        p.dataset.marker = p.getAttribute('marker-end') || '';
        p.removeAttribute('marker-end');
        p.style.transition = 'none';
        p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = `${len}`;
      });
    }
  };
  const play = () => {
    hide();
    all.forEach((e) => e.getBoundingClientRect());
    const step = Math.max(140, Math.min(380, 3600 / Math.max(1, stages.length)));
    stages.forEach((s, i) => {
      const d = i * step;
      s.show.forEach((e) => { e.style.transition = `opacity .45s ease ${d}ms`; e.style.opacity = '1'; });
      s.edges.forEach((p) => {
        p.style.transition = `stroke-dashoffset .55s ease ${d}ms`; p.style.strokeDashoffset = '0';
        setTimeout(() => { if (p.dataset.marker) p.setAttribute('marker-end', p.dataset.marker); }, d + 500);
      });
    });
    const total = stages.length * step + 700;
    setTimeout(() => {
      stages.forEach((s) => s.edges.forEach((p) => { p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }));
      after?.();
    }, total);
  };
  return { hide, play };
}
function flowPlan(svg) {
  const nodes = {};
  $$('g.node', svg).forEach((g) => { const m = g.id.match(/^flowchart-(.+)-\d+$/); if (m) nodes[m[1]] = g; });
  const edges = $$('path.flowchart-link', svg);
  const labels = $$('g.edgeLabel', svg);
  const clusters = $$('g.cluster', svg);
  const shown = new Set();
  const stages = [];
  if (clusters.length) stages.push({ show: clusters, edges: [] });
  edges.forEach((p, i) => {
    const cls = p.getAttribute('class') || '';
    const s = (cls.match(/\bLS-(\S+)/) || [])[1], e = (cls.match(/\bLE-(\S+)/) || [])[1];
    if (s && nodes[s] && !shown.has(s)) { shown.add(s); stages.push({ show: [nodes[s]], edges: [] }); }
    stages.push({ show: labels[i] ? [labels[i]] : [], edges: [p] });
    if (e && nodes[e] && !shown.has(e)) { shown.add(e); stages.push({ show: [nodes[e]], edges: [] }); }
  });
  const rest = Object.entries(nodes).filter(([k]) => !shown.has(k)).map(([, g]) => g);
  if (rest.length) stages.push({ show: rest, edges: [] });
  if (stages.length < 2) return null;
  return stagedPlan(stages, () => {
    svg.classList.add('flowing');
    setTimeout(() => svg.classList.remove('flowing'), 4200);
  });
}
function seqPlan(svg) {
  const actors = $$('rect.actor, text.actor, line.actor-line, g.actor-man, .actor-top, .actor-bottom', svg);
  const stages = [{ show: actors, edges: [] }];
  let cur = null;
  for (const e of $$('.messageText, .messageLine0, .messageLine1, rect.note, .noteText, rect.activation0, rect.activation1, rect.activation2, .loopLine, .loopText, .labelBox, .labelText', svg)) {
    const starts = e.matches('.messageText, rect.note, .labelBox');
    if (starts || !cur) { cur = { show: [], edges: [] }; stages.push(cur); }
    if (e.matches('.messageLine0, .messageLine1')) cur.edges.push(e); else cur.show.push(e);
  }
  return stages.length > 2 ? stagedPlan(stages) : null;
}
function genericPlan(svg) {
  const g = $$('g.node, g.stateGroup, g[id^="state-"]', svg);
  const edges = $$('path.transition, path.flowchart-link', svg);
  if (!g.length) return null;
  return stagedPlan([...g.map((x) => ({ show: [x], edges: [] })), { show: [], edges }]);
}
