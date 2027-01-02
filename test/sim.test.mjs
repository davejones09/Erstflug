// Testet den Spielkern: node test/sim.test.mjs
import assert from 'node:assert/strict';
import * as G from '../js/sim.js';
import * as D from '../js/data.js';

const S0 = G.newGame({ name: 'T', loc: 'mitte', diff: 'normal', seed: 1 });
for (const p of Object.keys(D.PROFILES).filter(p => !D.PROFILES[p].heli)) {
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

/* ---------- Umrüstbetrieb ---------- */
{
  const S = G.newGame({ name: 'U', loc: 'mitte', diff: 'normal', seed: 2, path: 'umruester' });
  for (const [t, T] of Object.entries(D.TYPES)) for (const k of T.kits) { if (T.mil && k === 'see') assert.ok(G.kitStats(S, 't:' + t, k).s.range > 1000);
    const r = 't:' + t, x = G.kitStats(S, r, k), m = { ref: r, kit: k, d: x.d, s: x.s, built: 0 }, full = G.fullCost(S, m);
    console.log(t, k, { sitze: x.d.seats, fracht: x.s.freeCargo, km: x.s.range | 0, bahn: x.s.runway, steig: +x.s.climb.toFixed(1), tage: Math.round(x.effort / 5), kosten: full, zelle: T.frame, verkauf: G.saleValue(S, m) | 0, auftrag: G.jobValue(S, m) | 0 }, x.s.warns.map(w => w.t));
    assert.ok(G.kitWorks(S, r, k)); assert.ok(x.s.climb > .6); assert.ok(x.d.mil || G.saleValue(S, m) > full + T.frame, `${t} ${k} lohnt sich`);
  }
  assert.ok(G.startKit(S, 't:m7', 'technik'), 'ohne Unterlagen kein Umbau');
  const old = JSON.parse(JSON.stringify(G.newGame({ name: 'Alt', loc: 'mitte', diff: 'normal', seed: 4 }))); for (const k of ['path', 'docs', 'survey', 'frames', 'used']) delete old[k]; G.migrate(old); for (let i = 0; i < 400; i++) G.tick(old);
}
function umbau(loc, diff, seed, years = 5) {
  const S = G.newGame({ name: 'U', loc, diff, seed, path: 'umruester' }), plan = [['t:c9', 'zivil'], ['t:c9', 'fracht'], ['t:t3', 'zivil'], ['t:m7', 'technik'], ['t:r2', 'technik']]; let n = 0, broke = 0; const c0 = S.cash;
  for (let i = 0; i < 365 * years; i++) {
    if (n < plan.length && S.models.every(m => m.phase === 'serie') && S.cash > (n ? 120000 : 0)) { const [r, k] = plan[n]; if (!G.hasDocs(S, r)) G.buyLicense(S, r.slice(2)); if (!G.startKit(S, r, k)) n++; }
    G.tick(S); for (const e of S.inbox) if (e.type === 'broke') { broke++; if (!S.rescues.loan) G.rescue(S, 'loan'); else if (!S.rescues.investor) G.rescue(S, 'investor'); else G.giveUp(S); } S.inbox = [];
    for (const m of S.models) if (m.phase === 'test' && !m.job) for (const id of G.testsOf(m)) if (!G.canTest(S, m, id)) { G.planTest(S, m, id); break; }
    for (const q of [...S.inquiries]) { let p = q.guess; for (let k = 0; k < 3 && S.inquiries.includes(q); k++) { const r = G.bid(S, q, p); p = r.r === 'counter' ? r.price : p * .9; } }
    for (const u of [...S.used]) if (S.models.some(m => m.ref === u.ref && m.phase === 'serie') && S.frames.filter(f => f.ref === u.ref).length < 2 && u.cond > .5 && S.cash > u.price + 30000) G.buyFrame(S, u.id);
    assert.ok(Number.isFinite(S.cash));
  }
  return { loc, diff, seed, c0, cash: Math.round(S.cash), del: S.delivered, jobs: S.jobs, broke, miles: S.miles, h: S.hist.filter((_, i) => i % 6 === 0).map(x => Math.round(x / 1000)).join(' ') };
}
for (const [l, d] of [['mitte', 'normal'], ['sued', 'normal'], ['mitte', 'schwer'], ['nord', 'leicht']]) for (const s of [3, 8]) console.log(JSON.stringify(umbau(l, d, s)));
console.log('OK Umrüster');

/* ---------- Konkurrenz und Ausbau ---------- */
{
  const S = G.newGame({ name: 'K', loc: 'mitte', diff: 'normal', seed: 6 }); S.cash = 2e6;
  for (const k of Object.keys(D.SEGMENTS)) { const s = G.marketShare(S, k); assert.equal(s.me, 0); assert.ok(Math.abs(s.rivals.reduce((a, r) => a + r.share, 0) - 1) < 1e-9); }
  for (const b of ['montage', 'buero', 'lager', 'kantine', 'pruef', 'montage']) { assert.equal(G.build(S, b), null, b); for (let i = 0; i < 125; i++) G.tick(S); S.cash = 2e6; } assert.equal(S.line.length, 9); assert.ok(G.build(S, 'lager'));
  for (const r of S.rivals) for (const m of r.models) assert.equal(G.computeStats(G.rivalDesign(m), S).block.length, 0, m.name);
  for (const [i, c] of D.CARGO.entries()) { const d = { ...G.fresh('linie'), wingPos: 'hoch', door: i }; assert.ok(G.computeStats(d, S).runway > 0, c.name); }
}
console.log('OK Ausbau');

/* ---------- Jetzeitalter ---------- */
{
  const S = G.newGame({ name: 'J', loc: 'mitte', diff: 'normal', seed: 6 }); S.cash = 9e6; for (const k of Object.keys(D.RESEARCH)) if (!['mantel', 'titan'].includes(k)) S.research.done[k] = 1; S.day = 9 * 365;
  for (const p of ['regio', 'business', 'regiojet']) { const d = G.fresh(p); d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30;
    console.log(p, { wx: d.wx, mtow: s.mtow, oew: s.oew, cruise: s.cruise | 0, range: s.range | 0, runway: s.runway, climb: +s.climb.toFixed(1), margin: s.margin | 0, kosten: c | 0, labor: s.labor, sk: +s.seatKm.toFixed(1), cargoMax: s.cargoMax, entw: G.devCost(s, d, S), v: Object.keys(D.SEGMENTS).map(k => k + ' ' + (G.valueFor(k, d, s, S) / 1000 | 0)).filter(x => !x.endsWith(' 0')).join() }, s.block, s.warns.map(w => w.t));
    assert.equal(s.block.length, 0); assert.ok(!s.warns.some(w => w.bad), p);
    const r = G.computeStats({ ...d, win: 'rect' }, S); assert.ok(r.life < s.life && r.warns.some(w => w.id === 'risse'));
    if (s.jet) { const a = G.computeStats({ ...d, sweep: 30 }, S), b = G.computeStats({ ...d, sweep: 5 }, S); assert.ok(a.cruise > b.cruise && a.runway > b.runway, 'Pfeilung'); const f = G.computeStats({ ...d, engine: d.engine === 'j14' ? 'f16' : 'f45' }, S); assert.ok(f.range > s.range, 'Turbofan'); }
  }
  const d = G.fresh('regiojet'); d.name = 'X'; assert.match(G.startProject(S, d), /Großhalle/); G.build(S, 'gross'); for (let i = 0; i < 152; i++) G.tick(S); assert.equal(S.big.length, 3); assert.equal(G.startProject(S, d), null);
}
function lang(diff, seed, years) {
  const S = G.newGame({ name: 'L', loc: 'mitte', diff, seed }), plan = ['schule', 'reise', 'linie', 'regio', 'business', 'regiojet', 'linie', 'business', 'regiojet'], t = {}; let n = 0, broke = 0;
  const want = ['ganzmetall', 'lehrenbau', 'klappen', 'lader', 'druckkabine', 'laminar', 'fahrwerk', 'turboprop', 'funknav', 'korrosion', 'strahl', 'pfeil', 'mantel', 'titan', 'winglets'];
  for (let i = 0; i < 365 * years; i++) {
    const p = plan[n], ready = p && (D.PROFILES[p].req || []).every(r => G.has(S, r)), busy = S.models.some(m => m.phase !== 'serie');
    if (ready && !busy) { const d = G.fresh(p); d.name = p + n; if (p === 'linie' && !D.PROFILES[p].req) d.mats = G.has(S, 'ganzmetall') ? { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' } : { ...d.mats, fluegel: 'stahl' }; if (G.has(S, 'mantel') && d.engine[0] === 'j') d.engine = d.engine === 'j14' ? 'f16' : 'f45'; d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S); if (S.cash > G.devCost(s, d, S) + G.protoCost(s) + 90000 * (n > 0) && !G.startProject(S, d)) { t[d.name] = Math.round(G.yearOf(S) * 10) / 10; n++; } }
    if (!S.research.active) { const r = want.find(k => !G.has(S, k) && !G.missing(S, k)); if (r && S.cash > D.RESEARCH[r].cost + 150000) G.startResearch(S, r); }
    for (const b of ['buero', 'gross', 'kantine', 'montage']) if (!S.halls.some(h => h.b === b) && S.cash > D.BUILDINGS[b].cost + 350000 && (b !== 'gross' || G.has(S, 'druckkabine'))) { G.build(S, b); break; }
    if (i % 30 === 0 && S.cash > 500000) { if (S.engineers < G.staffMax(S, 'engineers')) S.engineers++; if (S.orders.length > 2 && S.workers < G.staffMax(S, 'workers')) S.workers += 2; }
    G.tick(S); for (const e of S.inbox) if (e.type === 'broke') { broke++; if (!S.rescues.loan) G.rescue(S, 'loan'); else if (!S.rescues.investor) G.rescue(S, 'investor'); else G.giveUp(S); } S.inbox = [];
    for (const m of S.models) if (m.phase === 'test' && !m.job) for (const id of G.testsOf(m)) if (!G.canTest(S, m, id)) { const c = D.TESTS[id].cond; G.planTest(S, m, id, c === 'schnee' || c === 'kalt' ? 'frost' : c === 'regen' ? 'kap' : m.at !== 'home' ? 'home' : undefined); break; }
    for (const q of [...S.inquiries]) { let p = q.guess; for (let k = 0; k < 3 && S.inquiries.includes(q); k++) { const r = G.bid(S, q, p); p = r.r === 'counter' ? r.price : p * .9; } }
    assert.ok(Number.isFinite(S.cash));
  }
  return { diff, seed, broke, over: S.over, t, del: S.delivered, eng: S.engineers, work: S.workers, sold: S.models.map(m => m.name + ':' + m.sold).join(' '), share: Object.keys(D.SEGMENTS).map(k => k + ' ' + Math.round(G.marketShare(S, k).me * 100)).join(' '), h: S.hist.length && S.hist.filter((_, i) => i % 12 === 0).map(x => Math.round(x / 1000)).join(' ') };
}
for (const [d, s] of [['normal', 3], ['normal', 8], ['schwer', 4], ['leicht', 5]]) console.log(JSON.stringify(lang(d, s, 17)));
console.log('OK Jets');

/* ---------- Triebwerkssparte ---------- */
{
  const M = await import('../js/motor.js'), S = G.newGame({ name: 'M', loc: 'mitte', diff: 'normal', seed: 6 }); S.cash = 2e7; S.engineers = 40; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1; S.day = 11 * 365;
  for (const [n, x] of [['kolben', {}], ['kolben', { zyl: 9, hub: 2.9 }], ['tp', {}], ['tp', { luft: 19 }], ['jet', {}], ['jet', { luft: 92, druck: 8 }], ['fan', {}], ['fan', { luft: 70, druck: 13, tmat: 'legierung', temp: 1280, kammer: 'ring' }]]) { const e = M.engineStats({ ...M.freshEngine(n), ...x }, S); console.log(n, JSON.stringify(x), { kw: e.kw, kn: e.kn, sfc: e.sfc, mass: e.mass, dia: e.dia, prop: e.prop, noise: e.noise, cost: e.cost, value: e.value, life: e.life, over: +e.over.toFixed(2), dev: M.engineDev(e), tage: Math.round(e.effort / 30) }, e.warns); assert.ok(!e.block); assert.ok(e.value > e.cost, n); }
  const hot = M.engineStats({ ...M.freshEngine('jet'), temp: 1300 }, S), cool = M.engineStats(M.freshEngine('jet'), S); assert.ok(hot.kn > cool.kn && hot.life < cool.life && hot.over > cool.over, 'heiß = stark, aber riskant');
  const b1 = M.engineStats({ ...M.freshEngine('fan'), neben: .5 }, S), b2 = M.engineStats({ ...M.freshEngine('fan'), neben: 1.4 }, S); assert.ok(b2.sfc < b1.sfc && b2.noise < b1.noise && b2.dia > b1.dia, 'Nebenstrom');
  assert.match(M.startEngine(S, { ...M.freshEngine('fan'), name: 'A' }), /Triebwerkswerk/); S.halls.push({ b: 'motoren', n: 0, p: 1 }); const d = { ...M.freshEngine('fan'), name: 'Adler 1', temp: 1180 }; assert.equal(M.startEngine(S, d), null);
  let days = 0, x = S.engines[0]; while (x.phase !== 'serie' && days++ < 2500) { G.tick(S); S.inbox = []; for (const t of Object.keys(D.BENCH)) if (x.tests[t] !== 'ok') { M.bench(S, x.id, t); break; } } assert.equal(x.phase, 'serie'); console.log('Adler', { days, fails: x.fails, rel: x.rel });
  const p = G.fresh('business'), a = G.computeStats({ ...p, engine: 'f16' }, S), c = G.computeStats({ ...p, engine: 'x' + x.id }, S); assert.ok(c.matTotal < a.matTotal, 'selbst gebaut ist günstiger');
  x.offer = true; const c0 = x.sold; let sum = 0; for (let i = 0; i < 365 * 3; i++) { G.tick(S); S.inbox = []; if (i % 30 === 0) sum += S.engIncome || 0; } console.log('Verkauf in 3 Jahren', x.sold - c0, 'Gewinn', sum); assert.ok(x.sold > c0);
  const s2 = JSON.parse(JSON.stringify(S)); G.migrate(s2); assert.ok(D.ENGINES['x' + x.id].own);
}
console.log('OK Triebwerke');

/* ---------- Airliner ---------- */
{
  const S = G.newGame({ name: 'A', loc: 'mitte', diff: 'normal', seed: 6 }); S.cash = 5e8; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1; S.day = 20 * 365; S.engineers = 150;
  const show = (n, d) => { d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30; console.log(n, JSON.stringify({ sitze: d.seats, t: Math.round(s.mtow / 100) / 10, leer: Math.round(s.oew / 100) / 10, km: s.range | 0, kmh: s.cruise | 0, bahn: s.runway, steig: +s.climb.toFixed(1), fracht: s.freeCargo, max: s.cargoMax, sk: +s.seatKm.toFixed(2), arbeit: s.labor, kosten: c | 0, entw: G.devCost(s, d, S), jahre: +(G.devEffort(s, d, S) / G.teamPower(S, s) / 365).toFixed(1), wert: Object.fromEntries(Object.keys(D.SEGMENTS).map(k => [k, +(G.valueFor(k, d, s, S) / c).toFixed(2)]).filter(x => x[1] > 0)) }), s.block, s.warns.map(w => w.t)); return s; };
  for (const p of ['kurzjet', 'langjet', 'grossraum']) { const d = G.fresh(p), s = show(p, d); assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p);
    const m = { id: 77, d, s, price: 2e6, built: 30, phase: 'serie', name: p }; S.models = [m]; for (const v of Object.keys(G.VARIANTS)) { const q = G.variant(S, m, v), x = show('  ' + v, q); assert.equal(x.block.length, 0, p + v); assert.ok(G.devCost(x, q, S) < G.devCost(s, d, S) * .7); } }
  const S2 = G.newGame({ name: 'A', loc: 'mitte', diff: 'normal', seed: 6 }); S2.rivals.length = 3; G.migrate(S2); assert.equal(S2.rivals.length, 4); for (const r of S2.rivals) for (const k of Object.keys(D.SEGMENTS)) for (const y of [1960, 1972]) assert.equal(G.computeStats(G.rivalDesign({ seg: k, y, s: 5 }), null).block.length, 0, k + y);
}
console.log('OK Airliner');

/* ---------- Staatsaufträge ---------- */
{
  const S = G.newGame({ name: 'St', loc: 'mitte', diff: 'normal', seed: 9 }); S.cash = 5e7; S.day = 14 * 365; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1; for (const b of ['gross', 'mega']) S.halls.push({ b, n: 0, p: 1 }); S.big = [null, null, null]; S.mega = [null, null, null]; S.workers = 120;
  for (const p of ['mtrainer', 'mtransport', 'jettrainer', 'jaeger']) { const d = G.fresh(p); d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S); console.log(p, { wx: d.wx, mtow: s.mtow, oew: s.oew, vmax: s.vmax | 0, cruise: s.cruise | 0, range: s.range | 0, bahn: s.runway, steig: +s.climb.toFixed(1), margin: s.margin | 0, fracht: s.freeCargo, kosten: s.matTotal + s.labor * 21, arbeit: s.labor, entw: G.devCost(s, d, { models: [1] }) }, s.warns.map(w => w.t), s.block); assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p); for (const k of Object.keys(D.SEGMENTS)) assert.equal(G.valueFor(k, d, s, S), 0);
    if (p === 'jaeger') { const a = G.computeStats({ ...d, ab: true }, S); console.log('mit Nachbrenner', a.vmax | 0, a.runway, a.climb.toFixed(0)); assert.ok(a.vmax > 1150 && a.vmax > s.vmax && a.runway <= s.runway); } }
  for (const r of ['t:m7', 't:c9']) for (const k of ['militaer', 'see']) if (G.base(S, r).kits.includes(k) && G.kitWorks(S, r, k)) { const q = G.kitStats(S, r, k); console.log(r, k, q.s.range | 0, q.s.runway, q.s.freeCargo, q.s.matTotal, q.s.margin | 0); }
  const seen = {}; let won = 0, lost = 0; for (let i = 0; i < 9000; i++) { G.tick(S); S.inbox = []; S.cash = 5e7; S.rep = 70; S.inquiries = []; for (const t of S.tenders) { const T = D.TENDERS[t.kind]; seen[t.kind] = 1; if (!t.in) assert.equal(G.joinTender(S, t.id), null); if (t.phase !== 'offen') continue;
      let m = G.tenderModels(S, t).find(m => G.fits(t, m.d, m.s).ok); if (!m && T.prof) { const d = G.fresh(T.prof); d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S); m = { id: S.nextId++, name: t.kind, d, s, phase: 'serie', cert: S.day, tests: {}, flaws: [], found: [], built: 0, sold: 0, fix: 0, price: 0 }; if (!G.fits(t, d, s).ok) seen['!' + t.kind] = [G.yearOf(S) | 0, JSON.stringify(G.fits(t, d, s).rows.filter(r => !r.ok))]; else S.models.push(m); }
      if (!m && T.kit) { const q = G.kitStats(S, 't:m7', T.kit); if (!G.fits(t, q.d, q.s).ok) { console.log('Umbau passt nicht', t.kind, JSON.stringify(G.fits(t, q.d, q.s).rows)); continue; } m = { id: S.nextId++, name: t.kind, kit: T.kit, ref: 't:m7', d: q.d, s: q.s, phase: 'serie', cert: S.day, tests: {}, flaws: [], found: [], built: 0, sold: 0, fix: 0, price: 0 }; S.models.push(m); }
      if (m && G.fits(t, m.d, m.s).ok) { const c = G.tenderChance(S, t, m); assert.ok(c > 0 && c < 1); assert.ok(G.tenderPrice(S, t, m) > G.fullCost(S, m), t.kind + ' lohnt'); G.submitTender(S, t.id, m.id); } } }
  console.log(seen, S.staat, S.models.filter(m => m.sold).map(m => m.name + ':' + m.sold).join(' ')); assert.ok(S.staat.won > 3 && S.models.some(m => m.sold > 5));
  const mt = S.models.find(m => m.d.mil === 'transport' && !m.kit); if (mt) { const v = G.variant(S, mt, 'zivil'); assert.ok(!v.mil && G.valueFor('fracht', v, G.computeStats(v, S), S) + G.valueFor('gfracht', v, G.computeStats(v, S), S) > 0, 'Zivilversion'); }
}
console.log('OK Staat');

