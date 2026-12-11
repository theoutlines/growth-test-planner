// Your level among apps like yours, from one public report (owner, 2026-12-11: levels, no guessing; its own entry on the start page,
// not extra steps in the other flows; the plan page only shows the level and links here).
// The report gives quartile bounds only, so the honest placement is the quarter you're in: 5 levels, never an exact rank.
// Adapty, State of Paywalls 2026 (App Store, Oct 2025 to Sep 2026): table A (view → paid in 30 days), table B (view → trial start, apps with a trial).
// Trial → paid is left out on purpose: the questions count payments per viewer, trial or not, so it can't be read from them.
// Cells: [p25, median, p75, p90] per region in REGS order. Never mixed with another report: other reports count per install or per trial.
import { S } from './state.js';
import { I } from './ui.js';

export const SRC = { name: 'Adapty, State of Paywalls 2026', when: 'Oct 2025 to Sep 2026', url: 'https://adapty.io/state-of-paywalls-2026/' };
export const CATS = [['edu', 'Education'], ['ent', 'Entertainment'], ['gfx', 'Graphics & Design'], ['hf', 'Health & Fitness'], ['life', 'Lifestyle'], ['pv', 'Photo & Video'], ['prod', 'Productivity'], ['util', 'Utilities'], ['all', 'Something else']];
export const REGS = [['us', 'US'], ['eu', 'Europe'], ['apac', 'Asia-Pacific'], ['latam', 'Latin America'], ['mea', 'Middle East & Africa'], ['all', 'All over']];
const B = {
  paid: {
    all: [[1.03,2.75,6.0,10.36],[0.5,1.38,2.97,5.71],[0.34,1.03,2.33,4.75],[0.34,1.01,2.15,4.0],[0.2,0.7,1.66,3.3],[0.52,1.51,3.43,6.74]],
    edu: [[0.88,3.28,7.0,10.86],[0.37,1.34,3.55,7.03],[0.29,0.89,2.26,3.84],[0.24,0.83,1.95,3.42],[0.14,0.61,1.43,2.23],[0.5,1.85,5.06,8.99]],
    ent: [[1.02,2.44,4.44,7.66],[0.57,1.3,2.61,4.98],[0.31,1.01,1.89,3.93],[0.28,0.76,1.64,2.67],[0.26,0.71,1.55,2.74],[0.47,1.43,2.88,5.39]],
    gfx: [[1.52,3.5,6.6,10.03],[0.7,1.58,3.17,4.91],[0.51,1.18,2.33,3.95],[0.44,1.06,2.24,4.0],[0.43,1.1,1.92,3.25],[0.73,1.7,3.54,5.96]],
    hf: [[1.19,2.86,6.49,10.31],[0.59,1.54,3.51,6.13],[0.3,1.01,2.32,4.58],[0.27,0.89,2.5,4.55],[0.16,0.45,1.57,3.25],[0.55,1.58,3.86,7.75]],
    life: [[1.43,3.2,6.11,9.6],[0.52,1.64,3.25,6.45],[0.37,1.26,3.06,6.19],[0.38,1.02,2.32,3.96],[0.17,0.87,1.89,4.85],[0.55,1.67,3.44,6.3]],
    pv: [[1.44,3.53,6.77,11.1],[0.77,1.78,3.29,6.25],[0.46,1.29,2.59,4.1],[0.55,1.18,2.51,4.04],[0.41,0.84,2.36,3.93],[0.74,1.66,3.5,6.09]],
    prod: [[0.87,2.52,5.7,11.38],[0.48,1.38,2.66,5.51],[0.32,0.86,2.05,4.25],[0.34,0.95,1.99,4.38],[0.21,0.72,1.6,3.15],[0.47,1.34,2.98,5.95]],
    util: [[0.88,2.5,5.55,10.79],[0.4,1.21,2.43,5.65],[0.32,1.0,2.38,6.37],[0.38,1.05,2.25,4.36],[0.17,0.63,1.45,3.12],[0.48,1.36,3.03,7.02]],
  },
  trial: {
    all: [[2.18,6.94,13.83,21.86],[1.42,4.62,9.34,15.2],[1.38,4.47,8.95,14.88],[1.38,4.27,8.1,12.35],[1.1,3.38,6.61,10.36],[1.52,4.72,9.83,16.06]],
    edu: [[1.75,5.34,10.89,15.68],[0.98,3.5,7.23,12.3],[0.86,3.46,6.67,9.42],[1.03,3.15,5.95,7.72],[0.47,2.84,4.29,5.48],[1.06,3.34,8.65,13.53]],
    ent: [[2.6,7.13,14.85,20.71],[1.74,5.07,10.92,17.02],[1.84,5.09,8.76,13.8],[1.38,4.23,7.43,12.34],[1.61,4.07,7.14,12.02],[1.6,5.22,10.56,16.91]],
    gfx: [[2.4,7.55,15.82,20.61],[2.09,5.97,10.84,15.42],[2.33,4.62,7.91,12.7],[1.68,4.56,8.14,10.7],[0.99,4.75,8.47,11.05],[2.5,6.74,10.79,14.78]],
    hf: [[1.58,5.73,12.24,18.12],[0.85,2.93,7.62,13.45],[0.78,2.2,6.71,12.25],[0.57,1.46,4.23,10.86],[0.55,1.46,3.81,9.0],[0.94,3.45,8.0,15.02]],
    life: [[4.11,7.98,12.04,22.01],[1.91,4.0,7.39,12.71],[1.77,4.49,7.93,11.38],[2.27,4.5,6.78,10.44],[2.08,3.94,5.37,10.47],[1.39,4.51,9.01,15.22]],
    pv: [[1.43,7.22,14.11,20.6],[0.88,5.29,10.57,15.5],[1.4,5.22,9.32,13.31],[1.19,4.91,7.92,10.82],[0.98,3.43,6.12,9.13],[0.85,4.67,10.77,16.06]],
    prod: [[1.82,5.77,11.36,18.64],[1.4,3.83,7.62,12.1],[1.09,3.31,7.24,12.35],[1.03,3.0,7.2,11.43],[0.99,2.74,5.91,8.9],[1.76,4.55,8.75,14.17]],
    util: [[2.34,8.08,15.04,28.34],[1.95,5.5,10.11,16.58],[1.8,5.59,11.48,19.55],[2.16,5.61,9.43,15.08],[1.46,4.15,7.5,12.14],[1.77,5.63,10.89,19.31]],
  },
};
export const f2 = (v) => (v < 10 ? v.toFixed(2) : v.toFixed(1));
export const LEVELS = ['Bottom 25%', 'Below the median', 'Above the median', 'Top 25%', 'Top 10%'];
const lvOf = (v, q) => q.filter((x) => v >= x).length;            // 0..4: how many quartile bounds you pass

