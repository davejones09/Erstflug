// Testet den Spielkern: node test/sim.test.mjs
import assert from 'node:assert/strict';
import * as G from '../js/sim.js';
import * as D from '../js/data.js';

const S0 = G.newGame({ name: 'T', loc: 'mitte', diff: 'normal', seed: 1 });
for (const p of Object.keys(D.PROFILES)) {
  const d = G.fresh(p); d.wx = G.autoBalance(d, S0); const s = G.computeStats(d, S0);
  console.log(p, 'wx', d.wx, { mtow: s.mtow, oew: s.oew, vmax: s.vmax | 0, cruise: s.cruise | 0, range: s.range | 0, runway: s.runway, climb: +s.climb.toFixed(1), margin: +s.margin.toFixed(0), mat: s.matTotal, labor: s.labor, hour: +s.hour.toFixed(0), sk: +s.seatKm.toFixed(1), cargoMax: s.cargoMax, life: +s.life.toFixed(2) }, s.block, s.warns.map(w => w.t));
  console.log('  Wert', Object.keys(D.SEGMENTS).map(k => k + ' ' + Math.round(G.valueFor(k, d, s, S0))).join(', '));
  assert.equal(s.block.length, 0, p);
  const big = G.computeStats({ ...d, chord: d.chord + .5 }, S0), heavy = G.computeStats({ ...d, fuel: d.fuel * 2 }, S0), snow = s.runway * G.runwayFactor.schnee;
  assert.ok(big.runway < s.runway && heavy.runway > s.runway && snow > s.runway, 'Landebahn ' + p);
}
const dl = G.fresh('linie'); const a = G.computeStats({ ...dl, cargo: 0 }, S0), b = G.computeStats({ ...dl, cargo: 400 }, S0);
assert.ok(G.valueFor('airline', { ...dl, cargo: 400 }, b, S0) > G.valueFor('airline', { ...dl, cargo: 0 }, a, S0), 'Fracht lohnt sich');

function play(loc, diff, seed, plan, years = 6) {
  const S = G.newGame({ name: 'Bot', loc, diff, seed }); const out = []; let next = 0, broke = 0, flights = 0; const t = {};
  const start = () => { const d = G.fresh(plan[next]); d.name = 'M' + next; if (G.has(S, 'ganzmetall')) d.mats = { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' }; else if (plan[next] === 'linie') d.mats.fluegel = 'stahl'; d.wx = G.autoBalance(d, S); const e = G.startProject(S, d); if (!e) next++; return e; };
  start();
  for (let i = 0; i < 365 * years; i++) {
    G.tick(S);
    for (const e of S.inbox) { if (e.type === 'flight') { flights++; assert.ok(e.cond === 'nacht' || G.condOk(D.TESTS[e.test].cond, e.cond), 'Wetter passt zum Test'); } if (e.type === 'broke') { broke++; if (!S.rescues.loan) G.rescue(S, 'loan'); else if (!S.rescues.investor) G.rescue(S, 'investor'); else G.giveUp(S); } }
    S.inbox = [];
    for (const m of S.models) if (m.phase === 'test' && !m.job) for (const id of Object.keys(D.TESTS)) if (!G.canTest(S, m, id)) { const c = D.TESTS[id].cond; G.planTest(S, m, id, c === 'schnee' && loc !== 'nord' ? 'frost' : c === 'regen' ? undefined : m.at !== 'home' ? 'home' : undefined); break; }
    for (const q of [...S.inquiries]) { let p = q.guess; for (let k = 0; k < 3 && S.inquiries.includes(q); k++) { const r = G.bid(S, q, p); if (r.r === 'counter') p = r.price; else p *= .9; } }
    if (!S.research.active && S.cash > 130000) for (const r of Object.keys(D.RESEARCH)) if (!S.research.done[r] && !G.startResearch(S, r)) break;
    if (next < plan.length && S.cash > 170000 && S.models.every(m => m.phase === 'serie')) start();
    for (const k in S.miles) t[k] = S.miles[k];
    assert.ok(Number.isFinite(S.cash));
  }
  JSON.parse(JSON.stringify(S));
  return { loc, diff, seed, cash: Math.round(S.cash), loan: S.loan, del: S.delivered, rep: S.rep | 0, broke, flights, miles: t, lost: S.lost, over: S.over, h: S.hist.filter((_, i) => i % 6 === 0).map(x => Math.round(x / 1000)).join(' ') };
}
for (const [l, d] of [['mitte', 'normal'], ['nord', 'normal'], ['sued', 'normal'], ['mitte', 'leicht'], ['mitte', 'schwer']]) for (const s of [3, 8]) console.log(JSON.stringify(play(l, d, s, ['schule', 'reise', 'linie'])));
console.log('OK');
