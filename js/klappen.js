// Landeklappen und Störklappen am 3D-Flügel: Ausschnitt, bewegliche Segmente, Ausfahrbewegung
import * as THREE from '../vendor/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const th = x => .6 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), cam = x => .07 * x * (1 - x) ** 1.4, up = x => cam(x) + th(x), lo = x => cam(x) - th(x);
const ACHSE = i => .5 + .5 * Math.cos(i / 20 * Math.PI), vO = x => Math.acos(clamp((x - .5) / .5, -1, 1)) / Math.PI / 2;
// Scharnier liegt genau auf einem Profilpunkt, damit Flügel und Klappe eingefahren nahtlos sind
export const ARTEN = { einfach: { xh: ACHSE(6), w: 38, ab: 0, tief: 0 }, spalt: { xh: ACHSE(7), w: 36, ab: .055, tief: .014 }, doppel: { xh: ACHSE(8), xm: .83, w: 27, ab: .062, tief: .02, w2: 27, ab2: .018 } };
const pt = (s, x, h) => V(s.p.x - x * s.c, s.p.y + h * s.t * s.c * s.n.y, s.p.z + h * s.t * s.c * s.n.z);
export function bereiche(m, F, big) {
  const q0 = Math.max(.105, m.cm.w / m.half + .012), q1 = m.brk > .4 ? m.brk : big ? .72 : .62, e = .004, P = m.brk > .4 || m.brk - q0 < .06 ? [[m.brk < .4 ? Math.max(q0, m.brk) : q0, q1]] : [[q0, m.brk - e], [m.brk + e, q1]]; return P.filter(([a, b]) => b - a > .06);
}
// Stützstellen entlang der Spannweite: an den Klappenenden zwei dicht nebeneinander für eine scharfe Kante
export const stellen = (QS, P) => { const K = P.flatMap(([a, b]) => [a, a + .0009, b - .0009, b]); return [...QS.filter(q => K.every(k => Math.abs(k - q) > .005)), ...K].sort((a, b) => a - b); };
// Hinterkante im Klappenbereich bis zum Scharnier zurücknehmen; Normalen bleiben die des vollen Flügels
export function ausschneiden(g, st, AF, P, xh) {
  const p = g.attributes.position, K = AF.length, m = (up(xh) + lo(xh)) / 2, h = (up(xh) - lo(xh)) / 2;
  st.forEach((s, i) => { if (!P.some(([a, b]) => s.u > a + .0005 && s.u < b - .0005)) return; AF.forEach(([x], j) => { if (x <= xh + 1e-6) return; const o = j < K / 2 - 1, q = pt(s, xh, m + (o ? 1 : -1) * h * (1 - (x - xh) / (1 - xh))); p.setXYZ(i * K + j, q.x, q.y, q.z); }); }); return g;
}
function segment(st, xa, xb) {
  const pos = [], uv = [], idx = [], nor = [], N = 6, ma = (up(xa) + lo(xa)) / 2, ha = (up(xa) - lo(xa)) / 2, prof = [], D = .004;
  for (let i = 0; i <= N; i++) { const x = xb + (xa - xb) * i / N; prof.push([x, up(x), vO(x), 1]); } for (let k = 1; k < 6; k++) { const a = k / 6 * Math.PI; prof.push([xa - ha * 1.5 * Math.sin(a), ma + ha * .96 * Math.cos(a), .2, 0]); } for (let i = 0; i <= N; i++) { const x = xa + (xb - xa) * i / N; prof.push([x, lo(x), 1 - vO(x), -1]); }
  const K = prof.length; for (const s of st) for (const [x, h, v, o] of prof) { const q = pt(s, x, h); pos.push(q.x, q.y, q.z); uv.push(s.u, v); const f = o > 0 ? up : lo, x1 = Math.min(.995, x), sl = (f(x1) - f(x1 - D)) / D * s.t; nor.push(o ? [o * sl, o * s.n.y, o * s.n.z] : null); }
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < K; j++) { if (j === K - 1 && xb >= 1) continue; const a = i * K + j, b = a + K, n = j === K - 1 ? -j : 1; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const e of [0, st.length - 1]) { const n = pos.length / 3; for (let j = 0; j < K; j++) { const k = (e * K + j) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(st[e].u, .3); nor.push(null); } for (let j = 1; j < K - 1; j++) idx.push(n, n + j, n + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const A = g.attributes.normal; nor.forEach((n, i) => { if (!n) return; const w = V(...n).normalize(), s = w.x * A.getX(i) + w.y * A.getY(i) + w.z * A.getZ(i) < 0 ? -1 : 1; A.setXYZ(i, w.x * s, w.y * s, w.z * s); }); return g;
}
const um = (a, ax, w) => new THREE.Matrix4().makeTranslation(a.x, a.y, a.z).multiply(new THREE.Matrix4().makeRotationAxis(ax, w)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
// fn(liste) liefert Stationen { p, c, n, t, u }; z = Seite. Rückgabe: Netze und Stellfunktion
export function klappen(fn, QS, P, art, z, mesh, mat, spoil, schienen) {
  const A = ARTEN[art], teile = [], lauf = [], stoer = [];
  for (const [a, b] of P) {
    const g = .0014, st = fn([a + g, ...QS.filter(q => q > a + .006 && q < b - .006), b - g]), s0 = st[0], s1 = st.at(-1), c = (s0.c + s1.c) / 2, achse = x => { const p = pt(s0, x, lo(x)), q = pt(s1, x, lo(x)); return [p, q.sub(p).multiplyScalar(z).normalize()]; };
    const neu = (x0, x1) => { const o = mesh(segment(st, x0, x1), mat); o.matrixAutoUpdate = false; teile.push(o); return o; }, [h1, a1] = achse(A.xh), o1 = neu(A.xh, A.xm || 1), R = Math.PI / 180; let o2 = null, h2, a2; if (A.xm) { o2 = neu(A.xm, 1); [h2, a2] = achse(A.xm); }
    lauf.push(q => { const s = Math.min(1, q * 1.5), M = new THREE.Matrix4().makeTranslation(-A.ab * c * s, -A.tief * c * s, 0).multiply(um(h1, a1, A.w * R * q)); o1.matrix.copy(M); o1.matrixWorldNeedsUpdate = true; if (o2) { o2.matrix.copy(M).multiply(new THREE.Matrix4().makeTranslation(-A.ab2 * c * s, -A.ab2 * .25 * c * s, 0)).multiply(um(h2, a2, A.w2 * R * q)); o2.matrixWorldNeedsUpdate = true; } });
    // Verkleidung der Klappenschienen, schwenkt mit der Klappe mit
    if (schienen) for (const q of b - a > .2 ? [a + (b - a) * .25, a + (b - a) * .8] : [(a + b) / 2]) { const s = fn([q])[0], p = pt(s, .8, lo(.8)), G = new THREE.SphereGeometry(1, 14, 8); G.scale(s.c * .23, s.c * .03, s.c * .02); G.translate(p.x, p.y - s.c * .01, p.z); const u = G.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .3, .35); const o = mesh(G, mat); o.matrixAutoUpdate = false; teile.push(o); lauf.push(t => { o.matrix.copy(um(h1, a1, A.w * (A.xm ? 1.65 : 1.08) * R * t)); o.matrixWorldNeedsUpdate = true; }); }
    if (spoil && (b - a > .2 || P.length === 1)) { const x0 = .5, x1 = A.xh - .015, n = 3, w = (b - a - .03) / n; for (let k = 0; k < n; k++) { const S = fn([a + .015 + w * k + .004, a + .015 + w * (k + 1) - .004]), q = []; for (const d of [0, -.012]) for (const s of S) for (const x of [x0, x1]) { const r = pt(s, x, up(x) + d); q.push(r.x, r.y, r.z); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); G.setIndex([0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7, 1, 5, 3, 3, 5, 7, 0, 2, 4, 2, 6, 4, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6]); const gg = G.toNonIndexed(); gg.computeVertexNormals(); G.dispose(); const o = mesh(gg, spoil), p = V(q[0], q[1], q[2]), ax = V(q[6], q[7], q[8]).sub(p).multiplyScalar(z).normalize(); o.matrixAutoUpdate = false; o.visible = false; stoer.push(o); lauf.push((_, t) => { o.visible = t > .02; if (o.visible) { o.matrix.copy(um(p, ax, -t * .9)); o.matrixWorldNeedsUpdate = true; } }); } }
  }
  return { teile, stoer, stellen: (q, t = 0) => lauf.forEach(f => f(q, t)) };
}
