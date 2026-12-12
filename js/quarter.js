// Plan a quarter: a goal with a date → the tests from the ideas library that fit before it,
// each sized to see its idea's lowest published result with the user's own 30-day numbers.
// Two short questions first (owner, 2026-12-10): which ideas the team already tried (won or lost, both leave the plan) and which one runs now.
// Lifts are what other apps published, never a forecast: the page adds them up only "if each wins at its low end".
import { addDays, nextMonday, planOf } from './math.js';
import { S, UI, wide } from './state.js';
import { I, STEPS, day, heading, nav, sec, seg, summary, top } from './ui.js';
import { controls, ideaCard, ideasFor, iso } from './screens.js';
import { LEVELS, benchOf, levelCard } from './bench.js';

const MAX_WEEKS = 8;
export const QGOALS = [10, 20, 30];
const BUILD = [[1, 'About a week', 'Copy, order, which plan is selected.'], [2, 'Two weeks', 'A new screen from parts you already have.'], [4, 'A month', 'New visuals, motion or a new flow.']];
const md = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const qEnd = (d) => new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3 + 3, 0);          // the last day of d's quarter
export const byOptions = () => { const a = qEnd(addDays(new Date(), 56)); return [a, qEnd(addDays(a, 1))]; };   // a quarter with at least 8 weeks left, and the one after
export const byDate = () => (/^\d{4}-\d{2}-\d{2}$/.test(S.qby) ? new Date(S.qby + 'T00:00:00') : byOptions()[0]);
const monday = (d) => nextMonday(addDays(d, -1));                                                // d itself when it is a Monday
const lift = (rows) => (rows.reduce((t, r) => t * (1 + r.lo / 100), 1) - 1) * 100;              // wins stack by multiplying, at best
const tried = () => (S.qtried ? S.qtried.split(',') : []);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// one test at a time on the same screen: the next starts the Monday after the last one's decision day.
// The team builds the next B while the current test runs, so build time only delays a test when it's longer than the run before it.
function schedule(list, p0, from) {
  let prevStart = null, prevEnd = null;
  return list.map((it) => {
    const extra = it.w * 7 + p0.wait + p0.watch;
    if (it.running) { const end = addDays(from, extra); prevStart = from; prevEnd = end; return { ...it, b0: null, start: from, end }; }   // running now: its traffic counts from the start date, to be safe
    const b0 = prevStart || from, ready = monday(addDays(b0, S.qbuild * 7)), after = prevEnd ? monday(prevEnd) : from;
    const start = +ready > +after ? ready : after, end = addDays(start, extra);
    prevStart = start; prevEnd = end;
    return { ...it, b0, start, end };
  });
}
// the ideas the plan can use: same metric as the decision, not lost in published tests, a lift above zero
const poolOf = (p0) => ideasFor(p0).filter((r) => r.same && !r.lost && r.lo > 0).map((r) => {
  const w = Math.max(2, Math.ceil(p0.need(r.lo, 1) / S.traffic - 1e-9));                         // whole weeks this traffic needs to see the low end
  return { ...r, w: w <= MAX_WEEKS ? w : null };
});
export function quarterOf(goal = S.qgoal) {
  const p0 = planOf({ ...S, goal: 'win' }), by = byDate(), from = p0.start, done = tried();
  const pool = poolOf(p0), run = pool.find((r) => r.id === S.qrun);
  const open = pool.filter((r) => !done.includes(r.id));
  const ok = open.filter((r) => r.w).sort((a, b) => b.lo - a.lo || a.w - b.w), slow = open.filter((r) => !r.w);
  // the running test first; then the boldest published change, and each next one if it still decides before the date. More tests = more shots, since many lose.
  let list = run ? [{ ...run, w: run.w || MAX_WEEKS, running: true }] : [];
  const spare = [];
  for (const r of ok) { const s = schedule([...list, r], p0, from); if (s[s.length - 1].end <= by) list = [...list, r]; else spare.push(r); }
  const rows = schedule(list, p0, from);
  // how many wins at their low end reach the goal, in plan order
  let wins = 0, acc = 1; for (const r of rows) { if ((acc - 1) * 100 >= goal - 1e-9) break; acc *= 1 + r.lo / 100; wins++; }
  const reach = rows.length > 0 && (acc - 1) * 100 >= goal - 1e-9;
  const past = pool.filter((r) => done.includes(r.id) && r.id !== S.qrun);
  return { p0, by, from, goal, rows, wins: reach ? wins : 0, reach, all: lift(rows), spare, slow, ok, past, run };
}

