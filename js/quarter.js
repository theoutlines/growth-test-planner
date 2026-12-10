// Plan a quarter (draft, branch quarter-plan): a goal with a date → the tests from the ideas library that fit before it,
// back to back, each sized to see its idea's lowest published result with the user's own 30-day numbers.
// Lifts are what other apps published, never a forecast: the page adds them up only "if each wins at its low end".
import { addDays, nextMonday, planOf } from './math.js';
import { S, UI, wide } from './state.js';
import { I, day, sec, summary, top } from './ui.js';
import { controls, ideaCard, ideasFor, iso } from './screens.js';

const MAX_WEEKS = 8, MAX_TESTS = 4;
export const QGOALS = [10, 20, 30];
const md = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const qEnd = (d) => new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3 + 3, 0);          // the last day of d's quarter
export const byOptions = () => { const a = qEnd(addDays(new Date(), 56)); return [a, qEnd(addDays(a, 1))]; };   // a quarter with at least 8 weeks left, and the one after
export const byDate = () => (/^\d{4}-\d{2}-\d{2}$/.test(S.qby) ? new Date(S.qby + 'T00:00:00') : byOptions()[0]);
const monday = (d) => nextMonday(addDays(d, -1));                                                // d itself when it is a Monday
const lift = (rows) => (rows.reduce((t, r) => t * (1 + r.lo / 100), 1) - 1) * 100;              // wins stack by multiplying, at best

// tests run one after another: the next starts the Monday after the last one's decision day (build time isn't counted)
function schedule(list, p0, from) {
  let s = from;
  return list.map((it) => { const end = addDays(s, it.w * 7 + p0.wait + p0.watch), row = { ...it, start: s, end }; s = monday(end); return row; });
}
export function quarterOf(goal = S.qgoal) {
  const p0 = planOf({ ...S, goal: 'win' }), by = byDate(), from = p0.start;
  const pool = ideasFor(p0).filter((r) => r.same && !r.lost && r.lo > 0).map((r) => {
    const w = Math.max(2, Math.ceil(p0.need(r.lo, 1) / S.traffic - 1e-9));                     // whole weeks this traffic needs to see the low end
    return { ...r, w: w <= MAX_WEEKS ? w : null };
  });
  const ok = pool.filter((r) => r.w).sort((a, b) => b.lo - a.lo || a.w - b.w), slow = pool.filter((r) => !r.w);
  // the boldest published change first; each next one if it still decides before the date. More tests = more shots, since many lose.
  const rows = [], spare = [];
  for (const r of ok) { const [x] = schedule([r], p0, rows.length ? monday(rows[rows.length - 1].end) : from); if (x.end <= by) rows.push(x); else spare.push(r); }
  // how many wins at their low end reach the goal: the biggest ones first
  let wins = 0, acc = 1; for (const r of rows) { if ((acc - 1) * 100 >= goal - 1e-9) break; acc *= 1 + r.lo / 100; wins++; }
  const reach = rows.length > 0 && (acc - 1) * 100 >= goal - 1e-9;
  return { p0, by, from, goal, rows, wins: reach ? wins : 0, reach, all: lift(rows), spare, slow, ok };
}

function headBlock(q) {
  const n = q.rows.length, by = md(q.by), m = q.p0.metricName, tn = `${n} test${n > 1 ? 's' : ''}`;
  let h, sub;
  if (n && q.reach) { h = `${tn} fit before ${by}. <span>${q.wins === 1 ? 'One win' : `${q.wins} wins`}</span> can make +${q.goal}%`; sub = `${q.wins === 1 ? 'If the first wins' : `If the first ${q.wins} win`} at the lowest result other apps published. Many tests lose, so the ${n > q.wins ? 'others are more shots at it' : 'plan has no spare shot'}.`; }
  else if (n) { h = `${tn} fit before ${by}, <span>short of +${q.goal}%</span>`; sub = `Even if all win at their lowest published results, they add up to +${Math.round(q.all)}%. A later date or a smaller goal closes the gap.`; }
  else if (q.ok.length) { const f = schedule([[...q.ok].sort((a, b) => a.w - b.w)[0]], q.p0, q.from)[0]; h = `No test fits before <span>${by}</span>`; sub = `The quickest, “${f.t}”, decides on ${day(f.end)}. Pick a later date.`; }
  else { h = 'Your traffic can’t show these changes <span>in 8 weeks</span>'; sub = 'Test where more people pass, or plan one bolder change instead of several.'; }
  const chips = QGOALS.map((g) => { const x = g === q.goal ? q : quarterOf(g);
    return `<button role="radio" aria-checked="${g === q.goal}" data-set="qgoal" data-val="${g}"><b>+${g}%</b><span data-swap="center">${x.reach ? `${x.wins} win${x.wins > 1 ? 's' : ''}` : 'out of reach'}</span></button>`; }).join('');
  const opts = byOptions(), on = (d) => iso(d) === iso(q.by);
  const dates = opts.map((d) => `<button role="radio" aria-checked="${on(d)}" data-set="qby" data-val="${iso(d)}"><b>${md(d)}</b><span>end of Q${Math.floor(d.getMonth() / 3) + 1}</span></button>`).join('')
    + `<label class="qpick${opts.some(on) ? '' : ' on'}"><b>${opts.some(on) ? 'Other' : md(q.by)}</b><span>pick a date${I.chevDS}</span><input type="date" data-qby value="${iso(q.by)}" min="${iso(addDays(q.from, 14))}" aria-label="Goal date"></label>`;
  return `<section class="thr"><span class="qk">Your quarter</span><h1>${h}</h1><p class="sub">${sub}</p>
  <span class="qlab">Goal, ${m}</span><div class="weeks q3" role="radiogroup" aria-label="Goal">${chips}</div>
  <span class="qlab">By</span><div class="weeks q3" role="radiogroup" aria-label="By">${dates}</div></section>`;
}

