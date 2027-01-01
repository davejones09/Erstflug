// Baut aus einem Entwurf das 3D-Flugzeug. Nase zeigt nach +x, oben ist +y.
import * as THREE from '../vendor/three.module.min.js';
import { ENGINES } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PRIMER = '#93a05a';
const mats = {};
const std = (k, o) => mats[k] ??= new THREE.MeshStandardMaterial(o);
const dark = () => std('dark', { color: 0x23282c, roughness: .6, metalness: .3 });
const tyre = () => std('tyre', { color: 0x1a1c1e, roughness: .95 });
const steel = () => std('steel', { color: 0x9aa4aa, roughness: .35, metalness: .8 });
const frameM = () => std('frame', { color: 0xc9a46a, roughness: .8 });
const frameS = () => std('frameS', { color: 0x8c979c, roughness: .5, metalness: .6 });
const disk = new THREE.MeshBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false });

const look = { holz: { rough: .82, metal: 0, base: '#ece2c6' }, stahl: { rough: .6, metal: .15, base: '#cfd6d8' }, alu: { rough: .3, metal: .78, base: '#dfe5e8' } };

/* ---------- Rumpfform ---------- */
export function shape(d) {
  const L = d.len, R = d.dia / 2, small = d.dia < 1.5, n = d.engCount === 1 ? .1 + .05 * d.nose : .13 + .12 * d.nose, t0 = .5 + .08 * (1 - d.tail);
  const r0 = d.engCount === 1 ? .6 - .15 * d.nose : .03;
  return s => {
    let r = R, y = 0, hump = 0;
    if (s < n) { const q = s / n; r = R * (r0 + (1 - r0) * Math.pow(Math.sin(q * Math.PI / 2), d.engCount === 1 ? .8 : .72 + .25 * d.nose)); y = -R * .16 * (1 - q); }
    if (s > t0) { const q = (s - t0) / (1 - t0); r = R * (1 - .9 * Math.pow(q, 1.45)); y = R * (.42 + .4 * d.tail) * Math.pow(q, 1.7); }
    if (small) { const a = .2, b = .66; if (s > a && s < b) { const q = (s - a) / (b - a); hump = R * .55 * Math.pow(Math.sin(Math.PI * Math.pow(q, .62)), .9); } }
    return { r, y, hump };
  };
}
const SN = 56, SM = 30;
function fuselage(d) {
  const f = shape(d), pos = [], uv = [], idx = [];
  for (let i = 0; i <= SN; i++) {
    const s = i / SN, c = f(s), x = -s * d.len;
    for (let j = 0; j <= SM; j++) { const a = j / SM * Math.PI * 2, up = Math.cos(a); pos.push(x, c.y + up * c.r * 1.04 + (up > 0 ? c.hump * Math.pow(up, .8) : 0), Math.sin(a) * c.r * (up > 0 && c.hump ? 1 - .12 * up : 1)); uv.push(s, j / SM); }
  }
  for (let i = 0; i < SN; i++) for (let j = 0; j < SM; j++) { const a = i * (SM + 1) + j, b = a + SM + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const c0 = pos.length / 3, c = f(0); pos.push(0, c.y, 0); uv.push(0, .5); for (let j = 0; j < SM; j++) idx.push(c0, j, j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // Naht oben glätten
  const N = g.attributes.normal; for (let i = 0; i <= SN; i++) { const a = i * (SM + 1), b = a + SM; const v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

/* ---------- Lackierung ---------- */
function paint(d, liv, primed) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const mat = { ...look[d.mats.rumpf], ...(liv.base && { base: liv.base }) }, col = liv.color, col2 = liv.color2, X = m => m / d.len * W;
  g.fillStyle = primed ? PRIMER : mat.base; g.fillRect(0, 0, W, H);
  const small = d.dia < 1.5;
  if (!primed) {
    g.fillStyle = col; // Oberseite: Farbband auf dem Rücken
    if (!small && !liv.base) { g.fillStyle = '#f6f4ec'; g.fillRect(0, 0, W, H * .2); g.fillRect(0, H * .8, W, H * .2); }
    g.fillStyle = col; g.fillRect(0, 0, W * (small ? .15 : .03), H);
  }
  const side = (z, draw) => { g.save(); if (z > 0) { g.translate(W, 0); g.scale(-1, 1); } else { g.translate(0, H); g.scale(1, -1); } draw(x => z > 0 ? W - x : x); g.restore(); };
  // y läuft je Seite von oben (0) nach unten (H/2); Mitte der Seite = H/4
  for (const z of [1, -1]) side(z, PX => {
    const ym = H * .25, rect = (x, y, w, h, r = 8) => { const a = PX(x), b = PX(x + w), l = Math.min(a, b); g.beginPath(); g.roundRect(l, y, Math.abs(b - a), h, r); };
    const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(PX(x), y) : g.moveTo(PX(x), y)); g.closePath(); g.fill(); };
    if (!primed) {
      const y = small ? ym + 12 : ym + 4;
      g.fillStyle = col; poly([[0, y - 8], [W * .3, y - 2], [W * .7, y - 2], [W, y - 60], [W, y + 6], [W * .72, y + 42], [W * .1, y + 42], [0, y + 90]]);
      g.fillStyle = col2; poly([[0, y + 100], [W * .1, y + 54], [W * .72, y + 54], [W, y + 20], [W, y + 30], [W * .72, y + 68], [W * .12, y + 68], [0, y + 120]]);
    }
    // Blechstöße oder Bespannung
    g.strokeStyle = primed ? 'rgba(40,50,20,.35)' : d.mats.rumpf === 'holz' ? 'rgba(120,95,50,.16)' : 'rgba(40,55,65,.22)'; g.lineWidth = 2;
    const step = d.mats.rumpf === 'holz' ? .35 : .8; for (let m = step; m < d.len; m += step) { g.beginPath(); g.moveTo(PX(X(m)), 0); g.lineTo(PX(X(m)), H / 2); g.stroke(); }
    // Scheiben
    const glass = '#1d2c38', shine = 'rgba(190,220,235,.35)';
    g.fillStyle = glass;
    if (small) {
      const a = W * .215, rows = Math.ceil(d.seats / 2), b = Math.min(W * .56, a + X(.9 + rows * .78)), top = H * .065, bot = H * .165;
      poly([[a - W * .004, 0], [a + W * .05, 0], [a + W * .05, top + 6], [a + W * .045, bot], [a + W * .012, bot + 4]]);
      const x0 = a + W * .06, w = (b - x0) / rows; for (let i = 0; i < rows; i++) { rect(x0 + i * w, top, w - 14, bot - top, 16); g.fillStyle = glass; g.fill(); g.fillStyle = shine; rect(x0 + i * w + 8, top + 8, w - 30, 12, 5); g.fill(); }
      g.strokeStyle = 'rgba(20,30,40,.6)'; g.lineWidth = 3; rect(x0 - 6, top - 10, w - 2, H * .17, 14); g.stroke();
    } else {
      const a = W * (.075 + .05 * d.nose); poly([[a, H * .01], [a + X(.55), H * .01], [a + X(.62), H * .17], [a + X(.12), H * .175]]);
      poly([[a + X(.72), H * .1], [a + X(1.15), H * .11], [a + X(1.15), H * .17], [a + X(.72), H * .17]]);
      const x0 = a + X(1.7), pitch = X(.8 + d.comfort * .1), rows = Math.ceil(d.seats / (d.dia >= 1.95 ? 3 : 2)), wh = H * .062;
      for (let i = 0; i < rows; i++) { const x = x0 + i * pitch; if (x > W * .8) break; rect(x, ym - wh * 1.15, X(.36), wh, 18); g.fillStyle = glass; g.fill(); g.fillStyle = shine; rect(x + 6, ym - wh * 1.05, X(.36) - 12, 10, 5); g.fill(); }
      g.strokeStyle = 'rgba(20,30,40,.55)'; g.lineWidth = 4; rect(x0 + rows * pitch + X(.05), ym - wh * 1.5, X(.7), H * .17, 16); g.stroke();
    }
    if (!d.seats && !primed) { g.fillStyle = liv.color; g.save(); g.translate(PX(W * .42), ym - H * .075); g.scale((W / d.len) / (H / (Math.PI * d.dia)) * .9, 1); g.font = '700 54px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.fillText('FRACHT', 0, 0); g.restore(); }
    if (d.door > 0) { g.strokeStyle = 'rgba(20,30,40,.55)'; g.lineWidth = 4; const w = X(d.door > 1 ? 1.5 : .8); rect(W * .665, ym - (d.door > 1 ? 70 : 20), w, d.door > 1 ? 150 : 84, 10); g.stroke(); }
    if (!primed) {
      g.fillStyle = mat.metal > .5 ? '#1b2a36' : '#1b2a36'; g.textAlign = 'center'; const reg = liv.reg || 'EF-001';
      g.save(); const x = PX(W * .79); g.translate(x, ym + (small ? 30 : 34)); const sx = W / d.len, sy = H / (Math.PI * d.dia); g.scale(sx / sy * .75, 1); g.font = '700 46px "Barlow Condensed", sans-serif'; g.fillStyle = '#fff'; g.fillText(reg, 0, 0); g.restore();
      if (!small && liv.name && !liv.base) { g.save(); g.translate(PX(W * .38), ym - H * .1); g.scale(sx / sy * .9, 1); g.font = '700 44px "Barlow Condensed", sans-serif'; g.fillStyle = col; g.fillText(liv.name.toUpperCase().slice(0, 18), 0, 0); g.restore(); }
    }
  });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function skin(kind, color, primed, liv, tipCol) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), l = look[kind];
  g.fillStyle = primed ? PRIMER : color || l.base; g.fillRect(0, 0, 256, 256);
  if (tipCol && !primed) { g.fillStyle = tipCol; g.fillRect(222, 0, 34, 256); }
  g.strokeStyle = kind === 'holz' ? 'rgba(110,85,40,.22)' : 'rgba(40,55,65,.25)'; g.lineWidth = 1.5; const k = kind === 'holz' ? 16 : 32;
  for (let x = k; x < 256; x += k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  g.strokeStyle = 'rgba(20,30,38,.5)'; g.lineWidth = 2; for (const y of [92, 164]) { g.beginPath(); g.moveTo(10, y); g.lineTo(250, y); g.stroke(); } g.beginPath(); g.moveTo(140, 92); g.lineTo(140, 0); g.moveTo(140, 164); g.lineTo(140, 256); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: primed ? .75 : l.rough, metalness: primed ? .1 : l.metal });
}