// ------------------------------------------------------------------ the two questions and build time
const check = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10.5 8 14.5 16 6" stroke="currentColor" stroke-width="2.5"/></svg>';
const step = (r) => STEPS().indexOf(r) + 1;
export function triedScreen() {
  const pool = poolOf(planOf({ ...S, goal: 'win' })), done = tried(), onb = S.area === 'onboarding';
  const rows = pool.map((r) => { const on = done.includes(r.id); return `<button class="ch${on ? ' on' : ''}" data-qtried="${r.id}" aria-pressed="${on}"><span>${r.t}</span><i>${on ? check : ''}</i></button>`; }).join('');
  return top() + `<main class="page q">${heading('Which of these have you already tried?', `Tap each one you tested ${onb ? 'in this onboarding' : 'on this paywall'}, won or lost. We’ll leave them out of your plan.`)}
  <section class="card chl">${rows}</section>
  <button class="lnk" data-qnone>We haven’t tested any of these</button>
  <div class="grow"></div>${nav(done.length ? 'Next' : 'Next: time to build B', step('tried'), done.length ? 'running' : 'build', 'conv')}</main>`;
}
export function runningScreen() {
  const pool = poolOf(planOf({ ...S, goal: 'win' })), done = tried().map((id) => pool.find((r) => r.id === id)).filter(Boolean);
  const opt = (id, t, on) => `<button class="ch rd${on ? ' on' : ''}" data-qrun="${id}" role="radio" aria-checked="${on}"><span>${t}${on && id ? '<em>It goes first, and the plan starts after it.</em>' : ''}</span><i></i></button>`;
  const rows = done.map((r) => opt(r.id, r.t, S.qrun === r.id)).join('') + opt('', 'No, they’re all finished', !S.qrun);
  return top() + `<main class="page q">${heading('Is one of them running right now?', `Only the ${plural(done.length, 'idea')} you tapped.`)}
  <section class="card chl" role="radiogroup">${rows}</section>
  <div class="grow"></div>${nav('Next: time to build B', step('running'), 'build', 'tried')}</main>`;
}
export function buildScreen() {
  const rows = BUILD.map(([w, b, e]) => `<button class="opt${S.qbuild === w ? ' on' : ''}" data-set="qbuild" data-val="${w}" aria-pressed="${S.qbuild === w}"><b>${b}</b><em>${e}</em></button>`).join('');
  return top() + `<main class="page q">${heading('How long does your team take to build version B?', 'Design, code and release, for one test. The next B is built while the current test runs.')}
  <div class="stack">${rows}</div>
  <div class="grow"></div>${nav('Show my quarter', step('build'), 'quarter', S.qtried ? 'running' : 'tried')}</main>`;
}

