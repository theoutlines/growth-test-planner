// The start page: the whole planner as one board (owner, 2026-12-12: "this view should replace the separate screens").
// Every block holds its full page: the test plan, the quarter, the comparison and reading a result. Nothing opens elsewhere.
// Wide screens: an endless board. Drag empty space to move it, pinch or Ctrl+wheel to zoom, like Figma; the logo and the
// settings panel stay put over it. Lines join blocks that feed each other, port to port, in board coordinates, so moving,
// zooming or dragging a block never breaks them.
// Phones: one card per block; a tap opens the whole block in a sheet over the list, and closing it brings you back.
// First visit: your numbers come one question at a time (owner, 2026-12-11), then the blocks fill in.
import { planOf, planTrial, PLAN_TYPES } from './math.js';
import { S, UI, store, wide } from './state.js';
import { G, I, SL, mtrack, seg, hasTrial, t1, top, summary, shareBtn } from './ui.js';
import { testBody, controls, ideaCard, pricesCard, plansPick, mixBlock } from './screens.js';
import { quarterOf, quarterBody } from './quarter.js';
import { compareBody, peerPick } from './compare.js';
import { benchOf, peerName } from './bench.js';
import { resultsBody, verdictBody, verdictOf } from './verdict.js';
import { shareBody, planTones, resultTones } from './share.js';

// ---------------------------------------------------------------- what this browser remembers of the board
const SP = store.get('gtp:space') || {}, BV = store.get('gtp:board') || {};
const B = { done: new Set(SP.done || []), pos: BV.pos || {}, view: BV.view || null, moved: !!BV.view, step: null, auto: {} };
const keep = () => { store.set('gtp:space', { done: [...B.done] }); store.set('gtp:board', { pos: B.pos, view: B.view }); };

