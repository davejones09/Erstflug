// Formkurven der Formwerkstatt: Punkte mit Griffen (kubische Bézierkurven), ohne 3D-Abhängigkeit, damit auch die Simulation rechnen kann.
// Punkt: [x, y, ax, ay, bx, by, ecke] mit a = Griff nach vorn (x <= 0), b = Griff nach hinten (x >= 0).
// Rumpf: x und y in Rumpfradien. Flügel und Leitwerk: x = 0 (Wurzel) .. 1 (Spitze), y in Flächentiefen.
import { nasenmotor } from './anordnung.js';
import { ENGINES } from './data.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, r4 = v => Math.round(v * 1e4) / 1e4;
const bz = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
// Steuerpunkte eines Abschnitts; x der Griffe bleibt im Abschnitt, dann gibt es zu jedem x genau ein y
const seg = (p, q) => { const h = q[0] - p[0], k1 = p[4] > h ? h / p[4] : 1, k2 = -q[2] > h ? h / -q[2] : 1; return [p[0], p[0] + Math.max(0, p[4]) * k1, q[0] + Math.min(0, q[2]) * k2, q[0], p[1], p[1] + p[5] * k1, q[1] + q[3] * k2, q[1]]; };
export function kurve(P) {
  const S = []; for (let i = 0; i < P.length - 1; i++) S.push(seg(P[i], P[i + 1])); const n = S.length;
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n][0]) return P[n][1]; let i = 0; while (i < n - 1 && x > P[i + 1][0]) i++; const s = S[i]; let a = 0, b = 1, t = (x - s[0]) / (s[3] - s[0]); if (s[1] - s[0] < (s[3] - s[0]) * .02) t = Math.cbrt(t) * .6 + Math.sqrt(t) * .4; for (let k = 0; k < 26; k++) { const e = bz(s[0], s[1], s[2], s[3], t) - x; if (Math.abs(e) < 1e-6) break; e > 0 ? b = t : a = t; const u = 1 - t, dv = 3 * (u * u * (s[1] - s[0]) + 2 * u * t * (s[2] - s[1]) + t * t * (s[3] - s[2])), m = t - e / (dv || 1e-9); t = m > a && m < b ? m : (a + b) / 2; } return bz(s[4], s[5], s[6], s[7], t); };
}
// Griffe so setzen, dass die Kurve weich durch den Punkt läuft und nicht überschwingt
export function weich(P, i) {
  const p = P[i], a = P[i - 1], b = P[i + 1]; p[6] = 0; if (!a || !b) { const q = a || b, h = Math.abs(q[0] - p[0]) / 3, k = (q[1] - p[1]) / 3; if (a) { p[2] = -h; p[3] = k; } else { p[4] = h; p[5] = k; } return p; }
  const h1 = p[0] - a[0], h2 = b[0] - p[0], d1 = (p[1] - a[1]) / h1, d2 = (b[1] - p[1]) / h2, m = d1 * d2 <= 0 ? 0 : 2 * d1 * d2 / (d1 + d2); p[2] = -h1 / 3; p[3] = -h1 / 3 * m; p[4] = h2 / 3; p[5] = h2 / 3 * m; return p;
}
// Neuen Punkt auf die Linie setzen, ohne dass sich die Form ändert
export function teilen(P, x) {
  let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const s = seg(P[i], P[i + 1]); let a = 0, b = 1; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; bz(s[0], s[1], s[2], s[3], m) < x ? a = m : b = m; } const t = (a + b) / 2, L = (u, v) => lerp(u, v, t), o = [];
  for (const k of [0, 4]) { const p01 = L(s[k], s[k + 1]), p12 = L(s[k + 1], s[k + 2]), p23 = L(s[k + 2], s[k + 3]), c = L(p01, p12), d = L(p12, p23); o.push([p01, c, L(c, d), d, p23]); }
  const [X, Y] = o; P[i][4] = X[0] - s[0]; P[i][5] = Y[0] - s[4]; P[i + 1][2] = X[4] - s[3]; P[i + 1][3] = Y[4] - s[7]; P.splice(i + 1, 0, [X[2], Y[2], X[1] - X[2], Y[1] - Y[2], X[3] - X[2], Y[3] - Y[2], 0]); return i + 1;
}
// Vorhandene Form in möglichst wenige Punkte übersetzen; rund = senkrechter Ansatz an der Spitze
export function abnehmen(f, L, { rund = false, tol = .012, max = 9, knick = [], eng = false } = {}) {
  const e = L * 1e-4, nah = x => eng || (rund && x < L * .2) ? .014 : .07, sl = (x, s) => s < 0 ? (f(x) - f(x - e)) / e : (f(x + e) - f(x)) / e, K = [0, ...knick, L], bau = () => {
    const P = K.map(x => { const a = x > 0 ? sl(x, -1) : 0, b = x < L ? sl(x, 1) : 0, eck = x > 0 && x < L && Math.abs(Math.atan(a) - Math.atan(b)) > .12; return [x, f(x), a, 0, b, 0, eck ? 1 : 0]; });
    for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], h = (q[0] - p[0]) / 3; p[5] = p[4] * h; p[4] = h; q[3] = -q[2] * h; q[2] = -h; if (!i && rund) { p[4] = 0; let be = 1e9, bk = 0; const d = q[1] - p[1]; for (let k = 0; k <= 60; k++) { p[5] = d * k / 40; const g = kurve([p, q]); let s = 0; for (const u of [.04, .12, .25, .45, .7]) s += (g(q[0] * u) - f(q[0] * u)) ** 2; if (s < be) { be = s; bk = p[5]; } } p[5] = bk; } }
    return P; };
  let P = bau(); while (P.length < max) { const g = kurve(P); let bi = 0, be = tol; for (let i = 1; i < 240; i++) { const u = i / 240, x = L * (rund ? u * u : u), d = Math.abs(g(x) - f(x)); if (d > be && K.every(k => Math.abs(k - x) > L * nah(x))) { be = d; bi = x; } } if (!bi) break; K.push(bi); K.sort((a, b) => a - b); P = bau(); }
  return P.map(p => p.map(r4));
}
// Anderes Verhältnis von Länge zu Durchmesser: Nase und Heck bleiben, gestreckt wird die Mitte
export function passen(F, l) {
  const l0 = F.l; if (Math.abs(l - l0) < 1e-4) return F; const A = l0 * .36, B = l0 * .62, m = l - A - (l0 - B), ok = m > l0 * .05, X = x => !ok ? x * l / l0 : x <= A ? x : x >= B ? x + l - l0 : A + (x - A) * m / (B - A);
  const um = P => P.map(p => { const x = X(p[0]), o = p.slice(); o[0] = x; o[2] = X(Math.max(0, p[0] + p[2])) - x; o[4] = X(Math.min(l0, p[0] + p[4])) - x; return o; }), T = G => ({ top: um(G.top), bot: um(G.bot), wid: um(G.wid), quer: G.quer.map(([x, ...r]) => [X(x), ...r]) });
  return { ...F, l, ...T(F), o: T(F.o) };
}
// Querschnitt entlang des Rumpfs: weiche Übergänge zwischen den Schnitten [x, Höhe der breitesten Stelle 0..1, Rundung oben, Rundung unten]
export const querschnitt = Q => x => { const n = Q.length; if (x <= Q[0][0]) return Q[0].slice(1); if (x >= Q[n - 1][0]) return Q[n - 1].slice(1); let i = 0; while (x > Q[i + 1][0]) i++; let t = (x - Q[i][0]) / (Q[i + 1][0] - Q[i][0]); t = t * t * (3 - 2 * t); return [1, 2, 3].map(k => lerp(Q[i][k], Q[i + 1][k], t)); };

