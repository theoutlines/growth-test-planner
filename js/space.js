// The start page: the planner as one space of blocks (owner, 2026-12-11). Your numbers sit in one block; live lines
// carry them to the blocks that use them, and every block recalculates as you move a number.
// Inside the blocks it reuses the product's own controls: metaphor sliders with typical chips,
// segments with a sliding pill, the plans editor and share bar, week cards, the level bar and the quarter timeline.
// The numbers come one step at a time (owner, 2026-12-11: "сразу все вывалил", the phone was a long mess): one question
// is open, an answered one folds into a line you can tap to change, and the results come after the last answer.
import { planOf, decideOptions, shares, addDays, planTrial, PLAN_TYPES } from './math.js';
import { S, save, store, toQuery } from './state.js';
import { quarterOf, QGOALS } from './quarter.js';
import { ideasFor, plansPick, mixBlock, PLAN_DEF, sortPlans } from './screens.js';
import { CATS, REGS, LEVELS, benchOf, lvBar, f2, peerName } from './bench.js';
import { FOOTER } from './verdict.js';
import { G, SL, PEOPLE, pctOf, valOf, mtrack, seg, railSlider, hasTrial, setShare, t1, day } from './ui.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const md = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const CHEV = '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 7.5l5 5 5-5" stroke="currentColor" stroke-width="2"/></svg>';
const TICK = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 10.5l3.2 3L15 6.5" stroke="currentColor" stroke-width="2.4"/></svg>';

// ---------------------------------------------------------------- state of the space
// what this browser remembers of the space: which questions are answered and whether the numbers are your own
const SP = store.get('gtp:space') || {};
const V = { yours: !!SP.yours, on: { test: true, quarter: true, compare: true, read: true }, gear: false, pos: {}, done: new Set(), step: null, open: 'test' };
const keep = () => { save(); store.set('gtp:space', { done: [...V.done], yours: V.yours }); };

// the steps: one question each, in the order you'd look the numbers up
const KEY = () => (S.area === 'paywall' ? { people: 'views30', starts: 'trial30', paid: 'paid30' } : { people: 'users30', starts: 'otrial30', paid: 'opaid30' });
const STEPS = () => ['area', 'people', 'plans', ...(hasTrial() ? ['starts'] : []), 'paid'];
const FEEDS = { area: [], people: ['test', 'quarter'], plans: ['test', 'quarter'], starts: ['test', 'quarter'], paid: ['test', 'quarter', 'compare'] };
const ROWS = () => STEPS().filter((r) => r !== 'area');
const allDone = () => STEPS().every((s) => V.done.has(s));
// visitors from before the space had their numbers in already: every question counts as answered
(Array.isArray(SP.done) ? SP.done : store.get('gtp:last') ? STEPS() : []).forEach((s) => V.done.add(s));
if (!SP.done && store.get('gtp:last')) V.yours = true;
V.step = STEPS().find((s) => !V.done.has(s)) || null;
const rowOf = (k) => (k === 'trial' ? 'plans' : Object.entries(KEY()).find(([, v]) => v === k)?.[0]);
const port = (r) => (r === 'area' ? '' : `<i class="sp-port out" data-port="${r}"></i>`);
const sumPlans = () => S.plans.map((x) => `$${x.p} ${PLAN_TYPES[x.t][2]}`).join(' · ');

const ASK = {
  area: { q: () => 'What are you testing?', short: () => 'Testing', val: () => (S.area === 'paywall' ? 'Paywall' : 'Onboarding'),
    body: () => seg('', 'area', [['paywall', 'Paywall'], ['onboarding', 'Onboarding']]).replace('<span></span>', '') },
  people: { q: () => (S.area === 'paywall' ? 'How many people see your paywall in 30 days?' : 'How many new users do you get in 30 days?'),
    hint: () => 'Not sure? Keep the typical app for now, you can change it any time.', short: () => (S.area === 'paywall' ? 'Saw the paywall' : 'New users'),
    val: () => SL[KEY().people].fmt(S[KEY().people]), body: () => num30('people') },
  plans: { q: () => (S.area === 'paywall' ? 'Which plans does it show?' : 'Do you offer a free trial?'),
    hint: () => (S.area === 'paywall' ? 'Tick the plans, set their prices and how sales split between them.' : ''),
    short: () => (S.area === 'paywall' ? 'Plans' : 'Free trial'),
    val: () => (S.area === 'paywall' ? sumPlans() + (hasTrial() ? `, ${planTrial(S.plans[0]) || planTrial(S.plans[S.plans.length - 1])}-day trial` : '') : S.trial ? `${S.trial} days` : 'None'),
    body: () => (S.area === 'paywall' ? plansPick() + (S.plans.length > 1 ? mixBlock('Share of sales') : '') : seg('', 'trial', [[0, 'None'], [3, '3 days'], [7, '7 days'], [14, '14+']]).replace('<span></span>', '')) },
  starts: { q: () => 'How many start a free trial?', hint: () => 'Last 30 days, from your store or subscription dashboard.', short: () => 'Started a trial',
    val: () => SL[KEY().starts].fmt(S[KEY().starts]), body: () => num30('starts') },
  paid: { q: () => 'And how many pay?', hint: () => 'Count the trials that converted too.', short: () => 'Paid', val: () => SL[KEY().paid].fmt(S[KEY().paid]), body: () => num30('paid') },
};
// the typed value and the product's metaphor slider (people, clocks, coins) with typical chips
function num30(r) { const k = KEY()[r], v = SL[k].fmt(S[k]);
  return `<div class="rs"><div class="top2"><span class="lab">${ASK[r].short()}, 30 days</span><label class="valbox"><span class="sr">${ASK[r].q()}</span><input class="val" data-type="${k}" data-small inputmode="decimal" value="${v}" size="${Math.max(2, v.length)}"></label></div><div data-mt="${k}">${mtrack(k)}</div></div>`; }