// ---------------------------------------------------------------- your numbers, one question at a time
const KEY = () => (S.area === 'paywall' ? { people: 'views30', starts: 'trial30', paid: 'paid30' } : { people: 'users30', starts: 'otrial30', paid: 'opaid30' });
const STEPS = () => ['area', 'people', 'plans', ...(hasTrial() ? ['starts'] : []), 'paid'];
export const allDone = () => STEPS().every((s) => B.done.has(s));
// visitors from before the board had their numbers in already: every question counts as answered
if (!SP.done && store.get('gtp:last')) STEPS().forEach((s) => B.done.add(s));
const nextStep = () => STEPS().find((s) => !B.done.has(s)) || null;
B.step = nextStep();
const PLUS = '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 10h10M10 5v10" stroke="currentColor" stroke-width="2"/></svg>';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const TICK = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 10.5l3.2 3L15 6.5" stroke="currentColor" stroke-width="2.4"/></svg>';
const sumPlans = () => S.plans.map((x) => `$${x.p} ${PLAN_TYPES[x.t][2]}`).join(' · ');
const ASK = {
  area: { q: () => 'What are you testing?', short: () => 'Testing', val: () => (S.area === 'paywall' ? 'Paywall' : 'Onboarding'),
    body: () => seg('', 'area', [['paywall', 'Paywall'], ['onboarding', 'Onboarding']]) },
  people: { q: () => (S.area === 'paywall' ? 'How many people see your paywall in 30 days?' : 'How many new users do you get in 30 days?'),
    hint: () => 'Not sure? Keep the typical app for now, you can change it any time.', short: () => (S.area === 'paywall' ? 'Saw the paywall' : 'New users'),
    val: () => SL[KEY().people].fmt(S[KEY().people]), body: () => num30('people') },
  plans: { q: () => (S.area === 'paywall' ? 'Which plans does it show?' : 'Do you offer a free trial?'),
    hint: () => (S.area === 'paywall' ? 'Tick the plans, set their prices and how sales split between them.' : ''),
    short: () => (S.area === 'paywall' ? 'Plans' : 'Free trial'),
    val: () => (S.area === 'paywall' ? sumPlans() + (hasTrial() ? `, ${planTrial(S.plans[0]) || planTrial(S.plans[S.plans.length - 1])}-day trial` : '') : S.trial ? `${S.trial} days` : 'None'),
    body: () => (S.area === 'paywall' ? plansPick() + (S.plans.length > 1 ? mixBlock('Share of sales') : '') : seg('', 'trial', [[0, 'None'], [3, '3 days'], [7, '7 days'], [14, '14+']])) },
  starts: { q: () => 'How many start a free trial?', hint: () => 'Last 30 days, from your store or subscription dashboard.', short: () => 'Started a trial',
    val: () => SL[KEY().starts].fmt(S[KEY().starts]), body: () => num30('starts') },
  paid: { q: () => 'And how many pay?', hint: () => 'Count the trials that converted too.', short: () => 'Paid', val: () => SL[KEY().paid].fmt(S[KEY().paid]), body: () => num30('paid') },
};
// the typed value and the product's metaphor slider (people, clocks, coins) with typical chips
function num30(r) {
  const k = KEY()[r], v = SL[k].fmt(S[k]);
  return `<div class="rs"><div class="top2"><span class="lab">${ASK[r].short()}, 30 days</span><label class="valbox"><span class="sr">${ASK[r].q()}</span><input class="val" data-type="${k}" data-small inputmode="decimal" value="${v}" size="${Math.max(2, v.length)}"></label></div>${mtrack(k)}</div>`;
}
function stepEl(s, i, list) {
  const a = ASK[s];
  if (s !== B.step) {
    if (!B.done.has(s)) return '';
    return `<button class="sp-done" data-bstep="${s}"><span class="sp-ck">${TICK}</span><span class="sp-dl">${a.short()}</span><b class="sp-dv">${a.val()}</b><span class="sp-ed">Change</span></button>`;
  }
  const last = list.every((x) => x === s || B.done.has(x)), hint = a.hint?.();
  const preview = s === 'area' ? '' : `<p class="sp-pv" data-live="pv"><span>Your next test catches</span> <b class="sp-acc">+${t1(planOf(S).thr)}%</b> <span>or more</span></p>`;
  return `<div class="sp-step"><p class="sp-q">${a.q()}</p>${hint ? `<p class="sp-hint">${hint}</p>` : ''}
    <div class="sp-sb">${a.body()}</div>${preview}
    <div class="sp-sf"><span class="sp-n">${i + 1} of ${list.length}</span>${i === 0 && !B.done.size ? '<button class="sp-skip" data-btypical>Use a typical app</button>' : ''}<button class="sp-next" data-bnext>${B.done.has(s) ? 'Done' : last ? 'Show my plan' : 'Next'}</button></div></div>`;
}
function stepper() {
  const list = STEPS(), n = list.filter((s) => B.done.has(s)).length;
  const prog = `<span class="sp-prog" aria-label="${n} of ${list.length} answered">${list.map((s) => `<i class="${B.done.has(s) ? 'on' : s === B.step ? 'now' : ''}"></i>`).join('')}</span>`;
  return `<section class="card bw-steps"><div class="bw-sh"><b>${S.area === 'paywall' ? 'Your paywall' : 'Your onboarding'}</b>${prog}</div>${list.map(stepEl).join('')}</section>`;
}
const hello = () => `<section class="bw-hi"><span class="sp-av"></span><p>${B.done.size ? 'A few questions about your numbers, and the plan fills in.' : 'Hi. Let’s plan your next test. A few questions about your numbers, one at a time.'}</p></section>`;

// answering: the step folds into its line and the next one opens; after the last one the blocks fill in
export function boardClick(el, render) {
  if ('bnext' in el.dataset) { if (B.step) B.done.add(B.step); B.step = nextStep(); keep(); return render(); }
  if ('btypical' in el.dataset) { STEPS().forEach((s) => B.done.add(s)); B.step = null; keep(); return render(); }
  if (el.dataset.bstep) { B.step = B.step === el.dataset.bstep ? nextStep() : el.dataset.bstep; return render(); }
  if (el.dataset.bopen) { UI.bnode = el.dataset.bopen; return render(); }
  if ('bclose' in el.dataset) { UI.bnode = null; return render(); }
  if ('bfit' in el.dataset) return fit();
  if (el.dataset.bzoom) return zoomBy(+el.dataset.bzoom);
}

