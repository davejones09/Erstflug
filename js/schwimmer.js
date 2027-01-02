// Schwimmer, Bootsrumpf, Stützschwimmer, Amphibienfahrwerk und Transportwagen in 3D.
import * as THREE from '../vendor/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), L = (a, b, q) => a + (b - a) * q, sm = q => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q); };

// Bootskörper aus Querschnitten [x, halbe Breite, Deck, Kimm, Kiel]; Kimm und Kiel bleiben scharfe Kanten
function koerper(st, mD, mB, rund = 0) {
  const N = 9, teil = (pts, um) => { const p = [], ix = [], n = pts[0].length; for (const r of pts) for (const q of r) p.push(...q); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; um ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, G = new THREE.Group(), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; G.add(o); };
  for (const z of [1, -1]) {
    add(teil(st.map(([x, w, yd, yc]) => Array.from({ length: N }, (_, j) => { const q = j / (N - 1); return rund ? [x, yc + (yd - yc) * q, z * w * (1 - rund * q * q)] : [x, yc + (yd - yc) * (q < .35 ? q / .35 * .5 : .5 + .5 * Math.sin((q - .35) / .65 * Math.PI / 2)), z * w * (q < .35 ? 1 : Math.max(0, Math.cos((q - .35) / .65 * Math.PI / 2)) ** .7)]; })), z > 0), mD);
    add(teil(st.map(([x, w, , yc, yk]) => [0, .3, .62, .86, 1].map(q => [x, yk + (yc - yk) * (q * .82 + .18 * q * q * q), z * w * q])), z > 0), mB);
  }
  return G;
}
// Verlauf eines Schwimmers mit Stufe: Bug hochgezogen, hinter der Stufe flacher
function verlauf(xb, xs, xe, w, yd, h) {
  const S = [], n = 13; for (let i = 0; i <= n; i++) { const q = i / n, x = L(xb, xs, q), v = Math.min(1, q / .62), br = w * Math.max(.03, Math.sin(Math.min(1, q / .5) * Math.PI / 2) ** .62), hoch = (1 - v) ** 2.1 * h * .74; S.push([x, br, yd - (1 - v) ** 2 * h * .06, yd - h * .58 + hoch * .86, yd - h + hoch]); }
  const s = S.at(-1), m = 9; for (let i = 0; i <= m; i++) { const q = i / m, x = L(xs - .012, xe, q); S.push([x, w * L(.96, .1, q ** 1.7), yd - q * h * .1, L(s[3] + h * .05, yd - h * .3, q), L(yd - h * .84, yd - h * .34, q)]); } return S;
}

