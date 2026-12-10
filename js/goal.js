// Start from a goal: pick the lift you want; the page says whether a test can see it, how long it runs,
// and which changes usually move the metric that much (bold enough), sometimes do, or are too small alone.
import { planOf } from './math.js';
import { METRIC, DECIDE_METRIC } from './data.js';
import { S, UI, wide } from './state.js';
import { I, k100, n0, sec, summary, t1, top } from './ui.js';
import { controls, ideaCard, ideasFor, pctR, planBlock, suggestedTarget } from './screens.js';

export const GOALS = [5, 10, 15, 25];
const MAX_WEEKS = 8;

// whole weeks (2 to 8) the current traffic share needs to see `tg`%; null when even 8 weeks miss it
export function weeksFor(p, tg) {
  const w = Math.max(2, Math.ceil(p.need(tg, 1) / S.traffic - 1e-9));
  return w <= MAX_WEEKS ? w : null;
}
export const goalOf = () => { const p0 = planOf({ ...S, goal: 'win' }); return S.target > 0 ? S.target : suggestedTarget(p0); };

function headBlock(p, tg, w) {
  const m = p.metricName;
  const abs = p.unit === 'money'
    ? `Revenue per viewer: $${p.today.toFixed(2)} today, $${(p.today * (1 + tg / 100)).toFixed(2)} with B.`
    : `${t1(p.today * 100)}% today, ${t1(p.today * (1 + tg / 100) * 100)}% with B.`;
  const h = w
    ? `To see +${tg}% in ${m}, run <span data-swap>${w} weeks</span>`
    : `+${tg}% in ${m} <span>won’t show up</span> in ${MAX_WEEKS} weeks`;
  const sub = w ? abs : `${MAX_WEEKS} weeks see +${t1(p.options[p.options.length - 1].thr)}% or more. Aim bolder, or test where more people pass.`;
  const chips = GOALS.map((g) => { const gw = weeksFor(p, g);
    return `<button role="radio" aria-checked="${g === tg}" data-set="target" data-val="${g}"><b>+${g}%</b><span data-swap="center">${gw ? `${gw} wk` : `over ${MAX_WEEKS} wk`}</span></button>`; }).join('');
  return `<section class="thr"><span class="gk">The lift you want</span><h1>${h}</h1><p class="sub">${sub}</p>
  <div class="weeks" role="radiogroup" aria-label="The lift you want">${chips}</div></section>`;
}