// the plan as a timeline: one row per test, the goal date as an orange line
function chainBlock(q) {
  if (!q.rows.length) return '';
  const t0 = +q.from, t1 = Math.max(+q.by, +q.rows[q.rows.length - 1].end) + 7 * 864e5, x = (d) => (+d - t0) / (t1 - t0) * 100;
  const months = []; for (let d = new Date(q.from.getFullYear(), q.from.getMonth() + 1, 1); +d < t1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const room = Math.floor((+q.by - +q.rows[q.rows.length - 1].end) / (7 * 864e5));
  const rows = q.rows.map((r, i) => {
    const run = addDays(r.start, r.w * 7);
    return `<button class="qrow" data-idea="${r.id}"><span class="qt"><b>${i + 1}. ${r.t}</b><span>${r.w} weeks, sees +${r.lo}% or more · decide ${md(r.end)}</span></span><span class="qsum${i < q.wins ? ' on' : ''}">+${r.lo}%</span>
    <span class="qbar"><i style="left:${x(r.start)}%;width:${x(run) - x(r.start)}%"></i>${+r.end > +run ? `<i class="w" style="left:${x(run)}%;width:${x(r.end) - x(run)}%"></i>` : ''}<b class="qd" style="left:${x(q.by)}%"></b></span></button>`;
  }).join('');
  return `<section class="card qtl"><div class="qaxis">${months.map((d) => `<span style="left:${x(d)}%">${d.toLocaleDateString('en-US', { month: 'short' })}</span>`).join('')}<b class="qd" style="left:${x(q.by)}%"></b></div>
  <div class="qrows">${rows}</div>
  ${room >= 4 ? `<p class="qroom">About ${room} weeks left after ${md(q.rows[q.rows.length - 1].end)}: room for a retest or an idea of your own.</p>` : ''}
  <span class="legend"><span><i style="background:#FFF"></i>Traffic</span>${q.p0.wait || q.p0.watch ? '<span><i style="background:rgba(255,255,255,.35)"></i>Waiting for trials and refunds</span>' : ''}<span><i style="background:var(--acc);width:2px;height:12px"></i>Your date</span>${q.reach ? `<span><b class="qk2">+%</b>Lowest published result${q.wins ? `, orange: the win${q.wins > 1 ? 's' : ''} your goal needs` : ''}</span>` : '<span><b class="qk2">+%</b>Lowest published result</span>'}</span></section>`;
}
function restBlock(q) {
  const item = (r, note) => `<button class="qrest" data-idea="${r.id}"><b>${r.t}</b><span>${note}${I.chevS}</span></button>`;
  const spare = q.spare.map((r) => item(r, `${r.w} weeks · +${r.lo}%`)), slow = q.slow.map((r) => item(r, `+${r.lo}% needs over ${MAX_WEEKS} weeks`));
  if (!spare.length && !slow.length) return '';
  return `${spare.length ? `${sec(q.rows.length ? `After ${md(q.by)}` : 'Tests that fit 8 weeks', q.rows.length ? 'They fit 8 weeks, not this date.' : '')}<section class="card qlist">${spare.join('')}</section>` : ''}
  ${slow.length ? `${sec('Too small for your traffic', 'Their lowest published result needs more than 8 weeks to show up.')}<section class="card qlist">${slow.join('')}</section>` : ''}`;
}

export function quarterScreen() {
  const q = quarterOf(), p = q.p0;
  const note = '<p class="fine qnote">Lifts are the lowest results other apps published, not a forecast. Changes to the same screen often don’t add up. Each test starts the Monday after the last one’s decision day; time to build B isn’t counted.</p>';
  const main = `<main class="page" id="main">${headBlock(q)}${q.rows.length ? sec('The plan') : ''}${chainBlock(q)}${restBlock(q)}${note}<div class="spacer-peek mobile-only"></div></main>`;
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
