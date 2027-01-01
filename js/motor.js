// Triebwerkssparte: Kreisprozess, Entwicklung, Prüfstand, Verkauf. Ohne Grafik.
import * as D from './data.js';
import { rnd, yearOf, has, pay, earn, log, built, clamp, fx, rivalOf } from './sim.js';

export const freshEngine = (type = 'kolben') => ({ name: '', type, ...{ kolben: { zyl: 6, hub: 1.3, lade: 1 }, tp: { luft: 9, druck: 8, temp: 1060 }, jet: { luft: 32, druck: 7, temp: 1060 }, fan: { luft: 28, druck: 12, temp: 1080, neben: 1 } }[type], vmat: 'stahl', tmat: 'stahl', kammer: 'rohr' });
export function techOf(S) { const y = yearOf(S); return { druck: clamp(6.5 + (y - 1950) * .55, 6.5, 36), heat: m => D.EMATS[m].heat + (m === 'legierung' ? clamp((y - 1958) * 8, 0, 360) : 0), neben: y < 1969 ? 1.5 : y < 1990 ? 5.5 : 9 }; }
export function elimits(S) { const t = techOf(S); return { ...D.ELIMITS, druck: [4, Math.round(t.druck + 6), .5, ': 1'], neben: [.3, t.neben, .1, ': 1'] }; }

export function engineStats(d, S) {
  const t = techOf(S), y = yearOf(S), vm = D.EMATS[d.vmat], tm = D.EMATS[d.tmat], ch = D.CHAMBERS[d.kammer], warns = []; let e;
  if (d.type === 'kolben') {
    const vol = d.zyl * d.hub, kw = vol * 17.2 * d.lade ** .9, mass = 30 + vol * 15.5 + d.zyl * 2.2 + (d.lade - 1) * 45, over = Math.max(0, d.lade - 1.35) * 1.6 + Math.max(0, d.hub - 2.6) * .25;
    e = { kw, mass, sfc: .318 - (d.zyl >= 6 ? .008 : 0) + (d.lade - 1) * .02, noise: 62 + 8.5 * Math.log10(kw / 20) * 1.6, prop: 1.15 + .078 * Math.sqrt(kw), cost: 620 + mass * 23.5 * (1 + (d.lade - 1) * .35), life: clamp(1.12 - (d.lade - 1) * .55, .5, 1.2), over };
    if (over > 0) warns.push('Sehr hoch belastet: Auf dem Prüfstand drohen Schäden');
  } else {
    const ec = clamp(.82 + (y - 1950) * .0014, .82, .89), T3 = 288 * (1 + (d.druck ** .286 - 1) / ec), w = 1005 * (d.temp * (1 - d.druck ** -.25) * .88 - (T3 - 288)), q = 1005 * (d.temp - T3), f = q / 43e6 / ch.eff, lim = t.heat(d.tmat);
    const over = Math.max(0, (d.temp - lim) / 150) * .55 + Math.max(0, (d.druck - t.druck) / 6) * .35 + (ch.risk || 0); let mass = 3.1 * d.luft ** 1.25 * (.8 + d.druck * .035) * ((vm.mass + 1) / 2) * ch.mass;
    const ok = w > 15000 && q > 1e5; if (!ok) warns.push('So läuft es nicht: Die Turbine bekommt zu wenig Energie für den Verdichter');
    const wn = Math.max(8000, w), life = clamp(1 + (lim - d.temp) / 420, .4, 1.35), cf = (vm.cost + tm.cost) / 2 * (1 + Math.max(0, d.druck - 8) * .012);
    if (d.type === 'tp') { const kw = wn * d.luft * .92 / 1000; mass += kw * .18; e = { type: 'tp', kw, sfc: f * 3600 / (wn * .92 / 1000) * .84, noise: 72 + 9 * Math.log10(kw / 100), prop: 1 + .062 * Math.sqrt(kw), cost: 1850 * mass ** .53 * cf, mass, life, over }; }
    else { const b = d.type === 'fan' ? d.neben : 0, F = Math.sqrt(2 * wn * (1 + b) * (b ? .84 : 1)), kn = F * d.luft / 1000; mass += 5 * d.luft * b; e = { type: 'jet', kn, sfc: f * 3600 / (F / 1000), noise: 92 + 9 * Math.log10(kn) - 9.5 * b ** .6, dia: .125 * Math.sqrt(d.luft * (1 + b)), cost: 2600 * mass ** .53 * cf, mass, life, over }; }
    if (d.temp > lim) warns.push(`Turbine zu heiß: ${D.EMATS[d.tmat].name} verträgt ${fx(Math.round(lim))} K`); if (d.druck > t.druck) warns.push(`Verdichter ist seiner Zeit voraus: bewährt sind heute ${fx(t.druck, 1)} : 1`);
    e.block = !ok;
  }
  for (const k of ['kw', 'mass', 'cost', 'noise']) if (e[k]) e[k] = Math.round(e[k]); for (const k of ['kn', 'prop', 'dia', 'life']) if (e[k]) e[k] = Math.round(e[k] * 100) / 100; e.sfc = Math.round(e.sfc * 1000) / 1000; if (e.kn) e.sfc = Math.round(e.sfc * 10) / 10;
  // Was so ein Triebwerk zugekauft kosten würde
  e.value = Math.round((e.kn ? 72000 * (e.kn / 14) ** .76 * (100 / e.sfc) ** .6 : e.type === 'tp' ? 46000 * (e.kw / 720) ** .85 * (.36 / e.sfc) ** .6 : 19500 * (e.kw / 445) ** .95 * (.3 / e.sfc) ** .6) * (.75 + .25 * e.life) / 100) * 100;
  e.warns = warns; e.effort = Math.round(d.type === 'kolben' ? 180 + e.mass * .9 : (650 + e.mass * 1.5) * (1 + d.druck / 30) * (d.type === 'fan' ? 1.25 : 1)); return e;
}
export const engineDev = e => Math.round((e.effort * 62 + e.cost * 1.5) * (e.type ? 2.4 : 1.2));
export const engine = (S, id) => S.engines.find(x => x.id === id);

