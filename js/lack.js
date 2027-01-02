// Lackierungen: Ebenen in Farbrollen statt festen Farben. So passt dieselbe Bemalung in Hausfarben und in den Farben jedes Kunden.
// Rumpf: x = Anteil der Länge (0 = Nase), y in Rumpfradien. Linien sind dieselben Kurven wie in der Formwerkstatt.
import { weich, kurve } from './kurve.js';
export const ROLLEN = ['Weiß', 'Hauptfarbe', 'Zweitfarbe', 'Dunkel', 'Hell', 'Silber', 'Schwarz'];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), misch = (a, b, q) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * q)); };
export const farben = liv => ['#f7f6f0', liv.color, liv.color2, misch(liv.color, '#0a0f14', .5), misch(liv.color, '#ffffff', .6), '#b9c1c6', '#1d2226'];
// Wie hell ist eine Farbe? Für lesbare Kennzeichen
export const hell = h => { const [r, g, b] = rgb(h); return (r * .3 + g * .59 + b * .11) / 255; };

/* ---------- Zeichen (Feld -50..50, rechts = Flugrichtung) ---------- */
const strahl = (n, a, b, w = .5) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, t = i / n * Math.PI - Math.PI / 2 + (i % 2 ? 0 : 0); return `${i ? 'L' : 'M'}${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`; }).join('') + 'Z' + (w ? '' : '');
const kreis = r => `M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0Z`;
export const LOGOS = {
  schwinge: ['Schwinge', 'M-46 12C-22 -20 8 -31 46 -32C30 -21 19 -9 10 3C23 1 32 -2 41 -7C25 15 4 24 -13 22C-5 16 0 11 4 5C-15 5 -32 9 -46 12Z'],
  pfeil: ['Pfeil', 'M46 0L-34 -34L-16 0L-34 34Z'], stern: ['Stern', strahl(5, 46, 19)], kompass: ['Kompass', strahl(4, 47, 12)], sonne: ['Sonne', strahl(12, 47, 31) + kreis(23) + kreis(18)],
  welle: ['Welle', 'M-46 -20C-30 -40 -15 -38 0 -22S30 -4 46 -24V-8C30 12 15 10 0 -6S-30 -24 -46 -4ZM-46 12C-30 -8 -15 -6 0 10S30 28 46 8V24C30 44 15 42 0 26S-30 8 -46 28Z'],
  ring: ['Ring', kreis(44) + kreis(31) + 'M-31 -6L31 -14V2L-31 10Z'], raute: ['Raute', 'M0 -46L46 0L0 46L-46 0ZM0 -25L-25 0L0 25L25 0ZM0 -12L12 0L0 12L-12 0Z'],
  feder: ['Feder', 'M-38 44C-40 4 -10 -36 42 -44C42 -8 18 24 -16 27C-22 31 -27 37 -30 45ZM-22 22C-5 10 9 -3 22 -22C2 -10 -13 4 -24 20Z'], blatt: ['Blatt', 'M0 47C-42 20 -38 -20 0 -47C38 -20 42 20 0 47ZM-2.5 -24V40H2.5V-24Z'],
  krone: ['Krone', 'M-44 24L-38 -24L-17 0L0 -36L17 0L38 -24L44 24ZM-44 31H44V41H-44Z'], berg: ['Berg', 'M-47 32L-13 -34L7 2L17 -15L47 32ZM-13 -34L-23 -14L-14 -18L-7 -11L-2 -15Z'],
};
const LK = Object.keys(LOGOS); export const logoFuer = name => LK[[...name].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 11) % LK.length];