export function wasserteile(d, F, o) {
  const { R, gx, wr, propY, pr, liv, H, high } = o, Ln = d.len, half = d.span / 2, boot = d.wasser === 'boot', G = { see: new THREE.Group(), gear: new THREE.Group(), dolly: new THREE.Group() };
  const mD = new THREE.MeshStandardMaterial({ color: liv.base || '#eef0ec', roughness: .34, metalness: .15, side: THREE.DoubleSide }), mB = new THREE.MeshStandardMaterial({ color: liv.color, roughness: .3, metalness: .1, side: THREE.DoubleSide }), st = H.std('steel2', { color: 0xaab3b7, roughness: .4, metalness: .6 }), dk = H.std('dolly', { color: 0xd9a328, roughness: .6 }), ro = H.rod; let kiel, tief, gz;
  if (boot) {
    const c0 = F.at(-gx), tiefe = d.dia * .25, x0 = Ln * .012, xe = Ln * .9, xs = -gx, N = 20, S = []; kiel = -(c0.b - tiefe); tief = d.dia * .36; gz = c0.w + .3;
    for (let i = 0; i <= N; i++) { const q = i / N, x = L(x0, xs, q), c = F.at(x), v = sm(q / .46), b = c.w * 1.03, yk = L(c.b - .02, c0.b - tiefe, v); S.push([-x, b, c.m - (c.m - c.b) * .42, L(c.b + (c.m - c.b) * .46, c0.b + (c0.m - c0.b) * .2 - tiefe * .25, sm(q / .62)), yk]); }
    const s = S.at(-1); for (let i = 0; i <= 14; i++) { const q = i / 14, x = L(xs + .02, xe, q), c = F.at(x), yk = L(c0.b - tiefe * .5, c.b + .02, q ** .9); S.push([-x, c.w * L(1.03, .6, q), c.m - (c.m - c.b) * .42, Math.max(yk + .02, L(s[3] + tiefe * .1, c.b + (c.m - c.b) * .3, q)), yk]); }
    G.see.add(koerper(S, mD, mB, .1));
    // Stützschwimmer außen am Flügel, knapp über dem Wasser
    const zs = half * .72, wl = -kiel + tief, h = .3 + d.dia * .17, yd = wl + .1 + h, l = Ln * .15, xm = o.leX(zs / half) - o.ch(zs / half) * .35; for (const z of [1, -1]) { const k = koerper(verlauf(xm + l * .55, xm - l * .1, xm - l * .6, h * .52, yd, h), mD, mB); k.position.z = z * zs; G.see.add(k); const yw = o.wzY(zs) - .04; for (const dx of [.22, -.22]) G.see.add(ro(V(xm + l * dx, yd - .03, z * zs), V(xm + l * dx * .9, yw, z * zs), .035 + d.dia * .008, st, 1.8)); G.see.add(ro(V(xm, yd - .05, z * zs), V(xm, yw, z * (zs - (yw - yd) * .55)), .03, st)); }
  } else {
    const h = .2 + Ln * .058, w = h * .5, yd = Math.min(-R - .42, propY - pr - .12), fl = Ln * .4, xb = gx + fl, xe = gx - Ln * .36; gz = Math.max(R + .62, d.span * .098); kiel = -(yd - h); tief = h * .6;
    for (const z of [1, -1]) { const k = koerper(verlauf(xb, gx, xe, w, yd, h), mD, mB); k.position.z = z * gz; G.see.add(k);
      for (const q of [.24, -.13]) { const x = gx + Ln * q, c = F.at(Math.max(Ln * .03, -x)); G.see.add(ro(V(x, yd - .04, z * gz), V(x - .05, c.b + (c.m - c.b) * .32, z * c.w * .86), .034 + Ln * .0012, st, 1.9)); G.see.add(ro(V(x, yd - .04, z * gz), V(x - .05, c.b + .05, -z * c.w * .3), .02, st)); } { const a = gx - Ln * .13, c = F.at(-(gx + Ln * .24)); G.see.add(ro(V(a, yd - .04, z * gz), V(gx + Ln * .22, c.b + (c.m - c.b) * .3, z * c.w * .85), .018, st)); }
      const ru = new THREE.Mesh(new THREE.BoxGeometry(.26, .42, .025), st); ru.position.set(xe - .08, yd - h * .42, z * gz); G.see.add(ru); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.07, .06, w * .9), st); p.position.set(gx + Ln * (.16 - i * .42), yd + .02, z * gz); G.see.add(p); } }
    for (const q of [.24, -.13]) G.see.add(ro(V(gx + Ln * q, yd - .1, -gz), V(gx + Ln * q, yd - .1, gz), .032, st, 1.6));
  }
  let gy, nx = gx + Ln * (boot ? .36 : .33);
  if (d.amph) { // Räder klappen zum Wassern weg
    gy = -kiel - (boot ? .2 : .16); nx = Math.min(nx, -Ln * .06); const m = boot ? wr * 1.15 : wr * .9, W = (x, z, r) => G.gear.add(H.wheel(r, x, gy + r, z));
    for (const z of [1, -1]) { if (boot) { const c = F.at(-gx); W(gx - .15, z * (gz + m * .25), m); G.gear.add(ro(V(gx - .15, gy + m, z * gz), V(gx - .05, c.m - (c.m - c.b) * .1, z * c.w * .97), .07, st), ro(V(gx - .15, gy + m, z * gz), V(gx + .8, c.m - (c.m - c.b) * .35, z * c.w * .98), .04, st)); } else { W(gx - .1, z * (gz + .0), m); W(nx + Ln * .03, z * gz, m * .72); G.gear.add(ro(V(nx + Ln * .03, gy + m * .72, z * gz), V(nx + Ln * .03, -kiel + .35, z * gz), .035, st)); } }
    if (boot) { const r = m * .78; W(nx, .16, r); W(nx, -.16, r); G.gear.add(ro(V(nx, gy + r, 0), V(nx + .05, F.at(-nx).b + .1, 0), .07, st)); }
  } else { // Transportwagen für den Weg durch die Halle und zur Rampe
    gy = -kiel - .62; const r = .26, zz = boot ? R * .95 : gz, B = (a, b, c, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), dk); q.position.set(x, y, z); q.castShadow = true; G.dolly.add(q); }, a = gx + Ln * .17, b = gx - Ln * .12;
    for (const z of [1, -1]) { B(a - b + .5, .12, .14, (a + b) / 2, gy + .44, z * zz); for (const x of [a, b]) { G.dolly.add(H.wheel(r, x, gy + r, z * (zz + .2))); B(.16, .12, .1, x, gy + .38, z * (zz + .1)); } }
    for (const x of [a, (a + b) / 2, b]) { B(.14, .12, zz * 2, x, gy + .44, 0); if (boot) for (const z of [1, -1]) { B(.2, .5, .16, x, gy + .78, z * zz * .62); } else for (const z of [1, -1]) B(.3, .16, .5, x, gy + .56, z * gz); } B(1.1, .08, .1, a + .75, gy + .42, 0);
  }
  return { G, gy, nx, gz, kiel, tief };
}