// Ideas against the goal: the line sits at the goal, not at what the test catches. No price ideas (owner, 2026-12-10):
// the page stays on changes a designer decides.
function goalIdeas(p, tg) {
  const all = ideasFor(p).filter((r) => !r.lost && !r.pricing), same = all.filter((r) => r.same), other = all.filter((r) => !r.same);
  const groups = [
    ['Usually bold enough', 'Even their lowest published result reaches the goal.', same.filter((r) => r.lo >= tg)],
    ['Sometimes reach it', 'Only their best results get there.', same.filter((r) => r.lo < tg && r.hi >= tg)],
    [`Too small for +${tg}% alone`, 'Pair one with a bolder change, or pick a smaller goal.', same.filter((r) => r.hi < tg)],
    ...(UI.allIdeas ? [['Measured on another metric', '', other]] : []),
  ].filter((g) => g[2].length);
  const max = Math.max(45, tg + 5, ...all.map((r) => r.hi + 3)), step = max > 60 ? 20 : 10, x = (v) => Math.max(0, Math.min(100, v / max * 100));
  const col = (pc) => `calc(var(--lc) + (100% - var(--lc)) * ${pc / 100})`;
  const ticks = []; for (let v = 0; v <= max - step / 2; v += step) ticks.push(v);
  const row = (r) => { const ok = r.same && r.lo >= tg, one = r.lo === r.hi, note = [r.weak ? 'No control group' : '', r.same ? '' : `on ${METRIC[r.m]}`].filter(Boolean).join(' · ');
    return `<button class="row${ok ? '' : ' dim'}" data-idea="${r.id}"><span class="t"><b>${r.t}</b><span>${pctR(r.lo, r.hi)}${I.chevS}</span>${note ? `<small>${note}</small>` : ''}</span><span class="bar"><i class="${one ? 'dot' : ''}" style="left:${one ? `calc(${x(r.lo)}% - 7px)` : `${x(r.lo)}%`};width:${one ? '14px' : `${Math.max(3, x(r.hi) - x(r.lo))}%`};background:${ok ? '#FFFFFF' : 'rgba(255,255,255,.3)'}"></i></span></button>`; };
  return `<section class="card ideas goal"><span class="kick">Lift in ${METRIC[DECIDE_METRIC[p.decide]]}, B against A</span><div class="fp">
  <span class="line" style="left:${col(x(tg))}"></span>
  <div class="axis"><span></span><span>${ticks.map((v) => `<span class="tick" style="left:${x(v)}%;transform:translateX(${v ? '-50%' : '0'})">${v ? `+${v}%` : '0'}</span>`).join('')}</span></div>
  ${groups.map(([h, sub, rows]) => `<div class="gg"><span class="gh">${h}<em>${rows.length}</em></span>${sub ? `<span class="gs">${sub}</span>` : ''}${rows.map(row).join('')}</div>`).join('')}
  </div>${other.length ? `<button class="more" data-more-ideas>${UI.allIdeas ? 'Hide other metrics' : `Show ${other.length} measured on another metric`}</button>` : ''}<span class="legend"><span><i class="lg"></i>Your goal, +${tg}%</span><span><i class="lb"></i>Lowest to highest published result</span></span></section>`;
}

export function goalScreen() {
  const tg = goalOf(), p0 = planOf({ ...S, goal: 'win' }), w = weeksFor(p0, tg);
  if (!(S.target > 0)) S.target = tg;   // the slider shows a real value
  const p = planOf({ ...S, goal: 'win', weeks: w || MAX_WEEKS });
  const plan = w ? `${sec('Your plan', `${n0(S.traffic)}% of ${p.onb ? 'new users' : 'viewers'}, about ${k100(p.perVersion)} per version`)}${planBlock(p)}` : '';
  const main = `<main class="page" id="main">${headBlock(p, tg, w)}${sec('Changes that usually lift it that much')}${goalIdeas(p, tg)}${plan}<div class="spacer-peek mobile-only"></div></main>`;
  const pi = { ...p, thr: w ? tg : p.thr };   // the idea card judges ideas against what this test sees
  if (wide()) {
    const extra = UI.overlay === 'idea' ? `<section class="float" role="dialog" aria-label="Idea details">${ideaCard(pi, true)}</section>` : '';
    return top() + main + `<aside class="rail" id="rail"><section class="card" style="padding:16px;display:flex;flex-direction:column;gap:16px">${controls(true)}</section></aside>` + extra;
  }
  let overlay = '';
  if (UI.overlay === 'edit') overlay = `<div class="scrim" data-close></div><div class="sheet" id="sheet"><div class="sheet-in"><span class="grab"></span><button class="sumrow" data-close aria-label="Close"><span><small>Your test</small><em>${summary(p, true)}</em></span><span class="icon-btn">${I.down}</span></button>${controls(true)}</div></div>`;
  else if (UI.overlay === 'idea') overlay = `<div class="scrim" data-close></div><div class="sheet"><div class="sheet-in text"><span class="grab"></span>${ideaCard(pi, true)}</div></div>`;
  const peek = `<div class="peek"><div><span class="grab"></span><button class="sumrow" data-overlay="edit" aria-label="Change your test"><span><small>Your test</small><em>${summary(p, true)}</em></span></button></div></div>`;
  return top() + main + peek + overlay;
}