/* ---------- Flächen: Profil entlang einer Linie ---------- */
const AF = [[1, 0], [.8, .03], [.55, .052], [.3, .06], [.12, .047], [.03, .024], [0, 0], [.03, -.016], [.12, -.026], [.3, -.03], [.55, -.022], [.8, -.01], [1, 0]];
function surface(st) { // st: {p:Vorderkante, c:Tiefe, n:Dickenrichtung, t:Dicke}
  const pos = [], uv = [], idx = [], K = AF.length;
  st.forEach((s, i) => AF.forEach(([u, h], j) => { pos.push(s.p.x - u * s.c, s.p.y + h * s.c * s.t * s.n.y, s.p.z + h * s.c * s.t * s.n.z); uv.push(i / (st.length - 1), j / (K - 1)); }));
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const e of [0, st.length - 1]) for (let j = 1; j < K - 2; j++) idx.push(e * K, e * K + j, e * K + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
function rod(a, b, r, m, r2 = r) { const o = mesh(new THREE.CylinderGeometry(r2, r, a.distanceTo(b), 8), m); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o; }
function halfSpan(d, z, y0, half, root, tip, sweep, dih, t) {
  const st = []; for (let i = 0; i <= 8; i++) { const q = i / 8, k = Math.pow(q, 1); let c = root + (tip - root) * Math.max(0, (k - .35) / .65); if (q > .93) c *= .82; const zz = half * q; st.push({ p: V(-Math.tan(sweep) * zz - (root - c) * .3, y0 + Math.tan(dih) * zz, z * zz), c, n: V(0, 1, 0), t: t * (1 - .3 * q) }); }
  return st;
}
function wheel(r, x, y, z) { const g = new THREE.Group(); const t = mesh(new THREE.TorusGeometry(r * .68, r * .32, 10, 20), tyre()); const h = mesh(new THREE.CylinderGeometry(r * .5, r * .5, r * .4, 12), steel()); h.rotation.x = Math.PI / 2; g.add(t, h); g.position.set(x, y, z); return g; }

/* ---------- Flugzeug ---------- */
export function buildPlane(d, liv = {}) {
  liv = { color: '#1f4e79', color2: '#e2582a', ...liv };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const E = ENGINES[d.engine], pr = E.prop / 2, R = d.dia / 2, f = shape(d), twin = d.engCount === 2;
  const parts = { frame: new THREE.Group(), skin: null, wings: new THREE.Group(), tail: new THREE.Group(), engines: new THREE.Group(), gear: new THREE.Group(), jacks: new THREE.Group() };
  const at = x => f(THREE.MathUtils.clamp(-x / d.len, 0, 1));

  // Gerippe
  const fm = d.mats.rumpf === 'holz' ? frameM() : frameS();
  for (let i = 1; i < 15; i++) { const s = i / 15, c = f(s), t = new THREE.Mesh(new THREE.TorusGeometry(c.r * .95, .022, 5, 22), fm); t.rotation.y = Math.PI / 2; t.scale.y = 1.04; t.position.set(-s * d.len, c.y, 0); parts.frame.add(t); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .4, pts = []; for (let i = 1; i <= 14; i++) { const s = i / 15, c = f(s); pts.push(V(-s * d.len, c.y + Math.cos(a) * c.r * .95, Math.sin(a) * c.r * .95)); } parts.frame.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .018, 4), fm)); }

  const fg = fuselage(d), lk = look[d.mats.rumpf];
  const mk = p => new THREE.MeshStandardMaterial({ map: paint(d, liv, p), roughness: p ? .75 : lk.rough, metalness: p ? .1 : lk.metal * .75 });
  const painted = mk(false); let primed = null; parts.skin = mesh(fg, painted); const total = fg.index.count;

  // Flügel
  const half = d.span / 2, sw = d.sweep * Math.PI / 180, wy = { tief: -R * .72, mitte: 0, hoch: R * .98 + at(-(d.wx + .05) * d.len).hump * .92 }[d.wingPos], dih = { tief: .1, mitte: .06, hoch: .03 }[d.wingPos];
  const wingM = skin(d.mats.fluegel, liv.base || null, false, liv, liv.color), wingP = skin(d.mats.fluegel, null, true);
  const wm = [];
  for (const z of [1, -1]) {
    const g = surface(halfSpan(d, z, 0, half, d.chord * 1.1, d.chord * .68, sw, dih, 1)); const w = mesh(g, wingM); w.material.side = THREE.DoubleSide; wingP.side = THREE.DoubleSide; w.position.set(-d.wx * d.len, wy, 0); parts.wings.add(w); wm.push(w);
    const tip = V(-d.wx * d.len - Math.tan(sw) * half - d.chord * .25, wy + Math.tan(dih) * half, z * half);
    if (d.winglets) { const c = d.chord * .5; const wl = mesh(surface([{ p: tip.clone().add(V(0, -.02, 0)), c, n: V(0, 0, 1), t: .7 }, { p: tip.clone().add(V(-c * .5, c * 1.1, z * .12)), c: c * .5, n: V(0, 0, 1), t: .7 }]), new THREE.MeshStandardMaterial({ color: liv.color, side: THREE.DoubleSide, roughness: .4 })); parts.wings.add(wl); }
    const nav = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8), new THREE.MeshBasicMaterial({ color: z > 0 ? 0x2dff6a : 0xff3030 })); nav.position.copy(tip).add(V(d.chord * .05, .03, 0)); parts.wings.add(nav);
    if (d.wingPos === 'hoch' && !twin) { const q = half * .48, x = -d.wx * d.len - d.chord * .35; parts.wings.add(rod(V(x, -R * .8, z * R * .6), V(x - .05, wy + Math.tan(dih) * q - .02, z * q), .035, steel()), rod(V(x - d.chord * .45, -R * .8, z * R * .6), V(x - d.chord * .4, wy + Math.tan(dih) * q - .02, z * q), .028, steel())); }
  }
  // Leitwerk
  const S = d.span * d.chord * .92, tM = skin(d.mats.leitwerk, liv.base || null, false, liv, liv.color2), finM = skin(d.mats.leitwerk, liv.color, false, liv, liv.color2), tP = skin(d.mats.leitwerk, null, true); [tM, finM, tP].forEach(m => m.side = THREE.DoubleSide);
  const ty = f(.93).y, tc = Math.sqrt(S * .19 / 4), th = tc * 4 / 2, tx = -d.len * .985 + tc; const tm = [];
  const add = (st, m) => { const o = mesh(surface(st), m); parts.tail.add(o); tm.push(o); o.userData.m = m; return o; };
  if (d.tailType === 'V') for (const z of [1, -1]) { const a = .72, l = th * 1.15; const n = V(0, Math.cos(a), -z * Math.sin(a)); add([0, .5, 1].map(q => ({ p: V(tx - q * tc * .35, ty + Math.sin(a) * l * q, z * Math.cos(a) * l * q), c: tc * (1.25 - .55 * q), n, t: .8 })), finM); }
  else {
    const fh = Math.sqrt(S * .1 * 1.5) * 1.05, fc = fh * .95;
    add([0, .25, .6, 1].map(q => ({ p: V(-d.len * .99 + fc * 1.15 - q * fc * .55 - (q === 0 ? -.35 : 0), ty + R * .1 + fh * q, 0), c: fc * (1.15 - .5 * q) + (q === 0 ? .35 : 0), n: V(0, 0, 1), t: .8 })), finM);
    const hy = d.tailType === 'T' ? ty + R * .1 + fh : ty + .02, hx = d.tailType === 'T' ? -d.len * .99 + fc * .62 : tx;
    for (const z of [1, -1]) add([0, .5, 1].map(q => ({ p: V(hx - q * tc * .25, hy, z * th * q), c: tc * (1.1 - .4 * q), n: V(0, 1, 0), t: .8 })), tM);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); beacon.position.set(-d.len, f(1).y, 0); parts.tail.add(beacon);

  // Triebwerke
  const props = [];
  const prop = (x, y, z) => {
    const g = new THREE.Group(), sp = mesh(new THREE.ConeGeometry(.17 * pr, .4 * pr, 16), new THREE.MeshStandardMaterial({ color: liv.color2, roughness: .4 })); sp.rotation.z = -Math.PI / 2; sp.position.x = .16 * pr; const bl = new THREE.Group(), n = E.kw > 300 ? 3 : 2;
    for (let i = 0; i < n; i++) { const b = mesh(new THREE.BoxGeometry(.035, pr, .15 * pr), dark()); b.position.y = pr / 2; b.rotation.y = .5; const h = new THREE.Group(); h.add(b); const tip = mesh(new THREE.BoxGeometry(.037, pr * .1, .152 * pr), std('tip', { color: 0xf0c02c })); tip.position.y = pr * .95; tip.rotation.y = .5; h.add(tip); h.rotation.x = i / n * Math.PI * 2; bl.add(h); }
    const dk = new THREE.Mesh(new THREE.CircleGeometry(pr, 32), disk); dk.rotation.y = Math.PI / 2; dk.visible = false; g.add(sp, bl, dk); g.position.set(x, y, z); parts.engines.add(g); props.push({ bl, dk });
  };
  const cowl = (x, y, z, r, len) => { const pts = [[.62, 0], [.98, .05], [1, .18], [.98, .6], [.72, .92], [.1, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * len)); const o = mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ color: liv.color, roughness: .4, metalness: .2, side: THREE.DoubleSide })); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); parts.engines.add(o); const i = mesh(new THREE.CylinderGeometry(r * .6, r * .6, .1, 20), dark()); i.rotation.z = Math.PI / 2; i.position.set(x - .1, y, z); parts.engines.add(i); };
  let propY = 0;
  if (twin) { const ez = Math.max(R + pr + .35, half * .3), ey = wy + Math.tan(dih) * ez + (d.wingPos === 'hoch' ? -.1 : .12), er = E.kw > 300 ? .58 : .38, ex = -d.wx * d.len - Math.tan(sw) * ez + d.chord * .55 + .3; for (const z of [1, -1]) { cowl(ex, ey, z * ez, er, d.chord * 1.35); prop(ex + .08, ey, z * ez); } propY = ey; }
  else { const c = f(0); propY = c.y; if (E.kw > 300) cowl(.35, c.y, 0, Math.max(.58, R * .8), .9); else { const o = mesh(new THREE.CylinderGeometry(c.r * .55, c.r * 1.0, .16, 20), new THREE.MeshStandardMaterial({ color: liv.color, roughness: .4 })); o.rotation.z = -Math.PI / 2; o.position.set(.07, c.y, 0); parts.engines.add(o); } prop(E.kw > 300 ? .42 : .2, c.y, 0); }

  // Fahrwerk
  const wr = .17 + d.dia * .11, gy = -Math.max(R + .5 + wr, pr + .24 - propY, (d.wingPos === 'tief' ? R * .72 : 0) + .55 + wr), gx = -(d.wx * d.len + d.chord * .55 + Math.tan(sw) * d.span * .1), gz = twin && d.wingPos !== 'hoch' ? Math.max(R + pr + .35, half * .3) : Math.max(R + .45, d.span * .09);
  for (const z of [1, -1]) { const top = d.wingPos === 'hoch' ? V(gx, -R * .7, z * R * .6) : V(gx, wy + Math.tan(dih) * gz, z * gz * .97); parts.gear.add(wheel(wr, gx, gy + wr, z * gz), rod(top, V(gx, gy + wr, z * (gz - wr * .45)), .05, steel())); }
  const nx = -d.len * (twin ? .1 : .07); parts.gear.add(wheel(wr * .8, nx, gy + wr * .8, 0), rod(V(nx, at(nx).y - at(nx).r * .7, 0), V(nx, gy + wr * .8, .0), .045, steel()));
  for (const x of [-d.len * .28, -d.len * .72]) { const c = at(x), o = rod(V(x, gy, 0), V(x, c.y - c.r, 0), .3, std('jack', { color: 0xe0a526, roughness: .6 }), .06); parts.jacks.add(o); }
  parts.jacks.visible = false;
  body.add(parts.frame, parts.skin, parts.wings, parts.tail, parts.engines, parts.gear, parts.jacks);
  const cgx = d.len * .4; body.position.set(cgx, 0, 0);
  root.userData = {
    ground: -gy, len: d.len, span: d.span, wy, parts,
    spin(v) { for (const p of props) { p.bl.rotation.x += v; const fast = Math.abs(v) > .35; p.dk.visible = fast; p.bl.visible = !fast || Math.abs(v) < .6; } },
    gearUp(on) { if (d.retract) parts.gear.visible = !on; },
    // p: Baufortschritt 0..1
    stage(p) {
      const fin = p >= .86; if (!fin && !primed) primed = mk(true);
      parts.frame.visible = p < .86; parts.skin.material = fin ? painted : primed;
      const q = THREE.MathUtils.clamp((p - .12) / .26, 0, 1); parts.skin.visible = q > 0; fg.setDrawRange(0, q >= 1 ? total : Math.floor(SN * q) * SM * 6);
      parts.jacks.visible = p < .62; parts.gear.visible = p >= .62; parts.wings.visible = p >= .42; wm.forEach(w => w.material = fin ? wingM : wingP);
      parts.tail.visible = p >= .54; tm.forEach(o => o.material = fin ? o.userData.m : tP); parts.engines.visible = p >= .72;
    },
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m && !Object.values(mats).includes(m) && m !== disk) { m.map?.dispose(); m.dispose(); } }); [primed, painted, wingM, wingP, tM, finM, tP].forEach(m => { m?.map?.dispose(); m?.dispose(); }); },
  };
  root.position.y = -gy; root.userData.stage(1);
  return root;
}