// ---------------------------------------------------------------- the blocks
const NODES = [['test', G.plan, 'Plan a test'], ['quarter', G.quarter, 'Plan a quarter'], ['compare', G.compare, 'Apps like yours'], ['read', G.read, 'Read a finished test']];
const LINKS = [['test', 'quarter'], ['compare', 'quarter']];   // the test's size feeds the quarter; your level sets the quarter's goal
const W = 480, GAP = 80;
const DEF = { test: [0, 0], quarter: [W + GAP, 0], compare: [2 * (W + GAP), 0] };
const posOf = (id) => B.pos[id] || DEF[id] || [2 * (W + GAP), B.auto.read ?? 900];
function bodyOf(id, p) {
  if (id === 'test') return testBody(p);
  if (id === 'quarter') return quarterBody(quarterOf(), true);
  if (id === 'compare') {
    if (S.area !== 'paywall') return '<p class="bw-k">Levels come from published paywall results, so this block compares paywalls.</p><button class="btn sec2" data-set="area" data-val="paywall">Compare my paywall</button>';
    return compareBody() || `<p class="bw-k">Which apps should we compare you with? The closest kind of app, and where most of your paywall viewers are.</p>${peerPick()}`;
  }
  const v = UI.readShow && verdictOf(p);
  return v ? verdictBody(p, v, true) : resultsBody(p);
}
// a block's one line on a phone card, so you know which one to open
const SUM = {
  test: (p) => `<b class="sp-acc">+${t1(p.thr)}%</b> or more in ${S.weeks} weeks`,
  quarter: () => { const q = quarterOf(); return q.rows.length ? `<b>${plural(q.rows.length, 'test')}</b> fit before ${q.by.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'No test fits this quarter'; },
  compare: () => { const b = S.area === 'paywall' && S.bcat && S.breg && benchOf(); return S.area !== 'paywall' ? 'For paywalls' : b ? `<b>Level ${b.lv + 1}</b> of 5 among ${peerName()}` : 'Two taps to see where you stand'; },
  read: () => 'Put in what each version got',
};
const port = (side) => `<i class="bw-port ${side}" aria-hidden="true"></i>`;
function node([id, g, t], p, ready) {
  const [x, y] = posOf(id), wait = !ready && id !== 'read';
  return `<section class="bw-node${wait ? ' wait' : ''}${B.front === id ? ' front' : ''}" data-node="${id}" style="left:${x}px;top:${y}px;width:${W}px">
    <header class="bw-nh" data-drag="${id}">${port('l')}<span class="sp-g">${g}</span><b>${t}</b>${wait ? '<span class="sp-tag">Fills in when your numbers are in</span>' : ''}${port('r')}</header>
    <div class="bw-nb" data-live="node-${id}"${wait ? ' inert' : ''}>${bodyOf(id, p)}</div></section>`;
}
// the starting view: the first two blocks fill the space left of the panel
function view0() {
  const avail = innerWidth - 400, z = Math.max(0.5, Math.min(1, (avail - 80) / (2 * W + GAP)));
  return { x: 40, y: 96, z: Math.round(z * 100) / 100 };
}
const layerStyle = (v) => `transform:translate(${v.x}px,${v.y}px) scale(${v.z})`;
const gridStyle = (v) => `background-position:${v.x}px ${v.y}px;background-size:${24 * v.z}px ${24 * v.z}px`;

export function boardScreen() {
  const p = planOf(S), ready = allDone();
  if (!B.step && !ready) B.step = nextStep();
  if (wide()) {
    const v = B.view || (B.view = view0());
    const float = UI.overlay === 'idea' ? `<section class="float" role="dialog" aria-label="Idea details">${ideaCard(p)}</section>` : '';
    const plans = UI.overlay === 'prices' ? `<div class="half plans"><section class="card plans-panel" role="dialog" aria-label="Plans">${pricesCard()}</section></div>` : '';
    const settings = ready ? `<section class="card bw-set"><div class="bw-sh"><b>Your test</b><span class="bw-k">Change any number, every block follows</span></div>${controls()}</section>` : hello() + stepper();
    const rail = `<aside class="rail${plans ? ' split' : ''}" id="rail">${plans ? `<div class="half">${settings}</div>${plans}` : settings}</aside>`;
    const zoom = `<div class="bw-zoom" role="toolbar" aria-label="Board view"><button data-bzoom="-1" aria-label="Zoom out">${I.minus}</button><span class="bw-zl" data-zl>${Math.round(v.z * 100)}%</span><button data-bzoom="1" aria-label="Zoom in">${PLUS}</button><button class="bw-fit" data-bfit>Show all</button></div>`;
    return top() + `<div class="bw-view" id="bwv" style="${gridStyle(v)}"><div class="bw-layer" style="${layerStyle(v)}"><svg class="bw-wires" aria-hidden="true"></svg>${NODES.map((n) => node(n, p, ready)).join('')}</div></div>`
      + zoom + (ready ? `<button class="share-float bw-share" data-go="share">${I.share}<span>Share plan</span></button>` : '') + rail + float + shareModal(p);
  }
  // phones: the questions, then a card per block; a block opens in a sheet over the list
  const cards = NODES.map(([id, g, t]) => `<button class="card bw-card" data-bopen="${id}"><span class="sp-g">${g}</span><span class="bw-ct"><b>${t}</b><em data-live="sum-${id}">${SUM[id](p)}</em></span>${I.chev}</button>`).join('');
  const main = `<main class="page bw-list" id="main">${ready ? `<p class="bw-lead">Here is your plan. Tap a block to open it.</p>${cards}` : hello() + stepper()}<div class="spacer-peek mobile-only"></div></main>`;
  const open = ready && UI.bnode && NODES.find((n) => n[0] === UI.bnode);
  const keepCls = UI.overlay ? ' bw-keep' : '';
  const sheet = open ? `<div class="scrim${keepCls}" data-bclose></div><div class="sheet bw-sheet${keepCls}" id="bsheet" role="dialog" aria-label="${open[2]}"><div class="sheet-in"><span class="grab"></span>
    <div class="bw-shh"><span class="sp-g">${open[1]}</span><b>${open[2]}</b><button class="icon-btn" data-bclose aria-label="Close">${I.x}</button></div><div class="bw-sb" data-live="node-${open[0]}">${bodyOf(open[0], p)}</div></div></div>` : '';
  let over = '';
  if (UI.overlay === 'edit') over = `<div class="scrim bw-up" data-close></div><div class="sheet bw-up" id="sheet"><div class="sheet-in"><span class="grab"></span><button class="sumrow" data-close aria-label="Close"><span><small>Your test</small><em>${summary(p)}</em></span><span class="icon-btn">${I.down}</span></button>${controls()}</div></div>`;
  else if (UI.overlay === 'idea') over = `<div class="scrim bw-up" data-close></div><div class="sheet bw-up"><div class="sheet-in text"><span class="grab"></span>${ideaCard(p)}</div></div>`;
  else if (UI.overlay === 'prices') over = `<div class="scrim bw-up" data-close></div><div class="sheet bw-up"><div class="sheet-in"><span class="grab"></span>${pricesCard()}</div></div>`;
  else over = shareModal(p);
  const peek = ready ? `<div class="peek"><div><span class="grab"></span><button class="sumrow" data-overlay="edit" aria-label="Change your test"><span><small>Your test</small><em data-live="peek">${summary(p)}</em></span></button></div></div>` : '';
  return top(ready ? shareBtn : '') + main + peek + sheet + over;
}
// sharing the plan or the result: a modal over the board, a sheet on phones
function shareModal(p) {
  const result = UI.overlay === 'share-result', v = result && verdictOf(p);
  if (UI.overlay !== 'share' && !v) return '';
  const texts = v ? resultTones(p, v) : planTones(p), title = v ? 'Send the result to your team' : 'Send it to your team';
  const sub = v ? 'Pick a tone, edit if you like. Numbers come from your result.' : 'Pick a tone, edit if you like. The link opens this exact test.';
  if (wide()) return `<div class="scrim" data-close></div><div class="modal" role="dialog" aria-modal="true" aria-label="${title}"><div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start"><div class="heading"><h1>${title}</h1><p class="sub">${sub}</p></div><button class="icon-btn" data-close aria-label="Close">${I.x}</button></div>
    ${shareBody(texts, '', '').replace(/^<div class="heading">.*?<\/div>/s, '')}<button class="btn" data-copy>Copy message</button></div>`;
  return `<div class="scrim bw-up" data-close></div><div class="sheet bw-up"><div class="sheet-in"><span class="grab"></span>${shareBody(texts, title, sub)}<button class="btn" data-native-share>Share</button></div></div>`;
}

// links from inside a block that used to open another page: on the board they open or point at the block instead
const STEP_PAGES = ['area', 'traffic', 'starts', 'conv', 'trial', 'tried', 'running', 'build', 'peer'];
export function boardGo(r, arg, render) {
  const show = (id, sel) => { UI.overlay = null; if (wide()) { render(); focusNode(id, sel); } else { UI.bnode = id; render(); if (sel) requestAnimationFrame(() => document.querySelector(`#bsheet ${sel}`)?.scrollIntoView({ block: 'start' })); } };
  if (r === 'share' || r === 'share-result') { UI.overlay = r; render(); return true; }
  if (r === 'test') return show('test'), true;
  if (r === 'quarter' || r === 'qstart' || r === 'qedit') return show('quarter', r === 'qedit' ? '.chl' : ''), true;
  if (r === 'compare' || r === 'cplan' || r === 'cstart') { if (r === 'cstart') S.area = 'paywall'; return show('compare'), true; }
  if (r === 'cedit') { S.bcat = ''; S.breg = ''; return show('compare'), true; }
  if (r === 'cquarter') { S.decide = 'paid'; if (arg) S.qgoal = +arg; return show('quarter'), true; }
  if (r === 'results') { UI.readShow = false; return show('read'), true; }
  if (r === 'verdict') { UI.readShow = true; return show('read'), true; }
  if (STEP_PAGES.includes(r)) {        // your numbers: the panel on wide screens, the settings sheet on phones
    if (wide()) { render(); flash(document.getElementById('rail')); } else { UI.overlay = 'edit'; render(); }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- the board: move, zoom, drag blocks
const view = () => document.getElementById('bwv');
const layer = () => view()?.querySelector('.bw-layer');
const ZMIN = 0.25, ZMAX = 1.5;
function setView(v, save = true) {
  B.view = { x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10, z: Math.max(ZMIN, Math.min(ZMAX, Math.round(v.z * 1000) / 1000)) };
  const L = layer(), V = view(); if (!L) return;
  L.style.transform = `translate(${B.view.x}px,${B.view.y}px) scale(${B.view.z})`;
  Object.assign(V.style, { backgroundPosition: `${B.view.x}px ${B.view.y}px`, backgroundSize: `${24 * B.view.z}px ${24 * B.view.z}px` });
  const zl = document.querySelector('[data-zl]'); if (zl) zl.textContent = Math.round(B.view.z * 100) + '%';
  if (save) { B.moved = true; clearTimeout(setView.t); setView.t = setTimeout(keep, 300); }
}
function zoomAt(z2, cx, cy) {     // the point under the cursor stays where it is
  const v = B.view, z = Math.max(ZMIN, Math.min(ZMAX, z2)), k = z / v.z;
  setView({ x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, z });
}
const area = () => ({ l: 0, t: 76, r: innerWidth - (wide() ? 380 : 0), b: innerHeight - 76 });
function zoomBy(dir) { const a = area(), steps = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5], z = B.view.z;
  const z2 = dir > 0 ? steps.find((s) => s > z + 0.001) ?? ZMAX : [...steps].reverse().find((s) => s < z - 0.001) ?? ZMIN;
  zoomAt(z2, (a.l + a.r) / 2, (a.t + a.b) / 2); }
// show every block, centred in the space left of the panel
function fit() {
  const ns = [...document.querySelectorAll('.bw-node')]; if (!ns.length) return;
  const bx = { l: Math.min(...ns.map((n) => n.offsetLeft)), t: Math.min(...ns.map((n) => n.offsetTop)), r: Math.max(...ns.map((n) => n.offsetLeft + n.offsetWidth)), b: Math.max(...ns.map((n) => n.offsetTop + n.offsetHeight)) };
  const a = area(), pad = 40, z = Math.max(ZMIN, Math.min(1, (a.r - a.l - 2 * pad) / (bx.r - bx.l), (a.b - a.t - 2 * pad) / (bx.b - bx.t)));
  setView({ x: a.l + (a.r - a.l - (bx.r - bx.l) * z) / 2 - bx.l * z, y: a.t + pad - bx.t * z, z });
}
// bring a block into view, near the top left, at a readable size, and flash it (or the part a link points at)
function focusNode(id, sel) {
  const n = document.querySelector(`.bw-node[data-node="${id}"]`); if (!n) return;
  const z = Math.max(B.view.z, 0.75), t = sel && n.querySelector(sel), dy = t ? t.offsetTop + n.querySelector('.bw-nb').offsetTop - 24 : 0;
  setView({ x: 40 - n.offsetLeft * z, y: 96 - (n.offsetTop + dy) * z, z });
  flash(t || n);
}
export function boardShow(el) { const n = el?.closest('.bw-node'); if (n) focusNode(n.dataset.node, '.' + [...el.classList][0]); else if (el) el.scrollIntoView({ block: 'center' }); }
function flash(el) { if (!el) return; el.classList.remove('bw-flash'); void el.offsetWidth; el.classList.add('bw-flash'); setTimeout(() => el.classList.remove('bw-flash'), 1000); }

// the lines: from the side of one block that faces the other, port to port, drawn in board coordinates
function wires() {
  const svg = document.querySelector('.bw-wires'); if (!svg) return;
  const box = (id) => { const n = document.querySelector(`.bw-node[data-node="${id}"]`); return n && { x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, n }; };
  document.querySelectorAll('.bw-port').forEach((p) => p.classList.remove('on'));
  svg.innerHTML = LINKS.map(([a, b]) => {
    const A = box(a), Bx = box(b); if (!A || !Bx) return '';
    const right = Bx.x + Bx.w / 2 >= A.x + A.w / 2, ay = A.y + 26, by = Bx.y + 26;
    const ax = right ? A.x + A.w : A.x, bx = right ? Bx.x : Bx.x + Bx.w, c = Math.max(60, Math.abs(bx - ax) / 2) * (right ? 1 : -1);
    A.n.querySelector(`.bw-port.${right ? 'r' : 'l'}`).classList.add('on'); Bx.n.querySelector(`.bw-port.${right ? 'l' : 'r'}`).classList.add('on');
    const idle = A.n.classList.contains('wait') ? ' idle' : '';
    return `<path class="bw-w${idle}" data-from="${a}" data-to="${b}" d="M${ax} ${ay} C${ax + c} ${ay} ${bx - c} ${by} ${bx} ${by}"/>`;
  }).join('');
}
// after every render or recalculation: place the read block under the comparison, redraw the lines
let ro = null, last = {};
export function boardAfter(changed) {
  document.body.classList.toggle('bw-on', wide());
  if (!wide()) { document.documentElement.style.overflow = document.querySelector('.scrim') ? 'hidden' : ''; return; }
  document.documentElement.style.overflow = 'hidden';
  const cmp = document.querySelector('.bw-node[data-node="compare"]'), rd = document.querySelector('.bw-node[data-node="read"]');
  if (cmp && rd && !B.pos.read) { const [cx, cy] = posOf('compare'); B.auto.read = cy + cmp.offsetHeight + GAP; rd.style.top = B.auto.read + 'px'; rd.style.left = cx + 'px'; }
  wires();
  if (!ro && 'ResizeObserver' in window) ro = new ResizeObserver(() => { if (document.querySelector('.bw-node')) boardAfter(); });
  document.querySelectorAll('.bw-node').forEach((n) => { if (!n._ro) { n._ro = true; ro?.observe(n); } });
  if (changed) {        // a number moved: the lines light up and the blocks it changed flash
    document.querySelectorAll('.bw-node').forEach((n) => { const h = n.querySelector('.bw-nb')?.textContent || ''; if (last[n.dataset.node] != null && last[n.dataset.node] !== h) flash(n); last[n.dataset.node] = h; });
    document.querySelectorAll('.bw-w').forEach((w) => { w.classList.add('hot'); clearTimeout(w._t); w._t = setTimeout(() => w.classList.remove('hot'), 700); });
  } else document.querySelectorAll('.bw-node').forEach((n) => { last[n.dataset.node] = n.querySelector('.bw-nb')?.textContent || ''; });
}

// pointer: drag empty space (or with the middle button, or holding Space) to move the board; drag a block's title bar to move it
let pan = null, nd = null, space = false;
const pts = new Map();
const onBoard = (e) => !!e.target.closest?.('#bwv');
const control = (t) => t.closest('button,a,input,select,textarea,label,[contenteditable],[data-slide],[data-mixbar],[data-mix-handle],.track');
document.addEventListener('pointerdown', (e) => {
  if (!onBoard(e) || !wide()) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pan = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), z: B.view.z }; nd = null; return; }
  const hd = e.target.closest('[data-drag]');
  if (hd && !control(e.target) && e.button === 0 && !space) {
    const n = hd.closest('.bw-node'); nd = { n, id: n.dataset.node, sx: e.clientX, sy: e.clientY, x: n.offsetLeft, y: n.offsetTop };
    n.classList.add('lift'); hd.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  const empty = !e.target.closest('.bw-node');
  if (e.button === 1 || space || (empty && e.button === 0)) {
    pan = { sx: e.clientX, sy: e.clientY, x: B.view.x, y: B.view.y }; view().classList.add('panning');
    view().setPointerCapture(e.pointerId); e.preventDefault();
  }
});
document.addEventListener('pointermove', (e) => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pan?.pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomAt(pan.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pan.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
  if (pan && !pan.pinch) return setView({ x: pan.x + e.clientX - pan.sx, y: pan.y + e.clientY - pan.sy, z: B.view.z });
  if (nd) {
    const z = B.view.z, x = Math.round(nd.x + (e.clientX - nd.sx) / z), y = Math.round(nd.y + (e.clientY - nd.sy) / z);
    nd.n.style.left = x + 'px'; nd.n.style.top = y + 'px'; B.pos[nd.id] = [x, y]; wires();
  }
});
const up = (e) => { pts.delete(e.pointerId); if (pan) { view()?.classList.remove('panning'); pan = null; keep(); } if (nd) { document.querySelectorAll('.bw-node.front').forEach((n) => n.classList.remove('front')); nd.n.classList.remove('lift'); nd.n.classList.add('front'); B.front = nd.id; nd = null; keep(); } };   // the block you moved last stays on top
document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
// wheel moves the board; Ctrl or Cmd with the wheel (and a trackpad pinch) zooms at the pointer
document.addEventListener('wheel', (e) => {
  if (!onBoard(e) || !wide()) return;
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) return zoomAt(B.view.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), e.clientX, e.clientY);
  const k = e.deltaMode ? 24 : 1;
  setView({ x: B.view.x - (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k, y: B.view.y - (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k, z: B.view.z });
}, { passive: false });
// Safari's trackpad pinch
let gz = null;
document.addEventListener('gesturestart', (e) => { if (!onBoard(e)) return; e.preventDefault(); gz = { z: B.view.z }; });
document.addEventListener('gesturechange', (e) => { if (!gz) return; e.preventDefault(); zoomAt(gz.z * e.scale, e.clientX, e.clientY); });
document.addEventListener('gestureend', () => { gz = null; });
// keys: hold Space to drag, Ctrl/Cmd + and - to zoom, 0 for 100%, 1 to show everything; Escape closes an open block on phones
const typing = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
document.addEventListener('keydown', (e) => {
  if (!document.getElementById('bwv') && !document.getElementById('bsheet')) return;
  if (e.key === 'Escape' && UI.bnode && !UI.overlay) { document.querySelector('#bsheet [data-bclose]')?.click(); return; }
  if (!wide() || typing(e.target)) return;
  if (e.code === 'Space') { space = true; view()?.classList.add('grab'); e.preventDefault(); return; }
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomBy(1); }
  else if (mod && e.key === '-') { e.preventDefault(); zoomBy(-1); }
  else if (mod && e.key === '0') { e.preventDefault(); const a = area(); zoomAt(1, (a.l + a.r) / 2, (a.t + a.b) / 2); }
  else if (e.shiftKey && e.key === '!') fit();
});
document.addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; view()?.classList.remove('grab'); } });
// a new window size keeps the starting view in step until you move the board yourself
export const boardResize = () => { if (!B.moved && !pan) B.view = view0(); };