/* ---------- Ebenen in Umrisse übersetzen (Meter) ---------- */
const abtasten = (P, n = 22) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], h = q[0] - p[0], k1 = p[4] > h ? h / p[4] : 1, k2 = -q[2] > h ? h / -q[2] : 1, X = [p[0], p[0] + Math.max(0, p[4]) * k1, q[0] + Math.min(0, q[2]) * k2, q[0]], Y = [p[1], p[1] + p[5] * k1, q[1] + q[3] * k2, q[1]]; for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, u = 1 - t, f = a => u * u * u * a[0] + 3 * u * u * t * a[1] + 3 * u * t * t * a[2] + t * t * t * a[3]; o.push([f(X), f(Y)]); } } return o; };
export function umriss(e, L, R) {
  const C = abtasten(e.P).map(([x, y]) => [x * L, y * R]), n = C.length; if (e.t === 'band') { const A = [], B = []; C.forEach(([x, y], i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = (e.b[0] + (e.b[1] - e.b[0]) * i / (n - 1)) * R / 2; A.push([x - dy / l * w, y + dx / l * w]); B.push([x + dy / l * w, y - dx / l * w]); }); return [...A, ...B.reverse()]; }
  const a = C[0], z = C[n - 1], sg = z[1] >= a[1] ? 1 : -1; if (e.s === 'unten') return [...C, [L + 1, z[1]], [L + 1, -99], [-1, -99], [-1, a[1]]]; if (e.s === 'oben') return [...C, [L + 1, z[1]], [L + 1, 99], [-1, 99], [-1, a[1]]];
  return e.s === 'vorn' ? [...C, [z[0], sg * 99], [-1, sg * 99], [-1, -sg * 99], [a[0], -sg * 99]] : [...C, [z[0], sg * 99], [L + 1, sg * 99], [L + 1, -sg * 99], [a[0], -sg * 99]];
}
export const schrift = (e, liv, typ) => { const s = (e.w === 'typ' ? typ || 'Modell' : e.w === 'frei' ? e.s || '' : liv.name || '').trim(); return e.gr === false ? s : s.toUpperCase(); };
let mess = null; export const breite = (s, kursiv) => { mess ??= document.createElement('canvas').getContext('2d'); mess.font = `${kursiv ? 'italic ' : ''}700 100px "Barlow Condensed", sans-serif`; return mess.measureText(s).width / 100 * 1.4; };
// Lange Namen werden kleiner, damit sie auf den Rumpf passen
export const schriftHoehe = (e, s, L, R) => { const h = e.h * R, w = breite(s, e.k) * h, mx = L * .34; return w > mx ? h * mx / w : h; };