// ------------------------------------------------------------------ the quarter page
function headBlock(q) {
  const n = q.rows.length, by = md(q.by), m = q.p0.metricName, tn = plural(n, 'test');
  const ran = q.run ? ' The first is already running.' : '';
  let h, sub;
  const b = benchOf(), toLv = b && b.next && S.decide === 'paid' && q.goal === b.up, nl = b && `level ${b.lv + 2}`;
  if (toLv && n && q.reach) { h = `${q.wins === 1 ? 'One win' : `${q.wins} wins`} to <span>${nl}</span> by ${by}`; sub = `${LEVELS[b.lv + 1]} among apps like yours is +${q.goal}% paid conversion from yours. ${q.wins === 1 ? 'If the first test wins' : `If the first ${q.wins} tests win`} at the lowest result other apps published. ${n > q.wins ? 'The others are spare shots, since many tests lose.' : 'The plan has no spare shot.'}`; }
  else if (toLv && n) { h = `${tn} fit before ${by}, <span>short of ${nl}</span>`; sub = `${nl[0].toUpperCase() + nl.slice(1)} is +${q.goal}% paid conversion from yours. Even if all win at their lowest published results, they add up to +${Math.round(q.all)}%. A later date closes the gap.`; }
  else if (n && q.reach) { h = `${tn} fit before ${by}. <span>${q.wins === 1 ? 'One win' : `${q.wins} wins`}</span> can make +${q.goal}%`; sub = `${q.wins === 1 ? 'If the first wins' : `If the first ${q.wins} win`} at the lowest result other apps published.${ran} Many tests lose, so the ${n > q.wins ? 'others are more shots at it' : 'plan has no spare shot'}.`; }
  else if (n) { h = `${tn} fit before ${by}, <span>short of +${q.goal}%</span>`; sub = `Even if all win at their lowest published results, they add up to +${Math.round(q.all)}%. A later date or a smaller goal closes the gap.`; }
  else if (q.ok.length) { const f = schedule([[...q.ok].sort((a, b) => a.w - b.w)[0]], q.p0, q.from)[0]; h = `No test fits before <span>${by}</span>`; sub = `The quickest, “${f.t}”, decides on ${day(f.end)}. Pick a later date.`; }
  else { h = 'Your traffic can’t show these changes <span>in 8 weeks</span>'; sub = 'Test where more people pass, or plan one bolder change instead of several.'; }
  const lvg = b && b.next && b.up <= 100 ? b.up : 0, goals = [...QGOALS.map((g) => [g, '']), ...(lvg ? [[lvg, 'lv']] : [])];   // the next level is a goal on paid conversion
  const chips = goals.map(([g, t]) => { const x = g === q.goal ? q : quarterOf(g), on = t ? toLv : g === q.goal && !toLv;
    return `<button role="radio" aria-checked="${on}" ${t ? `data-lvup="${g}"` : `data-set="qgoal" data-val="${g}"`}><b>${t ? `Level ${b.lv + 2}` : `+${g}%`}</b><span data-swap="center">${t ? `+${g}%` : x.reach ? plural(x.wins, 'win') : 'out of reach'}</span></button>`; }).join('');
  const opts = byOptions(), on = (d) => iso(d) === iso(q.by);
  const dates = opts.map((d) => `<button role="radio" aria-checked="${on(d)}" data-set="qby" data-val="${iso(d)}"><b>${md(d)}</b><span>end of Q${Math.floor(d.getMonth() / 3) + 1}</span></button>`).join('')
    + `<label class="qpick${opts.some(on) ? '' : ' on'}"><b>${opts.some(on) ? 'Other' : md(q.by)}</b><span>pick a date${I.chevDS}</span><input type="date" data-qby value="${iso(q.by)}" min="${iso(addDays(q.from, 14))}" aria-label="Goal date"></label>`;
  return `<section class="thr"><span class="qk">Your quarter</span><h1>${h}</h1><p class="sub">${sub}</p>
  <span class="qlab">Goal, ${m}</span><div class="weeks${goals.length === 3 ? ' q3' : ''}" role="radiogroup" aria-label="Goal">${chips}</div>
  <span class="qlab">By</span><div class="weeks q3" role="radiogroup" aria-label="By">${dates}</div></section>`;
}