/* ---------- Großprojekte ---------- */
{
  const S = G.newGame({ name: 'G', loc: 'mitte', diff: 'normal', seed: 9 }); S.cash = 9e8; S.day = 40 * 365; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1;
  const show = (n, d) => { d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30; console.log(n, JSON.stringify({ wx: d.wx, sitze: d.seats, t: +(s.mtow / 1000).toFixed(1), leer: +(s.oew / 1000).toFixed(1), kmh: s.cruise | 0, km: s.range | 0, bahn: s.runway, steig: +s.climb.toFixed(1), margin: s.margin | 0, kosten: +(c / 1e6).toFixed(2), arbeit: s.labor, entw: +(G.devCost(s, d, S) / 1e6).toFixed(1), jahre: +(G.devEffort(s, d, S) / 180 / 365 * 1.0).toFixed(1), wert: Object.fromEntries(Object.keys(D.SEGMENTS).map(k => [k, +(G.valueFor(k, d, s, S) / c).toFixed(2)]).filter(x => x[1])) }), s.warns.map(w => w.t), s.block); return s; };
  for (const p of ['ueber', 'doppel']) { const d = G.fresh(p), s = show(p, d); assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p); show(p + ' cfk', { ...G.fresh(p), mats: { rumpf: p === 'ueber' ? 'titan' : 'cfk', fluegel: 'cfk', leitwerk: 'cfk' } }); }
  show('kurzjet cfk', { ...G.fresh('kurzjet'), mats: { rumpf: 'cfk', fluegel: 'cfk', leitwerk: 'cfk' } });
  for (const b of ['gross', 'mega', 'zweig']) { assert.equal(G.build(S, b), null, b); for (let i = 0; i < 310; i++) { G.tick(S); S.inbox = []; S.cash = 9e8; } } assert.equal(S.mega.length, 6); assert.equal(S.big.length, 6);
  const d = G.fresh('kurzjet'); d.wx = G.autoBalance(d, S); S.models.push({ id: 900, name: 'Schau', d, s: G.computeStats(d, S), phase: 'serie', cert: S.day, tests: {}, flaws: [], found: [], built: 0, sold: 0, fix: 0, price: 0 }); let n = 0; for (let i = 0; i < 1500; i++) { G.tick(S); S.cash = 9e8; if (S.inbox.some(e => e.type === 'schau')) { const r = S.rep; assert.equal(G.presentShow(S, 900), null); assert.ok(S.rep >= r); n++; } S.inbox = []; } assert.ok(n >= 1 && n <= 3, 'Schau ' + n);
}
console.log('OK Großprojekte');

