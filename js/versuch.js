// Versuchsflugzeuge: Einzelstücke, die Technik vor der Zeit ausprobieren, Wissen bringen und Rekorde jagen.
import * as D from './data.js';
import { clamp, devEffort, has, klappenArt, log, yearOf } from './sim.js';
const VORAUS = 8; // So viele Jahre darf ein Versuch der Forschung voraus sein
let merk = {};
// Die Firma so, als wäre die Technik der nächsten Jahre schon erforscht. Nur zum Entwerfen und Rechnen, nie zum Speichern.
export function voraus(S) {
  const key = Math.floor(yearOf(S) * 4) + ':' + Object.keys(S.research.done).length; if (merk.S !== S || merk.key !== key) merk = { S, key, frei: Object.fromEntries(Object.keys(D.RESEARCH).filter(r => (D.RESEARCH[r].from || 0) <= yearOf(S) + VORAUS).map(r => [r, 1])) };
  return { ...S, research: { ...S.research, done: { ...merk.frei, ...S.research.done } } };
}
export const welt = (S, d) => d?.versuch ? voraus(S) : S;
// Welche Forschungsergebnisse stecken in diesem Entwurf?
export function technikIn(d) {
  const E = D.ENGINES[d.engine] || {}, L = [E.needs, D.COCKPIT[d.cockpit]?.needs, ...(d.heli ? ['rotor', d.len > 14 || d.span > 16 ? 'grossrotor' : ''] : [...Object.values(d.mats || {}).map(m => D.MATERIALS[m]?.needs), D.KLAPPEN[d.klappen]?.needs, d.winglets && 'winglets', d.press && 'druckkabine', d.sweep > 35 ? 'hochleistung' : d.sweep > 20 ? 'pfeil' : '', E.type === 'jet' && d.engPos === 'rumpf' && 'hochleistung', d.delta && 'ueberschall', d.doppel && 'doppeldeck', d.nur && 'nurfluegel', d.h2 && 'wasserstoff', d.ab && 'nachbrenner', d.wasser === 'boot' ? 'flugboot' : d.wasser && 'schwimmer', d.len > 48 || d.dia > 4.5 ? 'grossraum' : d.len > 30 || d.dia > 3.3 ? 'verkehr' : '']), !d.heli && d.retract && 'fahrwerk'];
  return [...new Set(L.flat().filter(r => r && D.RESEARCH[r]))];
}
export const neuland = (S, d) => technikIn({ ...d, klappen: d.heli || d.nur || d.delta ? null : klappenArt(d, welt(S, d)) }).filter(r => !has(S, r));
// Anteil der Forschung, den ein ganzes Versuchsprogramm spart. Viel Neues auf einmal lehrt je Gebiet weniger.
export const ertrag = n => n ? .36 / (1 + .3 * (n - 1)) : 0;
const GEWICHT = { erstflug: .4, stall: .2, auto: .2, grenz: .4 };
export const vorwissen = (S, id) => S.vorwissen?.[id] || 0;
export function versuchEffort(S, s, d) { const N = neuland(S, d), y = yearOf(S); return Math.round(devEffort(s, d, S) * .5 * (1 + .2 * N.length + N.reduce((a, r) => a + clamp((D.RESEARCH[r].from || 0) - y, 0, VORAUS) * .05, 0))); }
// Wissen aus einem bestandenen oder missglückten Flug
export function lernen(S, m, test, teil = 1) {
  const g = (GEWICHT[test] || 0) * teil, N = m.neu || []; S.vorwissen ??= {}; m.wissen ??= {}; let summe = '';
  for (const r of N) { const v = ertrag(N.length) * g; if (has(S, r)) continue; const A = S.research.active; if (A?.id === r) A.p += A.need * v; else S.vorwissen[r] = Math.min(.55, vorwissen(S, r) + v); m.wissen[r] = (m.wissen[r] || 0) + v; summe += `${summe ? ', ' : ''}${D.RESEARCH[r].name} ${Math.round(v * 100)} %`; }
  if (!N.length) { const x = Math.round(clamp(m.effort * .3, 20, 400) * g * (1 + (m.s.eigen || 0))); if (S.research.active) S.research.active.p += x; else S.research.bank = (S.research.bank || 0) + x; }
  return summe;
}

/* ---------- Rekorde ---------- */
export function weltwert(k, y) { const L = D.REKORDE[k].welt; for (let i = 1; i < L.length; i++) if (y < L[i][0]) { const [a, v] = L[i - 1], [b, w] = L[i]; return v + (w - v) * clamp((y - a) / (b - a), 0, 1); } return L[L.length - 1][1]; }
const besser = (k, a, b) => D.REKORDE[k].min ? a < b : a > b;
export function rekord(S, k) { const w = Math.round(weltwert(k, yearOf(S))), e = S.rekorde?.[k]; return e && !besser(k, w, e.v) ? { v: e.v, name: e.name, y: e.y, ich: 1 } : { v: w, alt: e }; }
export const leistung = (k, s, d) => k === 'kurz' && (d.heli || s.mtow < 1500 || (d.wasser && !d.amph)) || k !== 'gross' && s.climb < .6 ? null : Math.round(s[D.REKORDE[k].k] * (d.versuch ? D.REKORDE[k].min ? .95 : k === 'gross' ? 1 : 1.05 : 1));
export const schafft = (S, s, d) => Object.keys(D.REKORDE).map(k => ({ k, v: leistung(k, s, d), r: rekord(S, k) })).filter(x => x.v != null).map(x => ({ ...x, neu: besser(x.k, x.v, x.r.v) }));
export function rekordeFliegen(S, m) {
  const N = schafft(S, m.s, m.d).filter(x => x.neu); S.rekorde ??= {}; for (const x of N) { S.rekorde[x.k] = { v: x.v, name: m.name, mid: m.id, y: Math.floor(yearOf(S)) }; S.rep = clamp(S.rep + 3, 0, 100); log(S, `Weltrekord: ${m.name}, ${D.REKORDE[x.k].name} ${x.v.toLocaleString('de-DE')} ${D.REKORDE[x.k].u}.`, 'good'); } m.rekorde = [...(m.rekorde || []), ...N.map(x => ({ k: x.k, v: x.v }))]; return N;
}
// Jeden Monat: Hat die Konkurrenz einen Rekord geholt?
export function rekordMonat(S, say) { for (const [k, e] of Object.entries(S.rekorde || {})) if (!e.weg && !rekord(S, k).ich) { e.weg = 1; say(S, { type: 'note', kind: 'bad', t: `Dein Rekord ist gefallen: ${D.REKORDE[k].name}, jetzt ${rekord(S, k).v.toLocaleString('de-DE')} ${D.REKORDE[k].u}.` }); } }