/* ---------- Gehört die Form noch zu diesem Entwurf? ---------- */
export const formArt = d => { const E = ENGINES[d.engine] || {}; return [E.type === 'jet' && d.engPos === 'rumpf' ? 'j' + (d.intake === 'seite' ? 's' : 'n') : d.dia < 1.5 ? 'k' : 'g', nasenmotor(d) ? 1 : 2, d.delta && E.type === 'jet' ? 'd' : '', d.buckel && !d.doppel && d.dia >= 4.8 ? 'b' : '', d.doppel && d.dia >= 6 ? 'z' : ''].join(''); };
export const fluegelArt = d => d.delta && ENGINES[d.engine]?.type === 'jet' ? 'd' : 'n';
export const rumpfForm = d => d.form && !d.heli && !d.nur && d.form.k === formArt(d) ? d.form : null;
export const fluegelForm = d => d.flf && !d.heli && !d.nur && d.flf.k === fluegelArt(d) ? d.flf : null;
export const heckForm = d => d.lwf && !d.heli && !d.nur && d.tailType !== 'V' && d.lwf.k === fluegelArt(d) ? d.lwf : null;

/* ---------- Wirkung auf die Flugleistung ---------- */
const memo = new Map(), merk = (k, f) => { let v = memo.get(k); if (!v) { v = f(); if (memo.size > 60) memo.clear(); memo.set(k, v); } return v; };
function mass(G, l) {
  const t = kurve(G.top), b = kurve(G.bot), w = kurve(G.wid), q = querschnitt(G.quer), n = 150, o = { wet: 0, vol: 0, cab: 0, dr: 0, y: [] }; let r0 = 0, s0 = null;
  for (let i = 0; i <= n; i++) { const x = l * i / n, h = Math.max(.01, t(x) - b(x)) / 2, W = Math.max(.01, w(x)), [, a, c] = q(x), A = (4 - (.5 * a ** -1.23 + .5 * c ** -1.23) * 4) * h * W / 1, r = Math.sqrt(Math.max(0, A) / Math.PI), e = l / n; o.wet += Math.PI * (h + W) * (1 + .27 * Math.max(0, 1 - 2 / a) / 2 + .27 * Math.max(0, 1 - 2 / c) / 2) * e; o.vol += A * e; if (W > .84 && h > .82) o.cab += e; if (i) { const s = clamp((r - r0) / e, -2, 2); o.dr += s * s * e * (s < 0 ? 1.5 : .4); if (s0 != null && i > 5) o.dr += Math.min(.3, Math.abs(s - s0)) ** 2 * 5; s0 = s; } r0 = r; o.y.push(h * 2, W); }
  return o;
}
export function rumpfWerte(d) {
  const F = rumpfForm(d); if (!F) return null; return merk('r' + JSON.stringify([F.l, F.top, F.bot, F.wid, F.quer]), () => { const a = mass(F, F.l), b = mass(F.o, F.l); let e = 0; a.y.forEach((v, i) => e += (v - b.y[i]) ** 2);
    return { wet: clamp(a.wet / b.wet, .5, 1.7), vol: clamp(a.vol / b.vol, .3, 2.2), cab: clamp(a.cab / (b.cab || 1), 0, 1.25), flow: clamp((1.6 + a.dr) / (1.6 + b.dr), .88, 1.8), eigen: clamp(Math.sqrt(e / a.y.length) / .14, 0, 1) }; });
}
const flaeche = (v, h) => { const a = kurve(v), b = kurve(h), n = 60; let A = 0, X = 0, s0 = 0, s1 = 0; for (let i = 0; i <= n; i++) { const q = i / n, c = Math.max(.03, b(q) - a(q)), x = a(q) + c * .25, g = i % n ? 1 : .5; A += c * g / n; X += x * c * g / n; if (i === 6) s0 = x; if (i === 54) s1 = x; } return { A, X: X / A, s: (s1 - s0) / .8 }; };
// Fläche als Faktor, Versatz der Mitte in Flügeltiefen, zusätzliche Pfeilung (Versatz Wurzel bis Spitze in Flügeltiefen)
export function fluegelWerte(d) { const F = fluegelForm(d); if (!F) return null; return merk('f' + JSON.stringify([F.v, F.h]), () => { const a = flaeche(F.v, F.h), b = flaeche(F.o.v, F.o.h); return { A: clamp(a.A / b.A, .4, 2), X: a.X - b.X, s: a.s - b.s }; }); }
export function heckWerte(d) { const F = heckForm(d); if (!F) return null; return merk('h' + JSON.stringify([F.v, F.h, F.sv, F.sh, F.H]), () => ({ fin: clamp(flaeche(F.v, F.h).A / flaeche(F.o.v, F.o.h).A * F.H, .3, 2.5), stab: F.sv ? clamp(flaeche(F.sv, F.sh).A / flaeche(F.o.sv, F.o.sh).A, .3, 2.5) : 1 })); }