/* ---------- Hubschrauber ---------- */
{
  const S = G.newGame({ name: 'H', loc: 'mitte', diff: 'normal', seed: 9 }); S.cash = 9e7; S.day = 14 * 365; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1;
  const show = (n, d) => { d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30; console.log(n, JSON.stringify({ wx: d.wx, t: s.mtow, leer: s.oew, kw: s.kw | 0, ratio: +s.ratio.toFixed(2), last: +s.load.toFixed(2), schwebe: s.hover, kmh: s.cruise | 0, km: s.range | 0, steig: +s.climb.toFixed(1), margin: s.margin | 0, fracht: s.freeCargo, max: s.cargoMax, kosten: c | 0, arbeit: s.labor, entw: G.devCost(s, d, S), wert: Object.fromEntries(Object.keys(D.SEGMENTS).map(k => [k, +(G.valueFor(k, d, s, S) / c).toFixed(2)]).filter(x => x[1])) }), s.warns.map(w => w.t), s.block); return s; };
  for (const p of ['hleicht', 'hmittel', 'hlast']) { const s = show(p, G.fresh(p)); assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p); } show('koax', { ...G.fresh('hmittel'), heli: 'koax', len: 9.5 });
  const a = G.computeStats(G.fresh('hmittel'), S), b = G.computeStats({ ...G.fresh('hmittel'), span: 12 }, S); assert.ok(b.hover < a.hover, 'Kleiner Rotor schwebt schlechter');
  for (const r of S.rivals) for (const seg of ['rettung', 'offshore', 'kran']) for (const y of [1954, 1970]) assert.equal(G.computeStats(G.rivalDesign({ seg, y, s: 4711 + y }), S).block.length, 0, seg);
  const d = G.fresh('hmittel'); d.name = 'Libelle'; d.wx = G.autoBalance(d, S); assert.equal(G.startProject(S, d), null); S.engineers = 40; S.workers = 60; const m = S.models[0];
  for (let i = 0; i < 2600 && m.sold < 3; i++) { G.tick(S); S.inbox = []; S.cash = 9e7; if (m.phase === 'test' && !m.job) for (const id of G.testsOf(m)) if (!G.canTest(S, m, id)) { const c = D.TESTS[id].cond; G.planTest(S, m, id, c === 'schnee' || c === 'kalt' ? 'frost' : c === 'regen' ? 'kap' : undefined); break; } for (const q of [...S.inquiries]) G.bid(S, q, q.guess * .9); } assert.ok(m.sold >= 3, 'Hubschrauber verkauft ' + m.phase + JSON.stringify(m.tests));
}
console.log('OK Hubschrauber');