// one step: open, it asks and shows what the answer does; answered, it is a line you can tap
function stepEl(s, i, list) {
  const a = ASK[s];
  if (s !== V.step) {
    if (!V.done.has(s)) return '';
    return `<button class="sp-done" data-row="${s}" data-step="${s}"><span class="sp-ck">${TICK}</span><span class="sp-dl">${a.short()}</span><b class="sp-dv">${a.val()}</b><span class="sp-ed">Change</span>${port(s)}</button>`;
  }
  const last = STEPS().every((x) => x === s || V.done.has(x)), hint = a.hint?.(), p = planOf(S);
  const preview = s === 'area' ? '' : `<p class="sp-pv"><span>Your next test catches</span> ${num('pv', t1(p.thr), `+${t1(p.thr)}%`, 'sp-acc')} <span>or more</span></p>`;
  return `<div class="sp-step" data-row="${s}">${port(s)}
    <p class="sp-q">${a.q()}</p>${hint ? `<p class="sp-hint">${hint}</p>` : ''}
    <div class="sp-sb">${a.body()}</div>${preview}
    <div class="sp-sf"><span class="sp-n">${i + 1} of ${list.length}</span>${i === 0 && !V.done.size ? '<button class="sp-skip" data-typical>Use a typical app</button>' : ''}<button class="sp-next" data-next>${V.done.has(s) ? 'Done' : last ? 'Show my plan' : 'Next'}</button></div></div>`;
}

const head = (id, glyph, title, extra = '') => `<header class="sp-nh" data-drag="${id}"${tallNow() && (id !== 'in' || allDone()) ? ` data-acc="${id}"` : ''}><span class="sp-g">${glyph}</span><b>${title}</b>${extra}${id === 'read' || id === 'in' ? '' : `<i class="sp-port in" data-in="${id}"></i>`}</header>`;
function inputNode() {
  const list = STEPS(), n = list.filter((s) => V.done.has(s)).length;
  const tag = allDone() ? `<span class="sp-tag ${V.yours ? 'y' : ''}">${V.yours ? 'Your numbers' : 'Typical app'}</span>` : `<span class="sp-prog" aria-label="${n} of ${list.length} answered">${list.map((s) => `<i class="${V.done.has(s) ? 'on' : s === V.step ? 'now' : ''}"></i>`).join('')}</span>`;
  // on phones, once everything is answered, your numbers fold to one line too, so the plan is what you see first
  const folded = tallNow() && allDone() && V.open !== 'in' && !V.step, chev = tallNow() && allDone() ? `<span class="sp-chev${folded ? '' : ' up'}">${CHEV}</span>` : '';
  return `<section class="sp-node sp-in${folded ? ' fold' : ''}" data-node="in">${head('in', S.area === 'paywall' ? G.paywall : G.onboarding, S.area === 'paywall' ? 'Your paywall' : 'Your onboarding', tag + chev)}
    <div class="sp-nb sp-steps">${folded ? `<p class="sp-sum" data-acc="in">${SUM.in()}</p>` : list.map(stepEl).join('')}</div></section>`;
}

