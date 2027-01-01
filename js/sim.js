// Spielkern ohne Grafik. Läuft auch in Node (siehe test/).
import * as D from './data.js';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Zufall (speicherbar) ---------- */
export function rnd(S) {
  S.rng = (S.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
function hash(...n) {
  let h = 2166136261;
  for (const x of n) { h ^= x; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/* ---------- Kalender und Wetter ---------- */
export function dateOf(day) { return new Date(Date.UTC(D.START_YEAR, 2, 1) + Math.floor(day) * 864e5); }
export const monthOf = day => dateOf(day).getUTCMonth();
export function weather(S, site = 'home') {
  const c = site === 'home' ? D.LOCATIONS[S.loc] : D.SITES[site];
  const m = monthOf(S.day), h = hash(S.seed, site === 'home' ? 1 : site.charCodeAt(0), Math.floor(S.day / 2));
  if (h < c.snow[m]) return 'schnee';
  if (h < c.snow[m] + c.rain[m]) return 'regen';
  return h > .72 ? 'klar' : 'wolkig';
}
export function condOk(cond, w) {
  if (cond === 'nacht') return w === 'klar' || w === 'wolkig';
  if (cond === 'klar' || cond === 'trocken') return w === 'klar' || w === 'wolkig';
  return cond === w;
}

/* ---------- Flugwerte ---------- */
export const has = (S, r) => !!(S && S.research.done[r]);

export function computeStats(d, S) {
  const g = 9.81, rho = 1.225, E = D.ENGINES[d.engine], M = D.MATERIALS;
  const n = d.engCount, kw = E.kw * n * (has(S, 'lader') ? 1.1 : 1);
  const area = d.span * d.chord * .92, AR = d.span * d.span / area;
  const wet = Math.PI * d.dia * d.len * .8, tailA = area * (d.tailType === 'V' ? .25 : .29);
  const abreast = d.dia >= 1.95 ? 3 : d.dia >= 1.1 ? 2 : 1;
  const rows = Math.ceil(d.seats / abreast), cabinNeed = rows * (.78 + d.comfort * .1) + .5;
  const cabinHave = d.len * .53 - (n === 1 ? .5 : 0);
  const fuelKg = d.fuel * .72, pax = d.seats * 80, bags = d.seats * 15;
  const vol = Math.max(0, (d.len * .68 - cabinNeed) * Math.PI * (d.dia / 2) ** 2 * .62);
  const cargoMax = Math.max(0, Math.round(vol * 165 - bags));
  const cargo = Math.min(d.cargo, cargoMax);

  const eng = n * E.mass * 1.28, cp = D.COCKPIT[d.cockpit];
  const cabin = d.seats * (9 + d.comfort * 6) + 25 + cp.mass + d.door * 14 + d.seats * 3;
  let mtow = 1200, m = {};
  for (let i = 0; i < 14; i++) {
    const k = Math.pow(mtow / 1000, .22);
    m.fluegel = 6 * area * Math.sqrt(AR / 7) * k * M[d.mats.fluegel].mass * (1 + d.sweep * .006) * (d.wingPos === 'hoch' ? .94 : 1) + (d.winglets ? 9 + area * .2 : 0);
    m.rumpf = 6.1 * wet * k * M[d.mats.rumpf].mass * (1 + d.door * .025);
    m.leitwerk = 5.4 * tailA * k * M[d.mats.leitwerk].mass * (d.tailType === 'T' ? 1.16 : 1);
    m.gear = mtow * (d.retract ? .06 : .046);
    m.oew = m.fluegel + m.rumpf + m.leitwerk + m.gear + eng + cabin;
    mtow = m.oew + pax + bags + fuelKg + cargo;
  }
  const smooth = (M[d.mats.fluegel].smooth + M[d.mats.rumpf].smooth) / 2 * (has(S, 'laminar') ? .92 : 1);
  const noseF = 1.12 - .16 * d.nose, tailF = 1.07 - .1 * d.tail, fineness = d.len / d.dia;
  const fat = fineness < 5.5 ? 1 + (5.5 - fineness) * .09 : 1;
  const f = (area * .0088 * (1 - d.sweep * .004) + wet * .0046 * noseF * tailF * fat + tailA * .0086 * (d.tailType === 'V' ? .88 : 1)) * smooth
    + (d.retract ? .012 : .11 + mtow * .000045) + n * .045 + (d.wingPos === 'hoch' ? .03 : 0) + .02;
  const e = .76 * (d.winglets ? 1.09 : 1), W = mtow * g;
  const speedAt = P => { let v = 60; for (let i = 0; i < 24; i++) { const ind = 2 * W * W / (rho * d.span * d.span * Math.PI * e * v); v = lerp(v, Math.cbrt(Math.max(1, P * 780 - ind) / (.5 * rho * f)), .5); } return v; };
  const vmax = speedAt(kw) * 3.6, cruise = speedAt(kw * .68) * 3.6;
  const burn = kw * .68 * E.sfc / .72; // l/h
  const range = d.fuel * .86 / burn * cruise;
  const cl = (1.5 + (has(S, 'klappen') ? .38 : 0)) * Math.cos(d.sweep * Math.PI / 180) ** 1.4;
  const vs = Math.sqrt(2 * W / (rho * area * cl)), thrust = kw * 600 / (vs * .85);
  const roll = 1.44 * W * W / (g * rho * area * cl * thrust);
  const to = roll * 1.5 + 110, ld = vs * vs * .44 + 130;
  const runway = Math.round(Math.max(to, ld) * 1.15 / 10) * 10;
  const climb = (kw * 720 - (.5 * rho * f * (1.35 * vs) ** 3 + 2 * W * W / (rho * d.span ** 2 * Math.PI * e * 1.35 * vs))) / W;

  // Schwerpunkt: Anteil der Flügeltiefe, 5–32 % Reserve ist gut
  const L = d.len, xw = d.wx * L + .22 * d.chord + Math.tan(d.sweep * Math.PI / 180) * d.span * .2;
  const xe = n === 1 ? .07 * L : d.wx * L - .25;
  const xs = [[m.rumpf, .44 * L], [m.fluegel + m.gear, xw + .16 * d.chord], [m.leitwerk, .93 * L], [eng, xe], [cabin + pax, .4 * L], [bags + cargo, .58 * L], [fuelKg, xw + .1 * d.chord]];
  const cg = xs.reduce((a, [q, x]) => a + q * x, 0) / xs.reduce((a, [q]) => a + q, 0);
  const np = xw + .42 * tailA * (.93 * L - xw) / area;
  const margin = (np - cg) / d.chord * 100;

  const limit = Math.min(M[d.mats.rumpf].maxMtow, M[d.mats.fluegel].maxMtow);
  const mat = ['fluegel', 'rumpf', 'leitwerk'];
  const air = mat.reduce((a, k) => a + m[k], 0);
  const matCost = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].cost, 0) * 13;
  const life = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].life, 0) / air * (has(S, 'korrosion') ? 1.2 : 1);
  const time = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].time, 0) / air;
  const matTotal = Math.round(matCost + n * E.price * 1.05 + cp.cost + d.seats * (70 + d.comfort * 210) + m.gear * (d.retract ? 22 : 9) + d.door * 650 + (d.winglets ? 900 : 0));
  const labor = Math.round((34 + air * .2 * time + n * 14 + d.seats * 2.6 + (d.retract ? 20 : 0)) * (has(S, 'lehrenbau') ? .85 : 1));
  const noise = E.noise + (n - 1) * 3;
  const cost100 = burn * .55 + 14 + matTotal * .00022 / life * 3; // Kr je Flugstunde
  const freeCargo = cargo;

  const warns = [], block = [];
  if (cabinNeed > cabinHave + .01) block.push(`Kabine passt nicht: ${fx(cabinNeed - cabinHave, 1)} m Rumpf fehlen`);
  if (d.cargo > cargoMax) warns.push({ id: 'cargo', t: `Laderaum fasst nur ${cargoMax} kg Fracht` });
  if (margin < 5) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Schwerpunkt zu weit hinten: instabil' });
  if (margin > 34) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Schwerpunkt zu weit vorn: kopflastig' });
  if (mtow > limit) warns.push({ id: 'struktur', bad: 1, t: `Material nur bis ${Math.round(limit)} kg ausgelegt` });
  if (AR > 12) warns.push({ id: 'struktur', bad: 1, t: 'Flügel sehr schlank: biegt sich stark' });
  if (climb < .6) warns.push({ id: 'power', bad: 1, t: 'Zu wenig Leistung: hebt kaum ab' });
  else if (climb < 2) warns.push({ id: 'steigen', t: 'Steigt nur sehr langsam' });
  if (d.cockpit < 1) warns.push({ id: 'cockpit', t: 'Ohne Instrumente keine Zulassung' });
  const prop = E.prop / 2;
  if (n === 2 && d.span / 2 < d.dia / 2 + E.prop + .8) block.push('Flügel zu kurz für zwei Propeller');
  return { area, AR, mtow: Math.round(mtow), oew: Math.round(m.oew), kw, vmax, cruise, range, burn, runway, climb, margin, cg: cg / L, np: np / L, cargoMax, freeCargo, abreast, rows,
    matTotal, labor, life, noise, hour: cost100, seatKm: cost100 / (d.seats * cruise) * 100, warns, block, stall: vs * 3.6, prop, limit };
}
export const fx = (v, n = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

export function autoBalance(d, S) {
  let best = d.wx, err = 1e9;
  for (let w = .2; w <= .55; w += .005) { const e = Math.abs(computeStats({ ...d, wx: w }, S).margin - 17); if (e < err) { err = e; best = w; } }
  return Math.round(best * 1000) / 1000;
}
export const runwayFactor = { klar: 1, wolkig: 1, nacht: 1, regen: 1.15, schnee: 1.4 };
// Anteil der Plätze, die lang genug sind
export const ACCESS = [[380, 1], [600, .86], [800, .7], [1200, .48], [1800, .3], [2800, .13], [4000, .04]];
export function access(r) {
  if (r <= ACCESS[0][0]) return 1;
  for (let i = 1; i < ACCESS.length; i++) if (r <= ACCESS[i][0]) { const [a, x] = ACCESS[i - 1], [b, y] = ACCESS[i]; return lerp(x, y, (r - a) / (b - a)); }
  return .03;
}

/* ---------- Kundenwert ---------- */
export function valueFor(seg, d, s, S) {
  const k = D.DIFF[S.diff].value * (S.market?.[seg] || 1), life = clamp(s.life, .4, 1.3);
  if (seg === 'schule') {
    if (d.seats > 4 || d.engCount > 1) return 0;
    let v = 16200 + (d.seats - 2) * 2600; v *= .72 + .28 * life; v *= clamp(1.28 - (s.hour - 22) * .009, .6, 1.2); v *= clamp(1.25 - (s.stall - 75) * .008, .7, 1.1);
    if (d.cockpit > 0) v *= 1.07; return v * k;
  }
  if (seg === 'privat') {
    if (d.seats > 8) return 0;
    let v = 13500 + Math.min(d.seats, 6) * 3600; v *= clamp(.5 + s.cruise / 430, .7, 1.6); v *= clamp(.72 + s.range / 3200, .75, 1.3); v *= .86 + d.comfort * .13;
    v *= .84 + .16 * life; if (d.cockpit > 1) v *= 1.08; return v * k;
  }
  if (d.seats < 6 || d.cockpit < 1) return 0;
  let v = d.seats * 6900 + s.freeCargo * (30 + d.door * 7) + 9000;
  v *= clamp(1.32 - s.seatKm * .042, .55, 1.2); v *= clamp(.7 + s.range / 2600, .7, 1.15); v *= .76 + .24 * life; v *= clamp(.72 + s.cruise / 1150, .85, 1.1);
  if (d.engCount === 1) v *= .72; if (d.cockpit > 1) v *= 1.08; if (d.comfort === 0) v *= .93;
  return v * k;
}

/* ---------- Spielstand ---------- */
export function newGame({ name, loc, diff, color, color2, seed }) {
  seed = seed ?? (Math.random() * 2 ** 31) | 0;
  const L = D.LOCATIONS[loc];
  return { v: 1, seed, rng: seed, day: 0, name, loc, diff, color, color2, cash: D.DIFF[diff].cash + L.grant, rep: 18,
    engineers: 6, workers: 10, pilot: 0, devShare: .6, tempo: 1, research: { done: {}, active: null }, models: [], orders: [], inquiries: [], stock: {}, line: [null, null, null],
    wish: {}, lost: {}, market: {}, marketEvent: null, matPrice: 1, loan: 0, investor: 0, rescues: {}, red: 0, log: [], inbox: [], nextId: 1, fleet: 0, delivered: 0, revenue: 0,
    guide: 0, miles: {}, nextEvent: 260, hist: [], month: { in: 0, out: 0 }, last: { in: 0, out: 0 }, bestTest: 0, over: false };
}
export const fresh = (profile = 'schule') => ({ name: '', winglets: false, retract: false, mats: { rumpf: 'stahl', fluegel: 'holz', leitwerk: 'holz' }, ...structuredClone(D.PROFILES[profile].d), profile, goal: { ...D.PROFILES[profile].goal } });

export const wageEng = S => Math.round(950 * D.LOCATIONS[S.loc].wage), wageWork = S => Math.round(620 * D.LOCATIONS[S.loc].wage);
export const fixedCost = S => S.engineers * wageEng(S) + S.workers * wageWork(S) + Math.round(D.PILOTS[S.pilot].wage * D.LOCATIONS[S.loc].wage) + 2200 + Math.round(S.loan * .008);
export const pay = (S, x) => { S.cash -= x; S.month.out += x; };
export const earn = (S, x) => { S.cash += x; S.month.in += x; };
export function log(S, t, kind = 'info') { S.log.unshift({ d: Math.floor(S.day), t, kind }); S.log.length = Math.min(S.log.length, 60); }
const say = (S, o) => { S.inbox.push(o); if (o.t) log(S, o.t, o.kind); };
export const model = (S, id) => S.models.find(m => m.id === id);

const mile = (S, id, t) => { if (!S.miles[id]) { S.miles[id] = Math.floor(S.day); S.rep = clamp(S.rep + 3, 0, 100); say(S, { type: 'mile', stop: 1, kind: 'good', title: 'Meilenstein', t }); } };

/* ---------- Entwicklung ---------- */
export function devEffort(s, d, S) { const first = S.models.length === 0; return Math.round((50 + Math.pow(s.mtow, .62) * 2.9 * (d.engCount > 1 ? 1.15 : 1)) * (first ? .7 : 1)); }
export const devCost = (s, d, S) => devEffort(s, d, S) * 55;
export const protoCost = s => Math.round(s.matTotal * 1.9);
export function startProject(S, d) {
  const s = computeStats(d, S); if (s.block.length) return 'Der Entwurf hat noch Fehler.';
  const c = devCost(s, d, S); if (S.cash < c) return 'Dafür fehlt Geld.';
  if (S.models.filter(m => m.phase === 'dev' || m.phase === 'proto').length >= 2) return 'Mehr als zwei neue Projekte schafft dein Team nicht.';
  pay(S, c);
  const m = { id: S.nextId++, name: d.name, d: structuredClone(d), s, phase: 'dev', p: 0, effort: devEffort(s, d, S), tests: {}, flaws: [], found: [], job: null, at: 'home', fix: 0, built: 0, sold: 0, price: Math.round(d.goal?.price || 0) };
  S.models.push(m); log(S, `${m.name}: Detailkonstruktion gestartet.`); if (S.guide < 2) S.guide = 2; return null;
}
function rollFlaws(S, m) {
  const ids = new Set(); m.s.warns.forEach(w => { if (D.FLAWS[w.id]) ids.add(w.id); });
  const relief = clamp(S.models.filter(x => x.phase === 'serie').length * .05, 0, .12);
  for (const k of ['kuehlung', 'flattern', 'trudeln', 'bremsen', 'blendung', 'undicht', 'vereisung']) if (rnd(S) < .27 - relief + (k === 'flattern' && m.d.tailType !== 'std' ? .1 : 0)) ids.add(k);
  m.flaws = [...ids];
}
export function canTest(S, m, id) {
  const T = D.TESTS[id];
  if (m.phase !== 'test') return 'Kein Prototyp bereit';
  if (m.tests[id] === 'ok') return 'Schon bestanden';
  if (m.job) return 'Prototyp ist unterwegs';
  if (m.fix > 0) return 'Mangel wird gerade behoben';
  if (id !== 'erstflug' && m.tests.erstflug !== 'ok') return 'Erst der Erstflug';
  if (T.cockpit && m.d.cockpit < T.cockpit) return 'Braucht ein Instrumenten-Cockpit';
  return null;
}
export function ferryInfo(S, m, site) {
  const L = D.LOCATIONS[S.loc], a = m.at, dist = a === 'home' ? L.dist[site] : site === 'home' ? L.dist[a] : Math.round((L.dist.frost + L.dist.kap) * .8);
  const stops = Math.max(0, Math.ceil(dist / (m.s.range * .85)) - 1);
  return { dist, stops, days: Math.ceil(dist / (m.s.cruise * 5)) + stops + 1, cost: Math.round(900 + dist * (m.s.burn / m.s.cruise) * 1.1 + stops * 450) };
}
export function planTest(S, m, id, ferryTo) {
  const e = canTest(S, m, id); if (e) return e;
  if (ferryTo && ferryTo !== m.at) { const f = ferryInfo(S, m, ferryTo); pay(S, f.cost); m.job = { id, phase: 'ferry', to: ferryTo, left: f.days, total: f.days }; log(S, `${m.name} wird nach ${siteName(S, ferryTo)} überführt.`); }
  else m.job = { id, phase: 'wait' };
  return null;
}
export const siteName = (S, x) => x === 'home' ? D.LOCATIONS[S.loc].name : D.SITES[x].name;
export function cancelJob(S, m) { if (m.job && m.job.phase === 'wait') m.job = null; }
export function goHome(S, m) { if (m.at !== 'home' && !m.job) { const f = ferryInfo(S, m, 'home'); pay(S, f.cost); m.job = { phase: 'ferry', to: 'home', left: f.days, total: f.days }; } }

function finishTest(S, m) {
  const id = m.job.id, T = D.TESTS[id], skill = D.PILOTS[S.pilot].skill, w = m.job.w || 'klar';
  m.job = null;
  const r = { type: 'flight', stop: 1, mid: m.id, test: id, cond: T.cond === 'nacht' ? 'nacht' : T.cond === 'regen' || T.cond === 'schnee' ? T.cond : w, site: m.at };
  if (m.s.climb < .6) { m.tests[id] = 'fail'; r.result = 'grounded'; r.text = 'Das Flugzeug rollt bis zum Bahnende und hebt nicht ab. Es braucht mehr Leistung, mehr Flügel oder weniger Gewicht.'; say(S, r); log(S, `${m.name} hebt nicht ab.`, 'bad'); return; }
  const here = m.flaws.filter(f => D.FLAWS[f].test === id), severe = here.some(f => D.FLAWS[f].severe);
  const warned = m.s.warns.some(x => x.bad);
  const crash = severe ? (warned ? .16 : .035) / skill : 0;
  if (rnd(S) < crash) {
    r.result = 'crash'; r.text = `${D.PILOTS[S.pilot].name} bringt die Maschine gerade noch auf ein Feld und steigt unverletzt aus. Der Prototyp ist verloren. Ursache: ${D.FLAWS[here[0]].name}.`;
    m.flaws = m.flaws.filter(f => !here.includes(f)); m.phase = 'proto'; m.p = 0; m.paid = false; m.at = 'home'; S.rep = clamp(S.rep - 4, 0, 100); say(S, r); log(S, `${m.name}: Prototyp verloren.`, 'bad'); return;
  }
  const seen = here.filter(() => rnd(S) < .5 + skill * .15);
  if (seen.length) {
    m.flaws = m.flaws.filter(f => !seen.includes(f)); m.found.push(...seen);
    m.fix = seen.reduce((a, f) => a + D.FLAWS[f].fix, 0); m.tests[id] = 'again'; bonus(S, 25);
    r.result = 'flaw'; r.text = `Gefunden: ${seen.map(f => D.FLAWS[f].name).join(', ')}. Dein Team behebt das, danach wird der Test wiederholt.`;
  } else {
    m.tests[id] = 'ok'; bonus(S, 12); r.result = 'ok';
    r.text = { erstflug: `${m.name} fliegt! Die Belegschaft jubelt am Zaun.`, stall: 'Die Nase senkt sich sanft, das Flugzeug fängt sich von selbst.', abbruch: `Vollbremsung geschafft. Bestätigte Landebahnlänge: ${fx(m.s.runway)} m.`, nacht: 'Sauber gelandet, die Instrumente sind gut ablesbar.', regen: `Alles dicht. Auf nasser Bahn braucht ${m.name} ${fx(m.s.runway * 1.15)} m.`, schnee: `Kein Eis am Vergaser. Auf Schnee braucht ${m.name} ${fx(m.s.runway * 1.4)} m.` }[id];
  }
  S.inbox.push(r); log(S, `${m.name}: ${T.name} ${r.result === 'ok' ? 'bestanden' : 'mit Mangel'}.`, r.result === 'ok' ? 'good' : 'bad');
  if (id === 'erstflug' && r.result === 'ok') { S.rep = clamp(S.rep + 2, 0, 100); mile(S, 'erstflug', `Dein erstes eigenes Flugzeug ist in der Luft: ${m.name}.`); if (S.guide < 4) S.guide = 4; }
  if (Object.keys(D.TESTS).every(k => m.tests[k] === 'ok')) { m.phase = 'cert'; m.p = 0; m.at = 'home'; log(S, `${m.name}: Alle Tests bestanden. Die Behörde prüft.`); }
}
function bonus(S, x) { if (S.research.active) S.research.active.p += x; else S.research.bank = (S.research.bank || 0) + x; }

/* ---------- Forschung ---------- */
export function startResearch(S, id) {
  const R = D.RESEARCH[id]; if (S.research.active) return 'Es läuft schon ein Projekt.'; if (S.research.done[id]) return 'Schon erforscht.';
  if (R.needs && !S.research.done[R.needs]) return 'Erst ' + D.RESEARCH[R.needs].name; if (S.cash < R.cost) return 'Dafür fehlt Geld.';
  pay(S, R.cost); S.research.active = { id, p: S.research.bank || 0, need: R.effort, rolled: false }; S.research.bank = 0; return null;
}

/* ---------- Werk ---------- */
export const learn = m => Math.max(.58, Math.pow(.9, Math.log2(1 + m.built)));
export const unitLabor = m => m.s.labor * learn(m);
export const unitCost = (S, m) => Math.round(m.s.matTotal * S.matPrice);
export const fullCost = (S, m) => Math.round(unitCost(S, m) + unitLabor(m) * wageWork(S) / 30);
const inLine = (S, mid) => S.line.filter(u => u && u.mid === mid).length;
function demandOf(S) {
  const need = {};
  for (const o of S.orders) need[o.mid] = (need[o.mid] || 0) + o.qty - o.done;
  for (const o of S.orders) if (need[o.mid] - inLine(S, o.mid) > 0) return o.mid;
  for (const [mid, n] of Object.entries(S.wish)) if (n > (S.stock[mid] || 0) + inLine(S, +mid) - (need[mid] || 0)) return +mid;
  return null;
}
function deliver(S, m, q) {
  const o = S.orders.find(o => o.mid === m.id && o.done < o.qty); if (!o) { S.stock[m.id] = (S.stock[m.id] || 0) + 1; return; }
  o.done++; const late = S.day > o.due, take = Math.round(o.price * .7 * (late ? .92 : 1)) ;
  const net = Math.round(take * (1 - S.investor)); earn(S, net); S.revenue += o.price; S.delivered++; m.sold++; m.q = m.q ? lerp(m.q, q, .25) : q;
  S.rep = clamp(S.rep + (late ? -1.5 : .3), 0, 100);
  if (o.done === o.qty) { S.orders = S.orders.filter(x => x !== o); say(S, { type: 'note', kind: late ? 'bad' : 'good', t: `${o.cust} hat ${o.qty > 1 ? 'alle ' + o.qty + ' Flugzeuge' : m.name} erhalten${late ? ', aber zu spät (8 % Abzug)' : ''}.` }); }
  if (S.guide < 7) S.guide = 7;
  mile(S, 'sale', `Erste Auslieferung: ${m.name} geht an ${o.cust}.`);
  if (S.delivered >= 10) mile(S, 'ten', 'Zehn Flugzeuge ausgeliefert. Aus der Werkstatt ist ein Werk geworden.');
  if (S.delivered >= 50) mile(S, 'fifty', 'Fünfzig Flugzeuge ausgeliefert!');
  if (S.revenue >= 1e6) mile(S, 'mio', 'Eine Million Kronen Umsatz.');
  if (m.d.seats >= 9) mile(S, 'airline', `${m.name} fliegt im Liniendienst. Du baust jetzt für Airlines.`);
}
function work(S) {
  const T = D.TEMPO[S.tempo]; let cap = S.workers * T.speed;
  const proto = S.models.find(m => m.phase === 'proto');
  const units = S.line.filter(Boolean);
  if (proto) {
    if (!proto.paid) { const c = protoCost(proto.s); if (S.cash >= c) { pay(S, c); proto.paid = true; proto.halt = false; } else proto.halt = true; }
    if (proto.paid) { const share = units.length ? .5 : 1; proto.p += cap * share / (proto.s.labor * 1.25); cap *= 1 - share; 
      if (proto.p >= 1) { proto.p = 1; proto.phase = 'test'; if (!proto.tests.erstflug) rollFlaws(S, proto); if (S.guide < 3) S.guide = 3; say(S, { type: 'rollout', stop: 1, mid: proto.id, kind: 'good', title: 'Rollout', t: `${proto.name} rollt aus der Halle. Zeit für den Erstflug.` }); } }
  }
  for (let i = 2; i >= 0; i--) {
    const u = S.line[i]; if (!u) continue; const m = model(S, u.mid), end = (i + 1) / 3;
    u.p = Math.min(end, u.p + cap / Math.max(1, units.length) / unitLabor(m));
    if (u.p >= end - 1e-9) {
      if (i === 2) { S.line[2] = null; m.built++; deliver(S, m, clamp(T.q + rnd(S) * .05, 0, 1)); }
      else if (!S.line[i + 1]) { S.line[i + 1] = u; S.line[i] = null; }
    }
  }
  if (!S.line[0]) { const mid = demandOf(S); if (mid != null) { const m = model(S, mid), c = unitCost(S, m); if (S.cash >= c) { pay(S, c); S.line[0] = { mid, p: 0, n: S.nextId++ }; S.stall = false; } else S.stall = true; } else S.stall = false; }
}

/* ---------- Markt ---------- */
// Muster veralten: nach 1,5 Jahren sinkt der Wert, nie unter 60 %
export const ageFactor = (S, m) => m.cert ? clamp(1 - Math.max(0, (S.day - m.cert) / 365 - 1.5) * .07, .6, 1) : 1;
function inquire(S) {
  const live = S.models.filter(m => m.phase === 'serie' && !m.retired); if (!live.length) return;
  for (const [seg, G] of Object.entries(D.SEGMENTS)) {
    const p = G.perYear / 365 * D.DIFF[S.diff].demand * (.62 + S.rep / 80) * (S.market[seg] || 1);
    if (rnd(S) > p) continue;
    const field = Math.round(lerp(G.runway[0], G.runway[1], Math.pow(rnd(S), 1.25)) / 10) * 10;
    const opts = live.map(m => ({ m, v: valueFor(seg, m.d, m.s, S) * ageFactor(S, m), c: fullCost(S, m) })).filter(o => o.v > 0);
    if (!opts.length) continue;
    const ok = opts.filter(o => o.m.s.runway <= field);
    if (!ok.length) { const m = opts[0].m; S.lost[m.id] = (S.lost[m.id] || 0) + 1; continue; }
    if (S.inquiries.length >= 7) continue;
    ok.sort((a, b) => b.v / b.c - a.v / a.c); const o = ok[rnd(S) < .7 ? 0 : Math.floor(rnd(S) * ok.length)];
    const qty = G.qty[0] + Math.floor(Math.pow(rnd(S), 1.8) * (G.qty[1] - G.qty[0] + 1 - 1e-6));
    const will = o.v * (.92 + rnd(S) * .2) * (.95 + S.rep / 900) * (1 - (qty - 1) * .02);
    S.inquiries.push({ id: S.nextId++, seg, cust: pick(S, D.NAMES[seg]), mid: o.m.id, qty, field, will: Math.round(will / 100) * 100, guess: Math.round(o.v * (.95 + rnd(S) * .1) / 500) * 500, pat: 3, until: S.day + 50 });
    S.inbox.push({ type: 'inquiry', t: `Neue Anfrage: ${qty} × ${o.m.name}` });
  }
}
export const leadTime = (S, mid, qty) => { const m = model(S, mid); const q = S.orders.reduce((a, o) => a + (o.qty - o.done) * model(S, o.mid).s.labor, 0); return Math.round((40 + (q + qty * m.s.labor) / Math.max(3, S.workers) * 1.5)); };
export function bid(S, iq, price) {
  if (price <= iq.will) {
    const dep = Math.round(price * iq.qty * .3 * (1 - S.investor)); earn(S, dep);
    const o = { id: S.nextId++, cust: iq.cust, seg: iq.seg, mid: iq.mid, qty: iq.qty, done: 0, price, due: S.day + leadTime(S, iq.mid, iq.qty) };
    S.orders.push(o); S.inquiries = S.inquiries.filter(x => x !== iq); const m = model(S, iq.mid); m.price = price; if (S.guide < 6) S.guide = 6;
    log(S, `Vertrag mit ${iq.cust}: ${iq.qty} × ${m.name} zu je ${fx(price)} Kr.`, 'good');
    while (S.stock[m.id] > 0 && S.orders.includes(o)) { S.stock[m.id]--; deliver(S, m, m.q || .9); }
    return { r: 'yes', dep };
  }
  const over = price / iq.will; iq.pat -= over > 1.2 ? 2 : 1;
  if (iq.pat <= 0) { S.inquiries = S.inquiries.filter(x => x !== iq); return { r: 'gone' }; }
  return over > 1.2 ? { r: 'high' } : { r: 'counter', price: Math.floor(iq.will * .97 / 100) * 100 };
}
export const decline = (S, iq) => { S.inquiries = S.inquiries.filter(x => x !== iq); };

const EVENTS = [
  { t: 'Flugboom: Alle wollen fliegen. Mehr Anfragen und höhere Preise.', k: 'good', m: { schule: 1.2, privat: 1.2, airline: 1.2 }, days: 260 },
  { t: 'Wirtschaftsflaute: Kunden halten ihr Geld zusammen.', k: 'bad', m: { schule: .88, privat: .82, airline: .88 }, days: 220 },
  { t: 'Ölkrise: Treibstoff ist teuer, Airlines zögern.', k: 'bad', m: { airline: .8, privat: .93 }, days: 240 },
  { t: 'Der Staat fördert den Pilotennachwuchs. Flugschulen kaufen ein.', k: 'good', m: { schule: 1.3 }, days: 300 },
  { t: 'Materialknappheit: Einkauf 25 % teurer.', k: 'bad', mat: 1.25, days: 180 },
  { t: 'Neue Postlinien: Kleine Airlines suchen Flugzeuge mit Frachtplatz.', k: 'good', m: { airline: 1.3 }, days: 300 },
];
function monthly(S) {
  pay(S, fixedCost(S));
  const serv = Math.round(S.models.reduce((a, m) => a + m.sold * (m.price || 0) * .0022, 0) * (1 - S.investor)); if (serv) earn(S, serv); S.service = serv;
  for (const m of S.models) if (m.sold > 2) {
    const risk = (1 - (m.q || .9)) * .28 * Math.min(1, m.sold / 12) + m.flaws.length * .05;
    if (rnd(S) < risk) { const f = m.flaws.shift(), c = Math.round(m.sold * (m.price || 20000) * (f ? .022 : .012) + 2500); pay(S, c); S.rep = clamp(S.rep - 3, 0, 100);
      say(S, { type: 'msg', stop: 1, kind: 'bad', title: 'Nachbesserung', t: `${m.name}: ${f ? D.FLAWS[f].name + '. Das ist in den Tests nicht aufgefallen.' : 'Kunden melden Verarbeitungsfehler.'} Die Nachbesserung kostet ${fx(c)} Kr.` }); }
  }
  S.hist.push(Math.round(S.cash)); if (S.hist.length > 120) S.hist.shift(); S.last = S.month; S.month = { in: 0, out: 0 };
  for (const o of S.orders) if (S.day > o.due + 60 && !o.warned) { o.warned = 1; S.rep = clamp(S.rep - 3, 0, 100); say(S, { type: 'note', kind: 'bad', t: `${o.cust} wartet seit über 60 Tagen auf die Lieferung.` }); }
}

/* ---------- Rettung ---------- */
export function rescue(S, how, mid) {
  if (how === 'loan') { S.rescues.loan = 1; S.loan += 120000; earn(S, 100000); }
  if (how === 'investor') { S.rescues.investor = 1; S.investor = .12; earn(S, 160000); }
  if (how === 'rights') { const m = model(S, mid); m.retired = true; S.rescues.rights = (S.rescues.rights || 0) + 1; earn(S, Math.round(m.s.matTotal * 3 + m.sold * m.price * .05 + 40000)); S.inquiries = S.inquiries.filter(i => i.mid !== mid); S.wish[mid] = 0; }
  S.red = 0;
}
export const loanMax = S => 150000 + Math.round(S.revenue * .12 / 10000) * 10000;
export function borrow(S, x) { if (x > 0) { x = Math.min(x, loanMax(S) - S.loan); if (x <= 0) return; S.loan += x; S.cash += x; } else { x = Math.min(-x, S.loan, Math.max(0, S.cash)); S.loan -= x; S.cash -= x; } }

/* ---------- Ein Tag ---------- */
export function tick(S) {
  if (S.over) return; const m0 = monthOf(S.day); S.day = Math.floor(S.day) + 1;
  // Ingenieure: Mängel zuerst, dann Entwicklung und Forschung
  let eng = S.engineers; const dev = S.models.filter(m => m.phase === 'dev'), fix = S.models.filter(m => m.fix > 0);
  const jobs = dev.length + fix.length, share = jobs ? (S.research.active ? S.devShare : 1) : 0;
  for (const m of fix) { m.fix -= eng * share / jobs; if (m.fix <= 0) { m.fix = 0; say(S, { type: 'note', kind: 'good', t: `${m.name}: Mangel behoben, der Test kann wiederholt werden.` }); } }
  for (const m of dev) { m.p += eng * share / jobs / m.effort; if (m.p >= 1) { m.phase = 'proto'; m.p = 0; say(S, { type: 'note', kind: 'good', t: `${m.name}: Pläne fertig, der Prototyp wird gebaut.` }); } }
  const A = S.research.active;
  if (A) { A.p += eng * (jobs ? 1 - share : 1);
    if (!A.rolled && A.p > A.need * .6) { A.rolled = true; if (rnd(S) < .22) { A.need = Math.round(A.need * 1.25); say(S, { type: 'note', kind: 'bad', t: `${D.RESEARCH[A.id].name}: Rückschlag, die Forschung dauert länger.` }); } }
    if (A.p >= A.need) { S.research.done[A.id] = Math.floor(S.day); S.research.active = null; say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Forschung abgeschlossen', t: `${D.RESEARCH[A.id].name}: ${D.RESEARCH[A.id].text}` }); } }
  work(S);
  for (const m of S.models) {
    const j = m.job;
    if (j) {
      if (j.phase === 'ferry') { if (--j.left <= 0) { m.at = j.to; if (j.id) { m.job = { id: j.id, phase: 'wait' }; } else m.job = null; } }
      else if (j.phase === 'wait') { if (condOk(D.TESTS[j.id].cond, weather(S, m.at))) m.job = { id: j.id, phase: 'run', left: D.TESTS[j.id].days, w: weather(S, m.at) }; }
      else if (--j.left <= 0) finishTest(S, m);
    }
    if (m.phase === 'cert' && !m.job) { m.p += 1 / 12; if (m.p >= 1) { m.phase = 'serie'; m.p = 0; m.cert = S.day; if (S.guide < 5) S.guide = 5; say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Zulassung erteilt', t: `${m.name} darf verkauft werden. Auf ${Math.round(access(m.s.runway) * 100)} % aller Plätze kann es landen.` }); mile(S, 'cert', `${m.name} hat als erstes Muster die Zulassung.`); } }
  }
  const before = S.inquiries.length; S.inquiries = S.inquiries.filter(i => i.until > S.day); if (S.inquiries.length < before) log(S, 'Eine Anfrage ist abgelaufen.');
  inquire(S);
  if (S.marketEvent && S.day > S.marketEvent.until) { S.marketEvent = null; S.market = {}; S.matPrice = 1; say(S, { type: 'note', t: 'Der Markt hat sich wieder beruhigt.' }); }
  if (S.day > S.nextEvent) { const e = pick(S, EVENTS); S.market = { ...(e.m || {}) }; S.matPrice = e.mat || 1; S.marketEvent = { t: e.t, k: e.k, until: S.day + e.days }; S.nextEvent = S.day + e.days + 120 + rnd(S) * 300; say(S, { type: 'msg', stop: 1, kind: e.k, title: 'Schlagzeile', t: e.t }); }
  if (monthOf(S.day) !== m0) monthly(S);
  if (S.cash < 0) { S.red++; if (S.red === 1) say(S, { type: 'note', kind: 'bad', t: 'Dein Konto ist im Minus. Die Bank gibt dir 45 Tage.' }); if (S.red >= 45) { S.red = 30; say(S, { type: 'broke', stop: 1, kind: 'bad' }); } } else S.red = 0;
}
export function giveUp(S) { S.over = true; }
