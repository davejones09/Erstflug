// Spielkern ohne Grafik. Läuft auch in Node (siehe test/).
import { rumpfWerte, fluegelWerte, heckWerte } from './kurve.js';
import * as D from './data.js';
import { wirkung, teamTag, lohn, abgegeben } from './team.js';
import { aufpreis, cockpitPreis, neuAb, pruefe, technik, turboPreis } from './anspruch.js';
import { lernen, neuland, rekordeFliegen, rekordMonat, versuchEffort, vorwissen, welt } from './versuch.js';
import { anzahl, eigenMot, fahrwerk, motorFehler, motorLage, nasenmotor, radLage } from './anordnung.js';
import { motorDay, motorMonth, registerEngines } from './motor.js';
export const yearOf = S => D.START_YEAR + (S ? (S.day + 59) / 365.25 : 0);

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
export function hash(...n) {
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
export const condAt = (S, cond, site) => cond === 'halle' || (cond === 'kalt' && (site === 'frost' || weather(S, site) === 'schnee' || (site === 'home' && S.loc === 'nord' && [11, 0, 1, 2].includes(monthOf(S.day))))) || condOk(cond, weather(S, site));
export function condOk(cond, w) {
  if (cond === 'nacht') return w === 'klar' || w === 'wolkig';
  if (cond === 'klar' || cond === 'trocken') return w === 'klar' || w === 'wolkig';
  return cond === w;
}

/* ---------- Flugwerte ---------- */
export const has = (S, r) => !!(S && S.research.done[r]);

// Hubschrauber: Schwebeleistung aus der Strahltheorie, Vorwärtsflug aus Profil-, Rumpf- und induzierter Leistung
function heliStats(d, S) {
  const g = 9.81, rho = 1.225, E = D.ENGINES[d.engine], el = E.type === 'el', wh = has(S, 'akku2') ? 440 : 260, multi = d.heli === 'multi', tp = E.type === 'tp' || el, n = d.engCount, Mt = D.MATERIALS, mr = Mt[d.mats.rumpf], mb = Mt[d.mats.fluegel], kw = E.kw * n * (!tp && has(S, 'lader') ? 1.1 : 1), two = d.heli !== 'heck', R = d.span / 2;
  const disc = Math.PI * R * R * (multi ? 8 * .145 ** 2 * 4 / 4 * 4 : d.heli === 'tandem' ? 1.72 : d.heli === 'koax' ? 1.28 : 1), chord = multi ? .017 * d.span + .03 : .022 * d.span + .06, blades = d.blades * (multi ? 8 * .29 : two ? 2 : 1), body = d.heli === 'heck' ? d.len * .5 : d.len * .92;
  const ab = D.abreast(d.dia), rows = Math.ceil(d.seats / ab), cabinNeed = rows * (.78 + d.comfort * .1) + 1.3, cabinHave = body * (d.heli === 'tandem' ? .84 : .86), fuelKg = d.fuel * (el ? 1 : .76), pax = d.seats * 80, bags = d.seats * 8;
  const cargoMax = Math.max(0, Math.round((cabinHave - cabinNeed) * Math.PI * (d.dia / 2) ** 2 * .7 * 210 + 60)), cargo = Math.min(d.cargo, cargoMax), cp = D.COCKPIT[d.cockpit], eng = n * E.mass * 1.15, trans = kw * (multi ? .12 : tp ? .3 : .42) * (two ? 1.15 : 1) + (multi ? d.span * 9 : 0);
  let mtow = 1500, m = {}; for (let i = 0; i < 16; i++) { const k = (mtow / 1000) ** .22; m.rumpf = 6.4 * Math.PI * d.dia * (body + (d.heli === 'heck' ? d.len * .16 : 0)) * .8 * k * mr.mass; m.fluegel = blades * R * chord * 21 * mb.mass * (mtow / 3000) ** .12 + mtow * .028; m.leitwerk = d.heli === 'heck' ? mtow * .012 + 8 : mtow * .008; m.gear = mtow * (d.skids ? .018 : .036); m.oew = m.rumpf + m.fluegel + m.leitwerk + m.gear + eng + trans + 40 + cp.mass + D.CARGO[d.door].mass + d.seats * (10 + d.comfort * 6); mtow = m.oew + pax + bags + fuelKg + cargo; }
  const W = mtow * g, sol = blades * chord * R / disc, tipV = 205, Pi = W * Math.sqrt(W / (2 * rho * disc)) * 1.17 * (d.heli === 'koax' ? 1.06 : 1), P0 = rho * disc * tipV ** 3 * sol * .0105 / 8 * (1 + (d.comfort > 1 ? .01 : 0)), tailP = d.heli === 'heck' ? .1 : .03, Phov = (Pi + P0) * (1 + tailP) / .96, ratio = kw * 1000 * .92 / Phov;
  const hover = clamp((1 - (1 / Math.max(.3, ratio)) ** .78) * 11500, 0, 6200), f = .22 + d.dia ** 2 * (.15 + .05 * (1 - d.nose)) * (d.heli === 'tandem' ? 1.35 : 1) + (d.skids ? .12 : .2) + (two ? .18 : .08), need = v => multi ? (.5 * rho * (.3 + d.dia ** 2 * .07) * v ** 3 + 2 * W * W / (rho * Math.PI * .7 * d.span * d.span * v)) / .78 : (.5 * rho * f * v ** 3 + P0 * (1 + 4.65 * (v / tipV) ** 2) + W * W / (2 * rho * disc * v)) * (1 + tailP * .5) / .96;
  const vAt = P => { let v = 20; for (let x = 20; x < 110; x += .25) if (need(x) <= P) v = x; return v; }, cap = (62 + d.blades * 3.2 + (two ? 5 : 0)), vmax = Math.min(vAt(kw * 920), cap * 1.1) * 3.6, cruise = Math.min(vAt(kw * 700), cap) * 3.6, v = cruise / 3.6, burn = Math.max(need(v) / 1000 / .9, kw * .35) * E.sfc * (tp ? 1.12 : 1) / .76, range = el ? Math.max(0, d.fuel * wh * .82 / 1000 - Phov / 1000 * .045) / (need(v) / 900) * cruise : d.fuel * .88 / burn * cruise, climb = (kw * 920 - (multi ? Phov * .8 : need(28))) / W, load = W / (.5 * rho * disc * sol * tipV * tipV * .55);
  const xm = d.heli === 'heck' ? d.wx * d.len : d.len * .46, L = d.len, xs = [[m.rumpf, .36 * L], [m.fluegel + trans, xm], [m.leitwerk, .96 * L], [eng, xm + .05 * L], [40 + cp.mass + d.seats * 90, (d.heli === 'heck' ? .25 : .42) * L], [bags + cargo, (d.heli === 'heck' ? .34 : .48) * L], [fuelKg, d.heli === 'heck' ? .4 * L : .47 * L], [m.gear, xm]], cg = xs.reduce((a, [q, x]) => a + q * x, 0) / xs.reduce((a, [q]) => a + q, 0), margin = 17 + (xm - cg) / (d.heli === 'heck' ? .045 * L : .14 * L) * 12;
  const mat = ['fluegel', 'rumpf', 'leitwerk'], air = mat.reduce((a, k) => a + m[k], 0), life = mat.reduce((a, k) => a + m[k] * Mt[d.mats[k]].life, 0) / air * (has(S, 'korrosion') ? 1.2 : 1) * clamp(1.5 - load * .5, .75, 1.08), noise = E.noise + (multi ? 12 : 8) + (n - 1) * 3 - d.blades * 1.4;
  const matTotal = Math.round(mat.reduce((a, k) => a + m[k] * Mt[d.mats[k]].cost, 0) * 15 + n * E.price * (E.type === 'tp' && !E.own ? turboPreis(yearOf(S)) : 1) * 1.05 + (el ? d.fuel * 40 : 0) + trans * 130 + blades * R * 620 * mb.cost + cp.cost * cockpitPreis(d.cockpit, yearOf(S)) + d.seats * (90 + d.comfort * 230) + m.gear * 14 + D.CARGO[d.door].cost), labor = Math.round((60 + air * .3 * Math.min(2, 1 + Math.max(0, air - 1500) / 6000) + trans * .16 + n * 20 + blades * 7 + d.seats * 2.6) * (has(S, 'lehrenbau') ? .85 : 1)), hour = (el ? need(v) / 900 * .11 + d.fuel * .012 : burn * .55) + 34 + matTotal * .00042 / life * 3, warns = [], block = [];
  if (cabinNeed > cabinHave + .01) block.push(`Kabine passt nicht: ${fx((cabinNeed - cabinHave) * (d.heli === 'heck' ? 2.3 : 1.2), 1)} m Länge fehlen`); if (d.heli === 'heck' && R > d.len * .64) block.push('Der Hauptrotor trifft den Heckrotor: Rumpf verlängern oder Rotor verkleinern'); if (d.heli === 'tandem' && d.span > d.len * 1.5) block.push('Die Rotoren überlappen zu weit: Rumpf verlängern oder Rotor verkleinern'); if (ratio < 1.02) block.push('Zu wenig Leistung: kann nicht schweben'); if (E.type === 'jet') block.push('Hubschrauber brauchen einen Kolbenmotor oder eine Wellenturbine');
  if (multi && !el) block.push('Ein Lufttaxi braucht Elektromotoren'); if (ratio >= 1.02 && hover < 500) warns.push({ id: 'power', t: 'Schwebt nur knapp über dem Meeresspiegel' }); if (load > 1) warns.push({ id: 'struktur', bad: 1, t: 'Blätter überlastet: mehr Blätter oder größerer Rotor' }); if (d.cargo > cargoMax) warns.push({ id: 'cargo', t: `Laderaum fasst nur ${cargoMax} kg Fracht` }); if (margin < 5) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Rotor zu weit vorn: hecklastig' }); if (margin > 34) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Rotor zu weit hinten: kopflastig' }); if (d.cockpit < 1) warns.push({ id: 'cockpit', t: 'Ohne Instrumente keine Zulassung' }); if (mtow > mr.maxMtow) warns.push({ id: 'struktur', bad: 1, t: `Material nur bis ${Math.round(mr.maxMtow)} kg ausgelegt` });
  return { heli: 1, jet: false, tp, area: disc, AR: 0, mtow: Math.round(mtow), oew: Math.round(m.oew), kw, vmax, cruise, range, burn, runway: 30, climb: ratio < 1.02 ? 0 : Math.max(.7, climb), hover: Math.round(hover / 10) * 10, ratio, load, margin, cg: cg / L, np: xm / L, cargoMax, freeCargo: cargo, abreast: ab, rows, matTotal, labor, life, noise, hour, seatKm: hour / (Math.max(1, d.seats) * cruise) * 100, warns, block, stall: 0, prop: R, limit: mr.maxMtow };
}
// Ohne eigene Wahl gilt die beste einfache Lösung: Spaltklappen, sobald sie erforscht sind
export const klappenArt = (d, S) => d.klappen || (has(S, 'klappen') ? 'spalt' : 'einfach');
export function computeStats(d, S) {
  if (d.heli) return heliStats(d, S);
  const dia0 = d.dia; let lay = null; if (d.nur) { lay = D.cabinLayout(d); d = { ...d, dia: 6 }; }
  const g = 9.81, rho = 1.225, E = D.ENGINES[d.engine], M = D.MATERIALS;
  const el = E.type === 'el', h2 = !!d.h2 && !el, jet = E.type === 'jet', tp = E.type === 'tp' || el, press = !!d.press, n = d.engCount, kw = jet ? 0 : E.kw * n * (!tp && has(S, 'lader') ? 1.1 : 1), T0 = jet ? E.kn * n * 1000 : 0, rc = jet ? (press ? .41 : .9) : tp ? (press ? .7 : 1) : rho;
  const sw0 = d.sweep, fr = rumpfWerte(d), ff = fluegelWerte(d), fh = heckWerte(d); if (ff) d = { ...d, sweep: clamp(Math.atan(Math.tan(d.sweep * Math.PI / 180) + ff.s * d.chord / (d.span / 2)) * 180 / Math.PI, 0, 65) }; // Formwerkstatt
  const area = d.span * d.chord * .92 * (ff ? ff.A : 1), AR = d.span * d.span / area;
  const dd = !!d.doppel, delta = !!d.delta && jet, wet = Math.PI * d.dia * d.len * .8 * (d.nur ? .78 : dd ? 1.19 : 1) * (fr ? fr.wet : 1), tailA = (ff ? area / ff.A : area) * (fh ? .68 * fh.stab + .32 * fh.fin : 1) * (d.nur ? .07 : delta ? .1 : d.tailType === 'V' ? .25 : .29);
  const abreast = D.abreast(dia0), cab = lay || D.cabinLayout(d), cc = d.cab, wide = d.dia >= 3;
  const rows = Math.ceil(d.seats / abreast), cabinNeed = Math.max(cab.len, dd && cc ? (cc.o || 0) * cc.py + 7 : 0), upS = D.upperSeats(d);
  const tankL = h2 ? d.fuel / 1000 / (Math.PI * (d.dia / 2) ** 2 * .78) : 0, cabinHave = d.len * (d.nur ? .62 : wide ? .68 : .53) * (fr ? fr.cab : 1) - (n === 1 ? .5 : 0) - tankL;
  const fuelKg = d.fuel * (el ? 1 : h2 ? .071 * 1.75 : .72), pax = d.seats * 80, bags = d.seats * 15;
  const vol = Math.max(0, (d.len * (wide ? .7 : .68) - cabinNeed) * Math.PI * (d.dia / 2) ** 2 * .62) * (fr ? Math.min(1.5, fr.vol) : 1) + (wide ? d.len * .6 * d.dia ** 2 * .13 * (fr ? Math.min(1.5, fr.vol) : 1) : 0);
  const cargoMax = Math.max(0, Math.round(vol * 165 - bags));
  const cargo = Math.min(d.cargo, cargoMax);

  const eng = n * E.mass * 1.28, cp = D.COCKPIT[d.cockpit];
  let cabin = (cc ? ['f', 'b', 'y'].reduce((a, k) => a + cc[k] * D.perRow(k, dia0) * (D.CLASSES[k].mass - 3), 0) + upS * 12 + cc.wc * 90 + cc.gal * 260 : d.seats * (9 + d.comfort * 6)) + 25 + cp.mass + D.CARGO[d.door].mass + d.seats * 3;
  const inb = jet && d.engPos === 'rumpf', ab = inb && d.ab && has(S, 'nachbrenner'); if (d.mil === 'see') cabin += 420; if (inb) cabin += d.mil === 'jaeger' ? 1100 : 260;
  if (h2) cabin += 60; const wi = D.WINDOWS[d.win] || D.WINDOWS.rect, big = d.dia >= 1.5, dr = (big && D.DOORS[d.pdoor]) || D.DOORS.std;
  cabin += d.seats * (wi.mass || 0) + (dr.mass || 0);
  const ws = d.wasser || null, fw = fahrwerk(d), sporn = fw?.t === 'sporn', mo = eigenMot(d), kl = D.KLAPPEN[klappenArt(d, S)]; let mtow = 1200, m = {};
  for (let i = 0; i < 14; i++) {
    const k = Math.pow(mtow / 1000, .22), xl = Math.max(1, mtow / 20000);
    m.fluegel = 6 * area * Math.sqrt(AR / 7) * k * M[d.mats.fluegel].mass * (1 + d.sweep * .006) * (d.wingPos === 'hoch' ? .94 : 1) + (d.winglets ? 9 + area * .2 : 0); m.fluegel *= xl ** .38 * kl.m;
    m.rumpf = 6.1 * wet * k * M[d.mats.rumpf].mass * (1 + D.CARGO[d.door].f * .025) * (press ? 1.09 : 1) * xl ** .08 * (d.buckel ? 1.05 : 1) * (delta ? 1.12 : 1);
    m.leitwerk = 5.4 * tailA * k * M[d.mats.leitwerk].mass * (d.tailType === 'T' ? 1.16 : 1);
    m.gear = mtow * (!ws ? (d.retract ? .06 : .046) * (sporn ? .84 : 1) : (ws === 'boot' ? .024 : .1) + (d.amph ? .046 : 0)); if (ws === 'boot') m.rumpf *= 1.16;
    m.sys = Math.max(0, mtow - 15000) * .09; m.oew = m.fluegel + m.rumpf + m.leitwerk + m.gear + eng + cabin + m.sys;
    mtow = m.oew + pax + bags + fuelKg + cargo;
  }
  const smooth = (M[d.mats.fluegel].smooth + M[d.mats.rumpf].smooth) / 2 * (has(S, 'laminar') ? .92 : 1);
  const noseF = 1.12 - .16 * d.nose, tailF = 1.07 - .1 * d.tail, fineness = d.len / d.dia;
  const fat = fineness < 5.5 ? 1 + (5.5 - fineness) * .09 : 1;
  const f = (area * .0088 * (1 - d.sweep * .004) + wet * .0046 * noseF * tailF * fat * (fr ? fr.flow : 1) + tailA * .0086 * (d.tailType === 'V' ? .88 : 1)) * smooth
    + (ws === 'boot' ? .05 + wet * .0009 + mtow * .000012 : ws ? .2 + mtow * .00007 : d.retract ? .012 : (.11 + mtow * .000045) * (sporn ? .84 : 1)) + n * (inb ? .035 : jet ? .05 + .06 * E.dia ** 2 : tp ? .04 : .045) + (d.wingPos === 'hoch' ? .03 : 0) + .02;
  const e = .76 * (d.winglets ? 1.09 : 1), W = mtow * g;
  const speedAt = (P, rho) => { let v = 60; for (let i = 0; i < 24; i++) { const ind = 2 * W * W / (rho * d.span * d.span * Math.PI * e * v); v = lerp(v, Math.cbrt(Math.max(1, P * 780 - ind) / (.5 * rho * f)), .5); } return v; };
  // Jets: Schub gegen Widerstand, begrenzt durch die kritische Machzahl
  const indD = 2 * W * W / (rc * Math.PI * e * d.span * d.span), jetV = T => { const a = .5 * rc * f, q = T * T - 4 * a * indD; return q > 0 ? Math.sqrt((T + Math.sqrt(q)) / (2 * a)) : Math.sqrt(T / (2 * a)) * .8; };
  const mach = ((inb ? .775 : .715) + d.sweep * .0042 + (has(S, 'laminar') ? .012 : 0)) * (press ? 297 : 328), Ta = T0 * .9 * (rc / rho) ** .75;
  const machM = ab ? (.86 + d.sweep * .0125 + d.nose * .1) * 295 * clamp(T0 * 1.45 / (W * .55), .75, 1.1) : mach;
  let sst = 0, vmax = (jet ? Math.min(jetV(Ta * (ab ? 2.4 : 1)), machM) : speedAt(kw * (tp ? .88 : 1), rc)) * 3.6, cruise = (jet ? Math.min(jetV(Ta * .86), mach * .95) : speedAt(kw * (el ? .42 : tp ? .66 : .68), rc)) * 3.6;
  // Überschall: dünne Luft in 17 km Höhe, Wellenwiderstand, Hitzegrenze der Haut
  if (delta) { const fS = f * 1.28 + area * .0012, cap = { alu: 2.04, titan: 2.5, cfk: 1.75, stahl: 1.9, holz: .8 }[d.mats.rumpf] * 295, vS = Math.sqrt(T0 * .29 / (.5 * .125 * fS)); if (vS > 380 && press) { cruise = Math.min(vS, cap) * 3.6; vmax = cruise * 1.05; sst = fS; } else cruise = Math.min(cruise, 900); }
  const vc = cruise / 3.6; let burn = (jet ? E.sfc * (sst ? .5 * .125 * sst * vc * vc + 2 * W * W / (.125 * Math.PI * .5 * d.span * d.span) / (vc * vc) : .5 * rc * f * vc * vc + indD / (vc * vc)) / 1000 : kw * (tp ? .66 : .68) * E.sfc) / .72; // l/h
  if (h2) burn *= 3.62; const wh = has(S, 'akku2') ? 440 : 260, Pel = el ? kw * .42 : 0; if (el) burn = Pel * .2;
  const range = el ? d.fuel * wh * .84 / 1000 / Pel * cruise : d.fuel * .86 / burn * cruise * (jet ? 1.06 : 1);
  const cl = (1.5 + kl.auf + (wide ? .7 : 0)) * Math.cos(d.sweep * Math.PI / 180) ** 1.4 * (delta ? .62 : 1);
  const vs = Math.sqrt(2 * W / (rho * area * cl)), thrust = jet ? T0 * (ab ? 1.35 : .93) : kw * 600 / (vs * .85);
  const roll = 1.44 * W * W / (g * rho * area * cl * thrust);
  const to = (roll * 1.5 + 110) * (sporn ? .96 : 1), ld = (vs * vs * .44 + 130) * (sporn ? 1.08 : 1);
  // Auf dem Wasser bremst der Widerstand, bis das Flugzeug über die Stufe kommt
  const tw = thrust / W, ueber = tw - .125, wasser = ws ? Math.round(Math.max(1.44 * W / (g * rho * area * cl * Math.max(.03, ueber)) * 1.35 + 120, vs * vs * .5 + 140) * 1.1 / 10) * 10 : 0;
  const runway = ws && !d.amph ? wasser : Math.round(Math.max(to, ld) * 1.15 / 10) * 10;
  const climb = (jet ? T0 * (ab ? 1.15 : .8) * 1.5 * vs - (.5 * rho * f * (1.5 * vs) ** 3 + 2 * W * W / (rho * d.span ** 2 * Math.PI * e * 1.5 * vs)) : kw * 720 - (.5 * rho * f * (1.35 * vs) ** 3 + 2 * W * W / (rho * d.span ** 2 * Math.PI * e * 1.35 * vs))) / W;

  // Schwerpunkt: Anteil der Flügeltiefe, 5–32 % Reserve ist gut
  const L = d.len, xw = d.wx * L + (delta ? .72 : .22) * d.chord + (ff ? ff.X * d.chord : 0) + Math.tan((ff ? sw0 : d.sweep) * Math.PI / 180) * d.span * .2;
  const xe = mo ? motorLage(d, mo, Math.tan((ff ? sw0 : d.sweep) * Math.PI / 180)) : inb ? .66 * L : n === 1 ? .07 * L : jet && d.engPos !== 'fluegel' ? .76 * L : d.wx * L - .25;
  const xs = [[m.rumpf, (dd ? .52 : wide ? .47 : .44) * L], [m.fluegel + m.gear, xw + .16 * d.chord], [m.leitwerk, .93 * L], [eng, xe], [cabin + pax + m.sys, (inb ? .46 : dd ? .55 : wide ? .5 : .4) * L], [bags + cargo, (wide ? .52 : .58) * L], [fuelKg, xw + .1 * d.chord]];
  const cg = xs.reduce((a, [q, x]) => a + q * x, 0) / xs.reduce((a, [q]) => a + q, 0);
  const np = d.nur ? xw + .3 * d.chord : delta ? xw + .16 * d.chord : xw + .42 * tailA * (.93 * L - xw) / area;
  const margin = (np - cg) / d.chord * 100;

  const cracks = press && ['rect', 'panorama'].includes(d.win || 'rect');
  const limit = Math.min(M[d.mats.rumpf].maxMtow, M[d.mats.fluegel].maxMtow);
  const mat = ['fluegel', 'rumpf', 'leitwerk'];
  const air = mat.reduce((a, k) => a + m[k], 0);
  const matCost = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].cost, 0) * 13;
  const life = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].life, 0) / air * (ws ? .9 : 1) * (has(S, 'korrosion') ? 1.2 : 1) * (wi.life || 1) * (dr.life || 1) * (cracks ? .62 : 1) * (E.own ? clamp(.82 + .18 * E.life, .85, 1.06) : 1);
  const time = mat.reduce((a, k) => a + m[k] * M[d.mats[k]].time, 0) / air;
  const matTotal = Math.round(matCost + n * E.price * (E.type === 'tp' && !E.own ? turboPreis(yearOf(S)) : 1) * (ab ? 1.3 : h2 ? 1.3 : 1.05) + (el ? d.fuel * 17 : h2 ? d.fuel * 3.6 : 0) + cp.cost * cockpitPreis(d.cockpit, yearOf(S)) + (cc ? ['f', 'b', 'y'].reduce((a, k) => a + cc[k] * D.perRow(k, dia0) * D.CLASSES[k].cost, 0) + upS * 260 + cc.wc * 2500 + cc.gal * 6000 : d.seats * (70 + d.comfort * 210)) + m.sys * 22 + m.gear * (ws ? (ws === 'boot' ? 34 : 17) + (d.amph ? 7 : 0) : d.retract ? 22 : 9) + D.CARGO[d.door].cost + (d.winglets ? 900 : 0) + area * kl.k + d.seats * (wi.cost || 0) + (dr.cost || 0) + (d.shield === 'rund' ? 260 : 0) + (press ? 2500 + wet * 95 : 0));
  const labor = Math.round((34 + kl.h + air * .2 * Math.min(2.2, 1 + Math.max(0, air - 1500) / 6000) * time + n * 14 + d.seats * 2.6 + (d.retract || d.amph ? 20 : 0) + (ws ? 22 + (ws === 'boot' ? wet * .35 : 0) : 0) + (press ? wet * 1.3 : 0) + (jet ? n * 70 : 0)) * (has(S, 'lehrenbau') ? .85 : 1));
  const noise = E.noise + (n - 1) * 3 - (d.nur ? 9 : 0);
  const cost100 = burn * (h2 ? .17 : .55) + (el ? d.fuel * .006 : 0) + 14 + matTotal * .00022 / life * 3; // Kr je Flugstunde
  const freeCargo = cargo;

  const warns = [], block = []; let rad = null;
  if (cabinNeed > cabinHave + .01) block.push(`Kabine passt nicht: ${fx(cabinNeed - cabinHave, 1)} m Rumpf fehlen`);
  if (cc && !d.seats === false && cc.wc * 55 < d.seats) warns.push({ id: 'wc', t: `Zu wenige Toiletten: eine für ${Math.round(d.seats / Math.max(1, cc.wc))} Leute` });
  if (d.h2 && el) block.push('Elektromotoren brauchen keinen Wasserstofftank');
  if (h2 && !jet && !tp) block.push('Wasserstoff geht nur mit Turbinen');
  if (dd && d.dia < 6.3) block.push('Zwei Decks brauchen mindestens 6,30 m Durchmesser');
  if (delta && ['f95', 'f220', 'f320', 'f45', 'f16'].includes(d.engine)) warns.push({ id: 'delta', bad: 1, t: 'Dieser Turbofan ist zu dick für Überschall' });
  if (delta && !sst) warns.push({ id: 'sst', t: 'Zu wenig Schub: bleibt unter der Schallgrenze' });
  if (delta && d.mats.rumpf === 'cfk') warns.push({ id: 'hitze', t: 'Kohlefaser verträgt nur Mach 1,75' });
  if (d.cargo > cargoMax) warns.push({ id: 'cargo', t: `Laderaum fasst nur ${cargoMax} kg Fracht` });
  if (margin < 5) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Schwerpunkt zu weit hinten: instabil' });
  if (margin > 34) warns.push({ id: 'schwerpunkt', bad: 1, t: 'Schwerpunkt zu weit vorn: kopflastig' });
  if (mtow > limit) warns.push({ id: 'struktur', bad: 1, t: `Material nur bis ${Math.round(limit)} kg ausgelegt` });
  if (fw) { // Räder und Schwerpunkt: Bugrad braucht das Hauptfahrwerk dahinter, Spornrad davor
    const mx = radLage(d, d.wx * L, Math.tan((ff ? sw0 : d.sweep) * Math.PI / 180)), ab = (mx - cg) / d.chord; rad = ab;
    if (sporn) { if (ab > -.1) warns.push({ id: 'fahrwerk', bad: 1, t: 'Überschlägt sich beim Bremsen: Hauptfahrwerk weiter nach vorn' }); else if (ab < -1.1) warns.push({ id: 'fahrwerk', bad: 1, t: 'Das Heck ist zu schwer zum Anheben: Hauptfahrwerk weiter nach hinten' }); }
    else if (ab < .04) warns.push({ id: 'fahrwerk', bad: 1, t: 'Kippt am Boden auf das Heck: Hauptfahrwerk weiter nach hinten' }); else if (ab > 1.1) warns.push({ id: 'fahrwerk', bad: 1, t: 'Die Nase kommt beim Start nicht hoch: Hauptfahrwerk weiter nach vorn' });
    if ((fw.z || 0) < -d.dia * .22) warns.push({ id: 'spur', bad: 1, t: 'Sehr schmale Spur: kippelt in Kurven und bei Seitenwind' });
  }
  if (AR > 12) warns.push({ id: 'struktur', bad: 1, t: 'Flügel sehr schlank: biegt sich stark' });
  if (climb < .6) warns.push({ id: 'power', bad: 1, t: 'Zu wenig Leistung: hebt kaum ab' });
  else if (climb < 2) warns.push({ id: 'steigen', t: 'Steigt nur sehr langsam' });
  if (cracks) warns.push({ id: 'risse', bad: 1, t: 'Druckkabine mit eckigen Fenstern: An den Ecken drohen Risse' });
  if (jet && !press) warns.push({ id: 'hoehe', t: 'Jet ohne Druckkabine: muss tief fliegen und verbraucht viel' });
  if (d.cockpit < 1) warns.push({ id: 'cockpit', t: 'Ohne Instrumente keine Zulassung' });
  const prop = (E.prop || 0) / 2;
  if (ws) {
    if (jet) block.push('Wasserflugzeuge brauchen Propeller: Düsen saugen die Gischt an');
    if (ws === 'schwimmer' && mtow > 9000) block.push('Schwimmer tragen höchstens 9 t. Nimm ein Flugboot');
    if (ws === 'boot') {
      if (d.wingPos !== 'hoch') block.push('Ein Flugboot braucht den Flügel oben am Rumpf'); if (n < 2 || mo?.n) block.push('Ein Flugboot braucht Motoren am Flügel, nicht in der Nase');
      if (d.dia < 1.5) block.push('Ein Bootsrumpf braucht mindestens 1,50 m Durchmesser'); else if (!jet && n > 1 && d.dia * .9 < prop + .2) block.push(`Die Propeller schlagen ins Wasser: Der Rumpf braucht ${fx(Math.ceil((prop + .2) / .9 * 20) / 20, 2)} m Durchmesser`);
      if (d.door > 2) block.push('Rampen und Luken im Bauch sind beim Flugboot nicht dicht');
    }
    if (ueber < .035) warns.push({ id: 'power', bad: 1, t: 'Zu schwach: kommt nicht aus dem Wasser' });
  }
  if (jet && n < 2 && !inb) block.push('Jets brauchen mindestens zwei Triebwerke');
  if (inb && n > 1) block.push('Im Rumpf ist nur Platz für ein Triebwerk');
  if (inb && E.dia > d.dia * .86) block.push('Das Triebwerk ist zu dick für diesen Rumpf');
  if (inb && d.dia > 1.5) block.push('Mit Triebwerk im Rumpf geht höchstens 1,50 m Durchmesser');
  if (mo) { block.push(...motorFehler(d, mo)); if (Math.max(0, ...mo.f) > .72) warns.push({ id: 'aussen', t: 'Motor weit außen: Fällt er aus, zieht das Flugzeug stark zur Seite' }); } else if (!jet && n === 3) block.push('Drei Triebwerke gehen nur mit Jets');
  if (!mo && !jet && n > 1 && d.span / 2 < d.dia / 2 + E.prop * (n / 2) + .8 + (n === 4 ? .5 : 0)) block.push('Flügel zu kurz für die Propeller');
  return { jet, tp, area, AR, mtow: Math.round(mtow), oew: Math.round(m.oew), kw, vmax, cruise, range, burn, runway, wasser, rad, climb: ws && ueber < .035 ? Math.min(climb, .4) : climb, margin, cg: cg / L, np: np / L, cargoMax, freeCargo, abreast, rows,
    matTotal, labor, life, noise, flow: fr ? 1 / fr.flow : 1, eigen: fr ? clamp(fr.eigen * clamp(1.6 - fr.flow * .8, 0, 1) + (ff || fh ? .15 : 0), 0, 1) : 0, hour: cost100, seatKm: cost100 / (Math.max(1, d.seats) * cruise) * 100, warns, block, stall: vs * 3.6, prop, limit };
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
const press = d => !!d.press;
export const segOpen = (S, k) => yearOf(S) >= (D.SEGMENTS[k].from || 0);
export const limits = S => ({ ...D.LIMITS, ...(has(S, 'druckkabine') ? D.LIMITS_BIG : {}), ...(has(S, 'verkehr') ? D.LIMITS_AIR : {}), ...(has(S, 'grossraum') ? D.LIMITS_WIDE : {}), ...(has(S, 'ueberschall') ? D.LIMITS_SST : {}), ...(has(S, 'doppeldeck') ? D.LIMITS_DD : {}), ...(has(S, 'nurfluegel') ? { dia: [1, 13, .05, 'm'], chord: [1, 17, .05, 'm'] } : {}), ...(has(S, 'wasserstoff') ? { fuel: [50, 420000, 250, 'l'] } : {}), blades: [2, 7, 1, ''], sweep: [0, has(S, 'hochleistung') ? 50 : has(S, 'pfeil') ? 35 : 20, 1, '°'] });
// Rumpf- und Rotorgrenzen für Hubschrauber
export const heliLimits = S => { const g = has(S, 'grossrotor'); return { seats: [0, g ? 44 : 15, 1, ''], len: [6, g ? 20 : 14, .1, 'm'], dia: [1.3, g ? 3 : 2.3, .05, 'm'], span: [7, g ? 26 : 16, .1, 'm'], fuel: [80, g ? 6000 : 1500, 10, 'l'], cargo: [0, g ? 12000 : 1800, 20, 'kg'], wx: [.2, .55, .005, ''] }; };
export const sizeOf = d => d.len > 36 || d.span > 38 ? 2 : d.len > 18 || d.span > 27 ? 1 : 0;
export const isBig = d => sizeOf(d) > 0;
// Was Airlines mit der Kabine verdienen, in Economy-Sitzen. Zu viel Luxus bleibt leer.
export function cabinUnits(d, seg) {
  if (!d.cab) return d.seats; const c = d.cab, n = Object.fromEntries(['f', 'b', 'y'].map(k => [k, c[k] * D.perRow(k, d.dia)])), cap = seg === 'lang' ? { f: .06, b: .17 } : seg === 'kurz' ? { f: 0, b: .11 } : { f: 0, b: .08 }; let u = n.y + D.upperSeats(d);
  for (const k of ['f', 'b']) { const good = Math.min(n[k], d.seats * cap[k]); u += good * D.CLASSES[k].pay + (n[k] - good) * 1.1; }
  return u * clamp(.9 + (c.py - .74) * (seg === 'lang' ? 1.1 : .7), .88, 1.04) * clamp(.8 + .2 * c.wc * 50 / Math.max(1, d.seats), .8, 1) * clamp((seg === 'lang' ? .82 : .93) + c.gal * (seg === 'lang' ? 15 : 6) / Math.max(1, d.seats), .8, 1.02);
}
export const isGreen = d => !!d.h2 || D.ENGINES[d.engine]?.type === 'el';
// Ab 2015 zahlen Kunden mehr für saubere Antriebe, ab 2028 weniger für Kerosin
export const greenFactor = (d, S) => { const y = yearOf(S); return isGreen(d) ? 1 + clamp((y - 2013) * .018, 0, .42) : 1 - clamp((y - 2028) * .012, 0, .3); };
export const valueFor = (seg, d, s, S) => baseValue(seg, d, s, S) * greenFactor(d, S) * (1 + .05 * (s.eigen || 0)) * technik(d, seg, yearOf(S)) * aufpreis(d, seg, yearOf(S));
function baseValue(seg, d, s, S) {
  if (d.heli) {
    if (!D.SEGMENTS[seg].heli || d.cockpit < 1) return 0; const q = .84 * D.DIFF[S.diff].value * (S.market?.[seg] || 1), lf = .8 + .2 * clamp(s.life, .4, 1.3), hv = clamp(.72 + s.hover / 7500, .72, 1.25);
    if (seg === 'taxi') { if (s.noise > 88 || d.seats < 2 || d.seats > 9 || s.range < 60) return 0; return (d.seats * 72000 + 130000) * clamp(.75 + s.range / 500, .8, 1.15) * clamp(1.9 - s.noise * .0115, .75, 1.15) * [.95, 1, 1.05][d.comfort] * lf * q; }
    if (d.heli === 'multi' && seg !== 'rettung') return 0;
    if (seg === 'rettung') { if (d.seats < 3 || d.seats > 15) return 0; return (52000 + d.seats * 11500 + (s.tp ? 110000 : 0) + s.freeCargo * 20) * hv * clamp(.55 + s.cruise / 420, .8, 1.2) * clamp(1.3 - s.noise * .0035, .9, 1.06) * lf * q; }
    if (seg === 'offshore') { if (d.seats < 6) return 0; return (d.seats * 25500 + s.freeCargo * 45 + 52000) * clamp(.65 + s.range / 1700, .7, 1.25) * clamp(.6 + s.cruise / 560, .85, 1.1) * (d.engCount > 1 ? 1.08 : .8) * [.92, 1, 1.05][d.comfort] * lf * q; }
    if (d.seats > 2 || s.freeCargo < 700) return 0; return (s.freeCargo * 148 + 90000) * hv * lf * q;
  }
  if (D.SEGMENTS[seg].heli) return 0; if (D.SEGMENTS[seg].wasser ? !d.wasser : d.wasser && !d.amph) return 0;
  if (d.mil) return 0; // Militärmuster verkauft nur der Staat weiter
  const wv = D.WINDOWS[d.win]?.val || 1, dr = (d.dia >= 1.5 && D.DOORS[d.pdoor]) || D.DOORS.std, k = D.DIFF[S.diff].value * (S.market?.[seg] || 1) * (['privat', 'airline', 'regional', 'business', 'kurz', 'lang'].includes(seg) ? wv : 1) * (['airline', 'regional', 'kurz', 'lang'].includes(seg) ? dr.air || 1 : 1) * (seg === 'privat' && d.shield === 'rund' ? 1.02 : 1) * (d.amph ? D.SEGMENTS[seg].wasser ? 1.12 : .88 : 1), life = clamp(s.life, .4, 1.3);
  if (seg === 'busch') {
    if (d.cockpit < 1 || d.seats > 14 || d.seats * 80 + s.freeCargo < 250) return 0;
    let v = 19000 + Math.min(d.seats, 12) * 7100 + Math.min(1500, s.freeCargo) * (32 + D.CARGO[d.door].f * 5); v *= clamp(.62 + s.range / 2000, .7, 1.2); v *= clamp(.7 + s.cruise / 800, .85, 1.15); v *= clamp(1.2 - s.wasser / 6000, .8, 1.1); v *= .8 + .2 * life; return v * k;
  }
  if (seg === 'insel') {
    if (d.cockpit < 1 || d.seats < 10 || d.seats > 90) return 0;
    let v = d.seats * 7000 + Math.min(4000, s.freeCargo) * (22 + D.CARGO[d.door].f * 5) + 15000; v *= clamp(1.3 - s.seatKm * .034, .6, 1.2); v *= clamp(.7 + s.range / 3000, .75, 1.2); v *= clamp(.74 + s.cruise / 1300, .85, 1.12); v *= [.9, 1, 1.07][d.comfort]; if (d.cockpit > 1) v *= 1.06; v *= wv * (.78 + .22 * life); return v * k;
  }
  if (seg === 'schule') {
    if (d.seats < 2 || d.seats > 4 || d.engCount > 1) return 0;
    let v = 16200 + (d.seats - 2) * 2600; v *= .72 + .28 * life; v *= clamp(1.28 - (s.hour - 22) * .009, .6, 1.2); v *= clamp(1.25 - (s.stall - 75) * .008, .7, 1.1);
    if (d.cockpit > 0) v *= 1.07; return v * k;
  }
  if (seg === 'privat') {
    if (d.seats < 2 || d.seats > 8) return 0;
    let v = 13500 + Math.min(d.seats, 6) * 3600; v *= clamp(.5 + s.cruise / 430, .7, 1.6); v *= clamp(.72 + s.range / 3200, .75, 1.3); v *= .86 + d.comfort * .13;
    v *= .84 + .16 * life; if (d.cockpit > 1) v *= 1.08; return v * k;
  }
  if (seg === 'fracht') {
    if (s.freeCargo > 9000 || d.seats > 0 || d.cockpit < 1) return 0;
    let v = s.freeCargo * (52 + (dr.load || 0)) + 16000; v *= clamp(.72 + s.range / 2800, .7, 1.15); v *= clamp(.75 + s.cruise / 1200, .85, 1.1); v *= .76 + .24 * life; return v * k;
  }
  if (seg === 'business') {
    if (d.seats < 4 || d.seats > 19 || d.cockpit < 1 || s.cruise < 430) return 0;
    let v = 162000 + Math.min(d.seats, 12) * 12300; v *= clamp(.34 + s.cruise / 1180, .6, 1.16); v *= clamp(.58 + s.range / 5600, .65, 1.3); v *= [.72, .88, 1.05][d.comfort]; v *= press(d) ? 1 : .6; v *= .84 + .16 * life; v *= clamp(1.25 - s.noise * .0025, .92, 1.06); if (d.cockpit > 1) v *= 1.06; return v * k;
  }
  if (seg === 'kurz' || seg === 'lang') {
    if (d.h2 && seg === 'lang' && s.range < 5000) return 0; const lang = seg === 'lang'; if (!press(d) || d.cockpit < 1 || s.cruise > 1100 || s.cruise < 600 || (lang ? d.seats < 90 || s.range < 4200 : d.seats < 70 || d.seats > 240 || s.range < 1100)) return 0;
    let v = cabinUnits(d, seg) * (lang ? 14300 : 10000) + s.freeCargo * (lang ? 64 : 40) * (1 + D.CARGO[d.door].f * .06) + (lang ? 300000 : 165000); if (d.doppel) v *= 1.22; if (d.nur) v *= 1.1;
    v *= clamp(1.34 - s.seatKm * (lang ? .09 : .1), .5, 1.22); v *= lang ? clamp(.42 + s.range / 11500, .6, 1.25) : clamp(.78 + s.range / 13000, .8, 1.12); v *= clamp(.6 + s.cruise / 2150, .8, 1.06); v *= .78 + .22 * life; if (d.cockpit > 1) v *= 1.05; return v * k;
  }
  if (seg === 'ueber') {
    if (s.cruise < 1400 || d.seats < 50 || s.range < 4500 || !press(d)) return 0;
    let v = d.seats * 82000 + 1700000; v *= clamp(.35 + s.cruise / 3200, .7, 1.15); v *= clamp(.5 + s.range / 12500, .75, 1.2); v *= .8 + .2 * life; v *= clamp(1.5 - s.noise * .004, .9, 1.05); return v * k;
  }
  if (seg === 'gfracht') {
    if (d.seats > 0 || d.cockpit < 1 || s.freeCargo < 7000 || s.cruise < 420) return 0;
    let v = (s.freeCargo * 92 + 200000) * (.9 + D.CARGO[d.door].f * .05); v *= clamp(1.28 - s.hour / (s.freeCargo * s.cruise / 1e6) * .0021, .5, 1.2); v *= clamp(.55 + s.range / 10500, .65, 1.2); v *= .78 + .22 * life; return v * k;
  }
  if (seg === 'regional') {
    if (s.cruise > 1100 || d.seats > 100 || d.seats < 20 || d.cockpit < 1) return 0;
    let v = d.seats * 9300 + s.freeCargo * (26 + D.CARGO[d.door].f * 7 + (dr.load || 0)) + 30000; v *= clamp(1.3 - s.seatKm * .062, .5, 1.25); v *= clamp(.66 + s.range / 4200, .7, 1.2); v *= clamp(.72 + s.cruise / 2600, .8, 1.1); v *= press(d) ? 1 : .72; v *= .76 + .24 * life; if (d.cockpit > 1) v *= 1.07; if (d.comfort === 0) v *= .9; return v * k;
  }
  if (d.seats < 6 || d.seats > 24 || d.cockpit < 1) return 0;
  let v = d.seats * 6900 + s.freeCargo * (30 + D.CARGO[d.door].f * 7 + (dr.load || 0)) + 9000;
  v *= clamp(1.32 - s.seatKm * .042, .55, 1.2); v *= clamp(.7 + s.range / 2600, .7, 1.15); v *= .76 + .24 * life; v *= clamp(.72 + s.cruise / 1150, .85, 1.1);
  if (d.engCount === 1) v *= .72; else if (d.engCount === 3 && nasenmotor(d)) v *= 1.03; if (d.cockpit > 1) v *= 1.08; if (d.comfort === 0) v *= .93;
  return v * k;
}