/* ---------- Zukunft ---------- */
{
  const S = G.newGame({ name: 'Z', loc: 'mitte', diff: 'normal', seed: 9 }); S.cash = 9e8; S.day = 82 * 365; for (const k of Object.keys(D.RESEARCH)) if (k !== 'akku2') S.research.done[k] = 1;
  const show = (n, d) => { d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30; console.log(n, JSON.stringify({ wx: d.wx, sitze: d.seats, t: s.mtow, leer: s.oew, kmh: s.cruise | 0, km: s.range | 0, bahn: s.runway, schwebe: s.hover, steig: +s.climb.toFixed(1), margin: s.margin | 0, db: s.noise | 0, sk: +s.seatKm.toFixed(2), kosten: c | 0, arbeit: s.labor, entw: G.devCost(s, d, S), wert: Object.fromEntries(Object.keys(D.SEGMENTS).map(k => [k, +(G.valueFor(k, d, s, S) / c).toFixed(2)]).filter(x => x[1])) }), s.warns.map(w => w.t), s.block); return s; };
  for (const p of Object.keys(D.PROFILES).filter(p => D.PROFILES[p].zk)) { const s = show(p, G.fresh(p)); assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p); for (const k in s) if (typeof s[k] === 'number') assert.ok(Number.isFinite(s[k]), p + ' ' + k); }
  const a = G.computeStats(G.fresh('eregio'), S).range; S.research.done.akku2 = 1; assert.ok(G.computeStats(G.fresh('eregio'), S).range > a * 1.5); for (const y of [2024, 2040]) assert.equal(G.computeStats(G.rivalDesign({ seg: 'taxi', y, s: 99 }), S).block.length, 0);
  show('kurzjet 2032', G.fresh('kurzjet')); show('doppel 2032', G.fresh('doppel'));
}
console.log('OK Zukunft');