/* ---------- Auf die Rumpfhaut malen ---------- */
// M: { g, q, orm, X, Y, W, L, R, z } aus plane.js
export function malRumpf(M, d, liv) {
  const { g, q, orm, X, Y, W, H, L, R, z } = M, A = d.lack, C = farben(liv), glanz = c => c === 5 ? orm(.3, .75) : orm(.36, 0); for (const [k, c] of [[g, C[A.grund || 0]], [q, glanz(A.grund || 0)]]) { k.fillStyle = c; k.fillRect(0, 0, W, H / 2); }
  for (const e of A.ebenen) if (e.P) { const P = umriss(e, L, R); for (const [k, c] of [[g, C[e.c]], [q, glanz(e.c)]]) { k.beginPath(); P.forEach(([x, y], i) => { const a = X(Math.min(L, Math.max(0, x))), b = Y(Math.min(L * .996, Math.max(L * .004, x)), y); i ? k.lineTo(a, b) : k.moveTo(a, b); }); k.closePath(); k.fillStyle = c; k.fill(); } }
}
// Welche Farbe liegt an dieser Stelle obenauf?
// Sucht fürs Kennzeichen eine Stelle, an der es ganz auf einer Farbe steht
export function kennPlatz(d, liv, x, y, h, L, R, at, frei) {
  for (const q of [1, .85, .7, .58]) for (const o of [0, -.08, .08, -.16, .16, -.24, .24, -.34, -.44, .34, .44, .54, .64]) { const hh = h * q, yy = y + o * R, w = hh * 1.5; if ((o > .24 && !frei) || yy + hh * .6 > at.t || yy - hh * .6 < at.b + R * .12) continue; let c = null, gut = true; for (const a of [-1, -.5, 0, .5, 1]) for (const b of [-.62, 0, .62]) { const f = deckfarbe(d, liv, x + a * w, yy + b * hh, L, R); c ??= f; if (f !== c) gut = false; } if (gut) return [yy, hh]; }
  return [y, h];
}
export function deckfarbe(d, liv, x, y, L, R) { let c = d.lack.grund || 0; for (const e of d.lack.ebenen) if (e.P) { const P = umriss(e, L, R); let n = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) n = !n; if (n) c = e.c; } return farben(liv)[c]; }
// Schriftzug so weit nach hinten rücken, dass er nicht ins Cockpit ragt
export const schriftX = (e, s, h, L, vorn) => Math.max(e.x * L, vorn + breite(s, e.k) * h / 2);
export function malZeichen(M, d, liv) {
  const { g, X, Y, W, L, R, z, vorn = 0 } = M, C = farben(liv); for (const e of d.lack.ebenen) { if (e.P) continue; const x = e.x * L, y = e.y * R, px = h => Math.abs(Y(x, y - h / 2) - Y(x, y + h / 2)) / h; g.save(); g.translate(X(x), Y(x, y)); g.fillStyle = C[e.c];
    if (e.t === 'text') { const s = schrift(e, liv, d.name), h = schriftHoehe(e, s, L, R), x1 = schriftX(e, s, h, L, vorn); g.restore(); g.save(); g.translate(X(x1), Y(x1, y)); g.fillStyle = C[e.c]; }
    if (e.t === 'logo') { const h = e.h * R; g.scale(-W / L * h / 100, px(h) * h / 100); g.fill(new Path2D(LOGOS[e.f] ? LOGOS[e.f][1] : LOGOS[liv.logo || 'schwinge'][1]), 'evenodd'); }
    else { const s = schrift(e, liv, d.name), h = schriftHoehe(e, s, L, R); g.scale((z > 0 ? -1 : 1) * W / L / 100, px(h) / 100); g.font = `${e.k ? 'italic ' : ''}700 ${h * 140}px "Barlow Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); } g.restore(); }
}
/* ---------- Seitenflosse ---------- */
// Muster über p = Abstand hinter der Vorderkante der Wurzel und q = Höhe, beides in Flossenhöhen
export const FLOSSEN = { voll: ['Einfarbig', () => 0], spitze: ['Spitze', (p, q) => q > .7 - p * .12], streifen: ['Streifen', (p, q) => { const s = p - q * .75 + .55; return (s > .42 && s < .52) || (s > .6 && s < .7) || (s > .78 && s < .88); }], diagonal: ['Diagonal', (p, q) => p > .16 + (1 - q) * .55], waage: ['Ringe', (p, q) => (q > .3 && q < .41) || (q > .5 && q < .61) || (q > .7 && q < .81)], welle: ['Welle', (p, q) => q < .42 + .13 * Math.sin(p * 7.5 + .6)], halb: ['Geteilt', (p, q) => q < .36 + p * .1] };
let lw = null; function logoBild(f) { lw ??= new Map(); let a = lw.get(f); if (!a) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.translate(64, 64); g.scale(1.22, 1.22); g.fill(new Path2D(LOGOS[f][1]), 'evenodd'); a = g.getImageData(0, 0, 128, 128).data; lw.set(f, a); } return a; }
// fX, fC, H = Umriss der Flosse in Metern
export function flossenBild(A, liv, { fX, fC, H }, lod) {
  const w = lod ? 192 : 512, h = lod ? 96 : 256, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h), D = I.data, C = farben(liv).map(rgb), F = A.flosse, fn = (FLOSSEN[F.m] || FLOSSEN.voll)[1], lf = F.logo ? logoBild(LOGOS[F.f] ? F.f : LOGOS[liv.logo] ? liv.logo : 'schwinge') : null, q0 = F.y ?? .56, cm = fC(q0), sz = Math.min(F.g || .36, cm * .8 / H), pm = (fX(0) - fX(q0) + cm * .5) / H, n = lod ? 1 : 2;
  const X = [], U = []; for (let i = 0; i < w * n; i++) { const q = (i + .5) / (w * n); X.push([q, (fX(0) - fX(q)) / H, fC(q) / H]); } for (let j = 0; j < h * n; j++) U.push(.5 + .5 * Math.cos((j + .5) / (h * n) * Math.PI * 2));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let r = 0, a = 0, b = 0; for (let s = 0; s < n; s++) for (let t = 0; t < n; t++) { const [q, x0, ch] = X[i * n + s], p = x0 + U[j * n + t] * ch; let col = C[fn(p, q) ? F.c2 : F.c]; if (lf) { const lx = Math.floor(64 - (p - pm) / sz * 122 / 1), ly = Math.floor(64 - (q - q0) / sz * 122 / 1); if (lx >= 0 && lx < 128 && ly >= 0 && ly < 128) { const al = lf[(ly * 128 + lx) * 4 + 3] / 255; if (al) { const k = C[F.lc ?? 0]; col = [col[0] + (k[0] - col[0]) * al, col[1] + (k[1] - col[1]) * al, col[2] + (k[2] - col[2]) * al]; } } } r += col[0]; a += col[1]; b += col[2]; } const o = (j * w + i) * 4, m = n * n; D[o] = r / m; D[o + 1] = a / m; D[o + 2] = b / m; D[o + 3] = 255; }
  g.putImageData(I, 0, 0); g.strokeStyle = 'rgba(18,28,36,.5)'; g.lineWidth = lod ? 1 : 2; for (const s of [0, 1]) { const y = s ? h * .86 : h * .14, e = s ? h : 0; g.beginPath(); g.moveTo(w * .1, e); g.lineTo(w * .1, y); g.lineTo(w * .94, y); g.lineTo(w * .94, e); g.stroke(); } return c;
}

/* ---------- Vorlagen ---------- */
const K = (...a) => { const P = a.map(([x, y, e]) => [x, y, 0, 0, 0, 0, e || 0]); P.forEach((_, i) => weich(P, i)); return P.map(p => p.map(v => Math.round(v * 1e4) / 1e4)); };
const band = (c, b, ...p) => ({ t: 'band', c, b: Array.isArray(b) ? b : [b, b], P: K(...p) }), fl = (s, c, ...p) => ({ t: 'flaeche', s, c, P: K(...p) }), name = (c, x = .4, y = .7, h = .3, o = {}) => ({ t: 'text', w: 'name', c, x, y, h, ...o }), logo = (c, x, y, h) => ({ t: 'logo', f: 'eigen', c, x, y, h });
export const VORLAGEN = {
  klassik: ['Klassisch', () => ({ grund: 0, trieb: 1, spitzen: 1, flosse: { m: 'voll', c: 1, c2: 2, logo: 1, lc: 0 }, ebenen: [fl('unten', 5, [0, -.3], [.14, -.38], [.76, -.38], [1, .18]), band(1, [.06, .42], [0, -.34], [.17, .1], [.78, .1], [1, .42]), band(2, [.02, .08], [0, -.42], [.18, -.2], [.78, -.2], [1, .18]), name(1)] })],
  euro: ['Schlicht', () => ({ grund: 0, trieb: 0, spitzen: 1, flosse: { m: 'voll', c: 1, c2: 2, logo: 1, lc: 0 }, ebenen: [fl('hinten', 1, [.79, 1.3], [.95, -1.3]), name(1, .27, .66, .46)] })],
  hockey: ['Schwung', () => ({ grund: 0, trieb: 1, spitzen: 1, flosse: { m: 'voll', c: 1, c2: 2, logo: 1, lc: 0 }, ebenen: [band(2, [.1, .5], [0, -.46], [.16, -.55], [.5, -.56], [.72, -.34], [.87, .6], [.93, 1.5]), band(1, [.12, .8], [0, -.34], [.16, -.37], [.5, -.38], [.74, -.16], [.92, .8], [.99, 1.6]), name(1, .3, .7, .36)] })],
  bauch: ['Bauch', () => ({ grund: 0, trieb: 1, spitzen: 2, flosse: { m: 'halb', c: 1, c2: 0, logo: 1, lc: 0 }, ebenen: [fl('unten', 1, [0, -.3], [.12, -.36], [.55, -.3], [.85, .2], [1, .9]), band(2, .07, [0, -.3], [.12, -.36], [.55, -.3], [.85, .2], [1, .9]), name(1, .32, .68, .38)] })],
  retro: ['Siebziger', () => ({ grund: 0, trieb: 2, spitzen: 2, flosse: { m: 'streifen', c: 1, c2: 2, logo: 0, lc: 0 }, ebenen: [band(3, [.09, .17], [0, -.2], [.13, .05], [.6, .05], [.8, .34], [.95, 1.3]), band(1, [.09, .17], [0, -.29], [.13, -.12], [.62, -.12], [.83, .2], [.99, 1.2]), band(2, [.09, .17], [0, -.38], [.13, -.29], [.64, -.29], [.86, .06], [1, .8]), name(3, .3, .68, .34, { gr: false })] })],
  welle: ['Welle', () => ({ grund: 0, trieb: 0, spitzen: 1, flosse: { m: 'voll', c: 1, c2: 4, logo: 1, lc: 0 }, ebenen: [fl('unten', 4, [0, -.55], [.25, -.75], [.5, -.3], [.72, .1], [.9, 1.3]), fl('unten', 1, [0, -.75], [.25, -.95], [.52, -.55], [.76, -.1], [.95, 1.3]), name(1, .24, .62, .4)] })],
  voll: ['Vollfarbe', () => ({ grund: 1, trieb: 1, spitzen: 1, flosse: { m: 'voll', c: 1, c2: 2, logo: 1, lc: 0 }, ebenen: [band(2, .09, [0, -.45], [.15, -.5], [.8, -.5], [1, .05]), name(0, .28, .66, .42)] })],
  metall: ['Silbervogel', () => ({ grund: 5, trieb: 5, spitzen: 1, flosse: { m: 'waage', c: 5, c2: 1, logo: 0, lc: 1 }, ebenen: [fl('oben', 0, [0, .5], [.12, .44], [.8, .44], [1, .7]), band(1, [.06, .2], [0, -.2], [.14, .3], [.8, .3], [1, .55]), name(1, .32, .74, .28)] })],
  diagonal: ['Schrägstreifen', () => ({ grund: 0, trieb: 1, spitzen: 2, flosse: { m: 'diagonal', c: 2, c2: 1, logo: 1, lc: 0 }, ebenen: [band(4, .42, [.58, -1.35], [.7, 1.35]), band(2, .42, [.66, -1.35], [.78, 1.35]), fl('hinten', 1, [.72, -1.3], [.84, 1.3]), name(1, .27, .66, .42, { k: 1 })] })],
  nase: ['Bunte Nase', () => ({ grund: 0, trieb: 2, spitzen: 1, flosse: { m: 'welle', c: 1, c2: 2, logo: 1, lc: 0 }, ebenen: [fl('vorn', 1, [.045, 1.3], [.1, 0], [.17, -1.3]), band(2, .1, [.045, 1.3], [.1, 0], [.17, -1.3]), fl('hinten', 1, [.76, -1.3], [.84, 0], [.9, 1.3]), band(2, .1, [.76, -1.3], [.84, 0], [.9, 1.3]), logo(1, .22, .1, .8), name(1, .42, .66, .36)] })],
};
// Kleine Flugzeuge haben oben Scheiben statt Platz für einen Schriftzug
export const vorlage = (k, klein) => { const A = structuredClone(VORLAGEN[k][1]()); A.k = k; if (klein) { A.ebenen = A.ebenen.filter(e => e.P); } return A; };
export function wuerfeln(klein, r = Math.random) { const k = Object.keys(VORLAGEN), A = vorlage(k[Math.floor(r() * k.length)], klein), B = vorlage(k[Math.floor(r() * k.length)]), pick = a => a[Math.floor(r() * a.length)]; if (r() < .5) A.flosse = B.flosse; if (r() < .35) A.flosse.m = pick(Object.keys(FLOSSEN)); if (r() < .3) { const t = { 1: 2, 2: 1, 3: 4, 4: 3 }; for (const e of A.ebenen) e.c = t[e.c] ?? e.c; A.flosse.c = t[A.flosse.c] ?? A.flosse.c; A.flosse.c2 = t[A.flosse.c2] ?? A.flosse.c2; } if (A.flosse.c === A.flosse.c2) A.flosse.c2 = A.flosse.c === 1 ? 2 : 1; if (A.flosse.lc === A.flosse.c) A.flosse.lc = A.flosse.c ? 0 : 1; const dy = (r() - .5) * .24, s = .8 + r() * .5; for (const e of A.ebenen) { if (e.P && !['hinten', 'vorn'].includes(e.s)) for (const p of e.P) p[1] = Math.round((p[1] + dy) * 1e4) / 1e4; if (e.b) e.b = e.b.map(b => Math.round(b * s * 1e3) / 1e3); } return A; }
export const kannLack = d => !d.heli && !d.nur && !d.mil; void kurve;