/* ---------- Spielstand ---------- */
export function newGame({ name, loc, diff, color, color2, seed, path = 'hersteller' }) {
  seed = seed ?? (Math.random() * 2 ** 31) | 0;
  const L = D.LOCATIONS[loc];
  const S = { v: 1, seed, rng: seed, day: 0, name, loc, diff, color, color2, cash: D.DIFF[diff].cash + L.grant, rep: 18,
    engineers: 6, workers: 10, pilot: 0, devShare: .6, tempo: 1, research: { done: {}, active: null }, models: [], orders: [], inquiries: [], stock: {}, line: [null, null, null],
    wish: {}, lost: {}, market: {}, marketEvent: null, matPrice: 1, loan: 0, investor: 0, rescues: {}, red: 0, log: [], inbox: [], nextId: 1, fleet: 0, delivered: 0, revenue: 0,
    guide: 0, miles: {}, nextEvent: 260, hist: [], month: { in: 0, out: 0 }, last: { in: 0, out: 0 }, over: false };
  migrate(S); S.path = path;
  if (path === 'umruester') { S.cash = Math.round(S.cash * .7); S.engineers = 5; S.docs.c9 = 1; S.frames.push({ id: S.nextId++, ref: 't:c9', cond: .78 }, { id: S.nextId++, ref: 't:c9', cond: .66 }); }
  return S;
}
// Ergänzt Felder, die ältere Spielstände noch nicht haben
export function migrate(S) { S.path ??= 'hersteller'; S.docs ??= {}; S.survey ??= null; S.frames ??= []; S.used ??= []; S.halls ??= []; S.big ??= null; S.mega ??= null; S.engines ??= []; S.tenders ??= []; S.nextTender ??= S.day + 90; S.team ??= { ing: null, werk: null, vk: null }; S.deleg ??= {}; S.nextShow ??= S.day + 400; S.show ??= null; S.anspruch ??= Math.floor(yearOf(S)); S.staat ??= { won: 0, lost: 0 }; registerEngines(S); if (!S.rivals) initRivals(S); if (S.rivals.length < D.RIVALS.length) addRivals(S); for (const r of S.rivals) for (const k of SEGS) if (r.pow[k] == null) { r.pow[k] = rivalOf(r.id).pow[k]; r.sold[k] = 0; } if (!S.fleetList) { S.fleetList = []; for (const m of S.models) for (let i = 0; i < Math.min(60, m.sold || 0); i++) S.fleetList.push({ m: m.id, h: homeCity(S, m) }); } return S; }
export const fresh = (profile = 'schule') => ({ name: '', winglets: false, retract: false, mats: D.PROFILES[profile].req ? { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' } : { rumpf: 'stahl', fluegel: 'holz', leitwerk: 'holz' }, ...structuredClone(D.PROFILES[profile].d), profile, goal: { ...D.PROFILES[profile].goal }, ...(D.PROFILES[profile].d.cab ? { seats: D.cabinSeats(D.PROFILES[profile].d) } : {}) });

export const wageEng = S => Math.round(950 * D.LOCATIONS[S.loc].wage), wageWork = S => Math.round(620 * D.LOCATIONS[S.loc].wage);
export const built = (S, b) => (S.halls || []).filter(h => h.b === b && h.p >= 1).length;
export const engPower = S => S.engineers * (built(S, 'buero') ? 1.25 : 1);
export const teamPower = (S, s) => Math.min(teamMax(S, s), engPower(S)) * wirkung(S).dev;
export const forschPower = S => Math.min(TEAM + (built(S, 'zentrum') ? 30 : 0), engPower(S)) * wirkung(S).forsch;
// Große Flugzeuge beschäftigen größere Teams
export const teamMax = (S, s) => TEAM + (s ? clamp((s.mtow - 20000) / 1200, 0, built(S, 'zentrum') ? 150 : 40) : 0);
const bulk = t => { const x = Math.max(0, t - 2500) / 9000; return x < 4.7 ? 1 + x : 5.7 * (t / 45000) ** .45; };
export const matP = S => (built(S, 'lager') ? Math.min(1, S.matPrice) * .93 : S.matPrice) * wirkung(S).mat;
export const staffMax = (S, k) => k === 'engineers' ? (built(S, 'buero') ? 60 : 18) + built(S, 'zentrum') * 120 : 36 + built(S, 'montage') * 32 + (built(S, 'gross') * 90 + built(S, 'mega') * 360 + built(S, 'zweig') * 420) * (1 + built(S, 'takt'));
export const fixedCost = S => (S.halls || []).reduce((a, h) => a + (h.p >= 1 ? D.BUILDINGS[h.b].upkeep : 0), 0) + Math.round(S.models.reduce((a, m) => a + (m.phase === 'serie' && !m.retired && !m.kit ? m.s.matTotal * .025 : 0), 0)) + S.engineers * wageEng(S) + S.workers * wageWork(S) + lohn(S) + Math.round(D.PILOTS[S.pilot].wage * D.LOCATIONS[S.loc].wage) + 2200 + Math.round(S.loan * .008);
export const pay = (S, x) => { S.cash -= x; S.month.out += x; };
export const earn = (S, x) => { S.cash += x; S.month.in += x; };
export function log(S, t, kind = 'info') { S.log.unshift({ d: Math.floor(S.day), t, kind }); S.log.length = Math.min(S.log.length, 60); }
const say = (S, o) => { S.inbox.push(o); if (o.t) log(S, o.t, o.kind); };
export const model = (S, id) => S.models.find(m => m.id === id);

const mile = (S, id, t) => { if (!S.miles[id]) { S.miles[id] = Math.floor(S.day); S.rep = clamp(S.rep + 3, 0, 100); say(S, { type: 'mile', stop: 1, kind: 'good', title: 'Meilenstein', t }); } };

/* ---------- Entwicklung ---------- */
export function devEffort(s, d, S) { const first = S.models.length === 0; return Math.round((50 + Math.pow(s.mtow, .62) * 2.9 * (d.engCount > 1 ? 1.15 : 1) * (s.jet ? 1.35 : s.tp ? 1.12 : 1) * (d.press ? 1.1 : 1) * (d.wasser ? d.wasser === 'boot' ? 1.18 : 1.08 : 1) * bulk(s.mtow) * (d.heli ? 2.6 : d.nur ? 1.5 : d.h2 ? 1.5 : d.delta ? 3.6 : d.doppel ? 1.15 : 1) * (d.base ? (d.seats === 0 ? .3 : .36) : 1)) * (first ? .7 : 1)); }
export const devCost = (s, d, S) => Math.round(devEffort(s, d, S) * 55 * Math.min(3, bulk(s.mtow)));
export const protoCost = s => Math.round(s.matTotal * 1.9);
export function startProject(S, d) {
  const SW = welt(S, d), neu = neuland(S, d), s = computeStats(d, SW); if (s.block.length) return 'Der Entwurf hat noch Fehler.'; if (!d.versuch && d.warversuch && neu.length) return `Für ein Serienflugzeug musst du erst erforschen: ${neu.map(r => D.RESEARCH[r].name).join(', ')}.`;
  const sz = sizeOf(d); if (sz === 1 && !built(S, 'gross')) return 'Für diese Größe brauchst du die Großhalle (Werk, Ausbauen).'; if (sz === 2 && !built(S, 'mega')) return 'Für diese Größe brauchst du das Endmontagewerk (Werk, Ausbauen).';
  if (d.wasser && !built(S, 'hafen')) return 'Für Wasserflugzeuge brauchst du den Wasserplatz (Werk, Ausbauen).';
  const c = d.versuch ? versuchEffort(S, s, d) * 55 : devCost(s, d, S); if (S.cash < c) return 'Dafür fehlt Geld.';
  if (S.models.filter(m => m.phase === 'dev' || m.phase === 'proto').length >= 2) return 'Mehr als zwei neue Projekte schafft dein Team nicht.';
  pay(S, c);
  const bm = d.base && model(S, d.base);
  const m = { id: S.nextId++, name: d.name, d: { ...structuredClone(d), ...(d.heli || d.nur || d.delta ? {} : { klappen: klappenArt(d, SW) }) }, s, more: !!bm && d.seats > bm.d.seats * 1.03, shared: bm ? Math.round((bm.built + (bm.shared || 0)) * .6) : 0, phase: 'dev', p: 0, effort: d.versuch ? versuchEffort(S, s, d) : devEffort(s, d, S), tests: {}, flaws: [], found: [], job: null, at: 'home', fix: 0, built: 0, sold: 0, price: Math.round(d.goal?.price || 0), ...(d.versuch ? { neu } : {}) };
  S.models.push(m); log(S, `${m.name}: Detailkonstruktion gestartet.`); if (S.guide < 2) S.guide = 2; return null;
}
function rollFlaws(S, m) {
  const ids = new Set(); m.s.warns.forEach(w => { if (D.FLAWS[w.id]) ids.add(w.id); });
  const ex = testsOf(m), jet = m.s.jet; for (const [k, t, p] of [['holm', 'biege', .24], ['hydraulik', 'kaelte', .3], ['gaenge', 'evak', .32], ['flamme', 'erstflug', jet ? .22 : 0]]) if (ex.includes(t) && rnd(S) < p) ids.add(k);
  const relief = clamp(S.models.filter(x => x.phase === 'serie').length * .05 + (m.kit ? .08 : 0), 0, .12), mg = wirkung(S).mangel;
  if (m.d.heli) for (const [k, p] of [['schwingung', .34], ['getriebe', .22], ['heckrotor', m.d.heli === 'heck' ? .25 : 0]]) if (rnd(S) < p - relief) ids.add(k);
  for (const k of ['kuehlung', 'flattern', 'trudeln', 'bremsen', 'blendung', 'undicht', 'vereisung']) if (rnd(S) < (.27 - relief + (k === 'flattern' && m.d.tailType !== 'std' ? .1 : 0)) * mg) ids.add(k);
  if (m.d.versuch) for (const k of ['flattern', 'trudeln', 'kuehlung']) if (rnd(S) < .12 + .07 * Math.min(4, m.neu?.length || 0)) ids.add(k);
  if (built(S, 'pruef')) for (const f of [...ids]) if (!m.s.warns.some(w => w.id === f) && rnd(S) < .5) ids.delete(f);
  if (fahrwerk(m.d)?.t === 'sporn' && rnd(S) < (.34 - relief) * mg) ids.add('ausbruch');
  if (m.d.wasser) for (const [k, p] of [['stampfen', .32], ['gischt', .26], ['leck', .24]]) if (rnd(S) < (p - relief) * mg) ids.add(k);
  if (m.d.heli) { ids.delete('flattern'); ids.delete('flamme'); }
  m.flaws = [...ids].filter(f => testsOf(m).includes(D.FLAWS[f].test));
}
export const testsOf = m => m.d.versuch ? ['erstflug', m.d.heli ? 'auto' : 'stall', 'grenz'] : m.d.heli ? ['erstflug', 'auto', 'nacht', 'regen', 'schnee', ...(m.s.tp ? ['kaelte'] : [])] : m.kit ? D.KITS[m.kit].tests.map(t => t === 'abbruch' && m.d.wasser && !m.d.amph ? 'seegang' : t) : Object.keys(D.TESTS).filter(t => !D.TESTS[t].hidden && !D.TESTS[t].x && !D.TESTS[t].heli && (m.d.wasser ? t !== 'abbruch' || m.d.amph : !D.TESTS[t].see)).filter(t => !D.TESTS[t].extra || (t === 'evak' ? m.d.seats >= 20 : m.s.jet || m.d.press || m.s.mtow > 8000)).filter(t => !m.d.base || ['erstflug', 'abbruch', 'biege', 'seegang'].includes(t) || (t === 'evak' && m.more));
export const testName = (m, id) => (m.kit || m.d.base) && id === 'erstflug' ? 'Erprobungsflug' : D.TESTS[id].name;
export function canTest(S, m, id) {
  const T = D.TESTS[id];
  if (m.phase !== 'test') return 'Kein Prototyp bereit';
  if (m.tests[id] === 'ok') return 'Schon bestanden';
  if (m.job) return 'Prototyp ist unterwegs';
  if (m.fix > 0) return 'Mangel wird gerade behoben';
  if (id !== 'erstflug' && m.tests.erstflug !== 'ok') return 'Erst der ' + testName(m, 'erstflug');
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
  const r = { type: 'flight', stop: 1, mid: m.id, test: id, cond: T.cond === 'nacht' ? 'nacht' : T.cond === 'regen' || T.cond === 'schnee' ? T.cond : T.cond === 'kalt' ? 'schnee' : T.cond === 'halle' ? 'klar' : w, site: m.at };
  if (m.s.climb < .6) { m.tests[id] = 'fail'; r.result = 'grounded'; r.text = m.d.heli ? 'Der Rotor dreht hoch, aber die Kufen kleben am Boden. Er braucht mehr Leistung, mehr Rotor oder weniger Gewicht.' : m.d.wasser && !m.d.amph ? 'Es pflügt durchs Wasser und kommt nicht hoch. Es braucht mehr Leistung, mehr Flügel oder weniger Gewicht.' : 'Das Flugzeug rollt bis zum Bahnende und hebt nicht ab. Es braucht mehr Leistung, mehr Flügel oder weniger Gewicht.'; say(S, r); log(S, `${m.name} hebt nicht ab.`, 'bad'); return; }
  const here = m.flaws.filter(f => D.FLAWS[f].test === id), severe = here.some(f => D.FLAWS[f].severe);
  const warned = m.s.warns.some(x => x.bad);
  const crash = m.d.versuch ? (severe ? warned ? .3 : .14 : id === 'grenz' ? .025 + .02 * (m.neu?.length || 0) : 0) / skill : severe && !T.extra ? (warned ? .16 : .035) / skill : 0;
  if (rnd(S) < crash) {
    if (m.d.versuch) { const w = lernen(S, m, id, .7); m.verlust = Math.floor(S.day); m.phase = 'versuch'; m.at = 'home'; S.rep = clamp(S.rep - 1, 0, 100); r.result = 'crash'; r.text = `${D.PILOTS[S.pilot].name} holt die Maschine gerade noch auf ein Feld und steigt unverletzt aus. Der Versuchsträger ist verloren, die Messdaten sind gerettet${w ? `: ${w} Forschung gespart` : ''}.`; say(S, r); log(S, `${m.name}: Versuchsflugzeug verloren.`, 'bad'); return; }
    r.result = 'crash'; r.text = `${D.PILOTS[S.pilot].name} bringt die Maschine gerade noch auf ein Feld und steigt unverletzt aus. Der Prototyp ist verloren. Ursache: ${D.FLAWS[here[0]].name}.`;
    m.flaws = m.flaws.filter(f => !here.includes(f)); m.phase = 'proto'; m.p = 0; m.paid = false; m.at = 'home'; S.rep = clamp(S.rep - 4, 0, 100); say(S, r); log(S, `${m.name}: Prototyp verloren.`, 'bad'); return;
  }
  const seen = here.filter(() => rnd(S) < .5 + skill * .15 + (built(S, 'pruef') ? .1 : 0));
  if (seen.length) {
    m.flaws = m.flaws.filter(f => !seen.includes(f)); m.found.push(...seen);
    m.fix = seen.reduce((a, f) => a + D.FLAWS[f].fix, 0); m.tests[id] = 'again'; bonus(S, 25);
    r.result = 'flaw'; r.text = `Gefunden: ${seen.map(f => D.FLAWS[f].name).join(', ')}. Dein Team behebt das, danach wird der Test wiederholt.`;
  } else {
    m.tests[id] = 'ok'; bonus(S, 12); r.result = 'ok';
    const nurSee = m.d.wasser && !m.d.amph; r.text = { seegang: `${m.name} schneidet sauber durch die Wellen. Auf dem Wasser braucht es ${fx(m.s.wasser || 0)} m.`, erstflug: m.kit || m.d.base ? `${m.name} fliegt sauber. Der Umbau hält, was die Pläne versprechen.` : `${m.name} fliegt! Die Belegschaft jubelt am Zaun.`, stall: 'Die Nase senkt sich sanft, das Flugzeug fängt sich von selbst.', abbruch: `Vollbremsung geschafft. Bestätigte Landebahnlänge: ${fx(m.s.runway)} m.`, nacht: 'Sauber gelandet, die Instrumente sind gut ablesbar.', regen: nurSee ? 'Alles dicht, und die Scheiben bleiben klar.' : `Alles dicht. Auf nasser Bahn braucht ${m.name} ${fx(m.s.runway * 1.15)} m.`, schnee: nurSee ? 'Kein Eis am Vergaser, und die Schwimmer bleiben frei.' : `Kein Eis am Vergaser. Auf Schnee braucht ${m.name} ${fx(m.s.runway * 1.4)} m.`, biege: 'Die Flügel biegen sich meterweit nach oben und halten. Erst weit über der Grenze knackt es.', kaelte: 'Minus 38 Grad, und beim ersten Versuch läuft alles an.', evak: `Alle ${m.d.seats + 3} Leute sind in ${Math.min(88, 58 + Math.round(m.d.seats * .12))} Sekunden draußen.` }[id];
  }
  if (m.d.versuch && r.result === 'ok') {
    const w = lernen(S, m, id), R = id === 'grenz' ? rekordeFliegen(S, m) : []; if (id === 'grenz') r.text = R.length ? `${R.length > 1 ? `${R.length} Weltrekorde` : 'Weltrekord'}! ${R.map(x => `${D.REKORDE[x.k].name}: ${fx(x.v)} ${D.REKORDE[x.k].u}`).join(', ')}.` : 'Alles ausgereizt und heil zurück. Für einen Weltrekord hat es diesmal nicht gereicht.';
    r.text += w ? ` Forschung gespart: ${w}.` : ' Die Messdaten helfen deiner Forschung.';
  }
  S.inbox.push(r); log(S, `${m.name}: ${testName(m, id)} ${r.result === 'ok' ? 'bestanden' : 'mit Mangel'}.`, r.result === 'ok' ? 'good' : 'bad');
  if (id === 'erstflug' && r.result === 'ok') { S.rep = clamp(S.rep + 2 + Math.round(2 * (m.s.eigen || 0)), 0, 100); if (m.kit) mile(S, 'kit', `Dein erster Umbau ist in der Luft: ${m.name}.`); else mile(S, 'erstflug', `Dein erstes eigenes Flugzeug ist in der Luft: ${m.name}.`); if (S.guide < 4) S.guide = 4; if (m.s.jet) mile(S, 'jet', `${m.name} ist dein erstes Strahlflugzeug. Das Jetzeitalter hat begonnen.`); }
  if (m.d.versuch) { if (testsOf(m).every(k => m.tests[k] === 'ok')) { m.phase = 'versuch'; m.fertig = Math.floor(S.day); m.at = 'home'; log(S, `${m.name}: Versuchsprogramm abgeschlossen.`, 'good'); } return; }
  if (testsOf(m).every(k => m.tests[k] === 'ok')) { m.phase = 'cert'; m.p = 0; m.at = 'home'; log(S, `${m.name}: Alle Tests bestanden. Die Behörde prüft.`); }
}
function bonus(S, x) { if (S.research.active) S.research.active.p += x; else S.research.bank = (S.research.bank || 0) + x; }

/* ---------- Forschung ---------- */
export const missing = (S, id) => [].concat(D.RESEARCH[id].needs || []).find(k => !has(S, k));
// Wer seiner Zeit voraus ist, braucht länger
export const needOf = (S, id) => Math.round((1 - vorwissen(S, id)) * D.RESEARCH[id].effort * (1 + clamp(((D.RESEARCH[id].from || 0) - yearOf(S)) * .9, 0, 5)));
export const TEAM = 30; // mehr Ingenieure helfen einem einzelnen Projekt nicht
export function startResearch(S, id) {
  const R = D.RESEARCH[id]; if (S.research.active) return 'Es läuft schon ein Projekt.'; if (S.research.done[id]) return 'Schon erforscht.';
  const mi = missing(S, id); if (mi) return 'Erst ' + D.RESEARCH[mi].name; if (S.cash < R.cost) return 'Dafür fehlt Geld.';
  pay(S, R.cost); S.research.active = { id, p: S.research.bank || 0, need: needOf(S, id), rolled: false }; S.research.bank = 0; return null;
}

/* ---------- Werk ---------- */
export const learn = m => Math.max(.58, Math.pow(.9, Math.log2(Math.max(1, 1 + m.built + (m.shared || 0)))));
export const unitLabor = m => m.s.labor * learn(m);
export const unitCost = (S, m) => Math.round(m.s.matTotal * matP(S));
export const fullCost = (S, m) => Math.round(unitCost(S, m) + unitLabor(m) * wageWork(S) / 30);
export const lines = S => [S.line, S.big, S.mega].filter(Boolean);
const sizeIx = (S, arr) => arr === S.mega ? 2 : arr === S.big ? 1 : 0;
export const crewMax = S => lines(S).reduce((a, l) => a + l.length * crewOf(S, sizeIx(S, l)), 0);
const inLine = (S, mid, job) => lines(S).flat().filter(u => u && u.mid === mid && !!u.job === !!job).length;
// Nächste Arbeit: {mid, job}. job = Kunde bringt sein eigenes Flugzeug zum Umbau.
function demandOf(S, big) {
  const need = {}, key = o => o.mid + (o.job ? 'j' : ''), can = (mid, job) => { const m = model(S, mid); if (sizeOf(m.d) !== big) return null; return !m.kit || job || S.frames.some(f => f.ref === m.ref); };
  for (const o of S.orders) need[key(o)] = (need[key(o)] || 0) + o.qty - o.done; if (!big) S.noFrame = null;
  for (const o of S.orders) if (need[key(o)] - inLine(S, o.mid, o.job) > 0) { const c = can(o.mid, o.job); if (c) return { mid: o.mid, job: !!o.job }; if (c === false) S.noFrame = o.mid; }
  for (const [mid, n] of Object.entries(S.wish)) if (n > (S.stock[mid] || 0) + inLine(S, +mid) - (need[mid] || 0)) { const c = can(+mid); if (c) return { mid: +mid, job: false }; if (c === false) S.noFrame ??= +mid; }
  return null;
}
function takeFrame(S, ref) { const i = S.frames.reduce((b, f, k) => f.ref === ref && (b < 0 || f.cond > S.frames[b].cond) ? k : b, -1); return i < 0 ? null : S.frames.splice(i, 1)[0]; }
function deliver(S, m, q, job = false) {
  const o = S.orders.find(o => o.mid === m.id && !!o.job === !!job && o.done < o.qty); if (!o && m.ende) return restposten(S, m, 1); if (!o) { S.stock[m.id] = (S.stock[m.id] || 0) + 1; return; }
  o.done++; const late = S.day > o.due, take = Math.round(o.price * .7 * (late ? .92 : 1)) ;
  const net = Math.round(take * (1 - S.investor)); earn(S, net); S.revenue += o.price; S.delivered++; m.sold++; if (S.fleetList.length < 400) S.fleetList.push({ m: m.id, h: homeCity(S, m) }); m.q = m.q ? lerp(m.q, q, .25) : q;
  if (o.done === 1) S.inbox.push({ type: 'uebergabe', mid: m.id, cust: o.cust, seg: o.seg, qty: o.qty, neu: m.sold === 1, late });
  S.rep = clamp(S.rep + (late ? -1.5 : .3), 0, 100);
  if (o.done === o.qty) { S.orders = S.orders.filter(x => x !== o); say(S, { type: 'note', kind: late ? 'bad' : 'good', t: `${o.cust} hat ${o.qty > 1 ? 'alle ' + o.qty + ' Flugzeuge' : m.name} erhalten${late ? ', aber zu spät (8 % Abzug)' : ''}.` }); }
  if (S.guide < 7) S.guide = 7;
  if (job) S.jobs = (S.jobs || 0) + 1;
  mile(S, 'sale', `Erste Auslieferung: ${m.name} geht an ${o.cust}.`);
  if (S.delivered >= 10) mile(S, 'ten', 'Zehn Flugzeuge ausgeliefert. Aus der Werkstatt ist ein Werk geworden.');
  if (S.delivered >= 50) mile(S, 'fifty', 'Fünfzig Flugzeuge ausgeliefert!');
  if (S.revenue >= 1e6) mile(S, 'mio', 'Eine Million Kronen Umsatz.');
  if (!m.kit && m.d.seats >= 9) mile(S, 'airline', `${m.name} fliegt im Liniendienst. Du baust jetzt für Airlines.`);
}
export const CREWS = [11, 30, 130];
export const crewOf = (S, ix) => CREWS[ix] * (ix && built(S, 'takt') ? 2 : 1);
export const CREW = 11; // mehr Leute passen nicht um ein Flugzeug
function work(S) {
  const T = D.TEMPO[S.tempo]; const W = wirkung(S); let cap = S.workers * T.speed * (built(S, 'kantine') ? 1.1 : 1) * W.arbeit;
  const proto = S.models.find(m => m.phase === 'proto');
  const units = lines(S).flat().filter(Boolean), crews = lines(S).reduce((a, l) => a + l.filter(Boolean).length * crewOf(S, sizeIx(S, l)), 0);
  if (proto) {
    if (!proto.paid) { const c = protoCostOf(S, proto); if (S.cash >= c) { pay(S, c); if (proto.kit) takeFrame(S, proto.ref); proto.paid = true; proto.halt = false; } else proto.halt = true; }
    if (proto.paid) { const share = units.length ? .5 : 1; proto.p += cap * share / (proto.s.labor * (proto.kit ? 1.1 : 1.25)); cap *= 1 - share; 
      if (proto.p >= 1) { proto.p = 1; proto.phase = 'test'; if (!proto.tests.erstflug) rollFlaws(S, proto); if (S.guide < 3) S.guide = 3; say(S, { type: 'rollout', stop: 1, mid: proto.id, kind: 'good', title: 'Rollout', t: `${proto.name} rollt aus der Halle. Zeit für den Erstflug.` }); } }
  }
  S.stall = false;
  for (const arr of lines(S)) { const big = sizeIx(S, arr), crew = crewOf(S, big);
  for (let i = arr.length - 1; i >= 0; i--) {
    const u = arr[i]; if (!u) continue; const m = model(S, u.mid), end = (i % 3 + 1) / 3;
    u.p = Math.min(end, u.p + Math.min(crew, cap * crew / Math.max(1, crews)) / (unitLabor(m) * (1 + (1 - (u.cond ?? .8)) * (m.kit ? .5 : 0))));
    if (u.p >= end - 1e-9) {
      if (i % 3 === 2) { arr[i] = null; m.built++; deliver(S, m, clamp(T.q + rnd(S) * .05 + W.quali, 0, 1), u.job); }
      else if (!arr[i + 1]) { arr[i + 1] = u; arr[i] = null; }
    }
  }
  for (let L = 0; L < arr.length; L += 3) if (!arr[L]) { const w = demandOf(S, big); if (w) { const { mid, job } = w, m = model(S, mid), fr = m.kit && !job ? S.frames.filter(f => f.ref === m.ref).sort((a, b) => b.cond - a.cond)[0] : null, c = unitCost(S, m) + (fr ? repair(S, fr) : 0); if (S.cash >= c) { pay(S, c); if (D.ENGINES[m.d.engine]?.own && !m.kit) { const x = S.engines.find(x => 'x' + x.id === m.d.engine); if (x) x.used += m.d.engCount; } if (fr) takeFrame(S, m.ref); arr[L] = { mid, job, p: 0, n: S.nextId++, cond: fr ? fr.cond : .8 }; } else S.stall = true; } } }
}

/* ---------- Markt ---------- */
// Der Reiz des Neuen verfliegt: nach 2 Jahren sinkt der Wert langsam, nie unter 70 %. Den Rest macht die Technik (js/anspruch.js)
export const ageFactor = (S, m) => m.cert ? clamp(1 - Math.max(0, (S.day - m.cert) / 365 - 2) * (m.d.dia >= 3 ? .03 : .05), .7, 1) : 1;
// Wert eines Musters am Markt. Zu alte Technik will niemand mehr; bei Umbauten sind Käufer nachsichtiger
export function marktwert(S, m, seg) { const v = valueFor(seg, m.d, m.s, S); if (v <= 0) return 0; const t = technik(m.d, seg, yearOf(S)); return t < (m.kit ? .33 : .55) ? 0 : v * ageFactor(S, m) * (m.kit ? used(m.d) / Math.sqrt(t) : 1); }
// Stand der Technik bei der Kundengruppe, für die das Muster am besten passt. null = Militär
export function stand(S, m) {
  const y = yearOf(S), L = Object.keys(D.SEGMENTS).map(seg => ({ seg, v: valueFor(seg, m.d, m.s, S) })).filter(x => x.v > 0 && segOpen(S, x.seg)).sort((a, b) => b.v - a.v); if (!L.length) return null;
  const seg = L[0].seg, P = pruefe(m.d, seg, y); return { seg, wert: technik(m.d, seg, y), fehlt: P.filter(x => x.minus > 0), bald: P.filter(x => !x.ok && y < x.ab), tot: L.every(x => marktwert(S, m, x.seg) === 0) };
}
function inquire(S) {
  const live = S.models.filter(m => m.phase === 'serie' && !m.retired); if (!live.length) return;
  for (const [seg, G] of Object.entries(D.SEGMENTS)) {
    if (!segOpen(S, seg)) continue; const share = marketShare(S, seg), p = G.perYear / 365 * D.DIFF[S.diff].demand * (.62 + S.rep / 80) * (S.market[seg] || 1) * clamp(share.me / .58, .25, 1.45) * wirkung(S).anfragen * (seg === 'insel' ? clamp(1.3 - (yearOf(S) - 1950) * .016, .5, 1.3) : 1);
    if (rnd(S) > p) continue;
    const field = Math.round(lerp(G.runway[0], G.runway[1], Math.pow(rnd(S), 1.25)) / 10) * 10;
    const opts = live.map(m => ({ m, v: marktwert(S, m, seg), c: fullCost(S, m) + (m.kit ? base(S, m.ref).frame : 0) })).filter(o => o.v > 0);
    if (!opts.length) continue;
    const ok = opts.filter(o => platz(o.m, seg) <= field);
    if (!ok.length) { const m = opts[0].m; S.lost[m.id] = (S.lost[m.id] || 0) + 1; continue; }
    if (S.inquiries.length >= 7) continue; if (leadTime(S, ok[0].m.id, 1) > (sizeOf(ok[0].m.d) ? 500 : 900) + rnd(S) * 700) { S.wait = S.day; continue; } // zu lange Warteliste
    ok.sort((a, b) => b.v / b.c - a.v / a.c); const o = ok[rnd(S) < .7 ? 0 : Math.floor(rnd(S) * ok.length)];
    const qty = G.qty[0] + Math.floor(Math.pow(rnd(S), 1.8) * (G.qty[1] - G.qty[0] + 1 - 1e-6));
    const will = o.v * (.92 + rnd(S) * .2) * (.95 + S.rep / 900) * (1 - (qty - 1) * .02) * clamp(1.1 - (share.top.pow / Math.max(.3, share.a) - .6) * .36, .75, 1.04) * (share.top.war ? .93 : 1);
    S.inquiries.push({ id: S.nextId++, seg, cust: pick(S, D.NAMES[seg]), mid: o.m.id, qty, field, will: Math.round(will / 100) * 100, guess: Math.round(o.v * (.95 + rnd(S) * .1) / 500) * 500, rival: share.top.id, pat: 3, until: S.day + 50 + wirkung(S).frist });
    if (!abgegeben(S, 'verkauf')) S.inbox.push({ type: 'inquiry', t: `Neue Anfrage: ${qty} × ${o.m.name}` });
  }
}
export const used = d => d.seats && d.seats <= 4 ? .62 : .46; // umgebaute Gebrauchte bringen weniger als neue Flugzeuge
// Lieferzeit: Schlange vor der passenden Halle, geteilt durch die Leute, die dort Platz haben
export const leadTime = (S, mid, qty) => {
  const m = model(S, mid), z = sizeOf(m.d), L = [S.line, S.big, S.mega][z], crew = crewOf(S, z), q = S.orders.reduce((a, o) => { const x = model(S, o.mid); return a + (sizeOf(x.d) === z ? (o.qty - o.done) * unitLabor(x) : 0); }, 0);
  const share = lines(S).length > 1 && S.orders.length ? [.5, .75, .95][z] : 1, cap = Math.max(3, Math.min(S.workers * share, (L?.length || 3) * crew)); return Math.round(40 + (q + qty * unitLabor(m)) / cap * 1.25 + unitLabor(m) / Math.min(cap, crew) * .8);
};
export function bid(S, iq, price) {
  if (price <= iq.will) {
    const dep = Math.round(price * iq.qty * .3 * (1 - S.investor)); earn(S, dep);
    const o = { id: S.nextId++, cust: iq.cust, seg: iq.seg, mid: iq.mid, job: iq.job, qty: iq.qty, done: 0, price, due: S.day + leadTime(S, iq.mid, iq.qty) };
    S.orders.push(o); S.inquiries = S.inquiries.filter(x => x !== iq); const m = model(S, iq.mid); if (!iq.job) m.price = price; else m.price ||= price; if (S.guide < 6) S.guide = 6;
    log(S, `Vertrag mit ${iq.cust}: ${iq.job ? 'Umbau ' : ''}${iq.qty} × ${m.name} zu je ${fx(price)} Kr.`, 'good');
    while (!iq.job && S.stock[m.id] > 0 && S.orders.includes(o)) { S.stock[m.id]--; deliver(S, m, m.q || .9); }
    return { r: 'yes', dep };
  }
  const over = price / iq.will; iq.pat -= over > 1.2 ? 2 : 1;
  if (iq.pat <= 0) { const r = S.rivals.find(r => r.id === iq.rival); if (r) { r.sold[iq.seg] += iq.qty; log(S, `${iq.cust} kauft jetzt bei ${rivalOf(r.id).short}.`, 'bad'); } S.inquiries = S.inquiries.filter(x => x !== iq); return { r: 'gone' }; }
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
  const serv = Math.round(S.models.reduce((a, m) => a + flotte(S, m) * (m.price || 0) * .0022, 0) * (1 - S.investor)); if (serv) earn(S, serv); S.service = serv;
  for (const m of S.models) if (m.sold > 2 && flotte(S, m) > 2) {
    const risk = (1 - (m.q || .9)) * .28 * Math.min(1, m.sold / 12) + m.flaws.length * .05 + (D.ENGINES[m.d.engine]?.own ? (1 - D.ENGINES[m.d.engine].rel) * .3 : 0);
    if (rnd(S) < risk) { const f = m.flaws.shift(), c = Math.round(m.sold * (m.price || 20000) * (f ? .022 : .012) + 2500); pay(S, c); S.rep = clamp(S.rep - 3, 0, 100);
      say(S, { type: 'msg', stop: 1, kind: 'bad', title: 'Nachbesserung', t: `${m.name}: ${f ? D.FLAWS[f].name + '. Das ist in den Tests nicht aufgefallen.' : 'Kunden melden Verarbeitungsfehler.'} Die Nachbesserung kostet ${fx(c)} Kr.` }); }
  }
  modernMonat(S); rekordMonat(S, say); rivalsMonth(S); if (S.engines.length) motorMonth(S, say);
  S.hist.push(Math.round(S.cash)); if (S.hist.length > 120) S.hist.shift(); S.last = S.month; S.month = { in: 0, out: 0 };
  for (const o of S.orders) if (S.day > o.due + 60 && !o.warned) { o.warned = 1; S.rep = clamp(S.rep - 3, 0, 100); say(S, { type: 'note', kind: 'bad', t: `${o.cust} wartet seit über 60 Tagen auf die Lieferung.` }); }
}

/* ---------- Muster altern und auslaufen ---------- */
// Wie viele ausgelieferte Flugzeuge fliegen noch? Nach dem Produktionsende werden es nach 12 Jahren weniger, nach 40 ist keins mehr da
export const flotte = (S, m) => m.ende ? Math.round(m.sold * clamp(1 - ((S.day - m.ende) / 365 - 12) / 28, 0, 1)) : m.sold;
const restposten = (S, m, n) => { const x = Math.round((m.price || fullCost(S, m)) * .6 * n); earn(S, x); m.sold += n; S.delivered += n; for (let i = 0; i < n && S.fleetList.length < 400; i++) S.fleetList.push({ m: m.id, h: homeCity(S, m) }); return x; };
export const werkzeug = m => Math.round(m.s.matTotal * .025); // Vorrichtungen und Ersatzteillager im Monat
export const neustart = m => Math.round(m.s.matTotal * .8 / 100) * 100;
// art: 'sofort' oder 'abschied' (ein halbes Jahr für letzte Bestellungen)
export function einstellen(S, id, art) {
  const m = model(S, id); if (!m || m.phase !== 'serie' || m.retired) return 'Dieses Muster wird nicht gebaut.'; if (S.tenders.some(t => t.phase === 'pruefung' && t.mid === id)) return 'Das Flugzeug steht gerade in einer Vergleichserprobung. Warte das Ergebnis ab.';
  if (art === 'abschied') { m.auslauf = S.day + 180; S.wish[m.id] = 0; log(S, `${m.name}: Letzte Bestellungen bis in einem halben Jahr.`); return null; } beenden(S, m, 1); return null;
}
function beenden(S, m, sofort) {
  m.retired = true; m.ende = S.day; delete m.auslauf; S.wish[m.id] = 0; S.inquiries = S.inquiries.filter(i => i.mid !== m.id); const n = S.stock[m.id] || 0, x = n ? restposten(S, m, n) : 0; S.stock[m.id] = 0; const offen = S.orders.filter(o => o.mid === m.id).reduce((a, o) => a + o.qty - o.done, 0);
  if (sofort && m.sold > 15) S.rep = clamp(S.rep - 1, 0, 100);
  say(S, { type: sofort ? 'note' : 'msg', stop: sofort ? 0 : 1, kind: 'info', title: 'Produktionsende', t: `${m.name} wird nach ${m.sold} Stück nicht mehr gebaut.${offen ? ` ${offen === 1 ? 'Ein bestelltes Flugzeug wird' : `${offen} bestellte Flugzeuge werden`} noch geliefert.` : ''}${x ? ` Restbestand für ${fx(x)} Kr verkauft.` : ''}` });
}
export function wiederaufnehmen(S, id) { const m = model(S, id); if (!m?.ende) return 'Das geht nicht.'; const c = neustart(m); if (S.cash < c) return 'Dafür fehlt Geld.'; pay(S, c); m.retired = false; delete m.ende; m.shared = Math.max(-m.built, (m.shared || 0) - Math.round(m.built * .6)); log(S, `${m.name} wird wieder gebaut.`); return null; }
function modernMonat(S) {
  const y = Math.floor(yearOf(S)), live = S.models.filter(m => m.phase === 'serie' && !m.retired); S.anspruch ??= y;
  while (S.anspruch < y) { S.anspruch++; for (const { a, segs } of neuAb(S.anspruch)) { const B = segs.filter(k => segOpen(S, k) && live.some(m => valueFor(k, m.d, m.s, S) > 0)); if (!B.length) continue; const alt = live.filter(m => !a.ok(m.d) && B.some(k => valueFor(k, m.d, m.s, S) > 0)), w = B.map(k => D.SEGMENTS[k].plural || D.SEGMENTS[k].name); say(S, { type: 'note', kind: alt.length ? 'bad' : 'good', t: `Neuer Anspruch: ${a.name}. Das erwarten jetzt ${w.length > 1 ? `${w.slice(0, -1).join(', ')} und ${w[w.length - 1]}` : w[0]}.${alt.length ? ` Fehlt bei ${alt.slice(0, 3).map(m => m.name).join(', ')}${alt.length > 3 ? ' und weiteren' : ''}.` : ' Deine Flugzeuge haben das schon.'}` }); } }
  for (const m of live) { const t = stand(S, m);
    if (t) { const stufe = t.tot ? 2 : t.wert < .72 ? 1 : 0; if (stufe > (m.altw || 0)) { m.altw = stufe; const f = t.fehlt.map(x => x.a.name).join(', '); say(S, { type: 'msg', stop: 1, kind: 'bad', go: 'projekte', title: stufe > 1 ? 'Niemand will es mehr' : 'In die Jahre gekommen', t: stufe > 1 ? `${m.name} ist technisch überholt, es kommen keine Anfragen mehr. Unter „Projekte“ kannst du die Produktion einstellen oder es modernisieren.` : `${m.name} wirkt neben neuen Flugzeugen alt. Kunden vermissen: ${f}. Ein modernisiertes Muster bringt wieder volle Preise.` }); } }
    if (m.auslauf && t && !t.tot && S.inquiries.length < 8 && rnd(S) < .5 * clamp(m.sold / 15, .15, 1)) { const v = marktwert(S, m, t.seg), Q = D.SEGMENTS[t.seg].qty, qty = Q[0] + Math.floor(rnd(S) * (Q[1] - Q[0] + 1)); S.inquiries.push({ id: S.nextId++, seg: t.seg, cust: pick(S, D.NAMES[t.seg]), mid: m.id, qty, field: platz(m, t.seg) + 100, will: Math.round(v * (.96 + rnd(S) * .14) / 100) * 100, guess: Math.round(v / 500) * 500, pat: 3, until: S.day + 50 }); S.inbox.push({ type: 'inquiry', t: `Letzte Bestellung: ${qty} × ${m.name}` }); } }
  for (const m of S.models) if (m.ende && m.sold) { m.karte ??= S.fleetList.filter(f => f.m === m.id).length; const soll = Math.ceil(m.karte * flotte(S, m) / m.sold); let n = S.fleetList.filter(f => f.m === m.id).length; S.fleetList = S.fleetList.filter(f => f.m !== m.id || n-- <= soll); }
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
  let eng = engPower(S); for (const h of S.halls) if (h.p < 1) { h.p += 1 / D.BUILDINGS[h.b].days; if (h.p >= 1) { h.p = 1; if (h.b === 'montage') S.line.push(null, null, null); if (h.b === 'gross') S.big = [null, null, null]; if (h.b === 'mega') S.mega = [null, null, null]; if (h.b === 'zweig') { S.big?.push(null, null, null); S.mega?.push(null, null, null); } say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Neubau fertig', t: `${D.BUILDINGS[h.b].name}: ${D.BUILDINGS[h.b].text}` }); } } const dev = S.models.filter(m => m.phase === 'dev'), fix = S.models.filter(m => m.fix > 0);
  const mot = S.engines.some(x => x.phase === 'dev' || x.fix > 0), jobs = dev.length + fix.length + (mot ? 1 : 0), share = jobs ? (S.research.active ? S.devShare : 1) : 0;
  if (S.engines.length) motorDay(S, mot ? Math.min(TEAM, eng * share / jobs) : 0, say);
  const WT = wirkung(S); for (const m of fix) { m.fix -= Math.min(teamMax(S, m.s), eng * share / jobs) * WT.dev; if (m.fix <= 0) { m.fix = 0; say(S, { type: 'note', kind: 'good', t: `${m.name}: Mangel behoben, der Test kann wiederholt werden.` }); } }
  for (const m of dev) { m.p += Math.min(teamMax(S, m.s), eng * share / jobs) * WT.dev / m.effort; if (m.p >= 1) { m.phase = 'proto'; m.p = 0; say(S, { type: 'note', kind: 'good', t: `${m.name}: Pläne fertig, der Prototyp wird gebaut.` }); } }
  const A = S.research.active; let rest = eng * (jobs ? 1 - share : 1);
  if (S.survey) { const k = A ? .5 : jobs && !S.research.active ? 0 : 1, x = jobs && !A ? eng * .35 : rest * k; S.survey.p += x; rest -= x; if (S.survey.p >= S.survey.need) { const n = D.TYPES[S.survey.t].name; S.docs[S.survey.t] = 1; S.survey = null; say(S, { type: 'note', kind: 'good', t: `${n} ist vermessen. Du kannst jetzt Umbausätze dafür entwickeln.` }); } }
  if (A) { A.p += clamp(rest, 0, TEAM + (built(S, 'zentrum') ? 30 : 0)) * WT.forsch;
    if (!A.rolled && A.p > A.need * .6) { A.rolled = true; if (rnd(S) < .22) { A.need = Math.round(A.need * 1.25); say(S, { type: 'note', kind: 'bad', t: `${D.RESEARCH[A.id].name}: Rückschlag, die Forschung dauert länger.` }); } }
    if (A.p >= A.need) { S.research.done[A.id] = Math.floor(S.day); S.research.active = null; say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Forschung abgeschlossen', t: `${D.RESEARCH[A.id].name}: ${D.RESEARCH[A.id].text}` }); } }
  work(S);
  for (const m of S.models) {
    const j = m.job;
    if (j) {
      if (j.phase === 'ferry') { if (--j.left <= 0) { m.at = j.to; if (j.id) { m.job = { id: j.id, phase: 'wait' }; } else m.job = null; } }
      else if (j.phase === 'wait') { if (condAt(S, D.TESTS[j.id].cond, m.at)) m.job = { id: j.id, phase: 'run', left: D.TESTS[j.id].days, w: weather(S, m.at) }; }
      else if (--j.left <= 0) finishTest(S, m);
    }
    if (m.phase === 'cert' && !m.job) { m.p += 1 / 12; if (m.p >= 1) { m.phase = 'serie'; m.p = 0; m.cert = S.day; if (!m.kit) rekordeFliegen(S, m); if (S.guide < 5) S.guide = 5; say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Zulassung erteilt', t: `${m.name} darf verkauft werden. ${m.d.heli ? 'Er braucht keine Landebahn.' : m.d.wasser && !m.d.amph ? 'Es braucht nur einen See oder einen Hafen.' : `Auf ${Math.round(access(m.s.runway) * 100)} % aller Plätze kann es landen.`}` }); mile(S, 'cert', `${m.name} hat als erstes Muster die Zulassung.`); } }
  }
  const before = S.inquiries.length; S.inquiries = S.inquiries.filter(i => i.until > S.day); if (S.inquiries.length < before) log(S, 'Eine Anfrage ist abgelaufen.');
  inquire(S); jobsAndUsed(S); for (const m of S.models) if (m.auslauf && S.day >= m.auslauf) beenden(S, m);
  staat(S); schau(S);
  if (S.marketEvent && S.day > S.marketEvent.until) { S.marketEvent = null; S.market = {}; S.matPrice = 1; say(S, { type: 'note', t: 'Der Markt hat sich wieder beruhigt.' }); }
  if (S.day > S.nextEvent) { const e = pick(S, EVENTS); S.market = { ...(e.m || {}) }; S.matPrice = e.mat || 1; S.marketEvent = { t: e.t, k: e.k, until: S.day + e.days }; S.nextEvent = S.day + e.days + 120 + rnd(S) * 300; say(S, { type: 'msg', stop: 1, kind: e.k, title: 'Schlagzeile', t: e.t }); }
  teamTag(S, monthOf(S.day) !== m0); if (monthOf(S.day) !== m0) monthly(S);
  if (S.cash < 0) { S.red++; if (S.red === 1) say(S, { type: 'note', kind: 'bad', t: 'Dein Konto ist im Minus. Die Bank gibt dir 45 Tage.' }); if (S.red >= 45) { S.red = 30; say(S, { type: 'broke', stop: 1, kind: 'bad' }); } } else S.red = 0;
}
export function giveUp(S) { S.over = true; }

/* ---------- Umrüstbetrieb ---------- */
// ref: 't:c9' = fremdes Muster, 'm:12' = eigenes Muster
export function base(S, ref) {
  const id = ref.slice(2); if (ref[0] === 't') return D.TYPES[id];
  const m = model(S, +id); return { name: m.name, own: 1, d: m.d, frame: Math.round((m.price || m.s.matTotal * 1.6) * .38 / 100) * 100, kits: m.d.heli ? [] : m.d.mil ? ['technik'] : m.d.seats >= 6 ? ['technik', 'fracht', 'militaer', ...(m.d.seats <= 80 ? ['see'] : [])] : ['technik'] };
}
export const hasDocs = (S, ref) => ref[0] === 'm' || !!S.docs[ref.slice(2)];
const NEXT = { k4: 'k6', k6: 'r9', r9: 't7', j14: 'f16', j40: 'f45' };
export function kitDesign(S, ref, kit) {
  const b = base(S, ref), d = structuredClone(b.d), nav = has(S, 'bildschirm') ? 3 : has(S, 'funknav') ? 2 : 1;
  d.cockpit = Math.max(d.cockpit, 1);
  if (kit === 'zivil') { d.seats = b.seats; d.comfort = b.seats > 4 ? 1 : 0; d.cargo = Math.min(d.cargo, b.seats > 4 ? 420 : 20); }
  if (kit === 'technik') { const nx = NEXT[d.engine], nd = nx && D.ENGINES[nx].needs; if (nx && (!nd || has(S, nd)) && (d.engCount > 1 || d.engine === 'k4')) d.engine = nx; d.cockpit = Math.max(d.cockpit, nav); d.comfort = Math.max(d.comfort, 1); }
  if (kit === 'fracht') { const load = d.seats * 95 + d.cargo; d.seats = 0; d.comfort = 0; d.door = 2; d.cargo = 9999; d.cargo = Math.min(computeStats(d, S).cargoMax, Math.round(load * 1.15)); }
  if (kit === 'militaer') { const load = d.seats * 95 + d.cargo; d.mil = 'transport'; d.paint = 'oliv'; d.cab = null; d.seats = 0; d.comfort = 0; if (d.dia >= 1.5) d.door = Math.max(2, d.door); d.cargo = 1e6; d.cargo = Math.min(computeStats(d, S).cargoMax, Math.round(load * 1.1)); }
  if (kit === 'see') { const load = d.seats * 95 + d.cargo; d.mil = 'see'; d.paint = 'grau'; d.cab = null; d.seats = Math.min(d.seats || 6, 6); d.comfort = 0; d.cargo = 0; d.win = d.dia >= 1.5 && !d.press ? 'panorama' : d.win; d.fuel = Math.round(d.fuel + Math.max(0, load - d.seats * 95 - 420) / .72 * .85); d.cockpit = Math.max(d.cockpit, nav); }
  d.wx = autoBalance(d, S); d.name = ''; return d;
}
export const kitWorks = (S, ref, kit) => { if (kit === 'militaer' || kit === 'see') return !base(S, ref).d.mil; const a = base(S, ref).d, b = kitDesign(S, ref, kit); return ['seats', 'engine', 'cockpit', 'comfort', 'door'].some(k => a[k] !== b[k]); };
export function kitStats(S, ref, kit) {
  const b = base(S, ref), d = kitDesign(S, ref, kit), s = computeStats(d, S), E = D.ENGINES[d.engine], n = d.engCount, cp = D.COCKPIT[d.cockpit].cost; let mat, lab;
  if (kit === 'zivil') { mat = 1200 + d.seats * (d.seats > 4 ? 1100 : 420) + cp; lab = 34 + d.seats * 6; }
  else if (kit === 'fracht') { mat = 4200 + b.d.seats * 450 + s.freeCargo * 4 + (b.d.cockpit < 1 ? cp : 400); lab = 70 + s.freeCargo * .035; }
  else if (kit === 'militaer') { mat = 5200 + b.d.seats * 380 + s.freeCargo * 4 + cp * .4; lab = 75 + s.freeCargo * .03; }
  else if (kit === 'see') { mat = 24000 + d.fuel * 1.6 + s.mtow * 1.1 + cp; lab = 90 + s.mtow * .006; }
  else { mat = (d.engine !== b.d.engine ? n * E.price * .5 : n * 900) + (d.cockpit !== b.d.cockpit ? cp : 0) + d.seats * 210 + 500; lab = 30 + n * 20 + d.seats * 2; }
  s.matTotal = Math.round(mat); s.labor = Math.round(lab * (has(S, 'lehrenbau') ? .85 : 1)); s.warns = s.warns.filter(w => w.id !== 'cargo'); s.block = [];
  return { d, s, effort: Math.round(45 + lab * .95) };
}
export const kitCost = e => e * 55;
export const repair = (S, f) => Math.round(base(S, f.ref).frame * (1 - f.cond) * .45);
export function protoCostOf(S, m) { if (!m.kit) return protoCost(m.s); return Math.round(m.s.matTotal * 1.3 + (S.frames.some(f => f.ref === m.ref) ? 0 : base(S, m.ref).frame * 1.15)); }
export function startKit(S, ref, kit) {
  if (!hasDocs(S, ref)) return 'Dir fehlen die Unterlagen.'; if (S.models.some(m => m.ref === ref && m.kit === kit && !m.retired)) return 'Diesen Umbausatz hast du schon.';
  if (S.models.filter(m => m.phase === 'dev' || m.phase === 'proto').length >= 2) return 'Mehr als zwei neue Projekte schafft dein Team nicht.';
  const k = kitStats(S, ref, kit), c = kitCost(k.effort); if (S.cash < c) return 'Dafür fehlt Geld.'; pay(S, c);
  const m = { id: S.nextId++, name: `${base(S, ref).name} ${D.KITS[kit].short}`, kit, ref, d: k.d, s: k.s, phase: 'dev', p: 0, effort: k.effort, tests: {}, flaws: [], found: [], job: null, at: 'home', fix: 0, built: 0, sold: 0, price: 0 };
  S.models.push(m); log(S, `${m.name}: Umbausatz in Entwicklung.`); if (S.guide < 2) S.guide = 2; return null;
}
export function buyLicense(S, t) { const T = D.TYPES[t]; if (S.cash < T.license) return 'Dafür fehlt Geld.'; pay(S, T.license); S.docs[t] = 1; if (S.survey?.t === t) S.survey = null; log(S, `Unterlagen für ${T.name} gekauft.`); return null; }
export function startSurvey(S, t) { if (S.survey) return 'Dein Team vermisst schon ein Flugzeug.'; S.survey = { t, p: 0, need: D.TYPES[t].survey }; return null; }
export function buyFrame(S, id) { const u = S.used.find(x => x.id === id); if (!u) return 'Schon weg.'; if (S.cash < u.price) return 'Dafür fehlt Geld.'; if (S.frames.length >= 8) return 'Dein Hof ist voll.'; pay(S, u.price); S.used = S.used.filter(x => x !== u); S.frames.push({ id: u.id, ref: u.ref, cond: u.cond }); log(S, `${base(S, u.ref).name} gebraucht gekauft.`); return null; }
export function sellFrame(S, id) { const f = S.frames.find(x => x.id === id); if (!f) return; S.frames = S.frames.filter(x => x !== f); earn(S, Math.round(base(S, f.ref).frame * f.cond * .6)); }
// Was ein Kunde zahlt, der sein eigenes Flugzeug umbauen lässt
export function jobValue(S, m) {
  const b = base(S, m.ref), bs = computeStats(b.d, S), best = (d, s) => Math.max(0, ...Object.keys(D.SEGMENTS).map(k => valueFor(k, d, s, S))), c = fullCost(S, m);
  return clamp(c + (best(m.d, m.s) - best(b.d, bs)) * .2, c * 1.22, c * 1.7) * D.DIFF[S.diff].value;
}
export const saleValue = (S, m) => Math.max(0, ...Object.keys(D.SEGMENTS).map(k => valueFor(k, m.d, m.s, S))) * used(m.d);
export function jobsAndUsed(S) {
  for (const m of S.models) if (m.kit && !m.d.mil && m.phase === 'serie' && !m.retired && S.inquiries.length < 8 && rnd(S) < 7 / 365 * D.DIFF[S.diff].demand * (.62 + S.rep / 80)) {
    const v = jobValue(S, m), seg = Object.keys(D.SEGMENTS).sort((a, b) => valueFor(b, m.d, m.s, S) - valueFor(a, m.d, m.s, S))[0], qty = rnd(S) < .65 ? 1 : 2 + Math.floor(rnd(S) * 2);
    S.inquiries.push({ id: S.nextId++, seg, job: true, cust: pick(S, D.NAMES[seg]), mid: m.id, qty, will: Math.round(v * (.92 + rnd(S) * .2) / 100) * 100, guess: Math.round(v * (.95 + rnd(S) * .1) / 100) * 100, pat: 3, until: S.day + 50 }); if (!abgegeben(S, 'verkauf')) S.inbox.push({ type: 'inquiry', t: `Neuer Umbauauftrag: ${qty} × ${m.name}` });
  }
  S.used = S.used.filter(u => u.until > S.day && (u.ref[0] === 't' || model(S, +u.ref.slice(2))));
  if (S.used.length < 6 && rnd(S) < (S.used.length < 3 ? .14 : .05)) {
    const own = S.models.filter(m => !m.kit && m.cert && S.day - m.cert > 500 && m.sold > 4 && !m.d.heli).map(m => 'm:' + m.id), ref = pick(S, [...Object.keys(D.TYPES).map(t => 't:' + t), 't:c9', ...own]), cond = Math.round((.42 + rnd(S) * .5) * 100) / 100;
    S.used.push({ id: S.nextId++, ref, cond, price: Math.round(base(S, ref).frame * (.35 + .8 * cond) * (.88 + rnd(S) * .26) / 100) * 100, until: S.day + 30 + Math.floor(rnd(S) * 45) });
  }
}

/* ---------- Werksausbau ---------- */
export function build(S, b) {
  const B = D.BUILDINGS[b], n = S.halls.filter(h => h.b === b).length; if (n >= (B.max || 1)) return 'Schon gebaut.';
  if (S.halls.some(h => h.p < 1)) return 'Es wird schon gebaut.'; if (B.after && !built(S, B.after)) return `Dafür brauchst du zuerst: ${D.BUILDINGS[B.after].name}.`; if (S.cash < B.cost) return 'Dafür fehlt Geld.'; pay(S, B.cost); S.halls.push({ b, n, p: 0 }); log(S, `${B.name}: Baubeginn.`); return null;
}

/* ---------- Welt ---------- */
export const runwayAt = (S, i) => { const c = D.CITIES[i]; return Math.round(c[3] * (1 + c[4] * clamp((yearOf(S) - 1950) / 50, 0, 1.1)) / 10) * 10; };
export const cityDist = (a, b) => Math.hypot(D.CITIES[a][1] - D.CITIES[b][1], D.CITIES[a][2] - D.CITIES[b][2]) * 5;
// Reine Wasserflugzeuge landen im Hafen oder auf dem See und brauchen keine Bahn
export const bahnBedarf = m => m.d.wasser && !m.d.amph ? 0 : m.s.runway;
export const platz = (m, seg) => D.SEGMENTS[seg].wasser ? m.s.wasser : m.s.runway;
function homeCity(S, m) { const ok = D.CITIES.map((_, i) => i).filter(i => runwayAt(S, i) >= bahnBedarf(m)); return ok.length ? pick(S, ok) : 1; }

/* ---------- Konkurrenz ---------- */
export const rivalOf = id => D.RIVALS.find(r => r.id === id);
const SEGS = Object.keys(D.SEGMENTS);
function initRivals(S) { S.rivals = []; addRivals(S); }
function addRivals(S) {
  const extra = clamp((yearOf(S) - 1950) * .03, 0, .5);
  D.RIVALS.forEach((r, i) => { if (S.rivals.some(x => x.id === r.id)) return; const n = { id: r.id, pow: Object.fromEntries(SEGS.map(k => [k, r.pow[k] + (r.pow[k] > .4 ? extra : 0)])), sold: Object.fromEntries(SEGS.map(k => [k, 0])), war: 0, next: S.day + 240 + i * 170, n: 2, models: [] }; for (const k of SEGS) if (n.pow[k] > .45 && segOpen(S, k)) n.models.push({ seg: k, name: `${r.short} ${n.n++}`, y: Math.max(1948, Math.floor(yearOf(S)) - 2), s: Math.floor(rnd(S) * 1e6) }); S.rivals.push(n); });
}
// Wie attraktiv ist dein bestes Flugzeug? 1 = gutes Verhältnis von Wert zu Kosten
export function attract(S, seg) {
  let a = 0; for (const m of S.models) if (m.phase === 'serie' && !m.retired) { const v = marktwert(S, m, seg); if (v > 0) a = Math.max(a, v / (fullCost(S, m) + (m.kit ? base(S, m.ref).frame : 0)) / (m.kit ? 1.5 : { regional: 1.55, business: 1.6, kurz: 1.5, lang: 1.5, gfracht: 1.5, ueber: 1.5 }[seg] || 1.85)); }
  return a;
}
export function marketShare(S, seg) {
  const a = attract(S, seg), rs = S.rivals.map(r => ({ id: r.id, pow: r.pow[seg], war: r.war > S.day })), w = r => (r.pow * (r.war ? 1.12 : 1)) ** 2, sum = a * a + rs.reduce((x, r) => x + w(r), 0), top = rs.reduce((x, r) => r.pow > x.pow ? r : x);
  return { a, me: a * a / sum, top, rivals: rs.map(r => ({ ...r, share: w(r) / sum })) };
}
function rivalsMonth(S) {
  const cap = .78 + (yearOf(S) - 1950) * .045;
  for (const r of S.rivals) { const R = rivalOf(r.id);
    for (const k of SEGS) r.sold[k] += D.SEGMENTS[k].perYear / 12 * 1.6 * (marketShare(S, k).rivals.find(x => x.id === r.id).share);
    if (S.day > r.next) { // neues Modell, bevorzugt dort, wo der Spieler stark ist
      const k = SEGS.filter(k => R.pow[k] > .22 && segOpen(S, k)).sort((a, b) => (R.pow[b] + marketShare(S, b).me * .6) * (.6 + rnd(S)) - (R.pow[a] + marketShare(S, a).me * .6) * (.6 + rnd(S)))[0], mo = { seg: k, name: `${R.short} ${r.n++}`, y: Math.floor(yearOf(S)), s: Math.floor(rnd(S) * 1e6) };
      r.pow[k] = Math.min(cap, r.pow[k] + .09 + rnd(S) * .09); r.models.push(mo); r.models = r.models.slice(-6); r.next = S.day + 430 + rnd(S) * 420;
      say(S, { type: 'note', kind: 'bad', t: `${R.name} stellt ${mo.name} vor, ein Flugzeug für ${D.SEGMENTS[k].plural}.` });
    } else if (r.war < S.day - 300 && rnd(S) < .1) { const k = SEGS.find(k => r.pow[k] > .45 && marketShare(S, k).me > .6); if (k) { r.war = S.day + 210; say(S, { type: 'note', kind: 'bad', t: `${R.name} senkt die Preise, um dir ${D.SEGMENTS[k].plural} abzujagen.` }); } }
  }
}
// Aussehen eines Konkurrenzmodells, immer gleich bei gleichem Startwert
export function rivalDesign(mo) { const d = rivalForm(mo); if (!d.heli) d.klappen = mo.y >= 1965 && ['kurz', 'lang', 'gfracht'].includes(mo.seg) ? 'doppel' : mo.y >= 1953 ? 'spalt' : 'einfach'; return d; }
function rivalForm(mo) {
  const u = n => hash(mo.s, n), p = { schule: 'schule', privat: 'reise', airline: 'linie', fracht: 'linie', business: 'business', kurz: 'kurzjet', lang: mo.y < 1969 ? 'langjet' : 'grossraum', ueber: 'ueber', taxi: 'taxi', rettung: mo.y < 1956 ? 'hleicht' : 'hmittel', offshore: 'hmittel', kran: 'hlast', gfracht: mo.y < 1969 ? 'langjet' : 'grossraum', busch: 'busch', insel: 'boot', regional: mo.y < 1957 ? 'regio' : 'regiojet' }[mo.seg], d = fresh(p), W = ['rect', 'oval', 'rund', 'panorama', ...(mo.y >= 1965 ? ['modern', 'modern'] : [])];
  if (['kurz', 'lang', 'gfracht'].includes(mo.seg)) { d.nose = .35 + u(3) * .5; if (u(7) < .3 && d.engCount === 2) { d.engPos = 'heck'; d.tailType = 'T'; } if (mo.y < 1964) { d.engine = 'j75'; d.win = 'oval'; } if (mo.seg === 'gfracht') { d.cab = null; d.seats = 0; d.cargo = 1e5; d.door = d.buckel ? 5 : 2; d.cargo = computeStats(d, null).cargoMax * .6 | 0; } d.wx = autoBalance(d, null); return d; }
  if (d.heli) { d.nose = .3 + u(3) * .6; if (d.heli === 'multi') { d.len = 7 + Math.round(u(1) * 8) / 10; d.wx = autoBalance(d, null); return d; } if (d.heli === 'heck') d.blades = 3 + Math.floor(u(4) * 3); d.skids = u(5) < .5; if (p === 'hmittel' && mo.seg === 'rettung') { d.seats = 8; d.fuel = 900; } d.wx = autoBalance(d, null); return d; }
  if (mo.seg === 'ueber') { d.len = 58 + Math.round(u(1) * 40) / 10; d.wx = autoBalance(d, null); return d; }
  if (d.wasser) { d.len = Math.round(d.len * (.96 + u(1) * .1) * 10) / 10; d.span = Math.round(d.span * (.97 + u(2) * .1) * 10) / 10; d.nose = .3 + u(3) * .5; d.amph = u(5) < .4; d.tailType = u(7) < .3 ? 'T' : 'std'; d.win = u(6) < .5 ? 'rund' : 'oval'; if (mo.y >= 1957 && p === 'boot') d.engine = 't7'; d.wx = autoBalance(d, null); return d; }
  if (d.press) { d.len = Math.round(d.len * (.95 + u(1) * .14) * 10) / 10; d.span = Math.round(d.span * (.95 + u(2) * .14) * 10) / 10; d.nose = .4 + u(3) * .6; d.tailType = u(7) < .5 ? 'T' : 'std'; if (d.engine[0] === 'j' && d.tailType === 'std' && u(8) < .6) d.engPos = 'fluegel'; if (mo.y >= 1964 && d.engine[0] === 'j') d.engine = d.engine === 'j14' ? 'f16' : 'f45'; d.win = mo.y >= 1965 ? 'modern' : 'oval'; d.wx = autoBalance(d, null); return d; }
  d.len = Math.round(d.len * (.94 + u(1) * .2) * 10) / 10; d.span = Math.round(d.span * (.94 + u(2) * .16) * 10) / 10; d.nose = u(3); d.tail = u(4); d.wingPos = u(5) < .5 ? 'hoch' : 'tief'; d.win = W[Math.floor(u(6) * W.length)]; d.tailType = u(7) < .2 ? 'T' : 'std'; d.shield = u(8) < .5 ? 'rund' : 'geteilt'; d.pdoor = ['std', 'treppe', 'doppel'][Math.floor(u(9) * 3)]; d.comfort = u(10) < .5 ? 1 : 0;
  if (mo.seg === 'fracht') { d.seats = 0; d.door = d.wingPos === 'hoch' && mo.y >= 1955 ? 3 : 2; d.cargo = 1400; } if (mo.y > 1953) d.mats = { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' }; else if (p === 'linie') d.mats.fluegel = 'stahl';
  return d;
}

/* ---------- Flugzeugfamilien ---------- */
// Ableitung eines zugelassenen Musters: gleicher Flügel, gleicher Rumpfquerschnitt, viel weniger Aufwand
export const VARIANTS = {
  lang: { name: 'Gestreckt', text: 'Mehr Sitze, kürzere Reichweite' }, kurz: { name: 'Verkürzt', text: 'Weniger Sitze, mehr Reichweite, kürzere Landebahn' },
  fracht: { name: 'Frachter', text: 'Ohne Sitze, mit großem Tor und verstärktem Boden' }, neo: { name: 'Modernisiert', text: 'Neueste Triebwerke, Winglets, Cockpit und Fenster' },
  zivil: { name: 'Zivilversion', text: 'Ohne Militärtechnik, als Frachter für alle Kunden' },
};
export const canVary = m => !m.kit && !m.d.heli && m.phase === 'serie' && (!m.retired || m.ende) && m.d.dia >= 1.5;
export function variant(S, m, kind) {
  const d = structuredClone(m.d), L = limits(S), cab0 = D.cabinLayout(m.d).len; d.base = m.id; d.name = ''; const len0 = m.d.len;
  if (kind === 'lang' || kind === 'kurz') { const rows = Math.max(1, Math.round((d.cab ? d.cab.y : d.seats / D.abreast(d.dia)) * .18)) * (kind === 'lang' ? 1 : -1); if (d.cab) d.cab.y = Math.max(0, d.cab.y + rows); else d.seats = Math.max(2, d.seats + rows * D.abreast(d.dia)); d.len = Math.ceil(clamp(d.len + (D.cabinLayout(d).len - cab0) / (d.dia >= 3 ? .68 : .53), 6, L.len[1]) * 10) / 10; d.wx = clamp(d.wx * len0 / d.len + (d.len - len0) / 2 / d.len, .2, .55); }
  if (kind === 'fracht') { d.cab = null; d.seats = 0; d.door = d.buckel ? 5 : 2; d.cargo = 1e6; const c = computeStats(d, S).cargoMax, pay = m.d.seats * 95 + m.d.cargo; d.cargo = Math.round(Math.min(c, pay * 1.55, L.cargo[1]) / 50) * 50; }
  if (kind === 'zivil') { delete d.mil; delete d.paint; }
  if (kind === 'neo') { const t = D.ENGINES[d.engine], best = Object.entries(D.ENGINES).filter(([k, e]) => (e.type || '') === (t.type || '') && (!e.needs || has(S, e.needs)) && (e.kn ? e.kn >= t.kn * .93 && e.kn <= t.kn * 1.35 : e.kw >= t.kw * .93 && e.kw <= t.kw * 1.35)).sort((a, b) => a[1].sfc - b[1].sfc)[0]; if (best) d.engine = best[0]; const nx = NEXT[d.engine]; if (!t.type && nx && D.ENGINES[nx].type === 'tp' && has(S, D.ENGINES[nx].needs) && d.engCount > 1 && yearOf(S) >= 1965) d.engine = nx; if (has(S, 'winglets')) d.winglets = true; if (d.klappen === 'einfach' && has(S, 'klappen')) d.klappen = 'spalt'; if (has(S, 'funknav')) d.cockpit = has(S, 'bildschirm') ? 3 : 2; if (has(S, 'ganzmetall')) for (const g of ['rumpf', 'fluegel', 'leitwerk']) if (['holz', 'stahl'].includes(d.mats[g])) d.mats[g] = 'alu'; const y = yearOf(S); for (const w of ['modern', 'dimm']) if (y >= D.WINDOWS[w].from) d.win = w; if (y >= D.SHIELDS.maske.from) d.shield = 'maske'; }
  if (d.cab) d.seats = D.cabinSeats(d); d.wx = autoBalance(d, S); d.goal = { seats: d.seats, range: Math.round(m.s.range), runway: m.s.runway, price: m.price }; return d;
}

/* ---------- Staatsaufträge ---------- */
const STAT = (d, s) => ({ runway: s.runway, range: s.range, cargo: s.freeCargo, vmax: s.vmax, climb: s.climb, cruise: s.cruise, seats: d.seats, hover: s.hover || 0 });
const unitOf = s => s.matTotal + s.labor * 21;
const rd = (v, n) => Math.round(v / n) * n;
// Passt dieses Muster zur Ausschreibung? Liste aus {k, want, is, ok}
export const openTenders = S => S.tenders.filter(t => t.phase !== 'done');
export function fits(t, d, s) {
  const T = D.TENDERS[t.kind], is = STAT(d, s), role = T.heli ? !!d.heli : d.heli ? false : T.wasser ? d.wasser === T.wasser : T.prof ? d.mil === D.PROFILES[T.prof].d.mil : T.kit ? d.mil === (T.kit === 'militaer' ? 'transport' : 'see') : !d.mil && d.comfort > 0;
  const rows = Object.entries(t.need).map(([k, want]) => ({ k, want, is: is[k], ok: D.NEEDS[k][2] < 0 ? is[k] <= want : is[k] >= want })); return { role, rows, ok: role && (t.kind !== 'transport' || d.door === 3) && rows.every(r => r.ok) };
}
export const tenderModels = (S, t) => S.models.filter(m => m.phase === 'serie' && !m.retired && (D.TENDERS[t.kind].kit ? m.kit === D.TENDERS[t.kind].kit : !m.kit) && fits(t, m.d, m.s).role);
export const tenderPrice = (S, t, m) => t.price || rd(fullCost(S, m) * (m.kit ? 1.36 : 1.5) * D.DIFF[S.diff].value, 500);
// Chance auf den Zuschlag, f = eigener Preis im Verhältnis zum Richtpreis
export function tenderChance(S, t, m, f = 1) {
  const q = fits(t, m.d, m.s); if (!q.ok) return 0; const extra = q.rows.reduce((a, r) => a + Math.min(.5, (D.NEEDS[r.k][2] < 0 ? r.want / r.is : r.is / r.want) - 1), 0) / q.rows.length;
  return clamp(.5 + extra * 1.1 + (S.rep - 45) / 220 + (clamp(m.s.life, .5, 1.3) - .9) * .25 - (f - 1) * 2.4 - t.rival * .34 + S.staat.won * .015, .04, .96);
}
function newTender(S) {
  const y = yearOf(S), open = S.tenders.map(t => t.kind), own = k => { const T = D.TENDERS[k]; return !T.prof || (D.PROFILES[T.prof].req || []).every(x => has(S, x)) ? 3 : 1; }, L = Object.keys(D.TENDERS).filter(k => y >= D.TENDERS[k].from && !open.includes(k) && !(k === 'trainer' && y > 1966)).flatMap(k => Array(own(k)).fill(k)); if (!L.length) return;
  const kind = pick(S, L), T = D.TENDERS[kind], need = {}, grow = 1 + clamp((y - T.from) * .008, 0, .25); let price = 0, grant = 0;
  if (T.prof) { const d = fresh(T.prof); d.wx = autoBalance(d, null); const s = computeStats(d, null), st = STAT(d, s); for (const [k, f] of Object.entries(T.need)) { const v = st[k] * f * (k === 'runway' ? 1.02 + rnd(S) * .12 : (.88 + rnd(S) * .12) * (k === 'vmax' ? 1 + (grow - 1) * .3 : grow)); need[k] = rd(v, k === 'climb' || k === 'seats' ? 1 : k === 'cargo' || k === 'range' ? 50 : 10); } price = rd(unitOf(s) * 1.38 * D.DIFF[S.diff].value, 1000); grant = rd(devCost(s, d, { models: [1] }) * .4, 1000); }
  else if (kind === 'regierung') { need.seats = y < 1958 ? 8 : 10; need.cruise = y < 1954 ? 230 : y < 1959 ? 300 : 520; need.range = y < 1954 ? 700 : y < 1959 ? 1000 : 1800; need.runway = y < 1959 ? 1400 : 2100; }
  else if (kind === 'see') { need.range = rd(1150 + rnd(S) * 350, 50); need.runway = 1400; grant = 12000; }
  else { need.cargo = rd(1000 + rnd(S) * 250, 50); need.runway = 1500; grant = 9000; }
  const t = { id: S.nextId++, kind, land: pick(S, D.STATES), need, price, grant, qty: T.qty[0] + Math.floor(rnd(S) * (T.qty[1] - T.qty[0] + 1)), until: S.day + T.days, rival: Math.round(rnd(S) * 100) / 100, in: 0, phase: 'offen' };
  S.tenders.push(t); say(S, { type: 'note', kind: 'good', t: `Ausschreibung: ${t.land} sucht ${t.qty} × ${T.name}.` });
}
export function joinTender(S, id) { const t = S.tenders.find(x => x.id === id); if (!t || t.in) return 'Du machst schon mit.'; t.in = 1; if (t.grant) earn(S, t.grant); log(S, `Ausschreibung ${D.TENDERS[t.kind].name}: Du bist dabei${t.grant ? ` und bekommst ${fx(t.grant)} Kr Vorschuss` : ''}.`, 'good'); return null; }
export function submitTender(S, id, mid, f = 1) {
  const t = S.tenders.find(x => x.id === id), m = model(S, mid); if (!t || !m || t.phase !== 'offen') return 'Das Angebot ist schon abgegeben.'; if (!fits(t, m.d, m.s).ok) return 'Dein Flugzeug erfüllt noch nicht alle Anforderungen.';
  t.in = 1; t.phase = 'pruefung'; t.mid = mid; t.f = f; t.left = 40; log(S, `${m.name} geht in die Vergleichserprobung für ${t.land}.`); return null;
}
function staat(S) {
  if (S.day > S.nextTender) { S.nextTender = S.day + 230 + rnd(S) * 200; if (S.tenders.length < 3 && S.day > 300) newTender(S); }
  for (const t of S.tenders) { const T = D.TENDERS[t.kind];
    if (t.phase === 'pruefung') { if (--t.left > 0) continue; t.phase = 'done'; const m = model(S, t.mid); if (!m) continue;
      if (rnd(S) < tenderChance(S, t, m, t.f)) { const price = rd(tenderPrice(S, t, m) * t.f, 100), o = { id: S.nextId++, cust: t.land, seg: 'staat', mid: m.id, job: !!m.kit, qty: t.qty, done: 0, price }; o.due = S.day + Math.round(leadTime(S, m.id, t.qty) * 1.5 + 120); S.orders.push(o); const dep = Math.round(price * t.qty * .3 * (1 - S.investor)); earn(S, dep); if (!m.price) m.price = price; S.staat.won++; S.rep = clamp(S.rep + 4, 0, 100);
        say(S, { type: 'msg', stop: 1, kind: 'good', title: 'Zuschlag!', t: `${t.land} bestellt ${t.qty} × ${m.name} zu je ${fx(price)} Kr. ${fx(dep)} Kr Anzahlung sind auf dem Konto.` }); mile(S, 'staat', 'Der erste Staatsauftrag ist gewonnen.');
      } else { S.staat.lost++; const r = pick(S, S.rivals); say(S, { type: 'msg', stop: 1, kind: 'bad', title: 'Kein Zuschlag', t: `${t.land} entscheidet sich für ${r ? rivalOf(r.id).name : 'einen anderen Hersteller'}. Den Vorschuss darfst du behalten, und ${m.name} passt vielleicht zur nächsten Ausschreibung.` }); }
    } else if (S.day > t.until) { t.phase = 'done'; if (t.in) { if (t.grant) pay(S, t.grant); S.rep = clamp(S.rep - 3, 0, 100); say(S, { type: 'msg', stop: 1, kind: 'bad', title: 'Frist verpasst', t: `${T.name} für ${t.land}: Du hast kein Flugzeug eingereicht${t.grant ? ` und zahlst ${fx(t.grant)} Kr Vorschuss zurück` : ''}.` }); } }
  }
  S.tenders = S.tenders.filter(t => t.phase !== 'done');
}

/* ---------- Luftfahrtschau ---------- */
export const showModels = S => S.models.filter(m => !m.retired && (m.phase === 'serie' || m.phase === 'cert' || (m.phase === 'versuch' && !m.verlust) || (m.phase === 'test' && m.tests.erstflug === 'ok' && !m.job)) && !m.kit);
export const showCost = m => Math.round((6000 + m.s.mtow * .35 + m.s.burn * 3) / 500) * 500;
// Was das Publikum sehen will: Neues, Großes, Schnelles
export function showAppeal(S, m) { const novel = m.cert ? clamp(1 - (S.day - m.cert) / 365 / 6, 0, 1) : 1, seen = m.shown ? .45 : 1; return clamp(((m.d.versuch ? .2 : 0) + .25 + novel * .3 + clamp(m.s.mtow / 300000, 0, .25) + clamp(m.s.vmax / 6000, 0, .35) + (m.d.doppel || m.d.delta ? .15 : 0)) * seen, .1, 1); }
function schau(S) {
  if (S.show && S.day > S.show.until) S.show = null;
  if (S.day < S.nextShow || S.show) return; S.nextShow = S.day + 730; const y = Math.floor(yearOf(S)); if (!showModels(S).length) return;
  S.show = { y, until: S.day + 14 }; say(S, { type: 'schau', stop: 1, title: `Luftfahrtschau ${y}`, t: `Die Luftfahrtschau ${y} öffnet ihre Tore.` });
}
export function presentShow(S, id) {
  const m = model(S, +id); if (!S.show || !m) return 'Die Schau ist vorbei.'; const c = showCost(m); if (S.cash < c) return 'Dafür fehlt Geld.'; pay(S, c); S.show = null;
  const a = showAppeal(S, m) * (.85 + rnd(S) * .3), rep = Math.round(2 + a * 7); m.shown = S.day; S.rep = clamp(S.rep + rep, 0, 100); let n = 0;
  if (m.phase === 'serie' && !m.d.mil) for (const seg of Object.keys(D.SEGMENTS)) { const v = marktwert(S, m, seg); if (v <= 0 || !segOpen(S, seg) || n >= 1 + Math.round(a * 2) || S.inquiries.length >= 8) continue; n++; const Q = D.SEGMENTS[seg].qty, qty = Q[0] + Math.floor(rnd(S) * (Q[1] - Q[0] + 1)); S.inquiries.push({ id: S.nextId++, seg, cust: pick(S, D.NAMES[seg]), mid: m.id, qty, field: platz(m, seg) + 100, will: Math.round(v * (.97 + rnd(S) * .16) / 100) * 100, guess: Math.round(v / 100) * 100, pat: 3, until: S.day + 60 }); }
  const t = `${a > .75 ? 'Das Publikum tobt' : a > .45 ? 'Viel Applaus' : 'Freundlicher Applaus'} für ${m.name}. Dein Ruf steigt um ${rep} Punkte${n ? `, und ${n === 1 ? 'ein Kunde meldet sich' : n + ' Kunden melden sich'} gleich am Stand` : ''}.`;
  log(S, t, 'good'); S.inbox.push({ type: 'flight', stop: 1, mid: m.id, test: 'schau', cond: 'klar', site: 'home', result: 'ok', text: t }); return null;
}