/* ---------- Landeklappen ---------- */
{
  const S = G.newGame({ name: 'K', loc: 'mitte', diff: 'normal', seed: 3 });
  for (const p of ['schule', 'linie', 'regiojet', 'kurzjet', 'langjet', 'grossraum']) {
    const r = Object.keys(D.KLAPPEN).map(klappen => G.computeStats({ ...G.fresh(p), klappen }, S)); console.log(p, r.map(s => `${s.runway} m, ${s.oew} kg, ${s.matTotal} Kr, ${s.range | 0} km`).join(' | '));
    assert.ok(r[0].runway > r[1].runway && r[1].runway > r[2].runway && r[0].oew < r[1].oew && r[1].oew < r[2].oew && r[0].matTotal < r[1].matTotal && r[1].matTotal < r[2].matTotal, p);
  }
  const d = G.fresh('linie'); assert.equal(G.klappenArt(d, S), 'einfach'); S.research.done.klappen = 1; assert.equal(G.klappenArt(d, S), 'spalt'); S.cash = 1e7; d.name = 'K'; d.wx = G.autoBalance(d, S); assert.equal(G.startProject(S, d), null); assert.equal(S.models[0].d.klappen, 'spalt');
}
console.log('OK Klappen');

/* ---------- Führungskräfte ---------- */
{
  const T = await import('../js/team.js'), S0 = G.newGame({ name: 'T', loc: 'mitte', diff: 'normal', seed: 21 });
  assert.equal(T.wirkung(S0).dev, 1); assert.equal(T.lohn(S0), 0); const alt = JSON.parse(JSON.stringify(S0)); delete alt.team; delete alt.deleg; G.migrate(alt); assert.deepEqual(alt.team, { ing: null, werk: null, vk: null });
  for (let d = 0; d < 36500; d += 120) for (const r of ['ing', 'werk', 'vk']) { const L = T.bewerber({ ...S0, day: d, weg: [] }, r); assert.equal(L.length, 3); assert.equal(new Set(L.map(p => p.name)).size, 3); assert.equal(new Set(L.map(p => p.zug)).size, 3); for (const p of L) assert.ok(p.lohn > 500 && p.alter < 60 && T.gesicht(p).length > 500 && !T.gesicht(p).includes('undefined')); }
  // Dieselbe Firma dreimal: Spieler macht alles selbst, mit Führungskräften an seiner Seite, oder er gibt alles ab
  const lauf = (seed, art, st = 2, jahre = 9) => { const S = G.newGame({ name: 'T', loc: 'mitte', diff: 'normal', seed }); S.cash = 9e5; const d = G.fresh('schule'); d.name = 'Spatz'; d.wx = G.autoBalance(d, S); assert.equal(G.startProject(S, d), null); S.engineers = 8; S.workers = 14; T.regel(S).rest = 250000;
    if (art) for (const r of ['ing', 'werk', 'vk']) { const p = T.bewerber(S, r)[st - 1]; assert.equal(T.einstellen(S, r, p.id), null); } if (art === 'ab') for (const a of Object.keys(T.AUFGABEN)) S.deleg[a] = true;
    let zweit = 0; for (let i = 0; i < jahre * 365 && !S.over; i++) { G.tick(S); S.inbox = []; assert.ok(Number.isFinite(S.cash)); if (i === 1100) { const e = G.fresh('reise'); e.name = 'Star'; e.wx = G.autoBalance(e, S); zweit = G.startProject(S, e); }
      if (art !== 'ab') { for (const m of S.models) if (m.phase === 'test' && !m.job) for (const id of G.testsOf(m)) if (!G.canTest(S, m, id)) { const c = D.TESTS[id].cond; G.planTest(S, m, id, c === 'schnee' || c === 'kalt' ? 'frost' : c === 'regen' ? 'kap' : undefined); break; }
        for (const q of [...S.inquiries]) if (q.will > T.kosten(S, q) * 1.2) G.bid(S, q, Math.floor(q.will * .99)); if (i % 30 === 0) { const X = { ...S, team: { werk: { name: '', log: [] } } }; T.personal(X); S.workers = X.workers; S.cash = X.cash; } } }
    return { zweit, kasse: Math.round(S.cash), umsatz: Math.round(S.revenue), serie: S.models.map(m => m.cert), verkauft: S.models.map(m => m.sold), fo: Object.keys(S.research.done).length, leute: S.workers, tat: S.tat, ruf: Math.round(S.rep), spaet: S.orders.filter(o => o.due < S.day).length }; };
  for (const s of [3, 8, 21, 40]) for (const [a, st] of [['', 0], ['bei', 2], ['ab', 1], ['ab', 2]]) { const r = lauf(s, a, st); console.log(s, a || 'allein', st, JSON.stringify(r)); if (a === 'ab') { assert.ok(r.serie.every(Boolean)); assert.ok(r.verkauft[0] > 10); } }
  // Ruhestand, Erfahrung, Entlassung
  const R = G.newGame({ name: 'R', loc: 'mitte', diff: 'normal', seed: 5 }); R.cash = 9e7; T.einstellen(R, 'ing', T.bewerber(R, 'ing')[0].id); const st = R.team.ing.stern; R.team.ing.ep = 1459; G.tick(R); assert.equal(R.team.ing.stern, st + 1); R.team.ing.alter = 66; G.tick(R); assert.equal(R.team.ing, null); assert.ok(R.inbox.some(e => e.go === 'team'));
  T.einstellen(R, 'vk', T.bewerber(R, 'vk')[0].id); R.deleg.verkauf = true; assert.ok(T.abgegeben(R, 'verkauf')); T.entlassen(R, 'vk'); assert.ok(!T.abgegeben(R, 'verkauf') && !R.deleg.verkauf);
}
console.log('OK Führungskräfte');

