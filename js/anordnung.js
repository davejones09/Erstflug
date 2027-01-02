// Wo sitzen die Triebwerke, wo das Fahrwerk? Gemeinsame Grundlage für Rechnung und 3D-Modell.
import { ENGINES } from './data.js';
const C = (v, a, b) => Math.min(b, Math.max(a, v));
// d.mot = { n: Nase, f: [Lage am Flügel 0..1 je Paar], o: über dem Flügel, h: Paare am Heck, s: 1 auf dem Rumpf, 2 in der Flosse }
export const istJet = d => ENGINES[d.engine]?.type === 'jet';
export const eigenMot = d => d.mot && !d.heli && !d.nur && d.engPos !== 'rumpf' ? d.mot : null;
export const anzahl = m => (m.n ? 1 : 0) + 2 * m.f.length + 2 * m.h + (m.s ? 1 : 0);
export const nasenmotor = d => { const m = eigenMot(d); return m ? !istJet(d) && !!m.n : d.engCount === 1; };
// Startpunkt für die eigene Anordnung: was gerade angebaut ist
export function ausNorm(d) {
  const jet = istJet(d), n = d.engCount, auto = k => Math.round(C(Math.max(d.dia / 2 + (ENGINES[d.engine].prop || 0) / 2 + .3, d.span * .15) / (d.span / 2) + k * ((ENGINES[d.engine].prop || 0) + .7) / (d.span / 2), .12, .9) * 100) / 100;
  return jet ? { n: 0, f: d.engPos === 'fluegel' ? n === 4 ? [.34, .62] : [.34] : [], o: false, h: d.engPos === 'fluegel' ? 0 : n === 4 ? 2 : 1, s: n === 3 ? 1 : 0 } : { n: n === 1 ? 1 : 0, f: n === 1 ? [] : n === 4 ? [auto(0), auto(1)] : [auto(0)], o: false, h: 0, s: 0 };
}
// Nach einem Wechsel zwischen Propeller und Jet: was nicht geht, wandert
export function anpassen(d) { const m = d.mot; if (!m) return; if (istJet(d)) { if (m.n) { m.n = 0; m.s ||= 2; } if (!m.f.length && !m.h) m.h = 1; } else { if (m.h && !m.f.length) m.f = [.3]; m.h = 0; if (m.s) { m.s = 0; m.n = 1; } m.o = false; } d.engCount = anzahl(m); d.engPos = m.f.length || !istJet(d) ? 'fluegel' : 'heck'; }
// Schwerpunkt der Triebwerke ab Nasenspitze
export function motorLage(d, m, tan) { const L = d.len, n = anzahl(m) || 1; return ((m.n ? .07 * L : 0) + m.f.reduce((a, q) => a + 2 * (d.wx * L - .25 + tan * d.span / 2 * q + (m.o ? d.chord * .6 : 0)), 0) + 2 * m.h * .76 * L + (m.s ? (m.s === 2 ? .9 : .8) * L : 0)) / n; }
export function motorFehler(d, m) {
  const E = ENGINES[d.engine], jet = istJet(d), b = [], half = d.span / 2, dm = jet ? E.dia * 1.25 : E.prop, f = [...m.f].sort((x, y) => x - y), n = anzahl(m); if (!n) b.push('Das Flugzeug braucht mindestens ein Triebwerk');
  if (f.length && f[0] * half < d.dia / 2 + dm / 2 + .1) b.push(jet ? 'Das innere Triebwerk steckt im Rumpf: weiter nach außen' : 'Der innere Propeller trifft den Rumpf: weiter nach außen');
  for (let i = 1; i < f.length; i++) if ((f[i] - f[i - 1]) * half < dm + .1) { b.push(jet ? 'Zwei Triebwerke am Flügel berühren sich' : 'Zwei Propeller am Flügel berühren sich'); break; }
  return b;
}
/* ---------- Fahrwerk ---------- */
// d.fw = { t: 'bug' | 'sporn', x: Hauptfahrwerk nach hinten in m, z: Spur je Seite breiter in m }
export const fahrwerk = d => d.fw && !d.wasser && !d.heli && !d.nur ? d.fw : null;
// Hauptfahrwerk ab Nasenspitze; vk = Vorderkante der Flügelwurzel
export const radLage = (d, vk, tan) => { const w = fahrwerk(d); return vk + (w?.t === 'sporn' ? d.chord * .1 + tan * d.span * .04 : d.chord * .638 + tan * d.span * .1) + (w?.x || 0); };