// ---------------------------------------------------------------- what each block shows
// each block's full page, with the same numbers in the link
const more = (r, t) => `<a class="sp-more" href="#/${r}?${toQuery()}">${t}</a>`;
const num = (nk, v, txt, cls = '') => `<span class="${cls}" data-nk="${nk}" data-num="${v}">${txt}</span>`;
function testBody() {
  const p = planOf(S), ideas = ideasFor(p).filter((r) => r.same && !r.lost), big = ideas.filter((r) => r.lo >= p.thr);
  const phases = [[p.collect, '#FFFFFF', `${p.collect} days of traffic`], [p.wait, 'rgba(255,255,255,.6)', `${p.wait} days for the last trials`], [p.watch, 'rgba(255,255,255,.28)', `${p.watch} days to watch refunds`]].filter((x) => x[0]);
  const top = big[0], range = top && (top.lo === top.hi ? `+${top.lo}%` : `+${top.lo}% to +${top.hi}%`);
  return `<p class="sp-k">Your next test catches</p>
  <div class="sp-big">${num('thr', t1(p.thr), `+${t1(p.thr)}%`, 'sp-acc')} or more</div>
  <div class="weeks" role="radiogroup" aria-label="How long the test runs">${p.options.map((o) => `<button role="radio" aria-checked="${o.weeks === S.weeks}" data-set="weeks" data-val="${o.weeks}"><b>${o.weeks} wk</b>${num('w' + o.weeks, t1(o.thr), `+${t1(o.thr)}%`)}</button>`).join('')}</div>
  <div class="sp-ph"><div class="phases">${phases.map(([d, c]) => `<span style="flex:${d} 0 0;background:${c}"></span>`).join('')}</div><div class="legend">${phases.map(([, c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div></div>
  <div class="sp-line"><span>Decide on</span><b>${day(p.decideDate)}</b></div>
  <div class="sp-idea"><span class="sp-k">${big.length} of ${ideas.length} published changes are this big</span><b>${top ? `${top.t} <em>${range}</em>` : 'Run longer or test a bolder change'}</b></div>${more('test', 'Dates, all ideas and a message for your team')}`;
}
// the product's quarter timeline, cut to the first tests: building B hatched, traffic white, waiting grey, your date orange
function quarterBody() {
  const q = quarterOf(), rows = q.rows.slice(0, 4);
  const goals = QGOALS.map((g) => { const x = g === q.goal ? q : quarterOf(g);
    return `<button role="radio" aria-checked="${g === q.goal}" data-set="qgoal" data-val="${g}"><b>+${g}%</b><span>${x.reach ? plural(x.wins, 'win') : 'out of reach'}</span></button>`; }).join('');
  if (!q.rows.length) return `<p class="sp-k">Goal by ${md(q.by)}</p><div class="weeks q3" role="radiogroup" aria-label="Goal">${goals}</div><p class="sp-k">No test fits before ${md(q.by)} with this traffic.</p>`;
  const t0 = +q.from, tEnd = Math.max(+q.by, +rows[rows.length - 1].end) + 7 * 864e5, x = (d) => ((+d - t0) / (tEnd - t0)) * 100;
  const months = []; for (let d = new Date(q.from.getFullYear(), q.from.getMonth() + 1, 1); +d < tEnd; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const bar = (r) => { const run = addDays(r.start, r.w * 7), b = r.b0 && +r.start > +r.b0 ? `<i class="b" style="left:${x(r.b0)}%;width:${x(r.start) - x(r.b0)}%"></i>` : '';
    return `<span class="qbar">${b}<i style="left:${x(r.start)}%;width:${x(run) - x(r.start)}%"></i>${+r.end > +run ? `<i class="w" style="left:${x(run)}%;width:${x(r.end) - x(run)}%"></i>` : ''}<b class="qd" style="left:${x(q.by)}%"></b></span>`; };
  return `<p class="sp-k">Before ${md(q.by)}</p>
  <div class="sp-big">${num('fit', q.rows.length, q.rows.length)} ${q.rows.length === 1 ? 'test fits' : 'tests fit'}</div>
  <span class="sp-k">Goal</span><div class="weeks q3" role="radiogroup" aria-label="Goal">${goals}</div>
  <div class="qtl sp-qtl"><div class="qaxis">${months.map((d) => `<span style="left:${x(d)}%">${d.toLocaleDateString('en-US', { month: 'short' })}</span>`).join('')}<b class="qd" style="left:${x(q.by)}%"></b></div>
  <div class="qrows">${rows.map((r, i) => `<div class="qrow"><span class="qt"><b>${i + 1}. ${r.t}</b><span>${r.w} weeks to run · decide ${md(r.end)}</span></span><span class="qsum${i < q.wins ? ' on' : ''}">+${r.lo}%</span>${bar(r)}</div>`).join('')}</div></div>
  ${q.rows.length > rows.length ? `<p class="sp-k">And ${plural(q.rows.length - rows.length, 'more test')}</p>` : ''}${more('quarter', 'The whole quarter, with what you tried')}`;
}
// the comparison, one question at a time too: kind of app, then region, then the product's level bar
function compareBody() {
  if (S.area !== 'paywall') return '<p class="sp-k">For paywalls for now.</p>';
  const picks = (key, list) => `<div class="pgrid">${list.map(([id, t]) => `<button class="qpick${S[key] === id ? ' on' : ''}" data-set="${key}" data-val="${id}" aria-pressed="${S[key] === id}"><b>${t}</b></button>`).join('')}</div>`;
  if (!S.bcat) return `<div class="pq"><span class="qlab">What kind of app is it?</span>${picks('bcat', CATS)}</div>`;
  if (!S.breg) return `<div class="pq"><span class="qlab">Where are most of your users?</span>${picks('breg', REGS)}</div>`;
  const b = benchOf();
  return `<div class="lvtop"><span class="sp-k">${peerName()}, paid out of viewers</span><button class="lnk sm" data-set="bcat" data-val="">Change</button></div>
  <div class="sp-big"><span class="sp-acc">Level ${b.lv + 1}</span> of 5</div>${lvBar(b)}
  <p class="bxn">${LEVELS[b.lv]}. ${b.next ? `Next level at ${f2(b.next)}%, about +${b.up}% paid conversion.` : 'The top level.'}</p>${more('compare', 'Step by step, and where you fall behind')}`;
}
const readBody = () => `<p class="sp-k">Ran a test already? Put in what each version got, and see whether B won.</p><a class="sp-btn" href="#/results">Read a test</a>`;
// a folded block on the phone: its one answer, so you know which one to open
const SUM = {
  test: () => { const p = planOf(S); return `<b class="sp-acc">+${t1(p.thr)}%</b> or more in ${S.weeks} weeks`; },
  quarter: () => { const q = quarterOf(); return q.rows.length ? `<b>${plural(q.rows.length, 'test')}</b> fit before ${md(q.by)}` : 'No test fits this quarter'; },
  compare: () => (S.area !== 'paywall' ? 'For paywalls for now' : S.bcat && S.breg ? `<b>Level ${benchOf().lv + 1}</b> of 5 among ${peerName()}` : 'Two taps to see where you stand'),
  read: () => 'Put in what each version got',
  in: () => `<b>${SL[KEY().people].fmt(S[KEY().people])}</b> ${S.area === 'paywall' ? 'saw it' : 'new users'} · ${S.area === 'paywall' ? plural(S.plans.length, 'plan') : S.trial ? `${S.trial}-day trial` : 'no trial'} · <b>${SL[KEY().paid].fmt(S[KEY().paid])}</b> paid`,
};

const OUT = [
  ['test', G.plan, 'Plan a test', testBody], ['quarter', G.quarter, 'Plan a quarter', quarterBody],
  ['compare', G.compare, 'Apps like yours', compareBody], ['read', G.read, 'Read a finished test', readBody],
];
// a result block: on wide screens it waits, dim, until your numbers are in; on phones it folds to one line
function outNode([id, g, t, body]) {
  const ready = allDone(), folded = tallNow() && (V.open !== id || !!V.step); // while you change a number, the blocks fold to their one line, which still moves
  const extra = tallNow() ? `<span class="sp-chev${folded ? '' : ' up'}">${CHEV}</span>` : `<button class="sp-sw ${V.on[id] ? 'on' : ''}" data-tog="${id}" aria-label="Show ${t}"><i></i></button>`;
  const left = STEPS().filter((s) => !V.done.has(s)).length;
  const waiting = !ready && id !== 'read';
  const inner = waiting ? `<p class="sp-wait">Fills in when your numbers are in. ${plural(left, 'question')} left.</p>` : folded ? `<p class="sp-sum" data-acc="${id}">${SUM[id]()}</p>` : V.on[id] ? body() : '';
  return `<section class="sp-node${V.on[id] ? '' : ' off'}${id === 'read' ? ' sp-loose' : ''}${waiting ? ' wait' : ''}${folded ? ' fold' : ''}" data-node="${id}">${head(id, g, t, extra)}<div class="sp-nb" data-body="${id}">${inner}</div></section>`;
}

// ---------------------------------------------------------------- the space
const root = document.getElementById('sp');
const wideNow = () => innerWidth >= 1100, tallNow = () => !wideNow();
function hello() {
  if (allDone()) return wideNow() ? 'Here is your plan. Change any number on the left, and every block follows.' : 'Here is your plan. Tap a block to open it, or a number to change it.';
  if (V.done.size) return wideNow() ? 'A few questions about your numbers, and the blocks on the right fill in.' : 'A few questions about your numbers, and the plan fills in.';
  return wideNow() ? 'Hi. Let\'s plan your next test. Answer a few questions about your numbers, and the blocks on the right fill in.' : 'Hi. Let\'s plan your next test. A few questions, one at a time.';
}
function render() {
  const showOut = wideNow() || allDone();
  root.innerHTML = `<div class="sp-top"><span class="brand"><i></i>Growth Test Planner</span></div>
  <div class="sp-board ${wideNow() ? 'wide' : 'tall'}${allDone() ? ' ready' : ''}">
    <svg class="sp-wires" aria-hidden="true"></svg>
    <section class="sp-hi" data-node="hi"><span class="sp-av"></span><p>${hello()}</p></section>
    ${inputNode()}${showOut ? OUT.map(outNode).join('') : ''}
  </div>
  <footer class="foot sp-foot"><span>Free. What you type stays on this page.</span>${FOOTER}</footer>
  ${allDone() ? dock() : ''}`;
  layout(); wires(); pills(true);
  keep();
}
function dock() {
  const it = (id, g, l) => `<button class="${V.on[id] ? 'on' : ''}" data-tog="${id}" aria-label="${l}">${g}</button>`;
  return `<nav class="sp-dock">${OUT.map(([id, g, t]) => it(id, g, t)).join('')}<span class="sp-sep"></span><button class="${V.gear ? 'on' : ''}" data-gear aria-label="Test settings"><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 6h9M15 6h2M3 14h2M8 14h9" stroke="currentColor" stroke-width="2"/><circle cx="13.5" cy="6" r="2" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="14" r="2" stroke="currentColor" stroke-width="2"/></svg></button>
  ${V.gear ? `<div class="sp-pop"><b>Test settings</b>${seg('Decide on', 'decide', decideOptions(S.area).map((v) => [v, { money: 'Revenue', paid: 'Conversion', trials: 'Trials' }[v] || v]))}${railSlider('Traffic in test', 'traffic', true)}${seg('Versions', 'versions', [[2, 'A/B'], [3, 'A/B/C']])}</div>` : ''}</nav>`;
}
// the product's sliding pill under the picked segment (transitions.dev 16), placed without a slide on first paint
function pills(first) {
  root.querySelectorAll('.pill').forEach((pill) => {
    const on = pill.parentElement.querySelector('[aria-pressed="true"]');
    if (!on) { pill.style.opacity = '0'; return; }
    if (first) pill.style.transition = 'none';
    Object.assign(pill.style, { opacity: '1', transform: `translate(${on.offsetLeft}px, ${on.offsetTop}px)`, width: on.offsetWidth + 'px', height: on.offsetHeight + 'px' });
    if (first) { void pill.offsetWidth; pill.style.removeProperty('transition'); }
  });
  layoutMix();
}
// the share bar's plan names: ends pinned to the edges, the middle ones centred and pushed apart (product, layoutMix)
function layoutMix() {
  root.querySelectorAll('[data-mixbar]').forEach((bar) => {
    const names = [...(bar.previousElementSibling?.children || [])], segs = [...bar.querySelectorAll('.mseg')], W = bar.clientWidth; if (!names.length || !W) return;
    const bl = bar.getBoundingClientRect().left, wd = names.map((n) => n.offsetWidth), last = segs.length - 1;
    const left = segs.map((sg, i) => { const r = sg.getBoundingClientRect(); return i === 0 ? 0 : i === last ? W - wd[i] : r.left - bl + r.width / 2 - wd[i] / 2; });
    for (let i = 0; i < left.length; i++) left[i] = Math.max(i ? left[i - 1] + wd[i - 1] + 8 : 0, left[i]);
    for (let i = left.length - 1; i >= 0; i--) left[i] = Math.min(i < left.length - 1 ? left[i + 1] - wd[i] - 8 : W - wd[i], left[i]);
    names.forEach((n, i) => { n.style.left = Math.max(0, left[i]) + 'px'; });
  });
}

// positions: a column on phones, a map of blocks on wide screens
function layout() {
  const board = root.querySelector('.sp-board'), wide = wideNow();
  const nodes = [...board.querySelectorAll('[data-node]')];
  if (!wide) { board.style.height = ''; nodes.forEach((n) => (n.style.left = n.style.top = '')); return; }
  const H = (id) => board.querySelector(`[data-node="${id}"]`).offsetHeight;
  const W = board.clientWidth, x0 = Math.max(40, (W - 1340) / 2), gap = 28;
  const P = { hi: [x0, 24], in: [x0, 24 + H('hi') + 24] };
  P.read = [x0, P.in[1] + H('in') + 40];
  P.test = [x0 + 480, 24]; P.compare = [x0 + 480, 24 + H('test') + gap];
  P.quarter = [x0 + 940, 24];
  Object.assign(P, V.pos);
  nodes.forEach((n) => { const [x, y] = P[n.dataset.node]; n.style.left = x + 'px'; n.style.top = y + 'px'; });
  board.style.height = Math.max(...nodes.map((n) => n.offsetTop + n.offsetHeight)) + 140 + 'px';
}

// ---------------------------------------------------------------- the lines
// wide: a line from each answered number, and from the open question, to every block it feeds
const LINKS = () => {
  const L = [];
  for (const r of ROWS()) if (V.done.has(r) || r === V.step) for (const to of FEEDS[r]) if (V.on[to] && !(to === 'quarter' && V.on.test)) L.push([r, to]);
  if (V.on.quarter && V.on.test) L.push(['@test', 'quarter']);
  return L;
};
function pt(el, side) {
  const b = root.querySelector('.sp-board').getBoundingClientRect(), r = el.getBoundingClientRect();
  return side === 'r' ? [r.right - b.left, r.top - b.top + r.height / 2] : [r.left - b.left, r.top - b.top + r.height / 2];
}
function wires() {
  const svg = root.querySelector('.sp-wires'), board = root.querySelector('.sp-board');
  svg.setAttribute('width', board.clientWidth); svg.setAttribute('height', board.scrollHeight);
  if (!wideNow()) { // phones: one spine down the left edge, a branch into each block it feeds, once there are blocks
    const ins = board.querySelector('[data-node="in"]'), on = OUT.filter(([id]) => V.on[id] && id !== 'read' && board.querySelector(`[data-node="${id}"]`));
    if (!on.length) { svg.innerHTML = ''; return; }
    const x = 10, y0 = ins.offsetTop + 26;
    svg.innerHTML = on.map(([id]) => { const o = board.querySelector(`[data-node="${id}"]`); return `<path class="sp-w" data-to="${id}" d="M${x} ${y0} V${o.offsetTop + 26} H${o.offsetLeft + 2}"/>`; }).join('') + `<circle cx="${x}" cy="${y0}" r="4" class="sp-dot"/>`;
    return;
  }
  svg.innerHTML = LINKS().map(([from, to]) => {
    const pa = from === '@test' ? board.querySelector('[data-node="test"] .sp-nh') : board.querySelector(`[data-port="${from}"]`); if (!pa) return '';
    const a = pt(pa, 'r'), b = pt(board.querySelector(`[data-in="${to}"]`), 'l'), c = Math.max(60, (b[0] - a[0]) / 2);
    return `<path class="sp-w${allDone() ? '' : ' idle'}" data-from="${from}" data-to="${to}" d="M${a[0]} ${a[1]} C${a[0] + c} ${a[1]} ${b[0] - c} ${b[1]} ${b[0]} ${b[1]}"/>`;
  }).join('');
}
const feedsLine = (p, r) => (wideNow() ? p.dataset.from === r || (p.dataset.from === '@test' && FEEDS[r].includes('quarter')) : FEEDS[r].includes(p.dataset.to));
// a pulse runs along each line the moved number feeds, then the block it reaches flashes
function pulse(r, delay = 0) {
  if (!FEEDS[r]) return;
  const svg = root.querySelector('.sp-wires');
  [...svg.querySelectorAll('.sp-w')].filter((p) => feedsLine(p, r)).forEach((p) => {
    p.classList.add('hot'); clearTimeout(p._t); p._t = setTimeout(() => p.classList.remove('hot'), 700 + delay);
    if (RM) return;
    if (p._busy) return; p._busy = true;
    const len = p.getTotalLength(), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', 4); dot.setAttribute('class', 'sp-pk'); dot.setAttribute('cx', -20); svg.appendChild(dot);
    const t0 = performance.now() + delay, step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 520)), q = p.getPointAtLength((1 - (1 - k) ** 3) * len); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y);
      if (k < 1) requestAnimationFrame(step); else { dot.remove(); p._busy = false; flash(p.dataset.to); } };
    requestAnimationFrame(step);
  });
  if (RM) FEEDS[r].forEach(flash);
}
function flash(id) { const n = root.querySelector(`[data-node="${id}"]`); if (!n) return; n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); }
// which blocks a number feeds: its lines light up, the blocks it doesn't touch step back
function show(r) {
  root.querySelectorAll('.sp-w').forEach((p) => p.classList.toggle('lit', !!r && feedsLine(p, r)));
  root.querySelectorAll('.sp-node[data-node]').forEach((n) => { const id = n.dataset.node; n.classList.toggle('dim', !!r && !['in', 'hi'].includes(id) && !(FEEDS[r] || []).includes(id)); });
  root.querySelectorAll('[data-row]').forEach((x) => x.classList.toggle('lit', x.dataset.row === r));
}