/* ---------- Wasserflugzeuge ---------- */
{
  const { film, uebergabe } = await import('../js/flug.js'), S = G.newGame({ name: 'W', loc: 'mitte', diff: 'normal', seed: 4 }); S.cash = 9e8; S.day = 12 * 365; for (const k of ['schwimmer', 'flugboot', 'ganzmetall', 'fahrwerk', 'turboprop', 'klappen', 'druckkabine']) S.research.done[k] = 1;
  for (const p of ['busch', 'boot', 'loesch']) for (const amph of [false, true]) { const d = G.fresh(p); d.amph = amph; d.wx = G.autoBalance(d, S); const s = G.computeStats(d, S), c = s.matTotal + s.labor * G.wageWork(S) / 30, seg = { busch: 'busch', boot: 'insel' }[p]; assert.equal(s.block.length, 0, p); assert.ok(!s.warns.some(w => w.bad), p); if (seg) { const q = G.valueFor(seg, d, s, S) / c; console.log(p, amph, s.wasser, s.runway, q.toFixed(2)); assert.ok(q > 1.4 && q < 2.4, p); } assert.equal(G.valueFor('airline', d, s, S) > 0, p !== 'loesch' && amph);
    const u = { len: d.len, span: d.span, ground: 2.9, kiel: 2.3, tief: .5, gearZ: 1.6, gearX: [0, 3], belly: 2.3 };
    for (const [t, w, r] of [['erstflug', 'klar', 'ok'], ['seegang', 'wolkig', 'ok'], ['seegang', 'wolkig', 'flaw'], ['regen', 'regen', 'flaw'], ['schnee', 'schnee', 'ok'], ['stall', 'klar', 'ok'], ['erstflug', 'klar', 'grounded'], ['erstflug', 'klar', 'crash'], ['schau', 'klar', 'ok']]) for (let sd = 1; sd < 12; sd++) { const f = film(d, s, u, t, w, r, sd); for (const q of f.S) { for (const b of q.B) assert.ok(b.every(Number.isFinite), `${p} ${t}`); if (q.see) assert.ok(q.B.every(b => b[1] > 1 && Math.abs(b[3]) < .6), `${p} ${t} ${q.art} taucht`); if (q.art === 'start') assert.ok(q.ev.some(e => e[0] === 'ab'), `${p} ${amph} ${t} ${sd} hebt ab`); if (q.art === 'landung') assert.ok(q.ev.some(e => e[0] === 'auf'), `${p} ${t} ${sd} setzt auf`); } }
    const h = uebergabe(d, s, u, 'klar', 3, { x: 0, tor: 16, bahn: 92 }); assert.equal(h.S.some(q => q.see), !amph); }
  // Ohne Wasserplatz geht nichts, danach durch alle Tests bis zum Verkauf
  const d = G.fresh('busch'); d.name = 'Reiher'; d.wx = G.autoBalance(d, S); assert.match(G.startProject(S, d), /Wasserplatz/); S.halls.push({ b: 'hafen', n: 0, p: 1 }); assert.equal(G.startProject(S, d), null); S.engineers = 30; S.workers = 40; const m = S.models[0]; assert.ok(G.testsOf(m).includes('seegang') && !G.testsOf(m).includes('abbruch'));
  for (let i = 0; i < 2600 && m.sold < 3; i++) { G.tick(S); S.inbox = []; S.cash = 9e8; if (m.phase === 'test' && !m.job) for (const id of G.testsOf(m)) if (!G.canTest(S, m, id)) { const c = D.TESTS[id].cond; G.planTest(S, m, id, c === 'schnee' || c === 'kalt' ? 'frost' : c === 'regen' ? 'kap' : undefined); break; } for (const q of [...S.inquiries]) { assert.equal(q.seg, 'busch'); G.bid(S, q, Math.floor(q.will)); } } assert.ok(m.sold >= 3);
  for (let y = 1950; y < 2030; y += 7) for (const seg of ['busch', 'insel']) for (let s = 0; s < 8; s++) assert.equal(G.computeStats(G.rivalDesign({ seg, y, s: s * 977 + y }), S).block.length, 0, seg + y);
}
console.log('OK Wasserflugzeuge');

