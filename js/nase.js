// Nasenformen, von Davids Flugzeugfotos abgenommen (A319, 737, E195, 787, 747).
// Kontur in Rumpfradien über u = ±Wurzel(x): negativ = Unterseite, 0 = Spitze, positiv = Oberseite. Dadurch ist die Spitze immer rund.
import * as THREE from '../vendor/three.module.min.js';
const { lerp, clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), U = 1.8;
const KONTUR = {
  rund: [-1, -1.0, -0.975, -0.929, -0.874, -0.815, -0.753, -0.687, -0.614, -0.529, -0.431, -0.322, -0.204, -0.084, 0.031, 0.13, 0.206, 0.283, 0.424, 0.643, 0.821, 0.93, 0.983, 1.0, 1.0],
  klassisch: [-1, -1.0, -1.004, -0.963, -0.901, -0.822, -0.733, -0.638, -0.539, -0.44, -0.343, -0.249, -0.158, -0.072, 0.012, 0.094, 0.18, 0.282, 0.425, 0.609, 0.785, 0.914, 0.985, 1.004, 1.0],
  spitz: [-1, -1.0, -1.0, -1.0, -0.981, -0.951, -0.913, -0.869, -0.821, -0.768, -0.71, -0.646, -0.574, -0.49, -0.392, -0.275, -0.134, 0.033, 0.222, 0.428, 0.639, 0.833, 0.967, 1.0, 1.0],
  glatt: [-1, -1.0, -1.0, -0.977, -0.962, -0.94, -0.909, -0.866, -0.81, -0.741, -0.657, -0.558, -0.446, -0.32, -0.183, -0.035, 0.12, 0.278, 0.436, 0.589, 0.729, 0.851, 0.946, 1.006, 1.0],
  buckel: [-1, -0.943, -0.87, -0.783, -0.688, -0.59, -0.493, -0.397, -0.303, -0.21, -0.117, -0.022, 0.073, 0.169, 0.265, 0.361, 0.457, 0.56, 0.694, 0.885, 1.114, 1.304, 1.419, 1.463, 1.46],
  nadel: [-1, -0.99, -0.944, -0.883, -0.812, -0.737, -0.663, -0.593, -0.529, -0.472, -0.423, -0.38, -0.341, -0.303, -0.261, -0.21, -0.143, -0.055, 0.055, 0.188, 0.341, 0.534, 0.775, 0.956, 1.008],
};
const BREITE = {
  rund: [0.32, 0.5, 0.65, 0.78, 0.89, 0.955, 1],
  klassisch: [0.27, 0.44, 0.6, 0.74, 0.865, 0.945, 1],
  spitz: [0.25, 0.42, 0.59, 0.75, 0.88, 0.955, 1],
  glatt: [0.34, 0.54, 0.71, 0.84, 0.935, 0.98, 1],
  buckel: [0.24, 0.41, 0.58, 0.74, 0.875, 0.945, 1],
  nadel: [0.22, 0.38, 0.55, 0.71, 0.86, 0.94, 1],
}, BX = [0, 0.3162, 0.5477, 0.7746, 1.0, 1.2247, 1.4142, 1.7029];
// Cockpitscheiben: Unter- und Oberkante, Pfosten und Ende in Rumpfradien
const SCHEIBEN = {
  rund: { y: [.235, .49], x: [1.13, 1.47, 1.8] }, klassisch: { y: [.25, .49], x: [1.14, 1.43, 1.78] }, spitz: { y: [.27, .64], x: [1.58, 2.0] },
  glatt: { y: [.135, .365], x: [.92, 1.33] }, buckel: { y: [.98, 1.19], x: [1.56, 1.76, 1.97] }, nadel: { y: [.45, .69], x: [4.15, 4.6, 5.0] },
};
export const NASEN = { rund: { name: 'Rund', v: .25, text: 'Kurz und stumpf, drei Scheiben je Seite.' }, klassisch: { name: 'Klassisch', v: .5, text: 'Mit Knick unter der Scheibe, wie bei den frühen Jets.' }, spitz: { name: 'Spitz', v: .75, text: 'Tiefe, spitze Nase mit zwei großen Scheiben je Seite. Wenig Widerstand.' }, glatt: { name: 'Glatt', v: 1, from: 1995, text: 'Ein einziger Bogen ohne Knick. Am wenigsten Widerstand.' } };
export const nasenArt = v => v < .375 ? 'rund' : v < .625 ? 'klassisch' : v < .875 ? 'spitz' : 'glatt';
// Kubischer Spline mit stetiger Krümmung
function spline(X, Y, s0 = null, s1 = null) {
  const n = X.length, a = Array(n).fill(0), b = Array(n).fill(1), c = Array(n).fill(0), r = Array(n).fill(0), h = i => X[i + 1] - X[i], dl = i => (Y[i + 1] - Y[i]) / h(i);
  for (let i = 1; i < n - 1; i++) { a[i] = h(i - 1); b[i] = 2 * (h(i - 1) + h(i)); c[i] = h(i); r[i] = 6 * (dl(i) - dl(i - 1)); } if (s0 != null) { b[0] = 2 * h(0); c[0] = h(0); r[0] = 6 * (dl(0) - s0); } if (s1 != null) { a[n - 1] = h(n - 2); b[n - 1] = 2 * h(n - 2); r[n - 1] = 6 * (s1 - dl(n - 2)); }
  for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; r[i] -= w * r[i - 1]; } const M = Array(n); M[n - 1] = r[n - 1] / b[n - 1]; for (let i = n - 2; i >= 0; i--) M[i] = (r[i] - c[i] * M[i + 1]) / b[i];
  return x => { x = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const k = h(i), p = (X[i + 1] - x) / k, q = (x - X[i]) / k; return p * Y[i] + q * Y[i + 1] + ((p ** 3 - p) * M[i] + (q ** 3 - q) * M[i + 1]) * k * k / 6; };
}
// Liefert Ober-/Unterkante, Breite und Mitte der Nase in Metern, dazu die Scheibenmaße
export function nase(d, R, art) {
  const mix = [[.25, 'rund'], [.5, 'klassisch'], [.75, 'spitz'], [1, 'glatt']], v = clamp(d.nose, .25, 1), i = Math.min(2, Math.floor((v - .25) / .25)), q = art ? 0 : (v - mix[i][0]) / .25, A = art || mix[i][1], B = art || mix[i + 1][1], s = art === 'nadel' ? 2 : 1, hoch = d.doppel && R >= 3 ? 1.36 : 1;
  const mi = (a, b) => a.map((x, k) => lerp(x, b[k], q)), gx = Array.from({ length: 25 }, (_, k) => -U + k * U / 12), ky = spline(gx, mi(KONTUR[A], KONTUR[B]), 0, 0), kw = spline(BX, [0, ...mi(BREITE[A], BREITE[B])], null, 0), L = U * U * R * s, f = x => Math.sqrt(clamp(x, 0, L) / R / s), up = y => y > 0 ? y * hoch : y, end = ky(U);
  const top = x => R * up(ky(f(x))), bot = x => R * ky(-f(x)), wid = x => Math.max(.002, R * Math.min(1, x >= 2.9 * R * s ? 1 : kw(f(x)))), ws = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, mid = x => { const t = Math.min(top(x), R), b = bot(x); return lerp((t + b) / 2, 0, ws(x / L)); };
  const P = SCHEIBEN[q < .5 ? A : B], pick = art || q === 0 ? P : P; let [y0, y1] = pick.y, X = pick.x.slice(); if (hoch > 1) { y0 = .36; y1 = .58; }
  const need = .4 / R; if (y1 - y0 < need) { const g = Math.min(.84, y0 + need) - y1; y1 += g; X = X.map(x => x + g * 1.1); } // kleine Rümpfe: Scheiben behalten eine brauchbare Höhe
  return { art: q < .5 ? A : B, L, end: R * up(end), top, bot, wid, mid, y0: y0 * R, y1: y1 * R, x: X.map(x => x * R) };
}
// Scheiben als eigene, leicht abgehobene Flächen: scharfe Kanten in jeder Entfernung
export function scheiben(F, d, glas, rahmen, mesh) {
  const g = new THREE.Group(), N = F.nf, R = F.R, zAt = (x, y) => F.pt(F.at(x), F.v(x, y) * Math.PI * 2)[1], vorn = y => { let a = 0, b = N.L * 1.5; for (let i = 0; i < 34; i++) { const m = (a + b) / 2; N.top(m) < y ? a = m : b = m; } return (a + b) / 2; }, maske = d.shield === 'maske', eng = d.shield === 'rund' ? .35 : 1;
  const P = (x, y, off) => { const c = F.at(x), a = F.v(x, y) * Math.PI * 2, e = .012, p = (X, A) => { const [Y, Z] = F.pt(F.at(X), A); return V(-X, Y, Z); }, o = p(x, a), n = p(x + e, a).sub(p(x - e, a)).cross(p(x, a + e).sub(p(x, Math.max(0, a - e)))).normalize(); if (n.z * o.z < 0 || (Math.abs(o.z) < .02 && n.y < 0)) n.negate(); void c; return o.addScaledVector(n, off); };
  const zMin = (y, z) => { let a = vorn(y), b = N.L * 1.5; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; zAt(m, y) < z ? a = m : b = m; } return (a + b) / 2; };
  // Feld zwischen zwei Pfosten; s läuft an der Kontur entlang, t von unten nach oben
  const feld = (A, B, y0, y1, r, off0, m, fein = 1) => { const off = off0 * Math.max(.8, R / 2); const fn = (s, t) => { const y = lerp(y0(s), y1(s), t), c = vorn(y), a = Math.sqrt(Math.max(0, A(y) - c)), b = Math.sqrt(Math.max(0, B(y) - c)); return P(c + lerp(a, b, s) ** 2, y, off); }, w = fn(0, .5).distanceTo(fn(.5, .5)) + fn(.5, .5).distanceTo(fn(1, .5)), h = fn(.5, 0).distanceTo(fn(.5, 1)), rs = Math.min(.45, r / w), rt = Math.min(.45, r / h), E = []; for (const [cs, ct, a0] of [[1 - rs, 1 - rt, 0], [rs, 1 - rt, 1], [rs, rt, 2], [1 - rs, rt, 3]]) { for (let i = 0; i <= 8; i++) { const a = (a0 + i / 8) * Math.PI / 2; E.push([cs + Math.cos(a) * rs, ct + Math.sin(a) * rt]); } const nx = [[rs, 1], [0, rt], [1 - rs, 0], [1, 1 - rt]][a0], la = E[E.length - 1]; const Z = a0 % 2 ? 6 : 10 * fein; for (let i = 1; i < Z; i++) E.push([lerp(la[0], nx[0], i / Z), lerp(la[1], nx[1], i / Z)]); }
    for (const sg of [1, -1]) { const p = [], ix = [], K = 7 * fein, n = E.length, mi = fn(.5, .5); p.push(mi.x, mi.y, mi.z * sg); for (let k = 1; k <= K; k++) for (const [s, t] of E) { const v = fn(.5 + (s - .5) * k / K, .5 + (t - .5) * k / K); p.push(v.x, v.y, v.z * sg); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let k = 0; k < K - 1; k++) { const a = 1 + k * n; ix.push(a + i, a + n + i, a + n + j, a + i, a + n + j, a + j); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(sg > 0 ? ix : ix.reverse()); q.computeVertexNormals(); g.add(mesh(q, m)); } };
  const X = N.x, n = X.length, gap = Math.max(.028, .03 * R * eng * (N.art === 'glatt' ? 1.5 : 1)), y0 = N.y0, y1 = N.y1, h = y1 - y0, lean = y => (y - y0) / h * .05 * R, r = h * (['glatt', 'rund'].includes(N.art) || maske ? .26 : .15);
  // Unterkante steigt nach hinten leicht, Oberkante fällt am Ende: macht das Band lebendig
  const post = (x, o = 0) => y => Math.max(vorn(y) + .0005, x + lean(y) + o), q = (i, s) => (i + s) / n, lo = i => s => y0 + h * (q(i, s) > .55 ? (q(i, s) - .55) * .22 : 0), hi = i => s => y1 - h * (q(i, s) > .5 ? (q(i, s) - .5) ** 2 * .7 : 0);
  if (maske) { const m = .085 * R; feld(y => vorn(y) + .0004, post(X[n - 1], m * 1.5), () => y0 - m * .8, s => y1 + m * .9 - h * .35 * Math.max(0, s - .6), h * .6, .016, rahmen, 3); }
  for (let i = 0; i < n; i++) { const A = i ? post(X[i - 1], gap / 2) : y => zMin(y, gap * .55), B = post(X[i], -gap / 2); if (!maske) feld(i ? post(X[i - 1], gap * .06) : y => zMin(y, gap * .06), post(X[i], i === n - 1 ? gap * .45 : -gap * .06), s => lo(i)(s) - gap * .42, s => hi(i)(s) + gap * .42, r * 1.25, .008, rahmen); feld(A, B, lo(i), hi(i), r, maske ? .034 : .02, glas); }
  return g;
}