// ---------------------------------------------------------------- recalculation without a re-render
// numbers roll from the old value to the new one, so you see what changed and by how much
function roll(el, a, b) {
  if (RM || a === b || isNaN(a) || isNaN(b)) return;
  const dec = (el.dataset.num.split('.')[1] || '').length, txt = el.textContent, pre = txt.startsWith('+') ? '+' : '', suf = txt.endsWith('%') ? '%' : '', t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 380), e = 1 - (1 - k) ** 3; el.textContent = pre + (a + (b - a) * e).toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); };
  el.textContent = pre + a.toFixed(dec) + suf; requestAnimationFrame(step);
}
function refresh(r) {
  const old = {}; root.querySelectorAll('[data-num]').forEach((el) => (old[el.dataset.nk] = +el.dataset.num));
  if (allDone()) OUT.forEach(([id, , , body]) => { const el = root.querySelector(`[data-body="${id}"]`); if (el && V.on[id] && id !== 'read') el.innerHTML = tallNow() && (V.open !== id || V.step) ? `<p class="sp-sum" data-acc="${id}">${SUM[id]()}</p>` : body(); });
  const pv = root.querySelector('.sp-pv [data-nk="pv"]'); if (pv) { const t = t1(planOf(S).thr); pv.dataset.num = t; pv.textContent = `+${t}%`; }
  root.querySelectorAll('[data-num]').forEach((el) => { if (el.dataset.nk in old) roll(el, old[el.dataset.nk], +el.dataset.num); });
  layout(); wires(); pills(); if (r && allDone()) { pulse(r); show(r); }
}
// keep every control showing a number in step with it (the product's syncTrack, for this page)
function sync(k, typing) {
  if (PEOPLE[k]) PEOPLE[k][1].forEach((d) => { const box = root.querySelector(`[data-mt="${d}"]`); if (box) box.innerHTML = mtrack(d); sync(d); });
  root.querySelectorAll(`[data-slide="${k}"]`).forEach((tr) => { tr.style.setProperty('--p', pctOf(k, S[k])); tr.setAttribute('aria-valuetext', SL[k].fmt(S[k])); });
  root.querySelectorAll(`[data-mchips="${k}"] .mchip`).forEach((ch) => ch.classList.toggle('on', Math.abs(pctOf(k, +ch.dataset.val) - pctOf(k, S[k])) < .5));
  root.querySelectorAll(`[data-type="${k}"]`).forEach((inp) => { if (inp !== typing) inp.value = SL[k].fmt(S[k]); inp.size = Math.max(2, inp.value.length); });
}
const changed = (k) => { V.yours = true; keep(); refresh(rowOf(k) || (['decide', 'traffic', 'versions'].includes(k) ? 'people' : null)); };