/* ---------- Triebwerke und Fahrwerk frei anordnen ---------- */
{
  const An = await import('../js/anordnung.js'), { film, uebergabe } = await import('../js/flug.js'), S = G.newGame({ name: 'A', loc: 'mitte', diff: 'normal', seed: 4 }); S.cash = 9e9; S.day = 18 * 365; for (const k of Object.keys(D.RESEARCH)) S.research.done[k] = 1;
  const bau = (p, o) => { const d = Object.assign(G.fresh(p), o); if (d.mot) An.anpassen(d); d.mats = { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' }; d.wx = G.autoBalance(d, S); return [d, G.computeStats(d, S)]; };
  // Übernommene Anordnung rechnet fast wie die feste
  for (const p of ['schule', 'linie', 'regiojet', 'kurzjet', 'langjet']) { const [d, a] = bau(p, {}), [, b] = bau(p, { mot: An.ausNorm(d) }); assert.ok(Math.abs(a.mtow / b.mtow - 1) < .01 && Math.abs(a.range / b.range - 1) < .02, p); assert.equal(b.block.length, 0, p); }
  const M = { dc3: ['linie', { len: 19.5, dia: 2.3, span: 29, chord: 3, seats: 21, fw: { t: 'sporn', x: 0, z: 0 }, mot: { n: 0, f: [.24], o: false, h: 0, s: 0 } }, 2], ju52: ['linie', { len: 17, dia: 1.9, span: 27, chord: 3, seats: 16, fw: { t: 'sporn', x: 0, z: 0 }, mot: { n: 1, f: [.3], o: false, h: 0, s: 0 } }, 3], md11: ['grossraum', { mot: { n: 0, f: [.34], o: false, h: 0, s: 2 } }, 3], acht: ['langjet', { mot: { n: 0, f: [.22, .4, .58, .76], o: false, h: 0, s: 0 } }, 8], sport: ['schule', { fw: { t: 'sporn', x: 0, z: 0 } }, 1] };
  for (const [n, [p, o, z]] of Object.entries(M)) { const [d, s] = bau(p, o); console.log(n, d.engCount, s.runway, Math.round(s.range), s.margin | 0, s.rad?.toFixed(2)); assert.equal(d.engCount, z); assert.equal(s.block.length, 0, n + s.block); assert.ok(!s.warns.some(w => ['fahrwerk', 'schwerpunkt'].includes(w.id)), n);
    const sp = d.fw ? .16 : 0, dist = d.len * .55, u = { len: d.len, span: d.span, ground: d.dia * .5 + 1, gearZ: d.span * .1, gearX: [.4, .4 + (sp ? -dist : d.len * .35)], belly: d.dia / 2, sporn: sp, jet: s.jet };
    for (const [t, w, r] of [['erstflug', 'klar', 'ok'], ['abbruch', 'klar', 'ok'], ['regen', 'regen', 'flaw'], ['erstflug', 'klar', 'grounded'], ['erstflug', 'klar', 'crash']]) for (let sd = 1; sd < 8; sd++) { const f = film(d, s, u, t, w, r, sd); for (const q of f.S) { assert.ok(q.B.every(b => b.every(Number.isFinite) && Math.abs(b[3]) < .7), `${n} ${t} ${q.art}`); if (q.art === 'start') assert.ok(q.ev.some(e => e[0] === 'ab'), `${n} ${t} hebt ab`); if (q.art === 'landung') assert.ok(q.ev.some(e => e[0] === 'auf'), n); } }
    assert.ok(uebergabe(d, s, u, 'klar', 3, { x: 0, tor: 16, bahn: 92 }).S.every(q => q.B.every(b => b.every(Number.isFinite)))); }
  const id = (o, p = 'linie') => bau(p, o)[1].warns.map(w => w.id), bl = (o, p = 'linie') => bau(p, o)[1].block.length;
  assert.ok(id({ fw: { t: 'sporn', x: 2, z: 0 } }).includes('fahrwerk')); assert.ok(id({ fw: { t: 'bug', x: -2, z: 0 } }).includes('fahrwerk')); assert.ok(id({ fw: { t: 'bug', x: 0, z: -1 } }).includes('spur')); assert.ok(bl({ mot: { n: 0, f: [.1], h: 0, s: 0 } })); assert.ok(bl({ mot: { n: 0, f: [.4, .45], h: 0, s: 0 } })); assert.ok(bl({ mot: { n: 0, f: [], h: 0, s: 0 } }));
}
console.log('OK Anordnung');

/* ---------- Ansprüche, Veralten, Produktionsende ---------- */
{
  const An2 = await import('../js/anspruch.js'), S = G.newGame({ name: 'M', loc: 'mitte', diff: 'normal', seed: 12 }), tag = y => Math.round((y - 1950) * 365.25 - 59), mu = (id, p, y, o = {}) => { const d = { ...G.fresh(p), ...o }; d.wx = G.autoBalance(d, S); const m = { id, name: p, d, s: G.computeStats(d, S), phase: 'serie', cert: tag(y), built: 20, sold: 20, price: 1e5, flaws: [], q: .9, tests: {}, p: 0 }; S.models.push(m); return m; };
  for (const a of An2.ANSPRUECHE) for (const k of Object.keys(a.seg)) assert.ok(D.SEGMENTS[k], k);
  const zeile = {}; for (const [p, y0] of [['linie', 1952], ['schule', 1951], ['regio', 1955], ['kurzjet', 1966], ['langjet', 1959]]) { const m = mu(S.nextId++, p, y0); zeile[p] = [1955, 1965, 1975, 1985, 1995, 2010, 2030].filter(y => y >= y0).map(y => { S.day = tag(y); const t = G.stand(S, m); return `${y}:${t ? t.tot ? 'tot' : t.wert.toFixed(2) : '-'}`; }).join(' '); } console.log(zeile);
  S.day = tag(1952.5); const L = S.models.find(m => m.name === 'linie'); assert.equal(G.stand(S, L).wert, 1); S.day = tag(1990); assert.ok(G.stand(S, L).tot && G.attract(S, 'airline') < .5);
  for (const r of ['ganzmetall', 'funknav', 'turboprop', 'bildschirm', 'laminar', 'winglets']) S.research.done[r] = 1; const v = G.variant(S, L, 'neo'); assert.ok(v.cockpit === 3 && v.mats.rumpf === 'alu' && D.ENGINES[v.engine].type === 'tp'); assert.equal(G.computeStats(v, S).block.length, 0); const N = { ...L, id: 777, name: 'neu', d: v, s: G.computeStats(v, S), cert: S.day }; S.models.push(N); assert.ok(G.stand(S, N).wert > .95, 'modernisiert');
  // Einstellen: offene Bestellung bleibt, Restbestand geht weg, Fixkosten sinken, Flotte stirbt langsam aus, Wiederaufnahme möglich
  S.cash = 1e7; S.stock[777] = 2; S.orders.push({ id: 1, cust: 'X', seg: 'airline', mid: 777, qty: 3, done: 1, price: 1e5, due: S.day + 300 }); const f0 = G.fixedCost(S), c0 = S.cash; assert.equal(G.einstellen(S, 777, 'abschied'), null); for (let i = 0; i < 181; i++) { G.tick(S); S.inbox = []; } assert.ok(N.retired && N.ende && !N.auslauf && !S.inquiries.some(q => q.mid === 777)); assert.ok(G.fixedCost(S) < f0); assert.equal(S.stock[777] || 0, 0);
  for (let i = 0; i < 3000 && S.orders.some(o => o.mid === 777); i++) { G.tick(S); S.inbox = []; S.cash = 1e7; S.workers = 30; } assert.ok(!S.orders.some(o => o.mid === 777), 'Restaufträge'); assert.equal(G.flotte(S, N), N.sold); const e = N.ende; N.ende = S.day - 365 * 26; assert.ok(G.flotte(S, N) < N.sold && G.flotte(S, N) > 0); N.ende = S.day - 365 * 41; assert.equal(G.flotte(S, N), 0); N.ende = e; assert.equal(G.wiederaufnehmen(S, 777), null); assert.ok(!N.retired && G.learn(N) > .6 && G.learn(N) <= 1);
  // Hundert Jahre ohne neue Technik: Warnungen kommen, nichts bricht
  const B = G.newGame({ name: 'H', loc: 'mitte', diff: 'normal', seed: 4 }); B.models.push({ ...L, id: 5, retired: false, altw: 0, cert: 0 }); let w = 0, neu = 0; for (let i = 0; i < 36000; i++) { G.tick(B); w += B.inbox.filter(x => /Jahre gekommen|Niemand will/.test(x.title)).length; neu += B.inbox.filter(x => /Neuer Anspruch/.test(x.t)).length; B.inbox = []; B.cash = 1e7; B.red = 0; B.models[0].flaws = []; } console.log('Warnungen', w, 'neue Ansprüche', neu, 'verkauft', B.models[0].sold); assert.ok(w === 2 && neu >= 2);
}
console.log('OK Ansprüche');

/* ---------- Versuchsflugzeuge ---------- */
{
  const X = await import('../js/versuch.js'), { film } = await import('../js/flug.js'), S = G.newGame({ name: 'V', loc: 'mitte', diff: 'normal', seed: 21 }); S.day = 365 * 2; S.cash = 5e7; S.engineers = 30; S.workers = 40;
  for (const p of ['xschnell', 'xkurz', 'xweit']) { const d = G.fresh(p), W = X.welt(S, d); d.wx = G.autoBalance(d, W); const s = G.computeStats(d, W); console.log(p, s.vmax | 0, 'km/h', s.range | 0, 'km', s.runway, 'm', s.climb.toFixed(0), 'm/s', s.mtow, 'kg', G.protoCost(s), 'Kr', X.neuland(S, d).join(' '), '| Rekorde:', X.schafft(S, s, d).filter(x => x.neu).map(x => x.k).join(' '), '| Warnung:', s.warns.map(w => w.id).join(' ')); assert.equal(s.block.length, 0, p); assert.ok(s.climb > 1);
    for (const r of ['ok', 'flaw', 'crash']) assert.ok(film(d, s, { ground: 1.5, len: d.len, span: d.span, wy: .5 }, 'grenz', 'klar', r).S.length > 1); }
  assert.ok(!S.research.done.strahl); const k0 = JSON.stringify(S.research.done); X.voraus(S); assert.equal(JSON.stringify(S.research.done), k0, 'Spielstand unberührt');
  let verlust = 0, rek = 0; for (let seed = 1; seed < 25; seed++) { const Q = structuredClone(S); Q.seed = seed * 7919; if ('rng' in Q) Q.rng = seed * 7919; const d = G.fresh('xschnell'); d.name = 'X-1'; d.wx = G.autoBalance(d, X.welt(Q, d)); const vor = G.needOf(Q, 'strahl'); assert.equal(G.startProject(Q, d), null); const m = Q.models[0]; assert.ok(m.neu.includes('strahl'));
    for (let i = 0; i < 3000 && m.phase !== 'versuch'; i++) { G.tick(Q); Q.inbox = []; Q.cash = 5e7; if (m.phase === 'test' && !m.job) for (const t of G.testsOf(m)) if (!G.canTest(Q, m, t)) { G.planTest(Q, m, t); break; } }
    assert.equal(m.phase, 'versuch'); assert.ok(G.needOf(Q, 'strahl') / (D.RESEARCH.strahl.effort) < vor / D.RESEARCH.strahl.effort); assert.ok(m.verlust || m.fertig); if (m.verlust) verlust++; else assert.ok(Q.vorwissen.strahl > .1 && Q.vorwissen.strahl <= .55); rek += (m.rekorde || []).length;  assert.equal(Q.inquiries.length, 0);
    const serie = { ...structuredClone(m.d), versuch: false, warversuch: 1, name: 'Serie' }; assert.match(G.startProject(Q, serie), /erforschen/); }
  console.log('verloren', verlust, 'von 24, Rekorde', rek); assert.ok(verlust < 14 && rek > 10);
  S.rekorde = { tempo: { v: 900, name: 'X-1', y: 1952 } }; assert.ok(X.rekord(S, 'tempo').ich); S.day = 365 * 12; assert.ok(!X.rekord(S, 'tempo').ich); const T = []; X.rekordMonat(S, (s, o) => T.push(o)); X.rekordMonat(S, (s, o) => T.push(o)); assert.equal(T.length, 1);
}
console.log('OK Versuchsflugzeuge');