// Eigene Triebwerke stehen im Entwurf neben den zugekauften
export function registerEngines(S) {
  for (const k of Object.keys(D.ENGINES)) if (D.ENGINES[k].own) delete D.ENGINES[k];
  for (const x of S.engines) if (x.phase === 'serie') D.ENGINES['x' + x.id] = { ...x.e, warns: undefined, name: x.name, price: x.e.cost, rel: x.rel, own: 1, zyl: x.d.zyl, text: `Eigenes Triebwerk, Zuverlässigkeit ${Math.round(x.rel * 100)} %` };
}
export function startEngine(S, d) {
  const e = engineStats(d, S); if (!built(S, 'motoren')) return 'Dafür brauchst du das Triebwerkswerk.'; if (e.block) return 'So läuft das Triebwerk nicht.'; if (S.engines.some(x => x.phase === 'dev')) return 'Es wird schon ein Triebwerk entwickelt.';
  const c = engineDev(e); if (S.cash < c) return 'Dafür fehlt Geld.'; pay(S, c);
  S.engines.push({ id: S.nextId++, name: d.name, d: structuredClone(d), e, phase: 'dev', p: 0, know: 0, fails: 0, tests: {}, job: null, fix: 0, rel: 0, price: Math.round(e.value * .95 / 100) * 100, offer: false, sold: 0, used: 0 }); log(S, `${d.name}: Triebwerksentwicklung gestartet.`); return null;
}
export const benchRisk = (x, t) => clamp((.13 * D.BENCH[t].stress + x.e.over * D.BENCH[t].stress) * (1 - x.know), .02, .92);
export function bench(S, id, t) { const x = engine(S, id), ks = Object.keys(D.BENCH), i = ks.indexOf(t); if (x.phase !== 'bench' || x.job || x.fix > 0) return 'Der Prüfstand ist gerade nicht bereit.'; if (i && x.tests[ks[i - 1]] !== 'ok') return 'Erst ' + D.BENCH[ks[i - 1]].name; x.job = { t, left: D.BENCH[t].days }; return null; }