// answering: the step folds into its line, the next one opens, and after the last the blocks light up one by one
function next() {
  const was = V.step, first = !allDone();
  if (was) V.done.add(was);
  V.step = STEPS().find((s) => !V.done.has(s)) || null;
  if (!V.step && first) V.open = 'test';
  render();
  root.querySelector('.sp-step')?.classList.add('new'); if (was) root.querySelector(`.sp-done[data-step="${was}"]`)?.classList.add('new');
  if (!V.step && first) ROWS().forEach((r, i) => pulse(r, i * 140));
  else if (was && allDone()) pulse(was);
  const el = root.querySelector('.sp-step') || (first && !V.step ? root.querySelector('[data-node="test"]') : null);
  if (el && tallNow() && !RM) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------------------------------------------------------------- input: tracks, the share bar, blocks
let drag = null, mixDrag = null;
root.addEventListener('pointerover', (e) => { if (drag || mixDrag || !allDone()) return; const r = e.target.closest('[data-row]'); show(r ? r.dataset.row : null); });
const haptic = () => { if (!RM && navigator.vibrate) try { navigator.vibrate(8); } catch { /* no vibration here */ } };
function mixSet(i, edge) {        // the product's share bar: a divider moves sales between the two plans beside it
  const w = shares(S.plans).map((x) => x * 100), c0 = w.slice(0, i).reduce((t, x) => t + x, 0), pair = w[i] + w[i + 1];
  const a = Math.round(Math.max(0, Math.min(pair, edge - c0))); w[i] = a; w[i + 1] = Math.round(pair) - a;
  S.plans.forEach((x, j) => { x.s = Math.round(w[j]); });
  const bar = root.querySelector('[data-mixbar]'), t = S.plans.reduce((q, x) => q + x.s, 0) || 1;
  bar.querySelectorAll('.mseg').forEach((sg, j) => { sg.style.flex = `${Math.max(0.001, S.plans[j].s / t)} 0 0`; });
  bar.previousElementSibling.querySelectorAll('b').forEach((n, j) => { n.textContent = Math.round((S.plans[j].s / t) * 100) + '%'; });
  layoutMix(); changed('trial');
}
root.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-mix-handle]');
  if (h) { mixDrag = { i: +h.dataset.mixHandle, bar: h.closest('[data-mixbar]') }; h.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  const tr = e.target.closest('[data-slide]');
  if (tr) { drag = { tr, k: tr.dataset.slide }; haptic(); tr.classList.add('dragging'); tr.setPointerCapture(e.pointerId); move(e); e.preventDefault(); return; }
  const hd = e.target.closest('[data-drag]');
  if (hd && wideNow() && !e.target.closest('button')) { const n = hd.closest('[data-node]'); drag = { node: n, dx: e.clientX - n.offsetLeft, dy: e.clientY - n.offsetTop }; hd.setPointerCapture(e.pointerId); n.classList.add('lift'); }
});
root.addEventListener('pointermove', (e) => { if (mixDrag) { const b = mixDrag.bar.getBoundingClientRect(); return mixSet(mixDrag.i, ((e.clientX - b.left) / b.width) * 100); } if (drag) (drag.k ? move(e) : moveNode(e)); });
root.addEventListener('pointerup', () => { mixDrag = null; if (drag) { drag.tr?.classList.remove('dragging'); drag.node?.classList.remove('lift'); } drag = null; });
function move(e) {
  const tr = root.querySelector(`[data-slide="${drag.k}"]`) || drag.tr, b = tr.getBoundingClientRect(), p = Math.max(0, Math.min(100, ((e.clientX - b.left) / b.width) * 100));
  if (tr.dataset.n) { const u = Math.min(+tr.dataset.n - 1, Math.floor((p / 100) * +tr.dataset.n)); if (drag.u != null && u !== drag.u) haptic(); drag.u = u; }
  S[drag.k] = valOf(drag.k, p); sync(drag.k); changed(drag.k);
}
function moveNode(e) {
  const n = drag.node, x = e.clientX - drag.dx, y = e.clientY - drag.dy;
  n.style.left = x + 'px'; n.style.top = y + 'px'; V.pos[n.dataset.node] = [x, y]; wires();
}
root.addEventListener('click', (e) => {
  const acc = e.target.closest('[data-acc]');
  if (acc && allDone() && !e.target.closest('button:not([data-acc])')) { const id = acc.dataset.acc; V.open = V.open === id ? null : id; render(); const n = root.querySelector(`[data-node="${id}"]`); if (n && !RM) n.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  const b = e.target.closest('button'); if (!b) return;
  const ds = b.dataset;
  if ('next' in ds) return next();
  if ('typical' in ds) { const l = STEPS(); l.slice(0, -1).forEach((s) => V.done.add(s)); V.step = l[l.length - 1]; return next(); }
  if (ds.step) { V.step = V.step === ds.step ? null : ds.step; render(); return; }
  if (ds.tog) { V.on[ds.tog] = !V.on[ds.tog]; return render(); }
  if ('gear' in ds) { V.gear = !V.gear; return render(); }
  if (ds.planToggle) {            // the product's plan ticks: a new plan takes an even share and starts without a trial
    const t = ds.planToggle, i = S.plans.findIndex((x) => x.t === t);
    if (i >= 0) { if (S.plans.length === 1) return; S.plans.splice(i, 1); setShare(0, S.plans.length === 1 ? 100 : S.sh0); }
    else { S.plans.push({ t, p: PLAN_DEF[t], s: 0, tr: 0 }); setShare(S.plans.length - 1, Math.round(100 / S.plans.length)); sortPlans(); }
    V.yours = true; render(); return allDone() && pulse('plans');
  }
  if (ds.set) {
    const k = ds.set, v = /^\d+(\.\d+)?$/.test(ds.val) ? +ds.val : ds.val;
    S[k] = v;
    if (k === 'area') { S.decide = v === 'paywall' ? 'money' : 'trials'; return render(); }
    if (k === 'bcat' && !v) S.breg = '';
    if (k === 'trial') V.yours = true;
    if (['trial', 'decide', 'versions', 'bcat', 'breg'].includes(k)) { render(); return allDone() && pulse(k === 'trial' ? 'plans' : k[0] === 'b' ? 'paid' : 'people'); }
    if (SL[k]) { sync(k); return changed(k); }
    return refresh(null);
  }
});
// typing a number or a price recalculates as you type; the field you type in is never rewritten
root.addEventListener('input', (e) => {
  const t = e.target, v = parseFloat(String(t.value).replace(',', '.'));
  if (t.dataset.type) { if (!(v >= 0)) return; S[t.dataset.type] = v; sync(t.dataset.type, t); return changed(t.dataset.type); }
  if (t.dataset.planPrice && v > 0) { S.plans[+t.dataset.planPrice].p = v; return changed('trial'); }
});
root.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.planTrial) { S.plans[+t.dataset.planTrial].tr = +t.value; V.yours = true; render(); if (allDone()) pulse('plans'); }
});
root.addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT' && e.target.inputMode) e.target.select(); });
let lastW = innerWidth;
addEventListener('resize', () => { if (root.hidden || innerWidth === lastW || document.activeElement?.tagName === 'INPUT') return; lastW = innerWidth; render(); });
// the app shows the space on the start page and hides it on every other page
let fonts = false;
export function showSpace(on) {
  root.hidden = !on; document.body.classList.toggle('sp-body', on);
  if (!on) return;
  V.step = V.step && !V.done.has(V.step) ? V.step : STEPS().find((s) => !V.done.has(s)) || null;   // a full page may have changed the answers
  render(); if (!fonts) { fonts = true; document.fonts?.ready.then(() => !root.hidden && render()); }
}
