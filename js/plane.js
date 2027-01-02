// Baut aus einem Entwurf das 3D-Flugzeug. Nase zeigt nach +x, oben ist +y.
// Der Rumpf entsteht aus Querschnitten: Ober- und Unterkante, Breite und "Eckigkeit" je Station.
import * as THREE from '../vendor/three.module.min.js';
import { eigenMot, fahrwerk, nasenmotor, radLage } from './anordnung.js';
import { wasserteile } from './schwimmer.js';
import { buildHeli } from './heli.js';
import { buildWing } from './nur.js';
import { nase, scheiben } from './nase.js';
import { deckfarbe, kennPlatz, malRumpf, malZeichen, flossenBild, farben, hell, kannLack } from './lack.js';
import { kurve, abnehmen, passen, querschnitt, rumpfForm, fluegelForm, heckForm, formArt, fluegelArt } from './kurve.js';
import { ARTEN, bereiche, stellen, ausschneiden, klappen } from './klappen.js';
import { cockpit, form as teil } from './einbau.js';
import { ENGINES, CLASSES, PAINTS, abreast, cabinLayout } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, smoothstep, lerp } = THREE.MathUtils;
const PRIMER = '#93a05a';
const mats = {};
// Nachts leuchten die Kabinenfenster; Lack bekommt eine Klarlackschicht, die den Himmel spiegelt
export const LICHT = { value: 0 };
function lack(o, klar, fenster) { const m = new THREE.MeshPhysicalMaterial({ ...o, clearcoat: klar, clearcoatRoughness: .09 }); if (fenster) { m.onBeforeCompile = sh => { sh.uniforms.licht = LICHT; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float licht;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif(licht>.01&&roughnessFactor<.1){float z=fract(sin(floor(vMapUv.x*${fenster.toFixed(1)})*12.9898)*43758.5);totalEmissiveRadiance+=vec3(1.,.66,.34)*licht*${fenster > 1 ? '(.55+z*1.5)' : '.13'};}`); }; m.customProgramCacheKey = () => 'fenster' + fenster.toFixed(1); } return m; }
const std = (k, o) => mats[k] ??= new THREE.MeshStandardMaterial(o);
const dark = () => std('dark', { color: 0x1b1f22, roughness: .7, metalness: .2 });
const tyre = () => std('tyre', { color: 0x17191b, roughness: .95 });
const steel = () => std('steel', { color: 0xa3adb3, roughness: .32, metalness: .85 });
const blade = () => std('blade', { color: 0x2a2e31, roughness: .45, metalness: .5, side: THREE.DoubleSide });
const exhaust = () => std('exhaust', { color: 0x5d5148, roughness: .55, metalness: .7 });
const frameM = () => std('frame', { color: 0xc9a46a, roughness: .8 });
const frameS = () => std('frameS', { color: 0x8c979c, roughness: .5, metalness: .6 });
export const disk = new THREE.MeshBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
const look = { holz: { rough: .7, metal: 0, base: '#efe7d0' }, stahl: { rough: .48, metal: .08, base: '#eceeea' }, alu: { rough: .3, metal: .72, base: '#e3e8ea' }, titan: { rough: .36, metal: .8, base: '#cfc9be' }, cfk: { rough: .22, metal: .04, base: '#f4f5f4' } };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };

// Glatte Kurve durch Stützpunkte ohne Überschwingen
function curve(pts) {
  const n = pts.length, h = [], dl = [], m = Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = Math.max(1e-6, pts[i + 1][0] - pts[i][0]); dl[i] = (pts[i + 1][1] - pts[i][1]) / h[i]; }
  m[0] = dl[0]; m[n - 1] = dl[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = dl[i - 1] * dl[i] <= 0 ? 0 : 2 / (1 / dl[i - 1] + 1 / dl[i]);
  return x => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const t = (x - pts[i][0]) / h[i], a = t * t, b = a * t; return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h[i] * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h[i] * m[i + 1]; };
}

/* ---------- Rumpfform (Meter ab Nase) ---------- */
export function form(d) {
  const L = d.len, R = d.dia / 2, fighter = ENGINES[d.engine].type === 'jet' && d.engPos === 'rumpf', small = fighter || d.dia < 1.5, twin = !nasenmotor(d), radial = !ENGINES[d.engine].type && ENGINES[d.engine].kw > 300;
  const rows = Math.ceil(d.seats / 2), end = R * (.06 + .34 * d.tail), F = { L, R, small, end };
  let top, bot, wid, mid, pow, tum;
  if (fighter) { // Triebwerk im Rumpf: Einlauf vorn oder seitlich, Düse hinten, Haube obendrauf
    const nase = d.intake !== 'seite', n = d.nose, i0 = nase ? R * lerp(.72, .58, n) : .02, r0 = F.roof = L * lerp(.2, .25, n), rows = Math.max(1, d.seats), r1 = F.roofEnd = Math.min(L * .55, r0 + .75 + rows * 1.15), noz = F.noz = Math.min(R * .74, ENGINES[d.engine].dia * .5 + .04);
    F.fighter = true; F.nase = nase; F.i0 = i0; F.fw = L * .2; F.rear = L * .62; F.waist = R * .5; F.rows = rows; F.end = 0;
    top = curve([[0, i0], [L * .05, lerp(i0, R * .8, nase ? .35 : .42)], [r0, R * .8], [lerp(r0, r1, .5), R * .9], [r1 + .5, R * 1.02], [L * .7, R * .98], [L, noz]]);
    bot = curve([[0, -i0], [L * .05, -lerp(i0, R, nase ? .35 : .42)], [r0, -R * .95], [L * .6, -R], [L * .8, -R * .9], [L, -noz]]);
    wid = curve([[0, i0], [L * .05, lerp(i0, R * .8, nase ? .4 : .42)], [r0, R * .84], [L * .42, R * (nase ? .96 : 1)], [L * .72, R * .94], [L, noz]]);
    mid = () => 0; pow = curve([[0, 2], [L * .4, 2.15], [L, 2]]); tum = () => 0;
  } else if (small) {
    const fw = twin ? L * (.15 + .05 * d.nose) : Math.min(L * .2, 1.42), high = d.wingPos === 'hoch';
    const r0 = F.roof = clamp(high ? d.wx * L - .04 : fw + .78, fw + .5, fw + 1.15), r1 = F.roofEnd = Math.min(L * .6, r0 + .35 + rows * .72), rw = F.rear = Math.min(L * .76, r1 + 1 + (high ? .1 : .35));
    F.fw = fw; F.waist = R * .34; const T = R * 1.14, n = d.nose;
    const f0 = twin ? .1 : radial ? .74 : lerp(.44, .27, n), b0 = twin ? .3 : radial ? .74 : lerp(.62, .46, n), w0 = twin ? .1 : radial ? .74 : lerp(.66, .5, n), off = twin ? -.18 * R : 0;
    top = curve([[0, off + f0 * R * .82], [.05, off + f0 * R], [fw * .5, lerp(f0 * R + off, R * .44, twin ? .72 : .6)], [fw, R * .44], [fw + .08, R * .47], [r0, T], [lerp(r0, r1, .5), T], [r1, T * (high ? .93 : .97)], [rw, R * .56], [lerp(rw, L, .5), lerp(R * .56, end + R * .13, .56)], [L, end + R * .11]]);
    bot = curve([[0, off - b0 * R * .84], [.05, off - b0 * R], [fw * .45, -R * .84], [fw, -R * .95], [r1, -R * .96], [lerp(r1, L, .45), lerp(-R * .92, end, .4)], [L, end - R * .12]]);
    wid = curve([[0, w0 * R * .86], [.05, w0 * R], [fw * .5, lerp(w0, .94, .68) * R], [fw, R * .95], [r0, R], [r1, R * .99], [lerp(r1, L, .5), R * .5], [L, R * .05]]);
    mid = curve([[0, off], [fw, -R * .08], [r1, -R * .1], [L, end]]);
    pow = curve([[0, 2.1], [fw * .5, 2.6], [fw, 3], [r1, 3.1], [rw, 2.6], [L, 2.1]]);
    tum = curve([[0, 0], [fw, 0], [r0, .27], [r1, .27], [rw, .1], [L, 0]]);
  } else {
    const n = d.nose, ln = F.nose = R * (1.75 + 1.5 * n), boxy = d.wingPos === 'hoch', t0 = L * lerp(.56, .64, d.tail), dr = -R * (.34 - .04 * n);
    F.t0 = t0; F.ws0 = ln * .42; F.ws1 = F.ws0 + R * lerp(.5, .78, n); F.ws2 = F.ws1 + R * .8; F.fw = 0;
    const k = twin ? 0 : 1; // einmotorig: stumpfe Front für den Motor
    top = curve([[0, lerp(dr + .02, R * .3, k)], [R * .05, lerp(dr + R * .25, R * .34, k)], [ln * .14, lerp(dr + R * .4, R * .36, k)], [F.ws0, R * lerp(.26, .4, k)], [F.ws1, R * .83], [F.ws1 + R * .9, R], [t0, R], [lerp(t0, L, .55), R * (.82 + .1 * d.tail)], [L, end + R * .3]]);
    bot = curve([[0, lerp(dr - .02, -R * .62, k)], [R * .05, lerp(dr - R * .25, -R * .66, k)], [ln * .14, lerp(dr - R * .38, -R * .74, k)], [ln * .5, -R * .84], [ln, -R * (boxy ? 1.03 : 1)], [t0, -R * (boxy ? 1.03 : 1)], [lerp(t0, L, .5), lerp(-R, end, .5)], [L, end + R * .1]]);
    wid = curve([[0, lerp(.02, R * .52, k)], [R * .05, lerp(R * .27, R * .55, k)], [ln * .14, lerp(R * .46, R * .62, k)], [F.ws0, R * lerp(.73, .8, k)], [ln, R * .99], [t0, R], [lerp(t0, L, .5), R * .62], [L, R * .07]]);
    mid = curve([[0, dr], [ln * .6, -R * .1], [ln, 0], [t0, 0], [L, end + R * .2]]);
    if (twin && R < 1.5 && !d.delta) { const N = F.nf = nase(d, R), T = top, B = bot, W = wid, M = mid, k0 = boxy ? 1.03 : 1; top = x => x < N.L ? N.top(x) : T(x); bot = x => x < N.L ? N.bot(x) * k0 : B(x); wid = x => x < N.L ? N.wid(x) : W(x); mid = x => x < N.L ? N.mid(x) : M(x); pow = curve([[0, 2], [N.L * .22, 1.78], [N.L * .5, 1.8], [N.L, boxy ? 3.1 : 2.1], [t0, boxy ? 3.1 : 2.1], [L, 2]]); F.nose = N.L * .62; F.ws0 = N.x[0]; F.ws1 = N.x[N.x.length - 1]; F.ws2 = F.ws1 + .1; }
    pow = curve([[0, 2], [ln * .6, 2.15], [ln * 1.2, boxy ? 3.1 : 2.1], [t0, boxy ? 3.1 : 2.1], [L, 2]]); tum = () => 0;
  }
  F.big = !small && (R >= 1.5 || !!d.delta); F.floor = -R * (small ? .8 : .7);
  if (F.big) { // Große Rümpfe: Cockpit und Fenster behalten ihre echte Größe
    const n = d.nose, sst = !!d.delta, dd = F.dd = !!d.doppel && R >= 3, ln = F.nose = R * (sst ? lerp(3.6, 6.4, n) : lerp(2.05, 2.9, n)), t0 = L * lerp(.6, .67, d.tail), dr = -R * (sst ? .42 : .28), hump = F.hump = !dd && !sst && !!d.buckel && R >= 2.4, boxy = d.wingPos === 'hoch'; F.floor = dd ? -R * .36 : R < 2.4 ? -R * .2 : -R * .08; const fl = F.floor + (hump ? 2.5 : dd ? 1.25 : 0), yb = F.yb = fl + .95, yt = F.yt = Math.min(yb + .8, hump || dd ? 99 : R * .86), hT = hump ? yt + .4 : dd ? R * 1.36 : R;
    // Nase nach echten Vorbildern, dahinter Röhre und Heck
    const N = F.nf = nase(d, R, sst ? 'nadel' : hump ? 'buckel' : null), soft = q => { q = clamp(q, 0, 1); return q * q * q * (q * (q * 6 - 15) + 10); }, H0 = N.end; F.nose = sst ? N.L * .5 : N.L * .62; F.t0 = t0; F.ws0 = N.x[0]; F.ws1 = N.x[N.x.length - 1]; F.ws2 = F.ws1 + .1; F.cs = hump ? R * .95 : F.ws1 + Math.min(1.2, R * .45); F.cut = hump ? R * 1.02 : 0; const he = F.humpEnd = L * .27;
    const tt = curve(dd ? [[t0, H0], [lerp(t0, L, .55), R * (.94 + .12 * d.tail)], [L, end + R * .22]] : [[t0, R], [lerp(t0, L, .55), R * (.8 + .12 * d.tail)], [L, end + R * .22]]), b2 = curve([[t0, -R], [lerp(t0, L, .5), lerp(-R, end, .5)], [L, end + R * .04]]), w2 = curve([[t0, R], [lerp(t0, L, .5), R * .64], [L, R * .05]]), m2 = curve([[t0, 0], [L, end + R * .13]]);
    top = x => x > t0 ? tt(x) : x < N.L ? N.top(x) : hump ? H0 - (H0 - R) * soft((x - he + R * 1.5) / (R * 4.4)) : H0; bot = x => x > t0 ? b2(x) : x < N.L ? N.bot(x) : -R; wid = x => x > t0 ? w2(x) : x < N.L ? N.wid(x) : R; mid = x => x > t0 ? m2(x) : x < N.L ? N.mid(x) : 0; pow = curve([[0, 2], [N.L * .22, 1.78], [N.L * .5, 1.8], [N.L, boxy ? 2.6 : 2.04], [t0, boxy ? 2.6 : 2.04], [L, 2]]);
  }
  let pow2 = pow, eq = null; const eigen = rumpfForm(d); if (eigen) { // Formwerkstatt: eigene Linien ersetzen die Grundform
    const G = passen(eigen, L / R), t = kurve(G.top), b = kurve(G.bot), w = kurve(G.wid), q = querschnitt(G.quer), b0 = bot, t0 = top; F.end += (t(L / R) + b(L / R)) / 2 * R - (t0(L) + b0(L)) / 2;
    top = x => t(x / R) * R; bot = x => b(x / R) * R; wid = x => Math.max(.002, w(x / R) * R); eq = x => q(x / R);
    if (F.nf) { const N = F.nf, [cx, cy, cs] = G.cw || [0, 0, 1], ym = (N.y0 + N.y1) / 2, such = (f, y) => { let a = 0, e = N.L * 1.5; for (let i = 0; i < 34; i++) { const m = (a + e) / 2; f(m) < y ? a = m : e = m; } return (a + e) / 2; }; let hT = -9; for (let i = 1; i <= 30; i++) hT = Math.max(hT, top(N.L * i / 30)); const hh = (N.y1 - N.y0) * cs, yn = Math.min(ym + cy * R, hT * .94 - hh / 2), dx = such(top, yn) - such(N.top, ym) + cx * R, x0 = such(N.top, ym); F.nf = { ...N, top, y0: yn - hh / 2, y1: yn + hh / 2, x: N.x.map(x => x0 + (x - x0) * cs + dx) }; F.ws0 = F.nf.x[0]; F.ws1 = F.nf.x[N.x.length - 1]; F.ws2 = F.ws1 + .1; if (F.big && !F.hump) F.cs = Math.max(F.cs, F.ws1 + R * .25); }
  }
  if (F.big) {
    F.cabEnd = Math.min(L * .8, F.cs + L * .68); const w = d.pdoor === 'doppel' ? 1.7 : 1.05, y0 = F.floor, y1 = F.floor + 1.88, fr = F.hump ? R * 2.95 : F.cs + .35, re = F.cabEnd - w - .3; F.front = d.doorPos === 'vorn'; F.doors = [fr, re]; if (F.cabEnd - F.cs > 26) F.doors.push(lerp(fr, re, .3), lerp(fr, re, .68)); F.door = [F.front ? fr : re, (F.front ? fr : re) + w, y0, y1]; F.dw = w; F.winY = F.floor + 1.08;
    const hw = R > 2.4 ? 2.7 : 1.3, ha = -R * .88, belly = [[L * .2, hw, ha, ha + Math.min(1.75, R * .56)], [L * .66, hw, ha, ha + Math.min(1.75, R * .56)]], main = [L * .69 - 1, Math.min(3.5, R * 1.35), F.floor, F.floor + Math.min(3.1, R * .92)]; F.holds = d.door === 1 ? [[L * .2, 1, ha, ha + R * .45]] : d.door === 2 ? [main, ...belly] : d.door === 4 ? belly : d.door === 5 ? [main, ...belly] : []; const rs = L * lerp(.6, .66, d.tail); F.ramp = d.door === 3 ? [rs, rs + Math.min(L * .2, R * 3.4)] : null;
  } else if (!small) { // Kabinenende und Haupttür [x0, x1, y0, y1], links in Flugrichtung
    const n = Math.ceil(d.seats / abreast(d.dia)), x0 = F.ws2 + R * .55, w = d.pdoor === 'doppel' ? 1.25 : .7; F.front = d.doorPos === 'vorn'; F.cabEnd = Math.min(L * .76, x0 + Math.max(3, n) * (.8 + d.comfort * .1)); const a = F.front ? x0 - .12 : Math.min(L * .78 - w, F.cabEnd + .05); F.door = [a, a + w, -R * .7, R * .64]; F.cs = x0 - .2;
    const ex = F.cabEnd + .4; F.holds = d.door === 1 ? [[Math.min(L * .62, ex - 1.1), .8, -R * .85, -R * .25]] : d.door === 2 ? [[Math.min(L * .62, ex - 1.9), 1.6, -R * .6, R * .65]] : d.door === 4 ? [[F.ws2 + .25, 1.05, -R * .93, -R * .36], [Math.min(L * .62, F.cabEnd - .9), 1.05, -R * .93, -R * .36]] : []; const rs = L * lerp(.56, .64, d.tail); F.ramp = d.door === 3 ? [rs, rs + Math.min(L * .2, 3.2)] : null;
  } else if (fighter) { F.holds = []; F.door = [F.roof, F.roofEnd, 0, R]; F.cs = F.roof + .1; F.cabEnd = F.roofEnd; F.ramp = null; }
  else { F.holds = []; const pw = Math.min(.95, (F.roofEnd - F.roof - .06) / rows); F.door = [F.roof + .06, F.roof + .05 + pw, -R * .6, R * .9]; F.cs = F.roof + .1; F.cabEnd = F.roofEnd + .2; }
  const merk = new Map(); F.at = x => { x = clamp(x, 0, L); let c = merk.get(x); if (c) return c; const t = top(x), b = bot(x), q = eq && eq(x), m = clamp(q ? b + (t - b) * q[0] : mid(x), b + .01, t - .01); if (merk.size > 9000) merk.clear(); merk.set(x, c = q ? { t, b, m, w: wid(x), n: q[1], u: q[2], k: tum(x) } : roh(x, t, b, m)); return c; }; const roh = (x, t, b, m) => {
    return { t, b, m, w: wid(x), n: pow(x), u: pow2(x), k: tum(x) }; };
  // Punkt auf dem Querschnitt, a = Winkel von oben
  F.pt = (c, a) => { const co = Math.cos(a), si = Math.sin(a), e = 2 / (co > 0 ? c.n : c.u), cy = Math.sign(co) * Math.abs(co) ** e, y = c.m + cy * (co > 0 ? c.t - c.m : c.m - c.b); let z = Math.sign(si) * Math.abs(si) ** e * c.w; if (c.k && y > F.waist * .6) z *= 1 - c.k * clamp((y - F.waist * .6) / (c.t - F.waist * .6), 0, 1) ** 1.15; return [y, z]; };
  // Höhe y auf der Seite -> Texturkoordinate 0 (oben) .. 0.5 (unten)
  F.v = (x, y) => { const c = F.at(x), q = y >= c.m ? (y - c.m) / (c.t - c.m) : (y - c.m) / (c.m - c.b), s = clamp(Math.abs(q), 0, 1) ** ((q >= 0 ? c.n : c.u) / 2); return Math.acos(clamp(Math.sign(q) * s, -1, 1)) / (Math.PI * 2); };
  return F;
}
const TARN = (g, w, h, base, seed = 7) => { if (base !== PAINTS.tarn.base) return; let a = seed; const q = () => (a = (a * 16807) % 2147483647) / 2147483647; for (const c of ['#4b5733', '#6b5236', '#4b5733']) { g.fillStyle = c; for (let i = 0; i < 9; i++) { const x = q() * w, y = q() * h, u = w * (.05 + q() * .07), v = h * (.07 + q() * .12); for (const k of [0, h]) { g.beginPath(); for (let t = 0; t <= 22; t++) { const b = t / 22 * 6.283, m = 1 + .28 * Math.sin(b * 3 + i) + .16 * Math.sin(b * 5 + i * 2), X = x + Math.cos(b) * u * m, Y = y + Math.sin(b) * v * m - k; t ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.fill(); } } } };
const fine = F => F.lod ? F.big ? [140, 60] : [96, 44] : F.big ? [240, 96] : F.small ? [110, 44] : [170, 72];
function fuselage(F) {
  const [SN, SM] = fine(F), pos = [], uv = [], idx = [], xs = F.xs = []; const e = F.small || !F.nose ? 1.35 : 2.1; for (let i = 0; i <= SN; i++) { const q = i / SN; xs.push(F.L * (q < .5 ? .5 * Math.pow(q * 2, e) : q)); } F.SN = SN; F.SM = SM;
  for (const x of xs) { const c = F.at(x); for (let j = 0; j <= SM; j++) { const [y, z] = F.pt(c, j / SM * Math.PI * 2); pos.push(-x, y, z); uv.push(x / F.L, j / SM); } }
  for (let i = 0; i < SN; i++) for (let j = 0; j < SM; j++) { const a = i * (SM + 1) + j, b = a + SM + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const [i, x] of [[0, 0], [SN, F.L]]) { const c0 = pos.length / 3, c = F.at(x); pos.push(-x, c.m, 0); uv.push(x / F.L, .5); for (let j = 0; j < SM; j++) { const a = i * (SM + 1) + j; i ? idx.push(c0, a + 1, a) : idx.push(c0, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= SN; i++) { const a = i * (SM + 1), b = a + SM, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

/* ---------- Lackierung ---------- */
function paint(d, liv, primed, F) {
  const z2 = liv.zug ? .25 : 1, W = d.len > 30 ? 4096 : 2048, H = 1024, mk = () => { const c = document.createElement('canvas'); c.width = W * z2; c.height = H * z2; return c; }, c = mk(), g = c.getContext('2d'), c2 = mk(), q = c2.getContext('2d'); if (z2 < 1) { g.scale(z2, z2); q.scale(z2, z2); }
  const lk = look[d.mats.rumpf], baseC = liv.base || lk.base, mono = !!liv.base, col = liv.color, col2 = liv.color2, { R, L, small } = F, X = x => x / L * W;
  const orm = (r, m) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`;
  g.fillStyle = primed ? PRIMER : baseC; g.fillRect(0, 0, W, H); if (!primed) TARN(g, W, H, baseC); q.fillStyle = primed ? orm(.75, .05) : orm(mono ? .75 : lk.rough, mono ? .05 : lk.metal); q.fillRect(0, 0, W, H);
  const win = ['rund', 'oval', 'panorama', 'modern', 'dimm'].includes(d.win) ? d.win : 'rect';
  for (const z of [1, -1]) {
    const ctx = [g, q]; ctx.forEach(k => { k.save(); if (z < 0) { k.translate(0, H); k.scale(1, -1); } });
    const Y = (x, y) => F.v(x, y) * H;
    // Vieleck in Metern; Kanten werden unterteilt, damit sie auf dem Rumpf gerade wirken
    const path = (k, pts, r = 0) => { const out = []; pts.forEach(([x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length], n = 14; for (let t = 0; t < n; t++) { const a = t / n; out.push([X(lerp(x, x2, a)), Y(lerp(x, x2, a), lerp(y, y2, a))]); } }); k.beginPath(); out.forEach(([a, b], i) => i ? k.lineTo(a, b) : k.moveTo(a, b)); k.closePath(); void r; };
    const fill = (pts, c, r, m) => { path(g, pts); g.fillStyle = c; g.fill(); if (r != null) { path(q, pts); q.fillStyle = orm(r, m || 0); q.fill(); } };
    const line = (pts, w = 2, c = 'rgba(22,30,36,.5)') => { path(g, pts); g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); };
    const round = (x, y, w, h, r) => { const o = []; for (const [cx, cy, a0] of [[x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2], [x + w - r, y + r, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; };
    const tint = win === 'dimm' ? '#1d4a63' : '#16242e', glass = pts => { fill(pts, tint, .06, .35); line(pts, 3, 'rgba(15,22,28,.75)'); };
    const seam = x => { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H / 2); g.stroke(); };
    const LM = { g, q, orm, X, Y, W, H, L, R, z, vorn: small ? F.rear || L * .5 : F.ws1 + .5 }; if (!primed && d.lack && !mono) { malRumpf(LM, d, liv); if (small && nasenmotor(d)) fill([[0, 9], [F.fw * .96, 9], [F.fw * .96, R * .36], [0, F.at(0).m + R * .22]], hell(farben(liv)[d.lack.grund || 0]) > .5 ? farben(liv)[3] : '#23292d', .6, 0); } else if (!primed && !mono) {
      if (small) {
        const y0 = F.at(0).m, e = F.end;
        fill([[0, y0 + R * .3], [F.fw, R * .2], [F.rear, R * .2], [L * .86, e + R * .2], [L, e + R * .5], [L, e - R * .02], [L * .8, e * .6 - R * .1], [F.rear, -R * .22], [F.fw, -R * .26], [0, y0 - R * .2]], col, .38, 0);
        fill([[0, y0 - R * .28], [F.fw, -R * .34], [F.rear, -R * .3], [L * .8, e * .6 - R * .17], [L, e - R * .07], [L, e - R * .12], [L * .8, e * .6 - R * .25], [F.rear, -R * .4], [F.fw, -R * .46], [0, y0 - R * .4]], col2, .38, 0);
        fill([[0, 9], [F.fw * .96, 9], [F.fw * .96, R * .36], [0, y0 + R * .22]], col, .5, 0); // Blendschutz auf der Haube
        if (nasenmotor(d)) fill([[0, 9], [.11, 9], [.11, -9], [0, -9]], col, .45, 0);
      } else {
        fill([[F.ws2, 9], [L, 9], [L, F.end + R * .1], [L * .8, R * .34], [F.ws2, R * .3], [0, F.at(0).m + .01], [0, 9]], '#f7f6f0', .4, 0);
        if (F.big || !nasenmotor(d)) { // Streifen laufen in einem Schwung zur Nasenspitze
          const xe = F.cs + R * 1.3, xa = F.nose * .1, ma0 = F.at(xa).m - R * .05, e = F.end, sm = q => q * q * (3 - 2 * q), band = (a, b, c, x0) => { const ma = c ? Math.min(ma0, -R * .13) : ma0, p = [], K = 16; for (let k = 0; k <= K; k++) { const q = k / K; p.push([lerp(x0, xe, q), lerp(ma, a, sm(q))]); } p.push([L * .78, a], [L, e + R * (c ? .05 : .34)], [L, e + R * (c ? 0 : .1)], [L * .78, b]); for (let k = K; k >= 0; k--) { const q = k / K; p.push([lerp(x0, xe, q), lerp(ma - .01, b, sm(q))]); } return p; };
          for (const [k, c0] of [[g, '#f7f6f0'], [q, orm(.4, 0)]]) { k.fillStyle = c0; k.fillRect(0, 0, W, H / 2); } fill([...band(-R * .25, -R * .25, 1, 0).slice(0, 19), [L, -9], [0, -9]], '#d3d8d7', .42, .1);
          fill(band(R * .3, -R * .1, 0, xa), col, .36, 0); fill(band(-R * .17, -R * .25, 1, xa * 2.2), col2, .36, 0);
        } else {
        const nb = F.big ? F.nose * .2 : 0, nm = F.at(nb).m; fill([[nb, nm + R * .02], [F.big ? F.nose * .6 : F.ws0, R * .1], [F.ws2, R * .3], [L * .78, R * .3], [L, F.end + R * .34], [L, F.end + R * .1], [L * .78, -R * .1], [F.ws2, -R * .1], [nb, nm - R * (F.big ? .01 : .06)]], col, .36, 0);
        fill([[F.ws0 * .5, F.at(F.ws0 * .5).m - R * .2], [F.ws2, -R * .17], [L * .78, -R * .17], [L, F.end + R * .05], [L, F.end], [L * .78, -R * .25], [F.ws2, -R * .25]], col2, .36, 0);
        }
        if (F.nf) { /* modernes Cockpit ohne Blendschutz */ } else if (F.big) fill([[F.ag, 9], [F.ws0 + .05, 9], [F.ws0 + .05, F.yb - .06], [F.ag, F.at(F.ag).t - .16]], '#23292d', .8, 0); else if (!nasenmotor(d)) { const x = Math.max(F.ws0 * .6, F.ws0 - .45); fill([[x, 9], [F.ws0 + .04, 9], [F.ws0 + .04, R * .24], [x, F.at(x).t - .1]], '#23292d', .8, 0); } else fill([[F.ws0 * .42, 9], [F.ws0, 9], [F.ws0, R * .2], [F.ws0 * .6, F.at(F.ws0 * .6).m + R * .2], [F.ws0 * .42, F.at(F.ws0 * .42).t - R * .05]], '#23292d', .8, 0);
      }
    } else if (F.fighter && !primed) fill([[L * .03, 9], [F.roof + .1, 9], [F.roof + .1, R * .66], [L * .03, F.at(L * .03).t * .8]], '#23292d', .85, 0);
    else if (mono && !primed && !F.nf) fill([[0, 9], [small ? F.fw : F.ws0, 9], [small ? F.fw : F.ws0, R * .3], [0, F.at(0).m + R * .1]], '#23292d', .85, 0);
    // Blechstöße
    g.strokeStyle = primed ? 'rgba(40,50,20,.35)' : d.mats.rumpf === 'holz' ? 'rgba(110,90,50,.14)' : 'rgba(35,48,58,.2)'; g.lineWidth = 1.5; const step = d.mats.rumpf === 'holz' ? .4 : .75; for (let x = small ? F.rear : F.ws2; x < L; x += step) seam(x); g.lineWidth = 2.5; if (small) { seam(F.fw); seam(.1 + F.fw * .1); }
    if (d.mil && !primed) { // Hoheitszeichen in Vereinsfarben
      const cx = F.fighter ? L * .66 : small ? lerp(F.rear, L, .32) : L * .7, cy = F.fighter ? R * .15 : small ? F.at(cx).m : R * .05, cr = Math.min(.62, F.at(cx).w * .55); for (const [k, c] of [[1, '#f3f2ec'], [.86, '#1f4e79'], [.56, '#f3f2ec'], [.3, '#1f4e79']]) { const o = []; for (let i = 0; i < 22; i++) o.push([cx + Math.cos(i / 22 * 6.283) * cr * k, cy + Math.sin(i / 22 * 6.283) * cr * k]); fill(o, c, .55, 0); }
    }
    if (F.fighter) {
      for (const x of [.1, .16, .48, .58, .74, .84, .93]) seam(L * x); line([[F.roof, R * .5], [F.roofEnd + .3, R * .5]], 2); line(round(L * .1, -R * .3, L * .07, R * .5, .04), 2); line(round(L * .5, -R * .55, .7, R * .4, .04), 2); fill([[L * .955, 9], [L, 9], [L, -9], [L * .955, -9]], '#6a625a', .45, .7);
    } else if (small) {
      const w = F.waist, T = R * 1.14, r0 = F.roof, r1 = F.roofEnd, hi = T * .84, rows = Math.max(1, Math.ceil(d.seats / 2));
      glass([[F.fw + .1, 9], [r0 - .02, 9], [r0 + .03, w + .05], [F.fw + .3, w + .03], [F.fw + .1, R * .46]]); // Frontscheibe
      if (!d.shield || d.shield === 'geteilt') { for (const k of [g]) { k.fillStyle = primed ? PRIMER : baseC; k.fillRect(X(F.fw + .1), 0, X(r0 - F.fw - .1), 7); } }
      const span = r1 - r0 - .06, pw = span / rows; if (win === 'panorama') glass([[r0 + .1, w + .03], [r1 + .1, w + .03], [r1 - .02, hi + .03], [r0 + .11, hi + .03]]); else if (win !== 'rect') for (let i = 0; i < rows; i++) { const h = (hi - w) * (win === 'rund' ? .98 : 1), ww = win === 'rund' ? h : Math.min(pw - .12, h * 1.55); glass(round(r0 + .1 + i * pw + (pw - .1 - ww) / 2, w + .05, ww, h - .04, h / 2 - .021)); } else for (let i = 0; i < rows; i++) { const a = r0 + .1 + i * pw, b = a + pw - .1, last = i === rows - 1; glass([[a, w + .05], [b + (last ? .12 : 0), w + .05], [b - (last ? .05 : 0), hi], [a + .02, hi]]); }
      if (d.wingPos !== 'hoch' || rows > 1) { const a = r1 + .16, b = Math.min(F.rear - .15, a + .62); win === 'rund' || win === 'oval' ? glass(round(a, w + .05, .24, .2, .099)) : glass([[a, w + .07], [b, w + .05], [a + .1, hi * .86]]); }
      line([[r0 + .05, hi + .05], [r0 + .05 + Math.min(.95, pw), hi + .05], [r0 + .05 + Math.min(.95, pw), -R * .62], [r0 + .16, -R * .62], [r0 - .03, w]], 2.5); // Tür
      fill(round(r0 + .05 + Math.min(.95, pw) - .17, w - .12, .1, .025, .01), '#4a545a');
      if (d.door > 0) line(round(r1 + .25, -R * .45, d.door > 1 ? 1.05 : .6, R * .75, .05), 2.5);
      if (nasenmotor(d)) for (let i = 0; i < 4; i++) line([[F.fw * .62 + i * .07, -R * .3], [F.fw * .58 + i * .07, -R * .52]], 3, 'rgba(15,20,24,.6)'); // Kühlschlitze
    } else {
      if (F.big) {
        const { ws0: a, ws1: b, yb, yt } = F, one = d.shield === 'rund' || d.shield === 'maske', pn = (v0, v1, x0, x1) => { for (const k of [g, q]) { k.beginPath(); k.moveTo(X(x0), v0[0] * H); k.lineTo(X(x1), v1[0] * H); k.lineTo(X(x1), v1[1] * H); k.lineTo(X(x0), v0[1] * H); k.closePath(); k.fillStyle = k === q ? orm(.06, .35) : '#16242e'; k.fill(); } g.strokeStyle = 'rgba(15,22,28,.8)'; g.lineWidth = 2.5; g.stroke(); };
        if (!F.nf) { if (d.shield === 'maske' && !primed) fill([[a - .12, 9], [b + .15, 9], [b + 1.25, yt + .05], [b + 1.45, yb - .05], [a + .1, yb - .16]], '#14181b', .25, .1);
        const lo = F.v(a + .14, yb - .02), l2 = F.v(b + .1, yb + .02); if (one) pn([0, lo], [0, l2], a + .06, b + .02); else { pn([.003, lo * .5], [.004, l2 * .5], a + .06, b - .02); pn([lo * .56, lo], [l2 * .54, l2], a + .08, b + .04); }
        glass([[b + .13, yb + .02], [b + .13, yt - .08], [b + .62, yt - .1], [b + .72, yb + .04]]); glass([[b + .8, yb + .06], [b + .74, yt - .12], [b + 1.08, yt - .2], [b + 1.16, yb + .12]]); }
        const [ww, hh, rr] = { rect: [.28, .36, .07], rund: [.3, .3, .148], oval: [.24, .38, .118], panorama: [.36, .44, .1], modern: [.27, .39, .115], dimm: [.3, .5, .14] }[win], dz = F.doors, free = x => !dz.some(k => x + ww > k - .18 && x < k + F.dw + .12); if (d.seats) for (let x = F.cs + .3; x < F.cabEnd - .4; x += .53) if (free(x)) glass(round(x, F.winY - hh / 2, ww, hh, rr)); if (F.hump || (F.dd && d.seats)) for (let x = F.ws1 + (F.dd ? R * 1.1 : 2); x < (F.dd ? F.cabEnd - 1 : F.humpEnd - R * .9); x += .53) if (F.hump || free(x)) glass(round(x, F.floor + 2.5 + .98 - hh / 2, ww, hh, rr));
        const bm = d.door === 2 || d.door === 5 ? dz.slice(0, 1) : dz; if (F.dd) for (const k of dz) if (k > F.ws1 + R) line(round(k, F.floor + 2.5, F.dw, 1.88, .12), 3); for (const k of d.seats ? dz : bm) { line(round(k, F.floor, F.dw, 1.88, .12), 3); glass(round(k + F.dw / 2 - .1, F.winY, .2, .2, .06)); } if (z > 0) for (const [x, w, y, yh] of F.holds) line(round(x, y, w, yh - y, .1), 3);
        if (F.ramp) line([[F.ramp[0], -9], [F.ramp[1], -9], [F.ramp[1], F.at(F.ramp[1]).b + R * .16], [F.ramp[0], -R * .72]], 3); if (d.door === 5) { g.beginPath(); g.moveTo(X(F.cut), 0); g.lineTo(X(F.cut), H / 2); g.lineWidth = 3.5; g.strokeStyle = 'rgba(15,22,28,.75)'; g.stroke(); } if (d.seats > 90) for (const k of [0, 1.1]) line(round(d.wx * L + d.chord * .45 + k, F.floor + .45, .5, .95, .08), 2);
      } else {
      if (!F.nf) {
      if (d.shield === 'maske' && !primed) fill([[F.ws0 * .9, 9], [F.ws1 + R * .1, 9], [F.ws1 + R * .78, R * .8], [F.ws1 + R * .6, R * .28], [F.ws0 + .05, R * .18]], '#14181b', .25, .1);
      const one = d.shield === 'rund' || d.shield === 'maske', a = F.ws0, b = F.ws1, yb = R * .3, tp = x => F.at(x).t;
      const pane = (v0, v1, x0, x1) => { for (const [k, rf] of [[g, 0], [q, 1]]) { k.beginPath(); k.moveTo(X(x0), v0[0] * H); k.lineTo(X(x1), v1[0] * H); k.lineTo(X(x1), v1[1] * H); k.lineTo(X(x0), v0[1] * H); k.closePath(); k.fillStyle = rf ? orm(.06, .35) : '#16242e'; k.fill(); } g.strokeStyle = 'rgba(15,22,28,.8)'; g.lineWidth = 3; g.stroke(); };
      void tp; const lo = F.v(a + .1, yb * .9), lo2 = F.v(b, R * .36); if (one) pane([0, lo], [0, lo2], a + .05, b); else { pane([.006, lo * .52], [.007, lo2 * .5], a + .05, b - .03); pane([lo * .58, lo], [lo2 * .56, lo2], a + .07, b + .02); }
      glass([[b + .1, R * .34], [b + .1, R * .68], [b + R * .34, R * .7], [b + R * .46, R * .36]]);
      }
      const x0 = F.ws2 + R * .55, pitch = .8 + d.comfort * .1, rows = Math.ceil(d.seats / abreast(d.dia));
      for (let i = 0; i < rows; i++) { const x = x0 + i * pitch, [ww, hh, rr] = { rect: [.3, Math.min(.38, R * .36), .09], rund: [.34, .34, .168], oval: [.27, Math.min(.43, R * .46), .133], panorama: [Math.min(.56, pitch - .16), Math.min(.5, R * .5), .11], modern: [.33, Math.min(.47, R * .56), .12], dimm: [.4, Math.min(.58, R * .68), .15] }[win]; if (x > F.cabEnd) break; if (F.front && x < F.door[1] + .1) continue; glass(round(x + (.3 - ww) / 2, R * .31 - hh / 2, ww, hh, rr)); }
      if (z < 0) { const [a0, a1, b0, b1] = F.door; line(round(a0, b0, a1 - a0, b1 - b0, .1), 3.5); if (d.pdoor === 'doppel') line([[(a0 + a1) / 2, b0], [(a0 + a1) / 2, b1]], 3); fill(round(d.pdoor === 'doppel' ? (a0 + a1) / 2 + .06 : a1 - .17, -R * .05, .1, .03, .01), '#4a545a'); glass(round((a0 + (d.pdoor === 'doppel' ? (a0 + a1) / 2 : a1)) / 2 - .1, R * .2, .2, .22, win === 'rund' ? .099 : .06)); } else { const e = F.cabEnd - .5; line(round(e, -R * .25, .5, R * .92, .09), 3); }
      const dx = F.cabEnd + .4;
      void dx; if (z > 0) for (const [x, w, y, yh] of F.holds) line(round(x, y, w, yh - y, .07), 3.5);
      if (F.ramp) line([[F.ramp[0], -9], [F.ramp[1], -9], [F.ramp[1], F.at(F.ramp[1]).b + R * .16], [F.ramp[0], -R * .72]], 3.5);
      if (d.seats >= 9) line(round(d.wx * L + d.chord * .25, -R * .12, .5, R * .82, .08), 2.5); // Notausstieg über dem Flügel
          }
    }
    if (d.h2 && !primed && !small) { const a = F.cabEnd - .6, b = Math.min(L * .84, a + Math.max(2, L * .1)); for (let i = 0; i < 3; i++) fill([[a + i * .55, 9], [a + .3 + i * .55, 9], [a + .3 + i * .55, -9], [a + i * .55, -9]], '#7fc4e0', .36, 0); void b; }
    // Schrift, auf beiden Seiten lesbar
    const text = (t, x, y, h, color, font = 700) => { const px = Math.abs(Y(x, y - h / 2) - Y(x, y + h / 2)) / h, k = g; k.save(); k.translate(X(x), Y(x, y)); k.scale((z > 0 ? -1 : 1) * W / L / 100, (z > 0 ? 1 : 1) * px / 100); k.font = `${font} ${h * 140}px "Barlow Condensed", sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = color; k.fillText(t, 0, 0); k.restore(); };
    if (!primed && d.mil) { const x = F.fighter ? L * .8 : small ? lerp(F.rear, L, .62) : L * .79; text((liv.reg || 'EF-001').slice(3), x, F.fighter ? R * .1 : F.at(x).m, Math.min(.8, F.at(x).w * .7), d.paint === 'silber' || d.paint === 'orange' ? '#1d2226' : '#f3f2ec'); } else if (!primed) { const x = small ? lerp(F.rear, L, .2) : F.dd ? clamp(F.cabEnd + R * .6, L * .74, L * .82) : L * .74, y0 = small ? lerp(-R * .01, F.end * .8, .2) : mono ? R * .3 : R * .1; let y = y0; if (d.lack && !mono) { malZeichen(LM, d, liv); const [yy, hh] = kennPlatz(d, liv, x, y0, small ? R * .3 : R * .24, L, R, F.at(x), small || F.cabEnd < x - 1.2); y = yy; text(liv.reg || 'EF-001', x, y, hh, hell(deckfarbe(d, liv, x, y, L, R)) > .55 ? '#1d2226' : '#f7f6f0'); } else if (small && !mono) { // mittig in den Farbstreifen, der nach hinten schmaler wird und ansteigt
        const w = R * .4, e = F.end, o = a => lerp(R * .2, e + R * .2, (a - F.rear) / (L * .86 - F.rear)), u = a => lerp(-R * .22, e * .6 - R * .1, (a - F.rear) / (L * .8 - F.rear)), top = Math.min(o(x - w), o(x + w)), bot = Math.max(u(x - w), u(x + w)); text(liv.reg || 'EF-001', x, (top + bot) / 2, Math.min(R * .3, Math.max(R * .14, (top - bot) * .72)), '#fff');
      } else text(liv.reg || 'EF-001', x, y, small ? R * .3 : R * .29, '#fff');
      if (!small && !mono && !d.lack) { if (!d.seats) text('FRACHT', L * .45, R * .1, R * .34, '#fff'); else if (liv.name) text(liv.name.toUpperCase(), L * .42, F.dd ? F.floor + 4.75 : F.big ? Math.max(F.winY + .75, R * .6) : R * .7, Math.min(1.2, R * .26) * Math.min(1, 17 / liv.name.length), col); } }
    ctx.forEach(k => k.restore());
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.CanvasTexture(c2); o.flipY = false;
  return lack({ map: t, roughnessMap: o, metalnessMap: o, roughness: 1, metalness: 1 }, primed ? 0 : d.mats.rumpf === 'holz' ? .3 : .85, small ? 1 : Math.max(4, Math.round(L / .95)));
}
function skin(kind, color, primed, tipCol, lines = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), l = look[kind], own = color && color !== l.base;
  g.fillStyle = primed ? PRIMER : color || l.base; g.fillRect(0, 0, 512, 256); if (!primed) TARN(g, 512, 256, color, 11); if (tipCol && !primed) { g.fillStyle = tipCol; g.fillRect(452, 0, 60, 256); }
  g.strokeStyle = kind === 'holz' ? 'rgba(110,90,45,.2)' : 'rgba(40,55,65,.16)'; g.lineWidth = 1.5; for (let x = kind === 'holz' ? 20 : 42; x < 512; x += kind === 'holz' ? 20 : 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  g.strokeStyle = 'rgba(18,28,36,.6)'; g.lineWidth = 2.5; if (lines?.P) { const Y = x => Math.acos((x - .5) / .5) / Math.PI * 128, R = (a, b, x) => { for (const k of [1, -1]) { const y = k > 0 ? Y(x) : 256 - Y(x), e = k > 0 ? 0 : 256; g.beginPath(); g.moveTo(a * 512, e); g.lineTo(a * 512, y); g.lineTo(b * 512, y); g.lineTo(b * 512, e); g.stroke(); } }; for (const [a, b] of lines.P) R(a, b, lines.xh); if (lines.P.length) R(lines.P.at(-1)[1] + .015, .95, .78); } else if (lines) for (const y of [36, 220]) { const e = y < 128 ? 0 : 256; g.beginPath(); g.moveTo(40, e); g.lineTo(40, y); g.lineTo(486, y); g.lineTo(486, e); g.moveTo(268, y); g.lineTo(268, e); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return lack({ map: t, roughness: primed ? .75 : own ? .42 : l.rough, metalness: primed ? .05 : own ? .05 : l.metal, side: THREE.DoubleSide }, primed ? 0 : kind === 'holz' ? .25 : own ? .8 : .35);
}

/* ---------- Flächen: echtes Profil entlang einer Linie ---------- */
const AF = []; { const N = 20, th = x => .6 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), cam = x => .07 * x * (1 - x) ** 1.4; for (let i = 0; i <= N; i++) { const x = .5 + .5 * Math.cos(i / N * Math.PI); AF.push([x, cam(x) + th(x), th(x)]); } for (let i = 1; i <= N; i++) { const x = .5 - .5 * Math.cos(i / N * Math.PI); AF.push([x, cam(x) - th(x), -th(x)]); } }
function surface(st, sym) { // st: {p: Vorderkante, c: Tiefe, n: Dickenrichtung, t: Dicke/Tiefe}
  const pos = [], uv = [], idx = [], K = AF.length;
  st.forEach((s, i) => AF.forEach(([u, a, b], j) => { const h = (sym ? b : a) * s.t * s.c; pos.push(s.p.x - u * s.c, s.p.y + h * s.n.y, s.p.z + h * s.n.z); uv.push(s.u ?? i / (st.length - 1), j / (K - 1)); }));
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const e of [0, st.length - 1]) for (let j = 1; j < K - 2; j++) idx.push(e * K, e * K + j, e * K + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Spannweitenstationen mit runder Spitze; fn(q) liefert {p, c, n, t} für die unverrundete Fläche
const QS = [0, .03, .06, .09, .12, .18, .25, .32, .4, .48, .55, .63, .7, .76, .82, .865, .9, .925, .945, .96, .972, .982, .99, .996, 1];
const rounded = (fn, r = .07, Q = QS) => Q.map(q => { const s = fn(q), e = clamp((q - 1 + r) / r, 0, 1), k = Math.max(.1, Math.sqrt(1 - e * e * .99)); return { ...s, u: q, p: s.p.clone().add(V(-s.c * (1 - k) * .42, 0, 0)), c: s.c * k, t: s.t * (1 - .35 * e) }; });
// Körper aus elliptischen Ringen [x, y, Höhe, Breite]
let MLOFT = 44;
function loft(rings, col, o = {}) {
  const pos = [], idx = [], M = MLOFT, src = rings; if (rings.length > 3) { rings = []; for (let i = 0; i < src.length - 1; i++) { const a = src[Math.max(0, i - 1)], b = src[i], c = src[i + 1], e = src[Math.min(src.length - 1, i + 2)], n = Math.abs(c[0] - b[0]) > .25 ? 6 : 2; for (let k = 0; k < n; k++) { const t = k / n; rings.push([0, 1, 2, 3, 4].map(q => { const B = b[q] ?? 2, C = c[q] ?? 2, d0 = Math.abs(b[0] - a[0]) > 1e-4 && (b[0] - a[0]) * (c[0] - b[0]) > 0 ? (B - (a[q] ?? 2)) / (b[0] - a[0]) : 0, d1 = (C - B) / (c[0] - b[0] || 1e9), d2 = Math.abs(e[0] - c[0]) > 1e-4 && (e[0] - c[0]) * (c[0] - b[0]) > 0 ? ((e[q] ?? 2) - C) / (e[0] - c[0]) : 0, h = c[0] - b[0], m = (x, y) => x * y <= 0 ? 0 : 2 * x * y / (x + y), m0 = d0 ? m(d0, d1) : d1, m1 = d2 ? m(d1, d2) : d1; if (!q) return B + (C - B) * t; const T2 = t * t, T3 = T2 * t; return (2 * T3 - 3 * T2 + 1) * B + (T3 - 2 * T2 + t) * h * m0 + (3 * T2 - 2 * T3) * C + (T3 - T2) * h * m1; })); } } rings.push(src[src.length - 1].map(x => x)); } rings.forEach(([x, y, h, w, n = 2]) => { for (let j = 0; j <= M; j++) { const a = j / M * 6.28318, e = 2 / n, c = Math.cos(a), s = Math.sin(a); pos.push(x, y + Math.sign(c) * Math.abs(c) ** e * h, Math.sign(s) * Math.abs(s) ** e * w); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g, col.isMaterial ? col : new THREE.MeshStandardMaterial({ color: col, roughness: .38, metalness: .05, side: THREE.DoubleSide, ...o }));
}
function rod(a, b, r, m, flat = 1, r2 = r) { const o = mesh(new THREE.CylinderGeometry(r2, r, a.distanceTo(b), 10), m); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); o.scale.z = flat; return o; }
function bladeGeo(pr) {
  const pos = [], idx = [], N = 12; for (let i = 0; i <= N; i++) { const q = .1 + .9 * i / N, c = pr * (.05 + .1 * Math.sin(Math.min(1, q * 1.25) * 2.2)) * (q > .9 ? Math.sqrt(Math.max(.02, 1 - ((q - .9) / .1) ** 2)) : 1), tw = lerp(1.05, .34, Math.pow(q, .6)), th = lerp(.03, .008, q) * pr; for (const [u, h] of [[-.5, 0], [-.15, 1], [.5, 0], [-.15, -.35]]) { const a = u * c, b = h * th; pos.push(a * Math.sin(tw) + b * Math.cos(tw), q * pr, a * Math.cos(tw) - b * Math.sin(tw)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); g.dispose(); return f;
}
// Neunzylinder-Sternmotor mit Kühlrippen, Stößelrohren und Gehäuse; Radius der Haube = 1
let STERN = null;
function sternmotor() {
  if (STERN) return STERN; const P = [], N = [], C3 = [], M = new THREE.Matrix4(), add = (g, farbe, a = 0) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(M.makeRotationX(a)); const c = new THREE.Color(farbe); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C3.push(c.r, c.g, c.b); }, v = (x, y) => new THREE.Vector2(x, y);
  const lauf = [v(.1, .2)]; for (let i = 0; i < 9; i++) { const y = .27 + i * .034; lauf.push(v(.085, y), v(.128, y + .008), v(.128, y + .018), v(.085, y + .026)); } const kopf = [v(.085, .575), v(.142, .585), v(.142, .605), v(.11, .612), v(.142, .625), v(.142, .645), v(.11, .652), v(.138, .665), v(.12, .71), v(0, .725)];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, L = (f, m) => add(new THREE.LatheGeometry(m, 10), f, a); L('#4d5357', lauf); L('#a9b0b3', kopf); for (const z of [-.055, .055]) { const s = new THREE.CylinderGeometry(.014, .014, .42, 6); s.translate(.15, .45, z); add(s, '#15181a', a); const k = new THREE.BoxGeometry(.07, .07, .05); k.translate(.125, .67, z); add(k, '#7d8588', a); } }
  const g = new THREE.LatheGeometry([v(.3, -.16), v(.3, .1), v(.27, .15), v(.2, .2), v(.13, .25), v(.1, .32), v(0, .33)], 28); g.rotateZ(-Math.PI / 2); add(g, '#5d6f78'); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, b = new THREE.CylinderGeometry(.013, .013, .03, 6); b.rotateZ(Math.PI / 2); b.translate(.145, .245, 0); add(b, '#c3c9cb', a); }
  STERN = new THREE.BufferGeometry(); STERN.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); STERN.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); STERN.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); return STERN;
}
function wheel(r, x, y, z) { const g = new THREE.Group(), [t, h] = teil('rad'); g.add(mesh(t, tyre()), mesh(h, steel())); g.scale.setScalar(r); if (z < 0) g.rotation.y = Math.PI; g.position.set(x, y, z); return g; }

/* ---------- Umrisse von Flügel und Leitwerk ---------- */
function fluegelMass(d, F, grund) {
  const jet = ENGINES[d.engine].type === 'jet', { R, L, small } = F, high = d.wingPos === 'hoch', delta = !!d.delta && jet, half = d.span / 2, sw = d.delta ? 0 : d.sweep * Math.PI / 180, xw = d.wx * L, cm = F.at(xw + d.chord * .35), rootD = d.chord * 1.86, root0 = delta ? rootD : d.chord * 1.14, brk = small ? (high ? .5 : .08) : .28;
  const wy = high ? cm.t + (small ? .015 : -.02 - R * .04) : d.wingPos === 'tief' ? cm.b + (d.delta ? .42 : d.chord * .085 + .02) : -R * .05, dih = high ? .028 : d.wingPos === 'tief' ? .1 : .055, tan = Math.tan(sw) * half;
  let tipK = small ? (high ? .66 : .56) : .46, fix = q => delta ? .07 + .93 * (.42 * (1 - q) ** 4 + .58 * (1 - q)) : q < brk ? 1 : lerp(1, tipK, (q - brk) / (1 - brk)), leX = q => delta ? -xw - rootD + rootD * fix(q) - q * .6 : -xw - tan * q - (1 - fix(q)) * root0 * .28, wzY = z => wy + Math.tan(dih) * Math.abs(z), neig = () => 0;
  const W = !grund && fluegelForm(d); if (W) { const v = kurve(W.v), h = kurve(W.h), y = kurve(W.y); fix = q => { q = clamp(q, 0, 1); return Math.max(.05, h(q) - v(q)) * d.chord / root0; }; leX = q => -xw - tan * q - v(clamp(q, 0, 1)) * d.chord; wzY = z => wy + half * y(clamp(Math.abs(z) / half, 0, 1)); neig = q => Math.atan((y(Math.min(1, q + .01)) - y(Math.max(0, q - .01))) / (Math.min(1, q + .01) - Math.max(0, q - .01))); tipK = fix(1); }
  return { half, sw, xw, cm, root0, tipK, wy, delta, rootD, fix, leX, wzY, neig, tan, dih, brk };
}
function heckMass(d, F, delta, grund) {
  const L = d.len, S = d.span * d.chord * .92, tE = F.at(L * .95), th = Math.sqrt(S * .2 * 4.2) / 2, tc = S * .2 / (2 * th) * 1.15, fh = Math.sqrt(S * .088 * 1.5), fc = S * .088 / fh * 1.24, te = -L * .995, sweep = F.small ? .62 : .46, yb = tE.m; void delta;
  let H = fh + (tE.t - tE.m), fC = q => fc * lerp(1.22, .56, q), fX = q => te + fC(q) + fc * (.02 - q * (sweep - .5)), sC = q => tc * lerp(1.1, .62, q), sX = q => tc * (1.1 - .36 * q);
  const W = !grund && heckForm(d); if (W) { const v = kurve(W.v), h = kurve(W.h); H *= W.H; fC = q => Math.max(.06, h(clamp(q, 0, 1)) - v(clamp(q, 0, 1))) * fc; fX = q => te - v(clamp(q, 0, 1)) * fc; if (W.sv) { const a = kurve(W.sv), b = kurve(W.sh); sC = q => Math.max(.06, b(q) - a(q)) * tc; sX = q => -a(q) * tc; } }
  return { S, tE, th, tc, fh, fc, te, sweep, yb, H, fC, fX, sC, sX };
}
// Startpunkte für die Formwerkstatt: die aktuelle Form als Kurven mit wenigen Punkten
export function rumpfStart(d) {
  const F = form({ ...d, form: null }), { R, L } = F, l = L / R, f = k => x => F.at(x * R)[k] / R, spitz = F.at(0).t - F.at(0).b < R * .12, mk = (k, max) => { return abnehmen(f(k), l, { rund: spitz, max, eng: F.small, knick: F.t0 && k !== 't' ? [F.t0 / R] : [] }); }, o = { top: mk('t', F.small ? 12 : 9), bot: mk('b', F.small ? 9 : 8), wid: mk('w', 7) };
  if (spitz) { const y = (o.top[0][1] + o.bot[0][1]) / 2; o.top[0][1] = o.bot[0][1] = Math.round(y * 1e4) / 1e4; }
  const xs = [F.fighter ? .04 : spitz ? Math.min(.16, 1.3 / l) : .04, .24, .46, .7, .97]; o.quer = xs.map(u => { const x = u * L, c = F.at(x); return [u * l, (c.m - c.b) / (c.t - c.b), c.n, c.u].map(v => Math.round(v * 1e4) / 1e4); });
  return { k: formArt(d), l, ...structuredClone(o), cw: [0, 0, 1], o };
}
export function fluegelStart(d) { const m = fluegelMass(d, form(d), true), v = q => (-m.leX(q) - m.xw - m.tan * q) / d.chord, O = { tol: .006, max: 6, knick: m.delta ? [] : [m.brk] }, o = { v: abnehmen(v, 1, O), h: abnehmen(q => v(q) + m.root0 * m.fix(q) / d.chord, 1, O), y: abnehmen(q => Math.tan(m.dih) * q, 1, { knick: [.5] }) }; return { k: fluegelArt(d), ...structuredClone(o), o }; }
export function heckStart(d) { const delta = fluegelArt(d) === 'd', m = heckMass(d, form(d), delta, true), O = { tol: .006, max: 5 }, v = q => (m.te - m.fX(q)) / m.fc, sv = q => -m.sX(q) / m.tc, o = { v: abnehmen(v, 1, O), h: abnehmen(q => v(q) + m.fC(q) / m.fc, 1, O), ...(delta ? {} : { sv: abnehmen(sv, 1, O), sh: abnehmen(q => sv(q) + m.sC(q) / m.tc, 1, O) }) }; return { k: fluegelArt(d), H: 1, ...structuredClone(o), o }; }
// Maße in Metern, mit denen die Werkstatt zeichnet
export function zeichenMass(d) { const F = form(d), w = fluegelMass(d, F), h = heckMass(d, F, w.delta); return { F, w, h }; }

/* ---------- Flugzeug ---------- */
// Bausteine für heli.js
export const H = { get AF() { return AF; }, curve, fuselage, loft, rod, mesh, wheel, surface, std };
export function buildPlane(d, liv = {}) {
  if (d.heli) return buildHeli(d, liv); if (d.nur) return buildWing(d, liv);
  liv = { color: '#1f4e79', color2: '#e2582a', ...liv }; if (d.mil) { const b = (PAINTS[d.paint] || PAINTS.grau).base; liv = { ...liv, base: b, name: '', color: b, color2: d.paint === 'silber' ? liv.color2 : b }; }
  if (d.lack && !kannLack(d)) d = { ...d, lack: null }; const LF = d.lack ? farben(liv) : null, rolle = (k, alt) => LF ? LF[k] : alt;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const E = ENGINES[d.engine], jet = E.type === 'jet', tp = E.type === 'tp' || E.type === 'el', pr = (E.prop || 0) / 2, R = d.dia / 2, F = form(d), L = d.len, mot = eigenMot(d), twin = !nasenmotor(d), paare = mot ? mot.f.length : jet ? 0 : d.engCount >> 1, radial = !E.type && E.kw > 300, small = F.small, high = d.wingPos === 'hoch';
  const parts = { frame: new THREE.Group(), skin: null, wings: new THREE.Group(), tail: new THREE.Group(), engines: new THREE.Group(), gear: new THREE.Group(), jacks: new THREE.Group(), see: new THREE.Group(), dolly: new THREE.Group() };

  // Gerippe: Spanten und Stringer in der echten Rumpfform
  const fm = d.mats.rumpf === 'holz' ? frameM() : frameS(), ringPts = x => { const c = F.at(x), o = []; for (let j = 0; j < 20; j++) { const [y, z] = F.pt(c, j / 20 * Math.PI * 2); o.push(V(-x, c.m + (y - c.m) * .95, z * .95)); } return o; };
  const nf = 15; for (let i = 1; i < nf; i++) parts.frame.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts(i / nf * L), true), 40, .02, 4, true), fm));
  for (const j of [2, 5, 8, 12, 15, 18]) { const p = []; for (let i = 1; i < 24; i++) p.push(ringPts(i / 24 * L)[j]); parts.frame.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, .016, 4), fm)); }

  F.lod = !!liv.lod; MLOFT = liv.lod ? 24 : 44; const fg = fuselage(F), total = fg.index.count, painted = paint(d, liv, false, F); let primed = null; parts.skin = mesh(fg, painted);

  // Flügel
  const WM = fluegelMass(d, F), { half, sw, xw, cm, root0, tipK, wy, delta, rootD, fix, leX, wzY, neig } = WM, kArt = d.klappen || liv.klappen || 'einfach', kP = delta ? [] : bereiche(WM, F, !small && L > 16), kX = ARTEN[kArt].xh, kl = [], kLin = { P: kP, xh: kX };
  const wingM = skin(d.mats.fluegel, liv.base || null, false, rolle(d.lack?.spitzen ?? 1, liv.color), kLin), wingP = skin(d.mats.fluegel, null, true, null, kLin), wm = [];
  const clear = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: .2, emissive: c, emissiveIntensity: r });
  for (const z of [1, -1]) {
    const stat = Q => rounded(q => { const f = Math.max(0, 1 - q / .1); return { p: V(leX(q) + f * d.chord * .1, wzY(half * q), z * half * q), c: root0 * fix(q) * (1 + f * .16), n: V(0, Math.cos(neig(q)), -z * Math.sin(neig(q))), t: (delta ? .3 + .35 * q : lerp(1, .78, q)) * (1 + f * .18) }; }, .07, Q), wst = stat(stellen(QS, kP)), w = mesh(ausschneiden(surface(wst), wst, AF, kP, kX), wingM); parts.wings.add(w); wm.push(w);
    if (kP.length) { const k = klappen(stat, QS, kP, kArt, z, mesh, wingM, !small && L > 16 ? std('spoil', { color: 0xc3c9cb, roughness: .5, metalness: .2, side: THREE.DoubleSide }) : null, !small && L > 16 && kArt !== 'einfach'); kl.push(k); for (const o of k.teile) { parts.wings.add(o); wm.push(o); } for (const o of k.stoer) parts.wings.add(o); }
    const tip = V(leX(1) - root0 * (delta ? .03 : tipK * .35), wzY(half), z * half);
    if (d.winglets) { const c = root0 * tipK * .8; parts.wings.add(mesh(surface([{ p: V(leX(.985), wzY(half) - .01, z * half * .985), c, n: V(0, 0, 1), t: .7 }, { p: V(leX(1) - c * .25, wzY(half) + c * .22, z * (half + c * .16)), c: c * .85, n: V(0, .5, .8), t: .7 }, { p: V(leX(1) - c * .75, wzY(half) + c * 1.15, z * (half + c * .3)), c: c * .42, n: V(0, 0, 1), t: .7 }], true), new THREE.MeshStandardMaterial({ color: rolle(d.lack?.spitzen ?? 1, liv.color), side: THREE.DoubleSide, roughness: .4 }))); }
    const nav = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), clear(z > 0 ? 0x25e060 : 0xff2a2a, 7)); nav.scale.set(1.8, .8, .8); nav.position.copy(tip).add(V(.05, .01, 0)); parts.wings.add(nav);
    if (high && small && !twin) { const k = half * .5, x = -xw - d.chord * .34, c = F.at(-x); for (const [dx, r] of [[0, .042], [d.chord * .36, .03]]) parts.wings.add(rod(V(x - dx * .35, c.b + .12, z * c.w * .8), V(x - dx, wzY(k) - .05, z * k), r, steel(), .45)); }
  }
  if (F.big && d.wingPos === 'tief' && !delta) { const a = -xw + R * 1.1, b = -xw - root0 - R * 1.7, l = a - b; parts.wings.add(loft([[a, cm.b + R * .3, .02, R * .2], [a - l * .12, cm.b + R * .3, R * .3, R * .72, 2.3], [a - l * .32, cm.b + R * .3, R * .42, R * 1.0, 2.6], [a - l * .62, cm.b + R * .3, R * .42, R * .98, 2.6], [a - l * .86, cm.b + R * .3, R * .3, R * .66, 2.3], [b, cm.b + R * .28, .02, R * .12]], liv.base || '#e4e6e1')); }
  // Kennzeichen der Ära: Staurohr und Antenne
  parts.wings.add(rod(V(leX(.72) - .03, wzY(half * .72), half * .72), V(leX(.72) + .24, wzY(half * .72), half * .72), .012, steel()));
  const ax = small ? F.roofEnd - .1 : L * .34, ac = F.at(ax); parts.tail.add(rod(V(-ax, ac.t - .02, 0), V(-ax - .18, ac.t + .34, 0), .012, dark()));

  // Leitwerk
  const { tE, th, tc, fc, te, yb, H, fC, fX, sC, sX } = heckMass(d, F, delta), eigenH = heckForm(d), tM = skin(d.mats.leitwerk, liv.base || null, false, liv.color2), finM = LF ? (() => { const t = new THREE.CanvasTexture(flossenBild(d.lack, liv, d.tailType === 'V' && !delta ? { H: th * 1.16, fC: q => tc * lerp(1.34, .66, q), fX: q => tc * (1.34 - .62 * q) } : { fX, fC, H }, liv.lod)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: .4, metalness: .05, side: THREE.DoubleSide }); })() : skin(d.mats.leitwerk, liv.color, false, liv.color2), tP = skin(d.mats.leitwerk, null, true), tm = [];
  const add = (st, m) => { const o = mesh(surface(st, true), m); parts.tail.add(o); tm.push(o); o.userData.m = m; return o; };
  const stab = (x, y, n = 1) => { for (const z of [1, -1]) add(rounded(q => ({ p: V(x + sX(q), y, z * th * q * n), c: sC(q), n: V(0, 1, 0), t: .72 }), .12), tM); };
  if (d.tailType === 'V' && !delta) for (const z of [1, -1]) { const a = .68, l = th * 1.16; add(rounded(q => ({ p: V(te + tc * (1.34 - .62 * q), tE.m + Math.sin(a) * l * q, z * Math.cos(a) * l * q), c: tc * lerp(1.34, .66, q), n: V(0, Math.cos(a), -z * Math.sin(a)), t: .72 }), .1), finM); }
  else {
    add(rounded(q => { return { p: V(fX(q), yb + H * q, 0), c: fC(q), n: V(0, 0, 1), t: .7 }; }, d.tailType === 'T' ? .04 : .11), finM); if (delta) void 0;
    const fl = L * (small ? .15 : .13), fx = te + fc * 1.2, fy = F.at(-fx).t; // Rückenflosse
    const g = new THREE.BufferGeometry(), y2 = yb + H * .42, p = [fx + fl, F.at(-fx - fl).t - .02, 0, fx - .1, fy - .05, .045, fx - .1, fy - .05, -.045, fX(.42) - .04, y2, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([0, 1, 3, 0, 3, 2]); const fg2 = g.toNonIndexed(); fg2.computeVertexNormals(); const fm2 = new THREE.MeshStandardMaterial({ color: rolle(d.lack?.flosse.c, liv.color), roughness: .42, side: THREE.DoubleSide }), fo = mesh(fg2, fm2); fo.userData.m = fm2; if (!eigenH) { parts.tail.add(fo); tm.push(fo); } else fo.geometry.dispose(); g.dispose();
    if (delta) { /* ohne Höhenleitwerk */ } else if (d.tailType === 'T') { const c = fC(.985); stab(fX(.985) - tc * .62, yb + H); parts.tail.add(loft([[fX(.985) + c * .35, yb + H, .01, .01], [fX(.985) + c * .1, yb + H, .07, .06], [fX(.985) - c * .7, yb + H, .08, .07], [fX(.985) - c - .1, yb + H, .01, .01]], rolle(d.lack?.flosse.c, liv.color))); } else stab(te + (small ? .1 : .32), F.at(L * .93).m + (small ? .02 : R * .12));
  }
  const bc = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 8), clear(0xffffff, 3)); bc.position.set(-L - .01, F.at(L).m, 0); parts.tail.add(bc);

  let schild = null; if (F.nf) { const w = schild = scheiben(F, d, new THREE.MeshStandardMaterial({ color: 0x18242d, roughness: .07, metalness: .35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), new THREE.MeshStandardMaterial({ color: d.shield === 'maske' ? 0x0f1214 : 0x6d777d, roughness: .5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), mesh); parts.tail.add(w); }

  // Haupttür als eigenes Teil, das sich öffnen lässt
  let door = null;
  const openDoor = on => {
    if (door) { body.remove(door); door.traverse(o => { o.geometry?.dispose(); if (o.material?.userData.own) { o.material.dispose(); } }); door = null; if (d.door === 5) fg.setDrawRange(0, total); } if (canopy) { canopy.userData.glas.visible = !on; return; } if (!on) return;
    let [x0, x1, y0, y1] = F.door, sgn = -1; const patch = (a, b, off) => { const p = [], uv = [], ix = [], N = 14; for (let i = 0; i <= 6; i++) for (let j = 0; j <= N; j++) { const x = lerp(a, b, i / 6), y = lerp(y0, y1, j / N), c = F.at(x), v = F.v(x, y), [yy, zz] = F.pt(c, v * Math.PI * 2); p.push(-x, yy, sgn * (zz + off)); uv.push(x / L, sgn < 0 ? 1 - v : v); } for (let i = 0; i < 6; i++) for (let j = 0; j < N; j++) { const k = i * (N + 1) + j; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    const own = o => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.own = 1; return m; }, out = painted.clone(); out.side = THREE.DoubleSide; out.userData = { own: 1 };
    door = new THREE.Group(); door.add(mesh(patch(x0 + .02, x1 - .02, .012), own({ color: 0x191512, roughness: 1, emissive: 0x3a2712, emissiveIntensity: .5 })));
    const dk = own({ color: 0x191512, roughness: 1, emissive: 0x3a2712, emissiveIntensity: .5 }), leaf = (a, b, hx, ang) => { const g = new THREE.Group(), m = mesh(patch(a, b, .02), out), zh = -(F.at(hx).w + .02); m.position.set(hx, 0, -zh); g.add(m); g.position.set(-hx, 0, zh); g.rotation.y = ang; door.add(g); };
    if (!small && d.pdoor === 'treppe') {
      const c = F.at((x0 + x1) / 2), zh = -F.pt(c, F.v((x0 + x1) / 2, y0) * Math.PI * 2)[1] - .03, g = new THREE.Group(), len = Math.min(Math.hypot(y0 - gyOf() - .12, .75), 2.4), xm = -(x0 + x1) / 2, w = x1 - x0, st = own({ color: 0xc9cfd2, roughness: .5, metalness: .4 }), drop = y0 - gyOf() - .1, run = F.big ? drop * 1.2 : Math.sqrt(Math.max(.15, len * len - drop * drop)), n = Math.max(3, Math.round(drop / .24));
      for (const k of [-1, 1]) g.add(rod(V(xm + k * w * .47, y0, zh), V(xm + k * w * .47, y0 - drop, zh - run), .035, st), rod(V(xm + k * w * .47, y0 + .75, zh - .02), V(xm + k * w * .47, y0 - drop + .75, zh - run), .016, st), rod(V(xm + k * w * .47, y0 - drop, zh - run), V(xm + k * w * .47, y0 - drop + .75, zh - run), .016, st));
      for (let i = 0; i < n; i++) { const q = (i + .5) / n, b = mesh(new THREE.BoxGeometry(w * .92, .035, .24), st); b.position.set(xm, y0 - drop * q, zh - run * q); g.add(b); } door.add(g);
    } else if (!small && d.pdoor === 'doppel') { const m = (x0 + x1) / 2; leaf(x0, m, x0, -2.1); leaf(m, x1, x1, 2.1); } else if (!small && d.pdoor === 'plug') { const o = mesh(patch(x0, x1, .2), out); o.position.x = x1 - x0 + .1; door.add(o); } else leaf(x0, x1, x0, small ? -1.05 : -2);
    sgn = 1; for (const [hx, w, a, b] of on === 'evak' ? [] : F.holds) { y0 = a; y1 = b; door.add(mesh(patch(hx + .02, hx + w - .02, .012), dk)); const c = F.at(hx + w / 2), zh = F.pt(c, F.v(hx + w / 2, b) * Math.PI * 2)[1] + .03, g = new THREE.Group(), m = mesh(patch(hx, hx + w, .02), out); m.position.set(0, -b, -zh); g.add(m); g.position.set(0, b, zh); g.rotation.x = -2.15; door.add(g); }
    if (F.ramp) { // Heckrampe: dunkle Öffnung und schräge Platte bis zum Boden
      const [a, b] = F.ramp, p = [], ix = [], N = 10; for (let i = 0; i <= 8; i++) { const x = lerp(a, b, i / 8), c = F.at(x); for (let j = 0; j <= N; j++) { const [y, z] = F.pt(c, Math.PI + (j / N - .5) * 1.7); p.push(-x, y - .015, z * 1.01); } } for (let i = 0; i < 8; i++) for (let j = 0; j < N; j++) { const k = i * (N + 1) + j; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); door.add(mesh(g, dk));
      const c = F.at(a), drop = c.b - gyOf() - .05, len = Math.max(drop * 1.9, b - a), r = mesh(new THREE.BoxGeometry(len, .09, R * 1.25), own({ color: 0x8d979c, roughness: .6, metalness: .4 })), an = Math.asin(drop / len); r.rotation.z = an; r.position.set(-a - Math.cos(an) * len / 2, c.b - drop / 2, 0); door.add(r); for (let i = 1; i < 9; i++) { const s = mesh(new THREE.BoxGeometry(.05, .03, R * 1.2), dark()); s.position.set(-a - Math.cos(an) * len * i / 9, c.b - drop * i / 9 + .06, 0); s.rotation.z = an; door.add(s); } }
    if (d.door === 5 && F.cut && on !== 'evak') { // Bugtor: Nase klappt nach oben
      const { SN, SM } = F, P = fg.attributes.position, ix = fg.index.array, ic = Math.max(1, F.xs.findIndex(x => x >= F.cut)), xc = -P.getX(ic * (SM + 1)), ng = fg.clone(), cap = SN * SM * 6; ng.setIndex([...ix.slice(0, ic * SM * 6), ...ix.slice(cap, cap + SM * 3)]); fg.setDrawRange(ic * SM * 6, cap - ic * SM * 6); const yh = F.at(xc).t, n = new THREE.Group(), nm = mesh(ng, out); nm.position.set(xc, -yh, 0); n.add(nm); n.position.set(-xc, yh, 0); n.rotation.z = 1.38; door.add(n);
      const c = F.at(xc), v = [-xc + .02, c.m, 0], id = []; for (let j = 0; j <= 40; j++) { const [y, z] = F.pt(c, j / 40 * Math.PI * 2); v.push(-xc + .02, c.m + (y - c.m) * .985, z * .985); if (j) id.push(0, j, j + 1); } const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hg.setIndex(id); hg.computeVertexNormals(); door.add(mesh(hg, dk));
      const wd = c.w * 1.5, st = own({ color: 0xb9c2c6, roughness: .5, metalness: .5 }), ye = own({ color: 0xe2b23a, roughness: .7 }), bx = (w, h, q, x, y, m) => { const o = mesh(new THREE.BoxGeometry(w, h, q), m); o.position.set(x, y, 0); door.add(o); }; bx(8, .22, wd, -xc + 4.3, F.floor - .12, ye); bx(.5, F.floor - gyOf(), .5, -xc + 2, (F.floor + gyOf()) / 2, ye); bx(.5, F.floor - gyOf(), .5, -xc + 7, (F.floor + gyOf()) / 2, ye); bx(3.1, 2.3, Math.min(2.4, wd), -xc + 1.2, F.floor + 1.2, st); bx(3.1, 2.3, Math.min(2.4, wd), -xc + 5.4, F.floor + 1.2, st);
    }
    body.add(door);
  };
  // Innenraum: Rumpf oben aufgeschnitten, Sitze nach Kabinenplan
  let cabin = null; const showCabin = on => {
    if (cabin) { body.remove(cabin); cabin.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); cabin = null; } if (sporn) root.userData.neig(!on); for (const m of [painted]) { m.clippingPlanes = on ? [new THREE.Plane(V(0, -1, 0), root.position.y + F.floor + (small ? .55 : .75))] : null; m.side = on ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true; } if (canopy) canopy.visible = !on; if (schild) schild.visible = !on; parts.wings.visible = !(on && high); if (high && twin) parts.engines.visible = !on; if (!on) return;
    cabin = new THREE.Group(); const lay = cabinLayout(d), sc = Math.min(1.25, (F.cabEnd - F.cs) / lay.len), M = (c, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), y = F.floor, wAt = x => { const c = F.at(x); return F.pt(c, F.v(x, y + .5) * Math.PI * 2)[1]; }, seats = { f: [], b: [], y: [] }, ab = abreast(d.dia), aisles = ab >= 7 ? 2 : ab > 1 ? 1 : 0;
    const hoch = F.big && F.yb - .95 > y + .1, fl = []; for (let i = 0; i < 24; i++) { const a = lerp(small || hoch ? F.cs - .2 : F.cs - 1.5, F.cabEnd + .2, i / 23), c = F.at(Math.max(.05, a)), h = Math.max(y, c.b + .04), w = Math.max(.01, F.pt(c, F.v(a, h) * Math.PI * 2)[1] - .03); fl.push(-a, h, w, -a, h, -w); } const fi = []; for (let i = 0; i < 23; i++) { const k = i * 2; fi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } const fgm = new THREE.BufferGeometry(); fgm.setAttribute('position', new THREE.Float32BufferAttribute(fl, 3)); fgm.setIndex(fi); fgm.computeVertexNormals(); const fm = M(0x6f7f88); fm.side = THREE.DoubleSide; cabin.add(mesh(fgm, fm));
    for (const it of lay.items) { const x = F.cs + (it.x + it.l / 2) * sc, w = wAt(x) - .12; if ('fby'.includes(it.k)) { const n = it.n, aw = ab > 2 ? .5 : .16, sw = Math.min(it.k === 'f' ? .8 : it.k === 'b' ? .62 : .5, (2 * w - aisles * aw) / n), grp = aisles === 2 ? [Math.ceil((n - Math.round(n * .4)) / 2), 0, 0] : aisles ? [Math.ceil(n / 2), 0] : [n]; if (aisles === 2) { grp[2] = grp[0]; grp[1] = n - 2 * grp[0]; } else if (aisles) grp[1] = n - grp[0]; const tot = n * sw + aisles * aw, gap = aisles ? Math.max(aw, (2 * w - n * sw) / aisles) : 0; void tot; let zz = aisles ? -w + sw / 2 : -(n - 1) * sw / 2; for (const q of grp) { for (let i = 0; i < q; i++) { seats[it.k].push([x, zz, sw]); zz += sw; } zz += gap; } }
      else if (it.k !== 'door') { const wide = aisles === 2, m = it.k === 'gal' ? 0xc2cacd : 0xf2f1ea; for (const k of wide ? [-1, 0, 1] : [-1, 1]) { const q = wide ? w * .5 : w - .32, o = mesh(new THREE.BoxGeometry(it.l * sc - .06, 1.15, q), M(m, it.k === 'gal' ? .35 : .8)); o.position.set(-x, y + .58, k * (w - q / 2)); cabin.add(o); } } }
    for (const k in seats) { const L1 = seats[k]; if (!L1.length) continue; const tief = k === 'f' ? .92 : k === 'b' ? .76 : .66, o = new THREE.Object3D(); teil('sitz').forEach((g, t) => { const m = new THREE.InstancedMesh(g, t === 2 ? new THREE.MeshStandardMaterial({ color: 0x7c878d, roughness: .5, metalness: .3 }) : M(t ? 0xf1efe6 : CLASSES[k].color), L1.length); L1.forEach(([x, z, w], i) => { o.scale.set(tief, 1.14, w * .97); o.position.set(-x - .04, y, z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = !t; m.receiveShadow = true; cabin.add(m); }); }
    { const vorn = small ? F.cs + .1 : F.cs, xp = small ? vorn + .22 : F.hump ? F.ws1 + 1 : vorn - .62, yc = F.big ? F.yb - .95 : y, c = F.at(Math.max(.1, xp - .75)), br = 2 * Math.abs(F.pt(c, F.v(Math.max(.1, xp - .75), yc + .7) * Math.PI * 2)[1]) - .12; const cp = cockpit({ breit: small ? Math.min(br, 1.15) : F.hump ? 2.3 : br, modern: E.type === 'el' || jet && E.sfc < 36 || !!d.h2, sitze: !small, zwei: !small || abreast(d.dia) > 1 && !F.fighter, boden: hoch && yc - y }); cp.position.set(-xp, yc + .03, 0); cabin.add(cp); }
    if (!d.seats) { const n = Math.floor((F.cabEnd - F.cs) / 3.3), ms = [M(0xb9c2c6, .5), M(0xc9a24a), M(0x8fa3ad, .6)], rw = R > 2.4 ? [-1, 1] : [0]; for (let i = 0; i < n; i++) for (const k of rw) { const x = F.cs + 1.7 + i * 3.3, w = Math.min(2.44, wAt(x) * (rw.length > 1 ? .92 : 1.6)), o = mesh(new THREE.BoxGeometry(3.05, Math.min(1.5, R), w), ms[(i + k + 1) % 3]); o.position.set(-x, y + Math.min(1.5, R) / 2 + .03, k * (w / 2 + .05)); cabin.add(o); } }
    body.add(cabin);
  };
  const gyOf = () => gy;

  // Triebwerke
  const props = [], spinM = new THREE.MeshStandardMaterial({ color: liv.base ? '#2b3034' : liv.color2, roughness: .3, metalness: .15 }), cowlC = rolle(d.lack?.trieb ?? 1, liv.color);
  const prop = (x, y, z) => {
    const g = new THREE.Group(), sr = radial ? .17 : .15, sp = mesh(new THREE.LatheGeometry([[.15, -.04], [.15, 0], [.13, .12], [.09, .22], [.045, .28], [0, .3]].map(([a, b]) => new THREE.Vector2(a / .15 * sr, b * (radial ? 1 : 1.1))), 24), spinM); sp.rotation.z = -Math.PI / 2; const bl = new THREE.Group(), n = tp ? 4 : radial ? 3 : 2, bg = bladeGeo(pr);
    for (let i = 0; i < n; i++) { const h = new THREE.Group(), b = mesh(bg, blade()), t = mesh(new THREE.BoxGeometry(.016, pr * .07, pr * .075), std('tip', { color: 0xf0c02c })); t.position.y = pr * .93; t.rotation.y = -.36 + Math.PI / 2 - 1.22; h.add(b, t); h.rotation.x = i / n * Math.PI * 2; bl.add(h); }
    const dk = new THREE.Mesh(new THREE.CircleGeometry(pr, 40), disk); dk.rotation.y = Math.PI / 2; dk.visible = false; g.add(sp, bl, dk); g.position.set(x, y, z); parts.engines.add(g); props.push({ bl, dk });
  };
  const ringCowl = (x, y, z, r, len) => { // Sternmotor mit NACA-Haube
    const g = new THREE.Group(); g.add(loft([[x - .1, 0, r * .68, r * .68], [x - .02, 0, r * .72, r * .72], [x, 0, r * .8, r * .8], [x - .05, 0, r * .91, r * .91], [x - .17, 0, r * .99, r * .99], [x - len * .55, 0, r, r], [x - len, 0, r * .93, r * .93]], cowlC)); const dk = mesh(new THREE.CircleGeometry(r * .72, 24), dark()); dk.rotation.y = Math.PI / 2; dk.position.x = x - .2; g.add(dk);
    const st = mesh(sternmotor(), std('stern', { vertexColors: true, roughness: .42, metalness: .55 })); st.scale.setScalar(r); st.position.x = x - .16; g.add(st); g.position.set(0, y, z); parts.engines.add(g);
  };
  let propY = 0;
  // Strahltriebwerk als Gondel: Einlauf, Fan, Düse
  const pod = (x, y, z, side) => {
    const r = E.dia * .58, len = E.dia * (E.sfc < 75 ? 2.9 : 3.8), g = new THREE.Group(); g.add(loft([[-.34, 0, r * .8, r * .8], [-.06, 0, r * .8, r * .8], [0, 0, r * .88, r * .88], [-.07, 0, r * .97, r * .97], [-len * .25, 0, r * 1.04, r * 1.04], [-len * .6, 0, r, r], [-len * .92, 0, r * .74, r * .74], [-len * .9, 0, r * .62, r * .62]], cowlC));
    const lip = mesh(new THREE.TorusGeometry(r * .88, r * .07, 14, 56), steel()); lip.rotation.y = Math.PI / 2; lip.position.x = -.02; const fan = new THREE.Group(), fb = new THREE.PlaneGeometry(r * .17, r * .76); for (let i = 0; i < 18; i++) { const h = new THREE.Group(), b = new THREE.Mesh(fb, blade()); b.position.y = r * .42; b.rotation.y = Math.PI / 2 - .6; h.add(b); h.rotation.x = i / 18 * Math.PI * 2; fan.add(h); } fan.position.x = -.3;
    const sp = mesh(new THREE.ConeGeometry(r * .2, r * .5, 16), spinM); sp.rotation.z = -Math.PI / 2; sp.position.x = -.3 + r * .24; const bk = mesh(new THREE.CircleGeometry(r * .8, 24), dark()); bk.rotation.y = Math.PI / 2; bk.position.x = -.36; const noz = mesh(new THREE.ConeGeometry(r * .4, r * 1.1, 18), exhaust()); noz.rotation.z = Math.PI / 2; noz.position.x = -len * .95; const nb = mesh(new THREE.CircleGeometry(r * .66, 24), dark()); nb.rotation.y = -Math.PI / 2; nb.position.x = -len * .86;
    g.add(lip, fan, sp, bk, noz, nb); g.position.set(x, y, z); parts.engines.add(g); props.push({ bl: fan, dk: { visible: false }, jet: 1 }); return { r, len };
  };
  let canopy = null;
  if (F.fighter) {
    propY = 2; const dk = (r, x, y = 0, z = 0, f = 1) => { const o = mesh(new THREE.CircleGeometry(r, 28), dark()); o.rotation.y = f * Math.PI / 2; o.position.set(x, y, z); parts.engines.add(o); return o; }, tube = (r, x, m, t) => { const o = mesh(new THREE.TorusGeometry(r, t, 10, 34), m); o.rotation.y = Math.PI / 2; o.position.x = x; parts.engines.add(o); };
    if (F.nase) { dk(F.i0 * .93, .012); tube(F.i0, .0, steel(), .045); const co = mesh(new THREE.ConeGeometry(F.i0 * .5, F.i0 * 1.5, 20), new THREE.MeshStandardMaterial({ color: liv.base || liv.color, roughness: .5 })); co.rotation.z = -Math.PI / 2; co.position.x = F.i0 * .55; if (d.ab) parts.engines.add(co); else parts.engines.add(loft([[.03, 0, F.i0 * .9, .025], [-.02, 0, F.i0 * .9, .03]], liv.base || liv.color)); }
    else for (const z of [1, -1]) { const x = F.roof + .35, c = F.at(x), w = R * .34, h = R * .58, y = -R * .06, o = loft([[-x + .02, 0, h * .86, w * .8, 3], [-x + .04, 0, h, w, 3], [-x - .5, 0, h * 1.04, w * 1.04, 2.8], [-x - L * .18, 0, h * .9, w * .8, 2.4], [-x - L * .34, 0, h * .4, w * .2]], liv.base || liv.color); o.position.set(0, y, z * (c.w + w * .42)); parts.engines.add(o); const m = dk(1, -x + .05, y, z * (c.w + w * .42)); m.scale.set(w * .84, h * .84, 1); }
    const nz = mesh(new THREE.CylinderGeometry(F.noz * .8, F.noz, d.ab ? .75 : .42, 30, 1, true), exhaust()); nz.material.side = THREE.DoubleSide; nz.rotation.z = Math.PI / 2; nz.position.x = -L - (d.ab ? .3 : .15); parts.engines.add(nz); dk(F.noz * .85, -L - .03, 0, 0, -1);
    parts.engines.add(rod(V(-.02, F.nase ? F.i0 * .9 : 0, 0), V(.75, F.nase ? F.i0 * .9 : 0, 0), .02, steel(), 1, .008));
    // Haube aus Glas mit Rahmen
    canopy = new THREE.Group(); const a = F.roof - .15, b = F.roofEnd + .55, gl = new THREE.MeshStandardMaterial({ color: 0x9cc4d4, roughness: .06, metalness: .1, transparent: true, opacity: .42, side: THREE.DoubleSide }), hx = x => { const q = (x - a) / (b - a); return Math.sin(Math.PI * clamp(q, 0, 1) ** .62) ** .75; }, p = [], ix = [], M = 30, N = 18, cw = R * .6, ch = R * .78; for (let i = 0; i <= M; i++) { const x = lerp(a, b, i / M), y0 = F.at(x).t - R * .28, k = hx(x); for (let j = 0; j <= N; j++) { const t = Math.PI * j / N; p.push(-x, y0 + Math.sin(t) * (R * .25 + ch * k * .8), Math.cos(t) * cw * (.45 + .55 * k)); } } for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const k = i * (N + 1) + j; ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setIndex(ix); cg.computeVertexNormals(); const cm2 = new THREE.Mesh(cg, gl); canopy.add(cm2);
    const fr = new THREE.MeshStandardMaterial({ color: liv.base || liv.color, roughness: .5 }), arc = x => { const q = Math.round((x - a) / (b - a) * M), s = []; for (let j = 0; j <= N; j++) { const k = (q * (N + 1) + j) * 3; s.push(V(p[k], p[k + 1], p[k + 2]).multiplyScalar(1)); } canopy.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), 30, .022, 6), fr)); }; arc(F.roof + .5); for (let i = 1; i <= F.rows; i++) arc(Math.min(b - .3, F.roof + .5 + i * 1.15));
    for (let i = 0; i < F.rows; i++) { const x = -(F.roof + .95 + i * 1.15), y = F.at(-x).t - R * .1, st = mesh(new THREE.BoxGeometry(.14, .62, .36), dark()), hd = mesh(new THREE.SphereGeometry(.13, 16, 12), std('helm', { color: 0xf1efe6, roughness: .35 })), bo = mesh(new THREE.CapsuleGeometry(.16, .24, 4, 10), std('kombi', { color: 0x55604a, roughness: .9 })); st.position.set(x - .2, y + .06, 0); st.rotation.z = .2; hd.position.set(x, y + .27, 0); bo.position.set(x - .02, y - .05, 0); canopy.add(st, hd, bo); }
    parts.engines.add(canopy); canopy.userData.glas = cm2;
  } else if (jet) {
    const n = d.engCount, pos = mot ? 'e' : d.engPos === 'fluegel' ? 'w' : 'h', r = E.dia * .58, len = E.dia * (E.sfc < 75 ? 2.9 : 3.8), pyl = (a, c, h, w) => { const o = loft([[a[0] * .62, -a[1] * .2, .01, .01], [a[0] * .4, 0, a[1] * .42, a[2] * .42, 2.6], [0, 0, a[1] * .5, a[2] * .5, 2.8], [-a[0] * .4, a[1] * .05, a[1] * .46, a[2] * .36, 2.6], [-a[0] * .75, a[1] * .2, .02, .01]], fairP); o.position.set(...c); parts.engines.add(o); void h; void w; }, fairP = liv.base || '#f3f2ec'; propY = 2;
    if (mot) { // eigene Anordnung
      for (const q of mot.f) for (const z of [1, -1]) { const ze = half * q, ch = root0 * fix(q), le = leX(q), y = mot.o ? wzY(ze) + r + ch * .13 : wzY(ze) - r - ch * .09; pod(le + len * (mot.o ? .12 : .52), y, z * ze); pyl([len * .62, r * .5 + ch * .1, .12], [le - len * (mot.o ? .4 : .05), y + (mot.o ? -1 : 1) * r * 1.02, z * ze]); if (!mot.o) propY = Math.min(propY, y - r - .28); }
      const xf = -L * .665, yh = R * .3, w = F.at(-xf + len * .5).w, ze = w + r + Math.max(.16, r * .35); for (let i = 0; i < mot.h; i++) for (const z of [1, -1]) { pod(xf, yh, z * (ze + r * 2.25 * i)); if (!i) pyl([len * .5, .13, ze - w * .5], [xf - len * .48, yh, z * (ze + w * .5) / 2]); }
      if (mot.s === 1) { const x = -L * .76, c = F.at(-x + len * .3); pod(x, c.t + r * .95, 0); pyl([len * .8, r * .7, r * .7], [x - len * .5, c.t + r * .15, 0]); } else if (mot.s) { const y = Math.max(yb + H * .3, F.at(-te - fc * .8).t + r * 1.15); pod(fX(.3) - fC(.3) * .32 + len * .42, y, 0); const k = F.at(L * .9); pyl([len * .7, y - k.m, r * .5], [fX(.3) - fC(.3) * .4, (y + k.t) / 2 - r * .3, 0]); }
    } else if (pos === 'w') for (const z of [1, -1]) for (const k of n === 4 ? delta ? [.31, .31 + (r * 2.25) / half] : [.34, .62] : [.34]) { const ze = delta ? half * k : Math.max(half * k, R + r + .5), q = ze / half, ch = root0 * fix(q), le = leX(q), y = wzY(ze) - r - ch * .09; pod(delta ? -xw - rootD + len * .78 : le + len * .52, delta ? wzY(ze) - r * 1.05 : y, z * ze); if (delta) { propY = Math.min(propY, wzY(ze) - r * 2.1 - .25); continue; } pyl([len * .62, r * .5 + ch * .1, .12], [le - len * .05, y + r * 1.02, z * ze]); propY = Math.min(propY, y - r - .28); }
    else if (pos === 'h') { const xf = -L * .665, y = R * .3; for (const z of [1, -1]) { const w = F.at(-xf + len * .5).w, ze = w + r + Math.max(.16, r * .35); pod(xf, y, z * ze); pyl([len * .5, .13, ze - w * .5], [xf - len * .48, y, z * (ze + w * .5) / 2]); if (n === 4) { pod(xf, y, z * (ze + r * 2.25)); } } }
    if (!mot && n === 3) { const xf = -L * .76, c = F.at(-xf + len * .3); pod(xf, c.t + r * .95, 0); pyl([len * .8, r * .7, r * .7], [xf - len * .5, c.t + r * .15, 0]); }
  } else { for (let pair = 0; pair < paare; pair++) {
    const ez = mot ? half * mot.f[pair] : Math.max(R + pr + .3, half * .3) + pair * (pr * 2 + .7), q = ez / half, le = leX(q), ch = root0 * fix(q), ey = wzY(ez) + (high ? -ch * .02 : ch * .05), r = radial ? .56 : tp ? .3 + E.kw * .00016 : .36, ex = le + (radial ? 1.15 : tp ? r * 3.1 : 1.05), tail = le - ch * (high ? .95 : 1.12); propY = pair ? Math.min(propY, ey) : ey;
    for (const z of [1, -1]) {
      if (radial) { ringCowl(ex, ey, z * ez, r, .78); const n = loft([[ex - .5, 0, r * .84, r * .84], [ex - .95, 0, r * .86, r * .84], [le - ch * .3, -r * .12, r * .8, r * .74], [le - ch * .7, -r * .1, r * .5, r * .5], [tail, 0, .03, .03]], cowlC); n.position.set(0, ey, z * ez); parts.engines.add(n); }
      else { const n = loft([[ex, 0, .02, .02], [ex, 0, r * .62, r * .68], [ex - .05, 0, r * .74, r * .8], [ex - .35, 0, r * .9, r * .95, 2.6], [le - ch * .15, 0, r * .88, r * .9, 2.6], [le - ch * .65, 0, r * .45, r * .5], [tail, 0, .03, .03]], cowlC); n.position.set(0, ey, z * ez); parts.engines.add(n); for (const k of [-1, 1]) { const i = mesh(new THREE.SphereGeometry(r * .24, 12, 8), dark()); i.scale.set(.35, .6, 1); i.position.set(ex, ey + .03, z * ez + k * r * .4); parts.engines.add(i); } }
      prop(ex + .06, ey, z * ez); for (const k of [-1, 1]) parts.engines.add(rod(V(le + .18, ey - r * .6, z * ez + k * r * .55), V(le - .42, ey - r * .8, z * ez + k * r * .6), .05, exhaust()));
    }
  } if (!twin) {
    const c = F.at(.05), pw = propY; propY = (c.t + c.b) / 2 + (radial ? 0 : R * .05);
    if (radial) { ringCowl(.42, propY, 0, small ? Math.max(.56, R * .9) : Math.min(.78, Math.max(.6, R * .76)), .85); prop(.5, propY, 0); }
    else { prop(.1, propY, 0); const hub = loft([[.1, 0, .16, .16], [-.02, 0, .17, .17]], cowlC); hub.position.y = propY; parts.engines.add(hub);
      for (const z of [1, -1]) { const i = mesh(new THREE.SphereGeometry(1, 16, 10), dark()); i.scale.set(.035, (c.t - c.b) * .15, c.w * .26); i.position.set(.012, propY + .015, z * c.w * .58); parts.engines.add(i); }
      const ch = loft([[.0, 0, .05, R * .2], [-.03, 0, .075, R * .25], [-.4, -.01, .06, R * .24], [-.75, .03, .01, .05]], cowlC); ch.position.y = c.b + .0; parts.engines.add(ch); const o = mesh(new THREE.SphereGeometry(1, 12, 8), dark()); o.scale.set(.03, .04, R * .17); o.position.set(.008, c.b, 0); parts.engines.add(o);
      const b = F.at(F.fw * .9); parts.engines.add(rod(V(-F.fw * .8, b.b + .06, R * .36), V(-F.fw * .98, b.b - .16, R * .38), .035, exhaust())); }
    if (paare) propY = Math.min(propY, pw); } }

  // Fahrwerk
  const ws = d.wasser && !jet, wr = small ? .2 : F.big ? Math.min(.62, .3 + d.dia * .05) : .2 + d.dia * .12, gy0 = Math.min(-R - .3 - wr, propY - pr - .22, wy - .42 - wr), FW = fahrwerk(d), sporn = FW?.t === 'sporn', gx = FW ? -radLage(d, xw, Math.tan(sw)) : -(xw + root0 * .56 + Math.tan(sw) * d.span * .1), spats = small && !d.retract && d.comfort > 0, fairC = liv.base || (small ? '#f3f2ec' : liv.color);
  const WT = ws ? wasserteile(d, F, { R, gx, wr, propY, pr, liv, H: { std, rod, wheel }, high, leX, wzY, ch: q => root0 * fix(q) }) : null, gy = WT ? WT.gy : gy0; if (WT) { parts.gear = WT.G.gear; parts.see = WT.G.see; parts.dolly = WT.G.dolly; }
  const ez = mot && paare ? half * mot.f[0] : Math.max(R + pr + .3, half * .3), gz = WT ? WT.gz : (FW?.z || 0) + (paare && !high && !jet ? ez : jet ? Math.max(R + .6, half * (F.big ? .17 : .19)) : Math.max(R + .5, d.span * .095));
  const spat = (x, y, z, r) => { const o = loft([[r * 1.75, .02, .01, .01], [r * 1.45, 0, r * .5, r * .34], [r * .7, 0, r * .84, r * .5], [0, .02, r * .9, r * .52], [-r * 1.1, .06, r * .55, r * .36], [-r * 2.5, .14, .015, .015]], fairC); o.position.set(x, y + r * .22, z); const s = loft([[r * 1.4, 0, .02, r * .1], [0, 0, .03, r * .55], [-r * 1.6, .05, .02, r * .1]], liv.color); s.position.set(x, y + r * .25, z); parts.gear.add(o, s); };
  if (!WT) for (const z of [1, -1]) {
    const hub = V(gx, gy + wr, z * gz); parts.gear.add(wheel(wr, hub.x, hub.y, hub.z)); if (!small) parts.gear.add(wheel(wr, hub.x, hub.y, hub.z + z * wr * (F.big ? 1.1 : .78))); if (F.big && L > 36) { const bog = (x, zz) => { for (const k of [-1.15, 1.15]) for (const m of [-.55, .55]) parts.gear.add(wheel(wr, x + k * wr, gy + wr, zz + m * wr)); }; for (const k of [-2.3, 2.3]) for (const m of [0, 1.1]) parts.gear.add(wheel(wr, gx + k * wr, gy + wr, hub.z + z * m * wr)); parts.gear.add(rod(V(gx - 2.3 * wr, gy + wr, hub.z + z * wr * .55), V(gx + 2.3 * wr, gy + wr, hub.z + z * wr * .55), .09, dark())); if (L > 55) { bog(gx - 3.1, z * R * .6); parts.gear.add(rod(V(gx - 3.1, F.at(-gx + 3.1).b + .3, z * R * .55), V(gx - 3.1, gy + wr, z * R * .6), .14, dark())); } }
    if (high) { const c = F.at(-gx), a = V(gx, c.b + .14, z * c.w * .72); parts.gear.add(rod(a, hub.clone().add(V(0, .02, -z * wr * .3)), small ? .035 : .07, small ? steel() : dark(), 1.9)); if (!small) parts.gear.add(rod(V(gx + .1, c.b + c.m * .2 + R * .5, z * c.w * .98), hub.clone().add(V(0, .05, -z * .05)), .05, steel())); }
    else { const t = V(gx + .04, wzY(gz) - .02, z * gz * (twin ? 1 : .97)), i = z * (small ? -wr * .42 : wr * .39); parts.gear.add(rod(t, V(gx, lerp(t.y, hub.y, .55), z * gz), small ? .05 : .085, dark()), rod(V(gx, lerp(t.y, hub.y, .5), z * gz), V(gx, hub.y, z * gz), small ? .034 : .055, steel()), rod(V(gx, hub.y, z * gz), V(gx, hub.y, z * gz + i), .03, steel())); if (!small) parts.gear.add(rod(V(gx - .7, wzY(gz) - .1, z * gz), V(gx, lerp(t.y, hub.y, .6), z * gz), .035, steel())); }
    if (spats) spat(gx, gy + wr, z * gz, wr);
  }
  const nx = WT ? WT.nx : sporn ? -L * .93 : -(small ? (twin ? L * .1 : F.fw * .62) : F.nose * (F.big ? .98 : .78)), nw = wr * .82, nc = F.at(-nx), ny = gy + nw; if (WT || sporn) ; else if (F.big) parts.gear.add(wheel(nw, nx, ny, nw * .55), wheel(nw, nx, ny, -nw * .55)); else parts.gear.add(wheel(nw, nx, ny, 0)); if (!WT && !sporn) parts.gear.add(rod(V(nx + .05, nc.b + .08, 0), V(nx + .01, ny + nw * 1.12, 0), small ? .045 : .07, dark()), rod(V(nx + .01, ny + nw * 1.5, 0), V(nx + .01, ny + nw * 1.1, 0), .032, steel()));
  if (!WT && !sporn) for (const z of [1, -1]) parts.gear.add(rod(V(nx + .01, ny + nw * 1.14, 0), V(nx, ny + nw * .9, z * nw * .42), .02, steel()), rod(V(nx, ny + nw * .95, z * nw * .42), V(nx, ny, z * nw * .42), .02, steel())); if (spats && !sporn) spat(nx, ny, 0, nw);
  // Spornrad: kleines Rad am Heck, das Flugzeug steht mit erhobener Nase
  let th0 = 0; if (sporn) { const r = Math.max(.09, wr * .5), y = F.at(L * .93).b - r * 1.7; parts.gear.add(wheel(r, nx - r * .5, y, 0), rod(V(nx - r * .5, y + r * .2, r * .55), V(nx + r * .6, F.at(L * .93).b + .05, 0), .028, steel()), rod(V(nx - r * .5, y + r * .2, -r * .55), V(nx + r * .6, F.at(L * .93).b + .05, 0), .028, steel())); th0 = Math.atan2(y - r - gy, gx - nx + r * .5); }
  for (const x of [L * .3, L * .72]) { const c = F.at(x); parts.jacks.add(rod(V(-x, gy, 0), V(-x, c.b, 0), .3, std('jack', { color: 0xe0a526, roughness: .6 }), 1, .06)); }
  parts.jacks.visible = false;
  body.add(parts.frame, parts.skin, parts.wings, parts.tail, parts.engines, parts.gear, parts.jacks, parts.see, parts.dolly); body.position.set(L * .4, 0, 0);
  const shared = new Set([disk]);
  const P0 = body.position.clone(), dr0 = V(gx, gy, 0);
  root.userData = {
    sporn: sporn ? th0 : 0, neig(on) { const a = on ? th0 : 0, c = Math.cos(a), s = Math.sin(a); body.rotation.z = a; body.position.set(P0.x + dr0.x - (c * dr0.x - s * dr0.y), P0.y + dr0.y - (s * dr0.x + c * dr0.y), 0); },
    blitz: bc.material, ground: -gy, len: L, span: d.span, wy, parts,
    spin(v) { for (const p of props) { p.bl.rotation.x += v; const fast = Math.abs(v) > .35 && !p.jet; p.dk.visible = fast; p.bl.visible = !fast || Math.abs(v) < .6; } },
    door: openDoor, cabin: showCabin,
    jet, doorAt: { x: -(F.door[0] + F.door[1]) / 2 + L * .4, y: F.door[2], z: F.pt(F.at((F.door[0] + F.door[1]) / 2), F.v((F.door[0] + F.door[1]) / 2, F.door[2]) * Math.PI * 2)[1] },
    // Flügel nach oben biegen (Biegetest), a = Auslenkung der Spitze in Metern
    bend(a) { const y = z => a * (Math.max(0, Math.abs(z) - R) / (half - R)) ** 2; for (const o of wm) { const p = o.geometry.attributes.position, b = o.userData.p0 ??= p.array.slice(); for (let i = 0; i < p.count; i++) p.setY(i, b[i * 3 + 1] + y(b[i * 3 + 2])); p.needsUpdate = true; } for (const g of [parts.engines, parts.wings]) for (const o of g.children) if (!wm.includes(o)) { o.userData.y0 ??= o.position.y; o.position.y = o.userData.y0 + y(o.position.z); } },
    // q: 0 eingefahren .. 1 Landestellung, t: Störklappen
    klappen(q, t = 0) { if (q === this.kq && t === this.kt) return; this.kq = q; this.kt = t; for (const k of kl) k.stellen(q, t); }, hatKlappen: kP.length > 0,
    dolly(on) { parts.dolly.visible = on; }, kiel: WT?.kiel, tief: WT?.tief,
    gearUp(on) { if (d.retract || ws) parts.gear.visible = !on; },
    // q = 1 ausgefahren .. 0 eingefahren
    gearQ(q) { parts.gear.visible = q > .04; parts.gear.scale.y = Math.max(.04, q); parts.gear.position.y = (1 - q) * Math.min(0, wy) * .6; },
    gearX: [gx + L * .4, nx + L * .4], gearZ: gz, belly: WT ? WT.kiel : R * (F.big ? 1.12 : 1.02), tail: WT ? .18 : (() => { let a = .35; for (let i = 0; i <= 12; i++) { const x = lerp(-gx + 1, L, i / 12); if (x + gx > L * .08) a = Math.min(a, Math.atan2(F.at(x).b - gy, x + gx)); } return a * .9; })(),
    // p: Baufortschritt 0..1
    stage(p) {
      const fin = p >= .86; if (!fin && !primed) primed = paint(d, liv, true, F);
      parts.frame.visible = p < .86 && p < .4; parts.skin.material = fin ? painted : primed;
      const q = clamp((p - .12) / .26, 0, 1); parts.skin.visible = q > 0; fg.setDrawRange(0, q >= 1 ? total : Math.floor(F.SN * q) * F.SM * 6);
      if (sporn) this.neig(p >= .86); parts.jacks.visible = p < (sporn ? .86 : .62); parts.gear.visible = parts.dolly.visible = p >= .62; parts.see.visible = p >= (d.wasser === 'boot' ? .36 : .62); parts.wings.visible = p >= .42; wm.forEach(w => w.material = fin ? wingM : wingP);
      parts.tail.visible = p >= .54; tm.forEach(o => o.material = fin ? o.userData.m : tP); parts.engines.visible = p >= .72;
    },
    dispose() { const own = new Set([painted, primed, wingM, wingP, tM, finM, tP, spinM]); root.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m && !shared.has(m) && !Object.values(mats).includes(m)) own.add(m); }); own.forEach(m => { if (!m) return; m.map?.dispose(); m.roughnessMap?.dispose(); m.dispose(); }); },
  };
  root.position.y = -gy; root.userData.stage(1); void smoothstep;
  return root;
}