export function motorDay(S, eng, say) { // eng = verfügbare Ingenieurtage für Triebwerke
  for (const x of S.engines) {
    if (x.phase === 'dev') { x.p += eng / x.e.effort; if (x.p >= 1) { x.phase = 'bench'; x.p = 0; say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Ab auf den Prüfstand', t: `${x.name} ist fertig gebaut. Jetzt muss es drei Prüfläufe bestehen.`, go: 'motoren' }); } }
    else if (x.fix > 0) { x.fix -= Math.max(1, eng); if (x.fix <= 0) { x.fix = 0; say(S, { type: 'note', kind: 'good', t: `${x.name} ist wieder heil und kann auf den Prüfstand.` }); } }
    else if (x.job && --x.job.left <= 0) {
      const t = x.job.t, B = D.BENCH[t], fail = rnd(S) < benchRisk(x, t); x.job = null;
      if (fail) {
        const why = x.e.over > .3 ? (x.d.type === 'kolben' ? 'Ein Kolben ist durchgebrannt' : 'Die Turbinenschaufeln sind geschmolzen') : ['Ein Lager ist festgegangen', 'Eine Verdichterschaufel ist gebrochen', 'Eine Ölleitung ist gerissen'][Math.floor(rnd(S) * 3)], c = Math.round(x.e.cost * .9); x.fails++; x.know = clamp(x.know + .34, 0, .85); x.fix = Math.round(90 + x.e.effort * .05); x.tests[t] = 'again'; pay(S, c); if (S.research.active) S.research.active.p += 80;
        say(S, { type: 'bench', stop: 1, id: x.id, test: t, result: 'fail', text: `${why}. Die Reparatur kostet ${fx(c)} Kr, aber dein Team weiß jetzt, woran es lag: Das Risiko sinkt deutlich.` }); log(S, `${x.name}: Schaden beim ${B.name}.`, 'bad');
      } else {
        x.tests[t] = 'ok'; x.know = clamp(x.know + .12, 0, .85); const all = Object.keys(D.BENCH).every(k => x.tests[k] === 'ok'); if (all) { x.phase = 'serie'; x.rel = Math.round(clamp(.9 + .025 * Math.min(3, x.fails) + .03 * x.e.life - x.e.over * .16, .6, .99) * 100) / 100; registerEngines(S); S.rep = clamp(S.rep + 2, 0, 100); }
        say(S, { type: 'bench', stop: 1, id: x.id, test: t, result: 'ok', text: all ? `${x.name} ist zugelassen. Du findest es ab sofort im Entwurf unter Antrieb. Zuverlässigkeit: ${Math.round(x.rel * 100)} %.` : `${B.name} bestanden. ${t === 'lauf' ? 'Saubere Messwerte, kein Rattern.' : 'Alles im grünen Bereich.'}` }); log(S, `${x.name}: ${B.name} bestanden.`, 'good');
      }
    }
  }
}
export const CAPACITY = 9000; // kg Triebwerke im Monat
const DEM = { kolben: 9, tp: 2.6, jet: 1.9, fan: 2.8 };
export const appeal = x => clamp(2.05 - 1.12 * x.price / (x.e.value * (.5 + .5 * x.rel)), 0, 1.5);
export function motorMonth(S, say) {
  let cap = CAPACITY * built(S, 'motoren'); for (const x of S.engines) { cap -= x.used * x.e.mass; x.used = 0; } let inc = 0;
  for (const x of S.engines) { x.last = 0; if (x.phase !== 'serie' || !x.offer) continue;
    let n = DEM[x.d.type] * appeal(x) * (.6 + S.rep / 160) * (.75 + rnd(S) * .5); const size = x.d.type === 'kolben' ? clamp(1.3 - x.e.mass / 900, .5, 1.2) : 1; n = Math.floor(n * size + rnd(S)); n = Math.max(0, Math.min(n, Math.floor(cap / x.e.mass))); if (!n) continue;
    cap -= n * x.e.mass; x.sold += n; x.last = n; earn(S, Math.round(n * x.price * (1 - S.investor))); pay(S, n * x.e.cost); inc += n * (x.price - x.e.cost); const r = S.rivals[Math.floor(rnd(S) * S.rivals.length)]; x.buyer = rivalOf(r.id).short; for (const k in r.pow) if (r.pow[k] > .4) r.pow[k] += n * .0005;
    if (rnd(S) < (1 - x.rel) * .22) { const c = Math.round(x.sold * x.e.cost * .02 + 3000); pay(S, c); S.rep = clamp(S.rep - 2, 0, 100); say(S, { type: 'note', kind: 'bad', t: `${x.name}: Kunden melden Ausfälle. Kulanz kostet ${fx(c)} Kr.` }); }
  }
  S.engIncome = inc;
}