// the plan as a timeline: one row per test, building B hatched, the goal date as an orange line
function chainBlock(q) {
  if (!q.rows.length) return '';
  const t0 = +q.from, t1 = Math.max(+q.by, +q.rows[q.rows.length - 1].end) + 7 * 864e5, x = (d) => (+d - t0) / (t1 - t0) * 100;
  const months = []; for (let d = new Date(q.from.getFullYear(), q.from.getMonth() + 1, 1); +d < t1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const last = q.rows[q.rows.length - 1], room = Math.floor((+q.by - +last.end) / (7 * 864e5));
  const built = q.rows.some((r) => r.b0 && +r.start > +r.b0), lv = benchOf(), cum = [1];
  q.rows.forEach((r) => cum.push(cum[cum.length - 1] * (1 + r.lo / 100)));   // paid conversion after each win at its low end, to mark the test that levels you up
  const rows = q.rows.map((r, i) => {
    const run = addDays(r.start, r.w * 7);
    const lvUp = lv && S.decide === 'paid' && lv.levelAt(lv.you * cum[i + 1]) > lv.levelAt(lv.you * cum[i]) ? `<span class="qtag lvu">Level ${lv.levelAt(lv.you * cum[i + 1]) + 1}</span>` : '';
    const line = r.running ? `Running now · decide about ${md(r.end)}` : `${plural(S.qbuild, 'week')} to build, ${r.w} to run · decide ${md(r.end)}`;
    const b = r.b0 && +r.start > +r.b0 ? `<i class="b" style="left:${x(r.b0)}%;width:${x(r.start) - x(r.b0)}%"></i>` : '';
    return `<button class="qrow" data-idea="${r.id}"><span class="qt"><b>${i + 1}. ${r.t}${r.running ? '<span class="qtag">Running</span>' : ''}${lvUp}</b><span>${line}</span></span><span class="qsum${i < q.wins ? ' on' : ''}">+${r.lo}%</span>
    <span class="qbar">${b}<i style="left:${x(r.start)}%;width:${x(run) - x(r.start)}%"></i>${+r.end > +run ? `<i class="w" style="left:${x(run)}%;width:${x(r.end) - x(run)}%"></i>` : ''}<b class="qd" style="left:${x(q.by)}%"></b></span></button>`;
  }).join('');
  return `<section class="card qtl"><div class="qaxis">${months.map((d) => `<span style="left:${x(d)}%">${d.toLocaleDateString('en-US', { month: 'short' })}</span>`).join('')}<b class="qd" style="left:${x(q.by)}%"></b></div>
  <div class="qrows">${rows}</div>
  ${room >= 4 ? `<p class="qroom">About ${room} weeks left after ${md(last.end)}: room for a retest or an idea of your own.</p>` : ''}
  <span class="legend">${built ? '<span><i class="b"></i>Building B</span>' : ''}<span><i style="background:#FFF"></i>Traffic</span>${q.p0.wait || q.p0.watch ? '<span><i class="w"></i>Waiting for trials and refunds</span>' : ''}<span><i style="background:var(--acc);width:2px;height:12px"></i>Your date</span><span><b class="qk2">+%</b>Lowest published result${q.reach && q.wins ? `, orange: the win${q.wins > 1 ? 's' : ''} your goal needs` : ''}</span></span></section>`;
}
function answersBlock(q) {
  const n = tried().length, bits = [n ? `${n} tried` : 'nothing tried yet', ...(q.run ? ['1 running now'] : []), `B takes ${{ 1: 'a week', 2: 'two weeks', 4: 'a month' }[S.qbuild]}`];
  return `${sec('Your answers')}<section class="card qmore"><button class="qm" data-go="qedit"><span class="ic">✎</span><span><b>Change your answers</b><em>${bits.join(', ')}.</em></span>${I.chevS}</button></section>`;
}
function restBlock(q) {
  const item = (r, note) => `<button class="qrest" data-idea="${r.id}"><b>${r.t}</b><span>${note}${I.chevS}</span></button>`;
  const spare = q.spare.map((r) => item(r, `${r.w} weeks · +${r.lo}%`)), slow = q.slow.map((r) => item(r, `+${r.lo}% needs over ${MAX_WEEKS} weeks`)), past = q.past.map((r) => item(r, 'Tried'));
  return `${spare.length ? `${sec(q.rows.length ? `After ${md(q.by)}` : 'Tests that fit 8 weeks', q.rows.length ? 'They fit 8 weeks, not this date.' : '')}<section class="card qlist">${spare.join('')}</section>` : ''}
  ${past.length ? `${sec('Already tried', 'Out of the plan, from your answers.')}<section class="card qlist">${past.join('')}</section>` : ''}
  ${slow.length ? `${sec('Too small for your traffic', 'Their lowest published result needs more than 8 weeks to show up.')}<section class="card qlist">${slow.join('')}</section>` : ''}`;
}

const NOTE = '<p class="fine qnote">Lifts are the lowest results other apps published, not a forecast. Changes to the same screen often don’t add up. One test at a time: each starts the Monday after the last one’s decision day, and the next B is built while the current test runs. The plan covers onboarding and paywall ideas only: not prices, the web funnel or retention after purchase.</p>';
// the quarter page's content, also a block on the start page's board; there the answers about what you tried sit in place
export function quarterBody(q, board) {
  return `${headBlock(q)}${S.area === 'paywall' ? sec('Your level') + levelCard(q) : ''}${q.rows.length ? sec('The plan') : ''}${chainBlock(q)}${board ? answersInline(q) : answersBlock(q)}${restBlock(q)}${NOTE}`;
}
// on the board: what your team tried, whether one runs now and how long B takes, answered in the block
function answersInline(q) {
  const pool = poolOf(planOf({ ...S, goal: 'win' })), done = tried();
  const rows = pool.map((r) => { const on = done.includes(r.id); return `<button class="ch${on ? ' on' : ''}" data-qtried="${r.id}" aria-pressed="${on}"><span>${r.t}</span><i>${on ? check : ''}</i></button>`; }).join('');
  const run = done.map((id) => pool.find((r) => r.id === id)).filter(Boolean);
  const opt = (id, t, on) => `<button class="ch rd${on ? ' on' : ''}" data-qrun="${id}" role="radio" aria-checked="${on}"><span>${t}</span><i></i></button>`;
  return `${sec('What your team tried', done.length ? `${done.length} left out of the plan.${q.run ? ' The running one goes first.' : ''}` : 'Tap each one you tested, won or lost. It leaves the plan.')}
  <section class="card chl">${rows}</section>
  ${run.length ? `${sec('Is one of them running now?')}<section class="card chl" role="radiogroup">${run.map((r) => opt(r.id, r.t, S.qrun === r.id)).join('')}${opt('', 'No, they’re all finished', !S.qrun)}</section>` : ''}
  ${seg('Time to build B', 'qbuild', [[1, 'A week'], [2, 'Two weeks'], [4, 'A month']])}`;
}
export function quarterScreen() {
  const q = quarterOf(), p = q.p0;
  const main = `<main class="page" id="main">${quarterBody(q)}<div class="spacer-peek mobile-only"></div></main>`;
  const pi = { ...p, thr: q.slow.some((r) => r.id === UI.idea) ? Infinity : 0 };   // the idea card: a listed test is sized to see its own low end
  if (wide()) {
    const extra = UI.overlay === 'idea' ? `<section class="float" role="dialog" aria-label="Idea details">${ideaCard(pi)}</section>` : '';
    return top() + main + `<aside class="rail" id="rail"><section class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">${controls(true)}</section></aside>` + extra;
  }
  let overlay = '';
  if (UI.overlay === 'edit') overlay = `<div class="scrim" data-close></div><div class="sheet" id="sheet"><div class="sheet-in"><span class="grab"></span><button class="sumrow" data-close aria-label="Close"><span><small>Your numbers</small><em>${summary(p, true)}</em></span><span class="icon-btn">${I.down}</span></button>${controls(true)}</div></div>`;
  else if (UI.overlay === 'idea') overlay = `<div class="scrim" data-close></div><div class="sheet"><div class="sheet-in text"><span class="grab"></span>${ideaCard(pi)}</div></div>`;
  const peek = `<div class="peek"><div><span class="grab"></span><button class="sumrow" data-overlay="edit" aria-label="Change your numbers"><span><small>Your numbers</small><em>${summary(p, true)}</em></span></button></div></div>`;
  return top() + main + peek + overlay;
}