// your level, the bound of the next one and the lift in paid conversion that reaches it
export function benchOf(step = 'paid') {
  if (S.area !== 'paywall' || !S.bcat || !S.breg) return null;
  const q = B[step][S.bcat][REGS.findIndex((x) => x[0] === S.breg)], you = step === 'paid' ? S.conv : S.trialView, lv = lvOf(you, q);
  const next = lv < 4 ? q[lv] : null, up = next ? Math.max(1, Math.ceil((next / you - 1) * 100)) : null;
  return { q, you, lv, next, up, levelAt: (v) => lvOf(v, q) };
}
export const peerName = () => `${CATS.find((x) => x[0] === S.bcat)[1].replace('Something else', 'all')} apps${S.breg === 'all' ? '' : ' in ' + REGS.find((x) => x[0] === S.breg)[1]}`;
// five equal steps, your dot inside yours; a hollow dot for a second value (where the plan lands)
export function lvBar(b, end) {
  const edges = [0, ...b.q, Math.max(b.q[3] * 1.5, (end || b.you) * 1.1)];
  const x = (v) => { const i = Math.min(4, b.levelAt(v)); return Math.min(100, (i + (v - edges[i]) / (edges[i + 1] - edges[i])) * 20); };
  const segs = [0, 1, 2, 3, 4].map((i) => `<i class="${i === b.lv ? 'on' : ''}" style="left:${i * 20}%;width:20%"></i>`).join('');
  return `<div class="lvbar">${segs}<span class="bxy" style="left:${x(b.you)}%"></span>${end ? `<span class="bxg" style="left:${x(end)}%"></span>` : ''}</div>
  <div class="lvks">${[1, 2, 3, 4, 5].map((n, i) => `<span style="left:${i * 20 + 10}%"${i === b.lv ? ' class="m"' : ''}>${n}</span>`).join('')}</div>`;
}
export const src = () => `<p class="lvsrc">Levels follow the quarter marks and top 10% of ${SRC.name}, App Store, ${SRC.when}. <a href="${SRC.url}" target="_blank" rel="noopener">Read the report</a></p>`;
// on the plan page, paywall only: a link to the comparison until it's done, then your level, the way to the next and where the plan lands
export function levelCard(q) {
  const b = benchOf();
  if (!b) return `<button class="card lvc lvempty" data-go="cplan"><span><b class="lvh">See your level among apps like yours</b>
  <span class="lvi">Your ${f2(S.conv)}% next to apps of your kind and region, from a public report. Two taps.</span></span>${I.chev}</button>`;
  const end = b.you * (1 + q.all / 100), lvEnd = b.levelAt(end);
  const goes = S.decide !== 'paid' || !q.rows.length ? '' : lvEnd > b.lv ? `If every test wins at its low end: ${f2(end)}%, <b>level ${lvEnd + 1}</b>.` : `If every test wins at its low end: ${f2(end)}%, still level ${b.lv + 1}.`;
  const isGoal = S.decide === 'paid' && q.goal === b.up;
  const next = b.next ? `<div class="lvnx"><span>${f2(b.next - b.you)} points to level ${b.lv + 2}, about +${b.up}% paid conversion</span>${isGoal || b.up > 100 ? '' : `<button class="lvgo" data-lvup="${b.up}">Make it the goal</button>`}</div>` : '<p class="bxn">The top level. Tests can keep you here.</p>';
  return `<section class="card lvc"><div class="lvtop"><b class="lvh">Level ${b.lv + 1} of 5 among ${peerName()}</b><button class="lnk sm" data-go="cplan">Change</button></div>
  ${lvBar(b, goes ? end : 0)}
  ${next}${goes ? `<p class="bxn">${goes}</p>` : ''}${src()}</section>`;
}
