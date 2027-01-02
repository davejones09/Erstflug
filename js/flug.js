// Flugphysik für die Testflugfilme. Jede Szene wird vorab gerechnet (240 Schritte je Sekunde) und dann abgespielt.
// Kräfte sind auf das Gewicht bezogen, Auftrieb auf die Abreißgeschwindigkeit des Entwurfs. Achsen: x nach vorn, y oben, z rechts; ps dreht nach links.
const G = 9.81, H = 1 / 240, RATE = 4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D2 = Math.PI / 180;
const zufall = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const WETTER = { klar: [.45, 1.2], wolkig: [.7, 2], nacht: [.35, .8], regen: [1.5, 4.5], schnee: [1.1, 3] }, GRIFF = { regen: .24, schnee: .15 };
// Kennwerte aus Entwurf (d), Leistungsdaten (s) und 3D-Modell (u)
export function kennwerte(d, s, u) {
  const vs = clamp(s.stall / 3.6, 13, 85), len = u.len, span = u.span, jet = !!u.jet, hc = u.ground, xn = u.gearX ? u.gearX[1] - u.gearX[0] : len * .33, steig = clamp(s.climb, .4, jet ? 30 : 14);
  return { vs, len, span, jet, hc, belly: u.belly ?? hc * .62, main: u.gearX ? u.gearX[0] : -len * .06, xn: Math.max(len * .16, xn) * .9, zm: u.gearZ ?? span * .1, tail: clamp(u.tail ?? 11 * D2, 7 * D2, 15 * D2) + (d.delta ? 3 * D2 : 0), tw: clamp(.085 + steig / (1.38 * vs), .13, .62), om: 3.3 * (9 / Math.max(len, span * .8)) ** .45, s0: clamp(.07 + len * .0055, .1, .34), retract: !!d.retract, kampf: d.mil === 'jaeger' || d.mil === 'trainer', delta: !!d.delta };
}
class Zelle {
  constructor(k, wetter, seed, o) {
    this.k = k; this.r = zufall(seed); const [b, q] = WETTER[wetter] || WETTER.klar; this.boe = b; this.griff = GRIFF[wetter] || .36; this.w = [-(1.5 + q * .5), 0, q * (this.r() < .5 ? -1 : 1)]; this.g = [0, 0, 0, 0];
    Object.assign(this, { x: 0, y: k.hc, z: 0, vx: 0, vy: 0, vz: 0, th: 0, ph: 0, ps: 0, p: 0, q: 0, r1: 0, thr: 0, gas: 0, flap: .5, gear: 1, brems: 0, spoil: 0, boden: 0, t: 0, al: 0, thc: 0, phc: 0, psc: null, hc: k.hc, stoer: 0, ab: 0 }, o); this.V = this.v; this.X = 0; this.alf = .08;
    if (this.y > this.hc + 3) { const V = Math.hypot(this.vx - this.w[0], this.vy, this.w[2]), cm = .68 + .32 * this.flap, a0 = (3 + 8 * this.flap) * D2, as = (k.delta ? 21 : 14) * D2; this.alf = clamp((k.vs / V) ** 2 / cm, 0, .95) * (as + a0) - a0; this.al = this.alf; this.th = this.thc = this.alf + Math.atan2(this.vy, this.vx); this.ps = Math.asin(clamp(this.w[2] / V, -.3, .3)); } this.ev = [];
    this.xm = -k.xn * .1 / .9; const c = G / k.s0; this.kn = c * .1; this.km = c * .45;
  }
  get v() { return Math.hypot(this.vx, this.vy, this.vz); } get at() { const k = this.k, a0 = (3 + 8 * this.flap) * D2, as = (k.delta ? 21 : 14) * D2, f = clamp(Math.hypot(this.v, 0) ? (this.V / k.vs) ** 2 : 1, .6, 9); return clamp(1 / (f * (.68 + .32 * this.flap) * Math.max(.5, Math.cos(this.ph))), 0, .97) * (as + a0) - a0; } get h() { return this.y - this.hc; } get gam() { return Math.asin(clamp(this.vy / Math.max(1, this.v), -1, 1)); }
  schritt() {
    const { k } = this, h = H, n = () => this.r() + this.r() + this.r() - 1.5; this.t += h;
    // Böen: gefiltertes Rauschen, am Boden schwächer
    const sk = this.boe * clamp(.35 + this.h / 40, .35, 1); for (let i = 0; i < 4; i++) { const T = i === 3 ? .5 : 1.1; this.g[i] += -this.g[i] * h / T + sk * 2 * Math.sqrt(2 * h / T) * n(); }
    const ct = Math.cos(this.th), st = Math.sin(this.th), cp = Math.cos(this.ps), sp = Math.sin(this.ps), cf = Math.cos(this.ph), sf = Math.sin(this.ph);
    const F = [ct * cp, st, -ct * sp], U = [-st * cf * cp + sf * sp, ct * cf, st * cf * sp + sf * cp], R = [st * sf * cp + cf * sp, -ct * sf, -st * sf * sp + cf * cp];
    const a = [this.vx - this.w[0] - this.g[0], this.vy - this.g[1] * .7, this.vz - this.w[2] - this.g[2]], V = Math.max(.5, Math.hypot(...a)), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], e = a.map(q => q / V), al = Math.atan2(-dot(a, U), dot(a, F)), be = Math.asin(clamp(dot(e, R), -1, 1)), qn = (V / k.vs) ** 2; this.al = al; this.V = V;
    // Auftrieb mit Abriss
    const cm = .68 + .32 * this.flap, a0 = (3 + 8 * this.flap) * D2, as = (k.delta ? 21 : 14) * D2, X = (al + a0) / (as + a0); this.X = X; let cl = X < .88 ? X : X < 1.05 ? .88 + (X - .88) * .7 : Math.max(.5, 1 - (X - 1.05) * 1.3); cl = Math.max(-.5, cl) * cm * (1 - .62 * this.spoil); this.abriss = X > 1.02 && V > 5;
    const hb = clamp(this.h / (k.span * .45), 0, 1), lift = cl * qn * (1 + .07 * (1 - hb)), drag = qn * (.016 * (1 + 1.3 * this.flap + .5 * this.gear + 3 * this.spoil) + .07 * cl * cl * (.55 + .45 * hb) + (X > 1 ? .22 * (X - 1) : 0));
    this.gas += (this.thr - this.gas) * h / (k.jet ? (this.thr > this.gas ? 1.5 : .9) : .35); const sch = this.gas * k.tw * (k.jet ? 1.12 - .12 * Math.min(1, V / (2 * k.vs)) : Math.min(1.5, 1.38 * k.vs / Math.max(V, 5))) - .02 * (1 - this.gas) * Math.min(1, qn);
    const ud = dot(U, e), Ld = U.map((q, i) => q - ud * e[i]), Ln = Math.hypot(...Ld) || 1, A = [0, 1, 2].map(i => G * (lift * Ld[i] / Ln - drag * e[i] + sch * F[i] - .55 * qn * be * R[i])); A[1] -= G;
    // Steuerung: gewünschte Lage -> Drehraten, Wirkung wächst mit dem Staudruck
    const au = clamp(qn * .95, 0, 1.25), luft = !this.boden, rf = -G / V * sf * ct * (luft ? 1 : 0), qmax = (k.kampf ? 16 : 9) * D2 * clamp(k.om / 2.4, .55, 1.25), pmax = (k.kampf ? 90 : 38) * D2 * clamp(k.om / 2.6, .45, 1.2);
    let qc = (clamp((this.thc - this.th) * k.om * .75, -qmax, qmax) - this.r1 * sf) / Math.max(.3, cf); if (this.abriss) qc -= (X - 1) * 1.6 + .1; const aqu = (qc - this.q) * k.om * 1.9 * au * (this.frei ? 0 : 1) - (al - this.alf) * k.om ** 2 * .35 * au; this.alf += (al - this.alf) * h / 1.1;
    const pc = clamp((this.phc - this.ph) * k.om * .7, -pmax, pmax); let apr = (pc - this.p) * k.om * 2.1 * au * (this.abriss ? .35 : 1) + this.g[3] * 3.6 / k.span * au * k.om - be * .45 * au;
    let rc = rf; if (this.psc != null) rc += clamp((this.psc - this.ps) * k.om * .6, -.16, .16); let ary = (rc - this.r1) * k.om * 1.6 * Math.max(au, this.boden ? .5 : 0) - (this.psc != null ? .25 : 1) * be * k.om ** 2 * .5 * au * (luft ? 1 : .15);
    let ap = aqu; if (this.stoer) { ap += this.stoer * Math.sin(this.t * 9.5) * 1.5; apr += this.stoer * Math.sin(this.t * 7.3 + 1) * 2.4; } if (this.kipp) apr += this.kipp;
    // Fahrwerk: drei Federbeine mit Dämpfung
    const kx2 = (k.len * .2) ** 2, kz2 = (k.span * .14) ** 2, N0 = this.boden; let N = 0, nb = 0, Mh = 0; const hy = this.hc + k.s0, bein = (bx, bz, c, id) => {
      const ry = bx * F[1] - hy * U[1] + bz * R[1], py = this.y + ry; if (py >= 0) { this['b' + id] = 0; return; } const wv = this.vy + this.q * (bx * U[1] + hy * F[1]) - this.p * bz * ct * cf, f = clamp(c * -py - wv * 2 * .42 * Math.sqrt(c * (id ? .45 : .2)), 0, 5 * G); N += f; nb++; A[1] += f; if (id) Mh += f * bx / kx2; else ap += f * bx / kx2; apr -= f * bz / kz2;
      if (!this['b' + id]) { this['b' + id] = 1; if (id && this.t - (this.tb || -9) > .25 && this.luftzeit > .5) { this.ev.push(['rad', this.t, -this.vy]); this.tb = this.t; } } };
    if (this.gear > .5 || this.bauch) { bein(this.xm, k.zm, this.km, 1); bein(this.xm, -k.zm, this.km, 2); bein(k.xn + this.xm, 0, this.kn, 0); }
    ap += this.frei ? Mh : Mh * (1 - Math.min(1, au * 1.1)); this.boden = nb; this.luftzeit = nb ? (this.b1 || this.b2 ? 0 : this.luftzeit || 0) : (this.luftzeit || 0) + h;
    if (N > 0) { // Reibung: Rollen, Bremsen, Spurhalten
      const vf = this.vx * cp - this.vz * sp, vl = this.vx * sp + this.vz * cp, rb = (this.bauch ? .42 : .018 + this.brems * this.griff) * N, bf = -Math.sign(vf) * Math.min(rb, Math.abs(vf) / h), lf = -clamp(vl * 7, -.55 * N, .55 * N); A[0] += bf * cp + lf * sp; A[2] += -bf * sp + lf * cp; ap += bf * this.hc / kx2 * .35; apr -= lf * this.hc / kz2 * .22;
      const sn = Math.atan2(-this.vz, this.vx); if (vf > 3) ary += ((sn - this.ps) * 9 - this.r1 * 3) * Math.min(1, N / G) * (this.psc != null ? .5 : 1); ary -= this.r1 * 1.2; }
    if (N0 && this.th > k.tail && !this.bauch) { ap -= (this.th - k.tail) * 90 + Math.max(0, this.q) * 6; }
    this.vx += A[0] * h; this.vy += A[1] * h; this.vz += A[2] * h; this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; this.p += apr * h; this.q += ap * h; this.r1 += ary * h;
    const psd = (this.r1 * cf - this.q * sf) / Math.max(.2, ct); this.th += (this.q * cf + this.r1 * sf) * h; this.ps += psd * h; this.ph += (this.p - psd * st) * h;
  }
}
// Seitenablage und Kurs halten: erst Querlage, im Abfangen Ruder und hängende Fläche
const spur = (c, hart = 1) => clamp(-c.z * .006 * hart - c.vz * .034 * hart, -.17, .17);
const SZ = {
  start(c, o) { const { k } = c; c.psc = 0; c.flap = .5; const Vr = k.vs * (k.delta ? 1.42 : 1.13 + .09 * clamp((k.len - 15) / 30, 0, 1)), Vc = k.vs * 1.42; let rot = 0, weg = 0; return () => {
    c.brems = c.t < 1.1 && !o.v0 ? 1 : 0; c.thr = c.t > .4 || o.v0 ? 1 : .2; if (!c.brems && c.boden) { c.psc = clamp(c.z * .012 + c.vz * .05, -.06, .06); c.frei = !rot; if (!rot) c.thc = 0; c.phc = 0; }
    if (c.V > Vr && !rot) { rot = c.t; c.ev.push(['rot', c.t]); } if (rot) { c.frei = false; if (c.h > .6 && !c.boden) { weg ||= (c.ev.push(['ab', c.t, c.x]), c.t); c.psc = null; c.phc = spur(c); } const ziel = weg && c.h > 3 ? clamp(.13 + (c.V - Vc) / Vc * 1.3, 2.5 * D2, (k.kampf ? 21 : 15) * D2) : Math.min(k.tail * .9, 9.5 * D2), rate = (k.kampf ? 5 : 3.2) * clamp(k.om / 2.4, .7, 1.2) * D2 * H; c.thc += clamp(ziel - c.thc, -rate, rate); }
    if (k.retract && c.h > 9 && c.vy > 1) c.gear = Math.max(0, c.gear - H / 2.6); if (c.h > 45) c.flap = Math.max(.15, c.flap - H * .05); }; },
  abbruch(c, o) { const { k } = c, Vs = k.vs * (o.schwach ? 9 : 1.02); c.psc = 0; c.flap = .5; let ab = 0; if (o.schwach) { k.tw = k.jet ? .07 : .1; } return () => {
    c.frei = true; c.psc = clamp(c.z * .012 + c.vz * .05, -.06, .06); if (!ab) { c.brems = c.t < 1.1 && !o.v0 ? 1 : 0; c.thr = 1; } if (o.schwach && c.t > 6.5 && c.t < 10) { c.frei = false; c.thc = k.tail * .8; } if (!ab && (c.V > Vs || c.t > (o.schwach ? 10.5 : 14))) { ab = c.t; c.ev.push(['stop', c.t, c.x]); } if (ab) { const q = c.t - ab; c.thr = 0; c.spoil = clamp((q - .4) * 2, 0, 1); c.brems = clamp((q - .25) * 2.5, 0, 1); } }; },
  kurve(c, o) { const { k } = c; c.flap = 0; c.gear = k.retract ? 0 : 1; const V0 = c.v, B = (k.kampf ? 62 : clamp(40 * k.om / 2.4, 24, 40)) * D2, y0 = c.y; c.thr = c.gas = .5;  return () => { const t = c.t, s = o.seite || 1; c.phc = t < 1.4 ? 0 : t < 6.6 ? B * s : t < 10.8 ? -B * .75 * s : 0; const y = clamp((y0 - c.y) * .35, -4, 4), g = clamp(y / c.v, -.1, .1); c.thc = clamp(c.at + g + (g - c.gam) * 1.6, -.15, .4); c.thr = clamp(.4 + (V0 - c.v) * .09, .15, 1); }; },
  abriss(c, o) { const { k } = c; c.flap = 0; c.gear = k.retract ? 0 : 1; let ab = 0, y0 = c.y;  c.thr = c.gas = .3; return () => { const t = c.t; c.phc = 0; if (!ab) { c.thr = t < .8 ? .3 : .04; c.thc = Math.min(.52, c.thc + H * (t > .8 ? .055 : .01)); if (c.X > 1.0) { c.stoer = .22; } if (c.X > 1.13) { ab = t; c.ev.push(['abriss', t]); if (o.schlecht) c.kipp = 3.2 * clamp(k.om / 2.6, .5, 1.1); } } else { const q = t - ab; c.stoer = q < .6 ? .3 : 0; if (q > .7) c.kipp = 0; if (o.schlecht && q < 1.9) { c.phc = 1; } c.thr = q > .8 ? 1 : .05; c.thc = q < (o.schlecht ? 2.6 : 1.7) ? -.3 : Math.min(.13, c.thc + H * .17); } void y0; }; },
  vorbei(c, o) { const { k } = c; c.flap = 0; c.gear = k.retract ? 0 : 1; const y0 = c.y, V0 = c.v; c.thr = c.gas = .6;  return () => { const t = c.t, z = t > 6.2; c.phc = o.steil ? (t > 1.2 && t < 9 ? (k.kampf ? 54 : 48) * clamp(k.om / 2.4, .65, 1) * D2 * -clamp(1.15 - (y0 - c.y) / 14, .3, 1) : 0) : t > 3.6 && t < 4.5 ? .4 : t >= 4.5 && t < 5.5 ? -.4 : z ? -.5 : spur(c); const g = o.steil ? clamp((y0 - c.y) * .6 / c.v, -.05, .2) : z ? .24 : clamp((y0 - c.y) * .4 / c.v, -.08, .08); c.thc = clamp(c.at + g + (g - c.gam) * 1.6, -.15, .55); c.thr = z || o.steil ? 1 : clamp(.5 + (V0 - c.v) * .09, .2, 1); }; },
  landung(c, o) { const { k } = c, gp = (k.jet || k.len > 16 ? 3 : 4) * D2, Va = k.vs * (k.delta ? 1.5 : 1.3), sink0 = Va * Math.sin(gp), hf = Math.min(24, 2.5 * sink0 + k.len * .11), hart = o.hart || 0; c.flap = 1; c.thr = c.gas = .45;  let td = 0, ab = 0, i1 = 0, i2 = 0; return () => {
    const h = c.h; if (!td && (c.b1 || c.b2)) { td = c.t; c.ev.push(['auf', c.t, c.x, -c.vy0]); } c.vy0 = c.vy;
    if (!td) { let vs; if (h > hf && !ab) { const so = (o.ziel - c.x) * Math.tan(gp); vs = -sink0 * .98 + clamp((so - h) * .4, -1.6, 1.6); const e = Va - c.V; i1 = clamp(i1 + e * H * .02, -.06, .2); c.thr = clamp((qD(c) + Math.sin(-gp) + e * .05) / k.tw + i1, .05, 1); c.phc = spur(c, 1.3); c.psc = null; }
      else { ab ||= c.t; const q = clamp(h / hf, 0, 1); vs = -(sink0 * (.06 + .12 * hart) + .15 + hart * .6) - sink0 * .74 * q ** .85; if (h < sink0 * 1.5) c.thr = Math.max(0, c.thr - H * .4); const nah = h < 1.1 * sink0; c.psc = nah ? 0 : null; c.phc = nah ? clamp(spur(c) - .05 * c.w[2] / 4.5, -.09, .09) : spur(c, 1.3); }
      const g = vs / c.v; if (ab) i2 = clamp(i2 + (g - c.gam) * H * .7, -.02, .06); c.thc = clamp(c.at + g + i2 + (g - c.gam) * (ab ? 3 : 2), -3 * D2, Math.min(k.tail * .92, k.delta ? .25 : .2)); }
    else { const q = c.t - td; c.thr = 0; c.rev = k.jet && q > 1.2 && q < 6 ? 1 : 0; c.spoil = k.len > 16 ? clamp(q * 1.6, 0, 1) : clamp(q * .5 - .3, 0, .5); c.psc = clamp(c.z * .01 + c.vz * .05, -.05, .05); c.phc = 0; if (q > .9) c.thc = Math.max(-.5 * D2, c.thc - H * (k.len > 24 ? 2.6 : 3.4) * D2); c.frei = c.b0 && q > 1; c.brems = c.b0 ? clamp(c.brems + H * .5, 0, .8) : 0; } }; },
  bauch(c, o) { const { k } = c; c.hc = k.belly; c.bauch = 1; c.gear = 0; c.flap = .6; c.thr = c.gas = .03;  c.boe *= 1.6; let td = 0; return () => { const h = c.h; if (!td && (c.b1 || c.b2)) { td = c.t; c.ev.push(['auf', c.t, c.x, -c.vy]); } c.phc = td ? 0 : .09 * Math.sin(c.t * 1.9); const g = (h > 9 ? -.085 : -.012 - h * .006); c.thc = td ? 0 : clamp(c.at + g + (g - c.gam) * 1.6, -.08, .19); c.psc = td ? .12 : null; c.frei = td; void o; }; },
};
const qD = c => (c.V / c.k.vs) ** 2 * .065;
// Hubschrauber: Lage kippt den Schub, alles andere folgt träge daraus
function heli(k, wetter, seed, sz, T, o) {
  const r = zufall(seed), [b, qw] = WETTER[wetter] || WETTER.klar, n = () => r() + r() + r() - 1.5, om = 2.5 * (11 / k.len) ** .4, c = { x: 0, y: k.hc, z: 0, vx: 0, vy: 0, vz: 0, th: 0, ph: 0, ps: 0, q: 0, p: 0, r: 0, thr: .15, ...o.init }, g = [0, 0, 0], B = [], ev = []; let ay = 0, ge = c.y <= k.hc + .01;
  for (let i = 0, t = 0; t <= T; i++, t += H) {
    const sk = b * clamp(.5 + (c.y - k.hc) / 20, .5, 1.3); for (let j = 0; j < 3; j++) g[j] += -g[j] * H / 1.2 + sk * 1.5 * Math.sqrt(2 * H / 1.2) * n(); const cp = Math.cos(c.ps), sp = Math.sin(c.ps), vf = c.vx * cp - c.vz * sp, vr = c.vx * sp + c.vz * cp, z = sz(t, c, vf); c.thr += (z.thr - c.thr) * H / .8;
    // Sollwerte: Vorwärtstempo, Seitenablage, Steigen, Kurs
    const af = clamp((z.v - vf) * (z.sanft || .45), -2.6, 2.8), df = vf * Math.abs(vf) * G * .09 / 1400, ar = z.ph != null ? null : clamp(-(z.z != null ? (c.z - z.z) * .22 : 0) - vr * .75, -2, 2), tc = clamp(-(af + df) / G, -.34, .32), pc = z.ph ?? clamp(ar / G, -.25, .25);
    if (!ge) { c.q += ((tc - c.th) * om * om - 2 * .62 * om * c.q + g[0] * .05 + (o.stoer || 0) * Math.sin(t * 31) * 1.2) * H; c.p += ((pc - c.ph) * om * om * 1.2 - 2 * .62 * om * c.p + g[2] * .07 + (o.stoer || 0) * Math.sin(t * 27) * 1.4) * H; } else { c.q += (-c.th * 60 - c.q * 9 + (c.thr > .6 ? Math.sin(t * 24) * .25 : 0)) * H; c.p += (-c.ph * 60 - c.p * 9 + (c.thr > .6 ? Math.sin(t * 21) * .3 : 0)) * H; }
    c.th += c.q * H; c.ph += c.p * H; const rs = z.ph != null ? -G * Math.tan(c.ph) / Math.max(12, vf) : z.ps != null ? clamp((z.ps - c.ps) * .9, -.5, .5) : 0; c.r += (rs - c.r) * H * 1.6; if (!ge) c.ps += c.r * H;
    ay += (clamp((z.vy - c.vy) * 1.5, -5, 4.5) - ay) * H * 4; const af2 = -G * Math.tan(c.th) - df + g[0] * .1, ar2 = G * Math.tan(c.ph) - vr * .25 + g[2] * .15 + qw * .02;
    if (ge) { c.vx *= 1 - H * 6; c.vz *= 1 - H * 6; if (z.vy > .1 && c.thr > .8) ge = false, ev.push(['ab', t, c.x]); else { c.vy = 0; } } if (!ge) { c.vx += (af2 * cp + ar2 * sp) * H; c.vz += (-af2 * sp + ar2 * cp) * H; c.vy += (ay + g[1] * .25) * H; }
    c.x += c.vx * H; c.y += c.vy * H; c.z += c.vz * H; if (c.y < k.hc) { if (!ge) { ev.push(['auf', t, c.x, -c.vy]); ge = true; } c.y = k.hc; if (c.vy < 0) c.vy *= -.12; }
    if (i % RATE === 0) B.push([c.x, c.y, c.z, c.th, c.ph, c.ps, Math.hypot(c.vx, c.vy, c.vz), c.thr, 1, 0]);
  }
  return { B, ev, T };
}
function flieger(k, wetter, seed, name, T, o, init) {
  k = { ...k }; const c = new Zelle(k, wetter, seed, init), f = SZ[name](c, o), B = []; if (o.stoer) c.stoer = o.stoer; for (let i = 0; c.t <= T; i++) { f(); c.schritt(); if (i % RATE === 0) B.push([c.x, c.y, c.z, c.th, c.ph, c.ps, c.v, c.rev ? .55 : c.gas, c.gear, c.boden, c.flap, c.spoil]); if (c.v < .3 && c.t > 3 && name !== 'start' && T - c.t > 1.5) T = c.t + 1.5; } return { B, ev: c.ev, T: (B.length - 1) * RATE * H };
}
// Rollen am Boden: das Bugrad folgt einem Weg, das Hauptfahrwerk läuft in der Spur nach; Nicken und Neigen kommen aus den Federbeinen
function rollen(k, weg, v, T, o = {}) {
  const P = [[...weg[0]]]; for (let i = 1; i < weg.length; i++) { const a = weg[i - 1], b = weg[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5)); for (let j = 1; j <= n; j++) P.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
  for (let r = 0; r < (o.rund || 0); r++) for (let i = 1; i < P.length - 1; i++) { P[i][0] = (P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4; P[i][1] = (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4; }
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const ort = s => { s = clamp(s, 0, S.at(-1)); let i = 0, j = S.length - 1; while (j - i > 1) { const m = (i + j) >> 1; S[m] > s ? j = m : i = m; } const q = (s - S[i]) / (S[j] - S[i] || 1); return [P[i][0] + (P[j][0] - P[i][0]) * q, P[i][1] + (P[j][1] - P[i][1]) * q]; };
  const B = [], ev = [], wb = k.xn * 1.11, om = k.om * 1.5; let s = wb, m = ort(0), vv = v(0, 0), th = 0, q = 0, ph = 0, p = 0, al = 0, ps = null, g = o.gas ?? 0; const r = zufall(7); let hub = 0;
  for (let t = 0, i = 0; t <= T; t += H, i++) { const z = v(t, s), a = clamp(z - vv, -2 * H, 1.1 * H) / H; vv = Math.max(0, vv + a * H); al += (a - al) * H * 5; s += vv * H; const n = ort(s), dx = n[0] - m[0], dz = n[1] - m[1], d = Math.hypot(dx, dz) || 1; m = [n[0] - dx / d * wb, n[1] - dz / d * wb]; const w = Math.atan2(-dz, dx), dp = ps == null ? 0 : Math.atan2(Math.sin(w - ps), Math.cos(w - ps)) / H; ps = (ps ?? w) + dp * H; hub += (((r() - .5) * vv * .9) - hub) * H * 9;
    q += ((al * .0062 - th) * om * om - q * 2 * .3 * om + hub * .1) * H; th += q * H; p += ((vv * dp * .006 - ph) * om * om - p * 2 * .32 * om) * H; ph += p * H; g += ((o.thr ? o.thr(t) : 0) - g) * H / 1.4; const f = k.xn * .11 / wb; if (i % RATE === 0) B.push([m[0] + dx / d * wb * f, k.hc + hub * .02, m[1] + dz / d * wb * f, th, ph, ps, vv, g, 1, 3]); }
  return { B, ev, T: (B.length - 1) * RATE * H, weg: ort };
}
// Kundenübergabe: aus der Halle rollen, Schlüssel übergeben, zur Bahn rollen, abheben. o: { x, tor, halle } = Hallenmitte, Torkante (z), Hallentiefe
const RZ0 = -150;
export function uebergabe(d, s, u, wetter, seed, o) {
  const k = kennwerte(d, s, u), L = k.len, S = [], cg = d.heli ? 0 : k.main + k.xn / 9, vorn = L * .4 - cg, hinten = L * .6 + cg, ende = o.tor + hinten + 3 + L * .18, weg = 22 + L * .12, X = o.x; // ende = Lage des Schwerpunkts auf dem Vorfeld
  const a = rollen(k, [[X, ende - weg - k.xn * 1.2], [X, ende + k.xn * 3]], () => 2.5, 40, {}); { const ziel = ende - .2; let i = a.B.findIndex(b => b[2] >= ziel - 2.2); if (i < 0) i = a.B.length - 1; const b = rollen(k, [[X, ende - weg - k.xn * 1.2], [X, ende + k.xn * 3]], t => t > i / 60 ? 0 : 2.5, i / 60 + 3.2, {}); for (const q of b.B) q[2] -= RZ0; b.B = b.B.slice(Math.max(0, b.B.length - 13 * 60)); b.T = (b.B.length - 1) / 60; b.art = 'halle'; S.push(b); }
  const st = S[0].B.at(-1).slice(); st[3] = st[4] = st[6] = 0; S.push({ art: 'hand', T: 8.5, B: Array.from({ length: 511 }, () => st), ev: [['ja', 3.1]] }); const erg = { S, k, steht: [st[0], st[2] + RZ0], vorn, hinten };
  if (d.heli) { const F = (t, a, b) => clamp((t - a) / (b - a), 0, 1), r = heli(k, wetter, seed, (t, c) => ({ v: t < 8 ? 0 : 42, sanft: .2, z: 0, ps: 0, vy: t < 4 ? 0 : t < 8 ? clamp((k.hc + 3.5 - c.y) * .8, -1, 1.5) : clamp((t - 8) * .9, 0, 5.5), thr: t < 4 ? .1 + .8 * F(t, .3, 3.6) : t < 8 ? .9 : 1 }), 17, {}); for (const b of r.B) { const [x, , z] = b; b[0] = st[0] - z; b[2] = st[2] + x; b[5] -= Math.PI / 2; } r.ev = r.ev.map(e => [e[0], e[1]]); S.push({ art: 'hab', ...r }); }
  else { const tx = o.bahn, R = Math.max(15, k.xn * 1.9), W = [[tx, RZ0 + R + k.xn * 1.2 + 42], [tx, RZ0 + R]]; for (let i = 1; i <= 10; i++) { const w = i / 10 * Math.PI / 2; W.push([tx + R - Math.cos(w) * R, RZ0 + R - Math.sin(w) * R]); } W.push([tx + R + 160, RZ0]); const r = rollen(k, W, t => t < 3 ? 7.5 : t < 9.5 ? 5.2 : 7, 12.5, { rund: 40, gas: .22, thr: t => t < 9.5 ? .2 : t < 11 ? .32 : .6 }); for (const b of r.B) b[2] -= RZ0; S.push({ art: 'rollen', ...r });
    const f = film(d, s, u, 'start', wetter, 'ok', seed); S.push(f.S[0]); }
  return { ...erg, T: S.reduce((a, q) => a + q.T, 0) };
}
// Ganzer Film: Liste von Szenen { art, B, ev, T, ort: [x, z, kurs] }
export function film(d, s, u, test, wetter, result, seed = 1) {
  const k = kennwerte(d, s, u), S = [], add = (art, r, ox, oz, x = {}) => { for (const b of r.B) { b[0] += ox; b[2] += oz; } for (const e of r.ev) if (e[2] != null && ['ab', 'auf', 'stop'].includes(e[0])) e[2] += ox; S.push({ art, ...r, ...x }); }, schlecht = result !== 'ok', st = result === 'flaw' ? .055 : 0;
  if (d.heli) {
    const X = -380, F = (t, a, b) => clamp((t - a) / (b - a), 0, 1); if (result === 'grounded') { add('hab', heli(k, wetter, seed, t => ({ v: 0, vy: 0, thr: F(t, .5, 4) }), 11, {}), X, 0); return { S, k, T: 11 }; }
    add('hab', heli(k, wetter, seed, (t, c) => ({ v: t < 7.5 ? 0 : 42, sanft: .2, z: 0, ps: 0, vy: t < 3.4 ? 0 : t < 7.5 ? clamp((k.hc + 3.2 - c.y) * .8, -1, 1.5) : clamp((t - 7.5) * .9, 0, 5.5), thr: t < 3.4 ? .1 + .8 * F(t, .3, 3) : t < 7.5 ? .9 : 1 }), 14.5, { stoer: st }), X, 0);
    const o = { stoer: st, init: { y: 62, vx: 36, th: -.08, thr: .9 } }; if (result === 'crash') { add('hluft', heli(k, wetter, seed + 1, (t, c) => ({ v: 26, ph: t > 2.5 ? .22 * Math.sin(t * 2.4) : 0, vy: t > 2.5 ? -5.5 : 0, thr: t > 2.5 ? .25 : .9 }), 8, { ...o, stoer: .5 }), -500, -90); add('hauf', heli(k, wetter, seed + 2, (t, c) => ({ v: c.y < 16 ? 2 : 17, z: 0, ps: .2, vy: c.y < 9 ? -3.2 : -6, thr: .3 }), 8, { stoer: .4, init: { y: 30, vx: 17, vy: -6, thr: .3 } }), -240, -55); }
    else if (test === 'auto') { add('hluft', heli(k, wetter, seed + 1, (t, c) => ({ v: 30, ph: 0, vy: t > 2 ? -8.5 : 0, thr: t > 2 ? .4 : .9 }), 8, { stoer: st, init: { y: 120, vx: 34, th: -.07, thr: .9 } }), -700, 0); add('hauf', heli(k, wetter, seed + 2, (t, c) => ({ v: c.y < 15 + k.hc ? Math.max(0, (c.y - k.hc) * 1.1 - 1) : 27, sanft: .8, z: 0, ps: 0, vy: c.y < 14 + k.hc ? -Math.max(schlecht ? 2.4 : .7, (c.y - k.hc) * .48) : -8.5, thr: c.y < k.hc + .05 ? .1 : .42 }), 13, { init: { y: 48, vx: 27, vy: -8.5, thr: .4 } }), -470, 0); }
    else { add('hluft', heli(k, wetter, seed + 1, (t, c) => ({ v: 36, ph: t < 1.3 ? 0 : t < 6.5 ? .5 : t < 10.5 ? -.45 : 0, vy: clamp((62 - c.y) * .5, -3, 3), thr: .9 }), 12, o), -420, -190); add('hauf', heli(k, wetter, seed + 2, (t, c) => { const w = 175 - c.x; return { v: w > 0 ? Math.min(21, Math.sqrt(2 * 1.5 * Math.max(0, w))) : 0, sanft: .7, z: 0, ps: 0, vy: w > 12 ? clamp((k.hc + 3 + Math.max(0, w) * .13 - c.y) * .7, -3, 2) : Math.abs(c.vx) > 1.2 ? clamp((k.hc + 3 - c.y) * .8, -1, 1) : -.25 - (c.y - k.hc) * .28, thr: c.y < k.hc + .03 && t > 9 ? .1 : .85 }; }, 21, { stoer: st, init: { y: k.hc + 26, vx: 21, thr: .8 } }), -555, 0); }
    return { S, k, T: S.reduce((a, q) => a + q.T, 0) };
  }
  // Start: lange Rollstrecken werden angeschnitten, damit das Abheben nach gut acht Sekunden kommt
  const anlauf = (name, T, o) => { let r = flieger(k, wetter, seed, name, 60, o), e = r.ev.find(q => q[0] === (name === 'start' ? 'rot' : 'stop')), v0 = 0; if (e && e[1] > 9.5 && !o.schwach) { v0 = r.B[Math.floor((e[1] - 7) * 60)][6]; } if (o.schwach) v0 = k.jet ? k.vs * .3 : 0; r = flieger(k, wetter, seed, name, T, { ...o, v0 }, v0 ? { vx: v0, thr: 1, gas: 1 } : {}); return r; };
  const bahn = r => { const e = r.ev.find(q => q[0] === 'ab' || q[0] === 'stop'); return e ? clamp(120 - e[2], -470, 60) : -420; };
  if (result === 'grounded') { const r = anlauf('abbruch', 17, { schwach: 1 }); add('abbruch', r, -400, 0); return { S, k, T: r.T }; }
  if (test === 'abbruch') { const r = anlauf('abbruch', 22, { stoer: 0 }); add('abbruch', r, Math.min(-200, bahn(r)), 0); return { S, k, T: r.T }; }
  { const r = anlauf('start', 30, { stoer: 0 }), ab = r.ev.find(q => q[0] === 'ab'), n = ab ? Math.min(r.B.length, Math.ceil((ab[1] + (test === 'schau' ? 5 : test === 'start' ? 11.5 : 7)) * 60)) : 15 * 60; r.B.length = n; r.T = (n - 1) / 60; add('start', r, bahn(r), 0); }
  if (test === 'start') return { S, k, T: S[0].T };
  const Vr = Math.min(k.vs * 1.95, k.jet ? 150 : 110), hoch = 150 + k.len * 2.2, fl = (a, n, T, o, i, x, z) => add(a, flieger(k, wetter, seed + S.length, n, T, o, i), x, z);
  if (result === 'crash') { const r = flieger(k, wetter, seed + 1, 'kurve', 8, { seite: .25, stoer: .16 }, { y: hoch, vx: Vr * .8, flap: 0 }); add('not', r, -Vr * 4, -240); for (const b of r.B.slice(150)) b[7] = Math.max(.04, b[7] * (Math.random() > .5 ? .25 : .1)); const q = flieger(k, wetter, seed + 2, 'bauch', 12, {}, { y: k.belly + 24, vx: k.vs * 1.32, vy: -k.vs * .11 }); const e = q.ev.find(a => a[0] === 'auf'); add('bauch', q, -60 - (e ? e[2] : 200), 62); return { S, k, T: S.reduce((a, q) => a + q.T, 0) }; }
  if (test === 'stall') fl('luft', 'abriss', 13, { schlecht }, { y: hoch + 190, vx: k.vs * 1.36 }, -k.vs * 7, -260);
  else if (test === 'schau') { const Vp = Math.min(Vr * 1.1, k.kampf ? 170 : 125); fl('vorbei', 'vorbei', 10.5, {}, { y: k.hc + 14 + k.len * .25, vx: Vp }, -95 - Vp * 4.2, 0); fl('steil', 'vorbei', 10, { steil: 1 }, { y: k.hc + 55 + k.len * .5, vx: k.vs * 1.75 }, -95 - k.vs * 1.75 * 3.4, -40); }
  else fl('luft', 'kurve', 13, { stoer: st }, { y: hoch, vx: Vr }, -Vr * 5, -330);
  { const gp = (k.jet || k.len > 16 ? 3 : 4) * D2, Va = k.vs * (k.delta ? 1.5 : 1.3), t0 = 7.5, h0 = k.hc + Va * t0 * Math.sin(gp), r = flieger(k, wetter, seed + 7, 'landung', 24, { ziel: h0 / Math.tan(gp) - k.hc / Math.tan(gp), hart: schlecht ? .9 : wetter === 'regen' ? .32 : wetter === 'schnee' ? .3 : .12, stoer: st * .6 }, { y: h0, z: (seed % 2 ? 1 : -1) * 2.5, vx: Va * Math.cos(gp) - 1.5 - (WETTER[wetter] || WETTER.klar)[1] * .5, vy: -Va * Math.sin(gp) }), e = r.ev.find(q => q[0] === 'auf'); const n = Math.min(r.B.length, Math.ceil(((e ? e[1] : 15) + 8.5) * 60)); r.B.length = n; r.T = (n - 1) / 60; add('landung', r, -190 - (e ? e[2] : 400), 0); }
  return { S, k, T: S.reduce((a, q) => a + q.T, 0) };
}
// Lage zu einem Zeitpunkt
export function lage(f, t) { let i = 0, a = 0; while (i < f.S.length - 1 && t >= a + f.S[i].T) a += f.S[i++].T; const s = f.S[i], u = clamp((t - a) * 60, 0, s.B.length - 1.001), j = Math.floor(u), q = u - j, A = s.B[j], C = s.B[j + 1] || A; return { i, s, t: t - a, t0: a, w: A.map((v, n) => v + (C[n] - v) * q) }; }
