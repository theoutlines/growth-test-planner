// Compare with apps like yours (owner, 2026-12-11: its own entry on the start page, the other flows stay as they are).
// Paywall only: which apps to compare with, the same count questions as the plans, then a level for each step and the weaker one.
import { CATS, REGS, LEVELS, benchOf, f2, lvBar, peerName, src } from './bench.js';
import { S, UI } from './state.js';
import { STEPS, hasTrial, heading, nav, sec, top } from './ui.js';

const chips = (key, list) => `<div class="pgrid">${list.map(([id, t]) => `<button class="qpick${S[key] === id ? ' on' : ''}" data-set="${key}" data-val="${id}" aria-pressed="${S[key] === id}"><b>${t}</b></button>`).join('')}</div>`;

export function peerScreen() {
  const ok = S.bcat && S.breg, back = UI.cfrom === 'quarter' ? 'quarter' : '';
  const next = UI.cfrom ? ['Show how you compare', STEPS().length, 'compare'] : ['Next: paywall views', 1, 'traffic'];   // from the plan the numbers are in already
  return top() + `<main class="page q">${heading('Which apps should we compare you with?', 'The closest kind of app, and where most of your paywall viewers are.')}
  <div class="pq"><span class="qlab">Kind of app</span>${chips('bcat', CATS)}</div>
  <div class="pq"><span class="qlab">Region</span>${chips('breg', REGS)}</div>
  <div class="grow"></div>${ok ? nav(next[0], next[1], next[2], back) : nav('Pick both to go on', 0, 'peer', back).replace('class="next', 'disabled class="next')}</main>`;
}

// one step of the funnel: your number, its level, the median
function stepRow(title, sub, b) {
  return `<div class="cst"><div class="csh"><span><b>${title}</b><em>${sub}</em></span><span class="csv"><b>${f2(b.you)}%</b><em>Median ${f2(b.q[1])}%</em></span></div>
  ${lvBar(b)}<p class="bxn">Level ${b.lv + 1}, ${LEVELS[b.lv].toLowerCase()}</p></div>`;
}

// the level's content, also a block on the start page's board; null until the kind of app and region are picked
export function compareBody() {
  const paid = benchOf('paid'), trial = hasTrial() ? benchOf('trial') : null;
  if (!paid) return null;
  const gap = !trial ? '' : trial.lv > paid.lv ? ['After the trial starts', 'Viewers start trials like apps a level higher, then fewer of them pay. Look at the trial: how it’s explained, its length, the first hour.']
    : trial.lv < paid.lv ? ['Before the trial', 'Fewer viewers start a trial than in apps like yours. Look at the paywall and the offer first.']
      : ['Neither step', `Both steps sit at level ${paid.lv + 1}, so neither holds the other back.`];
  const cta = paid.next && paid.up <= 100 ? `Plan a quarter to reach level ${paid.lv + 2}` : 'Plan a quarter';
  return `<section class="thr"><span class="qk">Next to ${peerName()}</span>
  <h1>Level ${paid.lv + 1} of 5 on paid conversion</h1>
  <p class="sub">${paid.next ? `${f2(paid.next - paid.you)} points to level ${paid.lv + 2}: about +${paid.up}% paid conversion.` : 'The top level. Tests can keep you here.'}</p></section>
  ${sec('Step by step')}<section class="card lvc">${trial ? stepRow('Start a free trial', 'Of paywall viewers', trial) : ''}${stepRow('Pay', 'Of paywall viewers, in 30 days, trial or not', paid)}${src()}</section>
  ${gap ? `${sec('Where you fall behind most')}<section class="card lvc"><b class="lvh">${gap[0]}</b><p class="lvi">${gap[1]}</p></section>` : ''}
  <div class="cgo"><button class="btn" data-go="cquarter:${paid.next && paid.up <= 100 ? paid.up : ''}">${cta}</button><button class="btn sec2" data-go="cedit">Change answers</button></div>
  <p class="fine qnote">Levels follow the report’s quarter marks and its top 10%, so a level says which group you’re in, not your exact rank. The report shows a group only when at least 20 apps are in it.</p>`;
}
export function compareScreen() {
  const body = compareBody();
  return body ? top() + `<main class="page" id="main">${body}</main>` : peerScreen();
}
// on the board: the two pickers, answered in the block
export const peerPick = () => `<div class="pq"><span class="qlab">Kind of app</span>${chips('bcat', CATS)}</div><div class="pq"><span class="qlab">Region</span>${chips('breg', REGS)}</div>`;
