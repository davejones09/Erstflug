// Ton: alles wird im Browser berechnet, keine Audiodateien nötig. Motoren aus Zündimpulsen, Propellerschlägen und Turbinengeräusch,
// dazu Werkstatt, Wetter, Bedienung und eine ruhige Hintergrundmusik je Epoche.
// Eigene Musik: Dateien nach assets/musik/ legen und hier eintragen, dann ersetzt sie die berechnete Musik dieser Epoche.
export const MUSIK = { papier: [], schalttafel: [], digital: [] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12);
// Gleichbleibender Zufall, damit Schleifen und Tests immer gleich klingen
const wuerfel = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/* ---------- Geräusche als Schleifen ---------- */
function puffer(c, sek, fn, kan = 1) { const n = Math.floor(sek * c.sampleRate), b = c.createBuffer(kan, n, c.sampleRate); for (let k = 0; k < kan; k++) fn(b.getChannelData(k), n, c.sampleRate, k); return b; }
const pegel = (d, z) => { let s = 0; for (const v of d) s += v * v; s = Math.sqrt(s / d.length) || 1; for (let i = 0; i < d.length; i++) d[i] = clamp(d[i] * z / s, -1, 1); };
// Rauschen ohne hörbare Naht: das Ende wird in den Anfang geblendet
const rauschen = (c, sek, seed, rosa) => puffer(c, sek, (d, n, sr, k) => { const r = wuerfel(seed + k * 77), m = Math.floor(sr * .25), t = new Float32Array(n + m); let a = 0, b = 0, e = 0; for (let i = 0; i < n + m; i++) { const w = r() * 2 - 1; if (rosa) { a = .997 * a + .03 * w; b = .963 * b + .08 * w; e = .57 * e + .3 * w; t[i] = a + b + e; } else t[i] = w; } for (let i = 0; i < n; i++) { const q = i / m; d[i] = i < m ? t[i] * Math.sqrt(q) + t[n + i] * Math.sqrt(1 - q) : t[i]; } pegel(d, .2); }, 2);
// Kolbenmotor: jede Zündung ist ein kurzer, tiefer Schlag; jeder Zylinder klingt ein wenig anders
function kolben(c, zyl, upm, blatt) {
  const ups = upm / 60, sek = Math.round(3 * ups / 2) * 2 / ups, f = ups * zyl / 2; return puffer(c, sek, (d, n, sr) => {
    const r = wuerfel(zyl * 991), N = Math.round(sek * f), Z = Array.from({ length: zyl }, () => [.75 + r() * .5, .92 + r() * .16, (r() - .5) * .07]), T = Math.floor(sr * .09);
    for (let k = 0; k < N; k++) { const z = Z[k % zyl], p = Math.floor((k + z[2]) / f * sr), g = z[0] * (.9 + r() * .2); let l = 0; for (let i = 0; i < T; i++) { const t = i / sr, w = r() * 2 - 1; l += (w - l) * .35; d[(p + i + n) % n] += g * (Math.exp(-t * 42) * (Math.sin(TAU * 88 * z[1] * t) * .9 + Math.sin(TAU * 197 * z[1] * t) * .5) + Math.exp(-t * 95) * Math.sin(TAU * 430 * z[1] * t) * .35 + Math.exp(-t * 140) * l * 1.3) * Math.min(1, t * 1500); } }
    schlag(d, n, sr, ups * blatt, sek, r, .55); pegel(d, .2);
  });
}
// Propeller: Blattfolge mit Obertönen, dazu Luft, die im Takt der Blätter zischt
function schlag(d, n, sr, f, sek, r, g) { f = Math.round(f * sek) / sek; let l = 0; for (let i = 0; i < n; i++) { const t = i / sr, p = f * t % 1, h = TAU * p; l += (r() * 2 - 1 - l) * .22; d[i] += g * ((Math.sin(h) * .5 + Math.sin(2 * h + .6) * .42 + Math.sin(3 * h + 1.4) * .3 + Math.sin(4 * h + .3) * .17 + Math.sin(6 * h) * .08) + l * 1.1 * Math.exp(-p * 5)); } }
const propeller = (c, f, g = 1) => puffer(c, 3, (d, n, sr) => { schlag(d, n, sr, f, 3, wuerfel(31), g); pegel(d, .2); });
// Turbinenton: viele dicht liegende Teiltöne, ganzzahlig in der Schleife
const pfeifen = (c, grund, teil) => puffer(c, 2, (d, n, sr) => { teil.forEach(([m, g, b], k) => { for (const o of [-1, 0, 1]) { const f = Math.round(grund * m * 2 + o * b) / 2, ph = k * 1.7 + o; for (let i = 0; i < n; i++) d[i] += g * (o ? .5 : 1) * Math.sin(TAU * f * i / sr + ph); } }); pegel(d, .2); });
// Rotor: tiefer, dumpfer Schlag je Blatt mit Luftstoß
const rotor = (c, f) => { const sek = Math.round(3 * f) / f; return puffer(c, sek, (d, n, sr) => { const r = wuerfel(5), N = Math.round(sek * f), T = Math.floor(sr * .16); for (let k = 0; k < N; k++) { const p = Math.floor(k / f * sr); let l = 0; for (let i = 0; i < T; i++) { const t = i / sr; l += (r() * 2 - 1 - l) * .12; d[(p + i) % n] += Math.min(1, t * 220) * (Math.exp(-t * 26) * Math.sin(TAU * (74 - t * 180) * t) + Math.exp(-t * 34) * l * 2.2 + Math.exp(-t * 60) * Math.sin(TAU * 165 * t) * .4); } } pegel(d, .2); }); };
// Hallenklang
const hall = (c, sek, dump) => { const b = puffer(c, sek, (d, n, sr, k) => { const r = wuerfel(900 + k); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (r() * 2 - 1 - l) * (dump * (1 - t * .7)); d[i] = l * (1 - t) ** 2.6 * (i < sr * .012 ? .2 : 1); } }, 2); return b; };

export class Ton {
  // o: { sound, fx 0..1, mus 0..1 }
  constructor(o) { this.o = o; this.c = null; this.b = {}; this.takt = 0; this.mot = null; this.r = wuerfel(Date.now() >>> 0); this.ep = 'papier'; }
  // Muss aus einer Berührung heraus laufen, sonst sperrt Safari den Ton
  geste() {
    if (!this.o.sound) return; if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* älteres Safari */ } this.auf(new A({ latencyHint: 'interactive' })); const s = this.c.createBufferSource(); s.buffer = this.c.createBuffer(1, 1, this.c.sampleRate); s.connect(this.c.destination); s.start(); }
    if (this.c.state !== 'running' && !document.hidden) this.c.resume?.().catch(() => {});
  }
  auf(c) {
    this.c = c; const G = (v, z) => { const g = c.createGain(); g.gain.value = v; g.connect(z); return g; }, k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = .004; k.release.value = .22; k.connect(c.destination); this.aus = G(this.o.sound ? 1 : 0, k); this.fx = G(this.o.fx, this.aus); this.mu = G(this.o.mus, this.aus); this.ui0 = G(.95, this.fx); this.um = G(1, this.fx);
    this.halle = c.createConvolver(); this.halle.buffer = hall(c, 1.7, .32); this.hg = G(.9, this.fx); this.halle.connect(this.hg); this.raum = c.createConvolver(); this.raum.buffer = hall(c, 2.6, .5); this.raum.connect(G(.5, this.mu)); this.md = G(1, this.mu); this.md.connect(this.raum);
  }
  regeln() { if (!this.c) return; const t = this.c.currentTime; this.aus.gain.setTargetAtTime(this.o.sound ? 1 : 0, t, .05); this.fx.gain.setTargetAtTime(this.o.fx, t, .05); this.mu.gain.setTargetAtTime(this.o.mus, t, .05); if (!this.o.mus) this.datei?.pause(); }
  ruhe(an) { if (!this.c) return; if (an) { this.datei?.pause(); this.c.suspend?.(); } else if (this.o.sound) { this.c.resume?.().catch(() => {}); if (this.datei && this.o.mus) this.datei.play().catch(() => {}); } }
  buf(k, f) { return this.b[k] ??= f(this.c); }
  weiss() { return this.buf('weiss', c => rauschen(c, 3, 3)); } rosa() { return this.buf('rosa', c => rauschen(c, 4, 9, true)); }
  filter(t, f, q = .7) { const b = this.c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; }
  // Einzelner Ton mit Hüllkurve
  note(z, f, t, d, v, { typ = 'sine', an = .004, f2, kurve = 'aus' } = {}) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + an); if (kurve === 'halt') g.gain.setValueAtTime(v, t + Math.max(an, d * .7)); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(z); o.start(t); o.stop(t + d + .02); return o; }
  // Kurzes, gefiltertes Rauschen
  zisch(z, t, d, v, f, q = 1, { typ = 'bandpass', an = .002, f2 } = {}) { const c = this.c, s = c.createBufferSource(), b = this.filter(typ, f, q), g = c.createGain(); s.buffer = this.weiss(); b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 4, t + an); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b); b.connect(g); g.connect(z); s.start(t, this.r() * 2); s.stop(t + d + .02); }
  ort(x, v, nass) { const c = this.c, g = c.createGain(); g.gain.value = v; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(x, -1, 1); g.connect(p); p.connect(this.um); } else g.connect(this.um); if (nass) { const n = c.createGain(); n.gain.value = nass; g.connect(n); n.connect(this.halle); } return g; }

  /* ---------- Bedienung ---------- */
  ui(n) {
    if (!this.c || !this.o.sound || this.c.state === 'suspended') return; const z = this.ui0, t = this.c.currentTime + .005, N = (f, a, d, v, o) => this.note(z, f, t + a, d, v, o), Z = (a, d, v, f, q, o) => this.zisch(z, t + a, d, v, f, q, o), dig = this.ep === 'digital';
    if (this.ul?.n === n && t - this.ul.t < .06) return; this.ul = { n, t };
    ({
      klick: () => { if (dig) N(1250, 0, .05, 0.22, { f2: 900 }); else { Z(0, .03, 0.416, 2600, 1.2); N(210, 0, .05, 0.352, { f2: 130 }); } },
      blatt: () => { if (dig) { N(620, 0, .07, 0.198); N(930, .035, .09, 0.176); } else { Z(0, .11, 0.234, 1700, .7, { an: .03, f2: 4200 }); Z(.07, .08, 0.13, 3400, .8, { an: .02 }); } },
      punkt: () => { N(880, 0, .05, 0.22, { f2: 1180 }); }, los: () => { N(520, 0, .07, 0.22, { f2: 390 }); },
      stempel: () => { Z(0, .13, .1, 900, .6, { an: .08, f2: 2400 }); N(120, .15, .2, .8, { f2: 48 }); Z(.15, .06, .5, 700, .7); Z(.15, .2, .1, 240, .8); },
      kasse: () => { Z(0, .05, .25, 1900, 1.5); N(150, 0, .07, .3, { f2: 90 }); for (const [f, v] of [[2093, .26], [3140, .13], [4186, .11], [5610, .05]]) N(f, .09, 1.1, v); for (let i = 0; i < 5; i++) { N(3800 + this.r() * 2600, .22 + i * .05 + this.r() * .02, .12, .07); } },
      gut: () => { N(659, 0, .5, .17); N(988, .1, .8, .17); N(1976, .1, .4, .04); }, schlecht: () => { N(233, 0, .4, .25, { typ: 'triangle' }); N(185, .15, .6, .25, { typ: 'triangle' }); },
      hinweis: () => { N(784, 0, .35, .22); N(1568, 0, .2, .07); },
      telefon: () => { if (dig) { for (const a of [0, .42]) [1319, 1568, 1976].forEach((f, i) => N(f, a + i * .07, .16, .12)); return; } for (const a of [0, .52]) for (let i = 0; i < 9; i++) { N(1180, a + i * .04, .09, .13); N(1480, a + i * .04 + .02, .09, .11); N(3100, a + i * .04, .03, .03); } },
      meilen: () => { [[523, 0], [659, .13], [784, .26], [1047, .39]].forEach(([f, a]) => { N(f, a, 1.4, .17); N(f * 2, a, .7, .05); N(f / 2, a, 1.1, .1, { typ: 'triangle' }); }); this.klatschen(t + .55, 1.8, .1); },
      tor: () => { Z(0, 1.9, .13, 210, 1.4, { an: .5 }); for (let i = 0; i < 11; i++) { Z(i * .16, .05, .12, 1100 + this.r() * 500, 4); } N(66, 1.85, .5, .5, { f2: 40 }); this.klatschen(t + 1.6, 2.4, .16); },
      krach: () => { N(95, 0, 1.6, .9, { f2: 28 }); Z(0, 1.3, .7, 900, .5, { typ: 'lowpass', f2: 90 }); Z(.02, .3, .5, 2300, .6); },
    })[n]?.();
  }
  klatschen(t, d, v, z = this.ui0) { const n = Math.floor(d * 38); for (let i = 0; i < n; i++) { const q = this.r(), a = q * d; this.zisch(z, t + a, .03 + this.r() * .02, v * Math.min(1, q * 5, (1 - q) * 2.2 + .05) * (.4 + this.r() * .8), 900 + this.r() * 1300, 1.6); } }

  /* ---------- Motoren ---------- */
  // e: { type, kw, kn, sfc, mass } aus der Triebwerksliste, n Anzahl, heli
  motorAn(e, n = 1, heli = false) {
    this.motorAus(); const c = this.c, m = { q: [], e, n, heli }, out = c.createGain(), lp = this.filter('lowpass', 12000, .5), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); out.gain.value = 0; const mi = this.filter('peaking', 750, .7); mi.gain.value = heli || e.type !== 'jet' ? 8 : 5; const ti = this.filter('highpass', 45, .6); lp.connect(mi); mi.connect(ti); ti.connect(out); out.connect(pan); pan.connect(this.fx); m.out = out; m.lp = lp; m.pan = pan;
    const add = (b, v, rate, fl) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; let z = g; if (fl) { g.connect(fl); z = fl; } s.connect(g); z.connect(lp); s.start(c.currentTime, this.r() * b.duration); m.q.push({ s, g, v, rate, fl }); };
    const typ = heli ? 'heli' : e.type === 'jet' ? 'jet' : e.type === 'tp' ? 'tp' : e.type === 'el' ? 'el' : 'kolben'; m.typ = typ; const zwei = n > 1 ? [1, 1.013] : [1], R = (v, r, t, f, q) => add(this.rosa(), v, r, this.filter(t, f, q)), W = (v, r, t, f, q) => add(this.weiss(), v, r, this.filter(t, f, q));
    if (typ === 'kolben') { const z = e.kw > 300 ? 9 : e.kw > 120 ? 6 : 4, b = this.buf('k' + z, c => kolben(c, z, z === 9 ? 1900 : 2350, z === 9 ? 3 : 2)); for (const k of zwei) add(b, .95 / Math.sqrt(zwei.length), t => (.3 + .72 * t) * k); R(.3, t => .6 + .5 * t, 'lowpass', 900, .5); }
    if (typ === 'tp') { const b = this.buf('tp', c => propeller(c, 84)); for (const k of zwei) add(b, .75 / Math.sqrt(zwei.length), t => (.62 + .4 * t) * k); add(this.buf('tpw', c => pfeifen(c, 2900, [[1, .5, 3], [1.52, .22, 5], [2.31, .12, 7]])), .1, t => .5 + .52 * t); R(.55, t => .6 + .5 * t, 'bandpass', 420, .5); W(.1, t => .8 + .2 * t, 'highpass', 2600, .5); }
    if (typ === 'el') { const b = this.buf('elp', c => propeller(c, 62)); for (const k of zwei) add(b, .6, t => (.25 + .78 * t) * k); add(this.buf('elw', c => pfeifen(c, 640, [[1, .5, 1], [2, .3, 2], [4, .22, 2], [6, .12, 3]])), .2, t => .15 + .9 * t); W(.12, t => .6 + .5 * t, 'bandpass', 1400, .6); }
    if (typ === 'jet') { const fan = e.sfc < 75; m.fan = fan; R(1.25, t => .55 + .5 * t, 'lowpass', fan ? 150 : 210, .6); R(fan ? .5 : .85, t => .6 + .5 * t, 'bandpass', fan ? 380 : 620, .45); W(fan ? .1 : .2, t => .7 + .4 * t, 'highpass', fan ? 1800 : 1500, .4); add(fan ? this.buf('fan', c => pfeifen(c, 1250, [[1, .6, 2], [2, .3, 3], [3, .1, 4], [.25, .25, 3], [.5, .2, 3]])) : this.buf('turbo', c => pfeifen(c, 3100, [[1, .6, 4], [1.37, .35, 7], [2.1, .15, 9]])), fan ? .17 : .12, t => .42 + .62 * t); }
    if (typ === 'heli') { const tb = e.type === 'tp'; add(this.buf('rotor', c => rotor(c, 12)), 1.25, t => .35 + .68 * t); if (e.type === 'el') { add(this.buf('elw', c => pfeifen(c, 640, [[1, .5, 1], [2, .3, 2], [4, .22, 2], [6, .12, 3]])), .22, t => .3 + .75 * t); } else if (tb) { add(this.buf('tpw', c => pfeifen(c, 2900, [[1, .5, 3], [1.52, .22, 5], [2.31, .12, 7]])), .09, t => .55 + .45 * t); R(.35, t => .7 + .4 * t, 'bandpass', 700, .5); } else add(this.buf('k6', c => kolben(c, 6, 2350, 2)), .45, t => .5 + .6 * t); add(this.buf('tr', c => propeller(c, 72)), .2, t => .35 + .68 * t); }
    m.laut = typ === 'jet' ? .62 : typ === 'heli' ? .42 : typ === 'el' ? .34 : typ === 'tp' ? .52 : e.kw > 300 ? .66 : .56; this.mot = m; return m;
  }
  motorStellen(thr, nah = 1, dopp = 1, x = 0, t = this.c.currentTime) {
    const m = this.mot; if (!m) return; const k = .09, an = thr > .005 ? 1 : 0; for (const q of m.q) { q.s.playbackRate.setTargetAtTime(Math.max(.05, q.rate(thr) * dopp), t, k); const tief = m.typ === 'jet' ? .12 + .88 * thr ** 1.5 : .42 + .58 * thr; q.g.gain.setTargetAtTime(an * q.v * tief, t, an ? k : .35); }
    m.out.gain.setTargetAtTime(m.laut * nah, t, k); m.lp.frequency.setTargetAtTime(clamp(900 + 15000 * nah ** 1.1, 500, 16000), t, k); m.pan.pan?.setTargetAtTime(clamp(x, -.85, .85), t, .12);
  }
  motorAus(weich = .25) { const m = this.mot; if (!m) return; this.mot = null; const t = this.c.currentTime; m.out.gain.cancelScheduledValues(t); m.out.gain.setTargetAtTime(0, t, weich / 3); for (const q of m.q) q.s.stop(t + weich + .1); setTimeout(() => m.pan.disconnect(), (weich + .4) * 1000); }

  /* ---------- Testflug, von der 3D-Welt in jedem Bild aufgerufen ---------- */
  flug(on, f, w, engines) {
    if (!this.c) return; if (!on && !f) { this.motorAus(.5); this.ff = null; return; } if (!f) return; const t = this.c.currentTime, c = w.cam.position;
    if (this.ff?.f !== f) { const d = f.mo, e = f.bench ? f.e : engines[d.engine]; if (['biege', 'evak'].includes(f.ground)) this.motorAus(); else this.motorAn(e, f.bench ? 1 : d.engCount, !f.bench && !!d.heli); this.ff = { f, r: 0, v: 0, luft: false, cut: -2 }; if (f.test === 'kaelte') this.ff.an = t + 5; }
    const u = this.ff, p = f.bench ? { x: 0, y: f.y, z: 0 } : f.g.position, r = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z), dt = Math.max(.001, t - (u.t || t - .016)); u.t = t;
    let vr = f.cut === u.cut && u.r ? (r - u.r) / dt : 0; if (Math.abs(vr) > 160) vr = u.v; u.v += (vr - u.v) * Math.min(1, dt * 6); u.r = r; u.cut = f.cut; const ref = f.bench ? 14 : Math.max(18, (f.g.userData.len || 10) * 1.9), nah = clamp(ref / r, .05, 1) ** .85, m = w.cam.matrixWorld.elements, x = ((p.x - c.x) * m[0] + (p.y - c.y) * m[1] + (p.z - c.z) * m[2]) / Math.max(1, r);
    this.motorStellen(f.thr || 0, nah, clamp(340 / (340 + u.v), .78, 1.3), x);
    if (f.bench) { const bad = f.result !== 'ok' && f.t > 7.4; if (bad && !u.knall) { u.knall = 1; this.ui('krach'); } if (!u.warn && bad && f.t > 8.1) { u.warn = 1; for (let i = 0; i < 6; i++) this.note(this.ui0, i % 2 ? 620 : 820, t + i * .32, .3, .12, { typ: 'triangle', kurve: 'halt' }); } return; }
    if (f.ground) { if (f.test === 'kaelte' && f.t > 5 && f.t < 8 && t > u.an) { u.an = t + .19; this.note(this.um, 105, t, .17, .22, { typ: 'sawtooth', f2: 70 }); this.zisch(this.um, t, .12, .1, 600, 1); }
      if (f.test === 'biege' && f.t > 3 && f.t < 11.5 && t > (u.kn || 0)) { const q = clamp((f.t - 3) / 7, 0, 1), a = this.ort(this.r() * 1.2 - .6, .16 + .3 * q, .5), b = 90 + this.r() * 130; this.note(a, b, t, .35 + this.r() * .5, .3, { typ: 'sawtooth', f2: b * (.7 + this.r() * .7), an: .08 }); this.note(a, b * 4.3, t, .5, .1, { f2: b * 3.6, an: .1 }); u.kn = t + 1.5 - q * 1.1 + this.r() * .5; }
      if (f.test === 'biege' && f.result !== 'ok' && f.t > 9.5 && !u.knall) { u.knall = 1; this.ui('krach'); }
      if (f.test === 'evak' && f.t > 1.5 && f.t < 14 && t > (u.kn || 0)) { this.zisch(this.ort(.1, .6, .2), t, .55, .2, 900, .9, { an: .2, f2: 380 }); u.kn = t + .42; } return; }
    const boden = f.boden, sp = f.spd || 0, bauch = f.art === 'bauch'; for (const [e, , a] of f.ping || []) {
      if (e === 'rad') for (const q of [0, .05]) { const v = nah * clamp(.45 + (a || 0) * .35, .4, 1.1); this.zisch(this.ort(x, v, 0), t + q, .24, .5, 2100, 3, { f2: 1300 }); this.zisch(this.ort(x, v, 0), t + q, .28, .6, 170, .8); }
      if (e === 'platsch') { const v = nah * clamp(.5 + (a || 0) * .25, .5, 1); this.zisch(this.ort(x, v, 0), t, 1.5, .6, 900, .7, { an: .03, f2: 2600 }); this.zisch(this.ort(x, v, 0), t, .5, .7, 190, .8); }
      if (e === 'ja') { this.klatschen(t, 4.8, .2, this.um); this.ui('meilen'); } if (e === 'auf' && bauch) this.ui('krach'); if (e === 'abriss') for (let q = 0; q < 5; q++) this.note(this.ort(x, .5, 0), 2350, t + q * .14, .1, .12, { typ: 'square', kurve: 'halt' }); if (e === 'stop') this.zisch(this.ort(x, nah, 0), t + .3, 2.6, .2, 2600, 2, { an: .3, f2: 1500 }); }
    this.schleife('zug', f.art === 'halle' && sp > .1 ? .1 * nah : 0, this.buf('k4', c => kolben(c, 4, 2350, 2)), 'lowpass', 600);
    this.schleife('roll', boden && sp > 2 ? Math.min(.5, sp / 90) * nah * (bauch ? 2.4 : f.see ? 1.5 : 1) : 0, this.rosa(), 'lowpass', (bauch ? 700 : f.see ? 1100 : 190) + sp * (f.see ? 22 : 3)); this.schleife('fahrt', !boden ? Math.min(.16, sp / 500) * nah : 0, this.rosa(), 'bandpass', 700 + sp * 4);
if (f.art === 'vorbei' && !u.kl && f.ts > 4.6) { u.kl = 1; this.klatschen(t + .5, 5, .16); } if (f.art === 'not' && !u.still && f.ts > 3) { u.still = 1; this.zisch(this.um, t, 5, .14, 500, 1.5, { an: 3, f2: 1500 }); }
  }
  // Dauergeräusch mit Ziel-Lautstärke, entsteht erst beim ersten Bedarf
  schleife(k, v, b, typ, f, q = .6) { f = clamp(f, 40, 9000); const S = this.sl ??= {}, t = this.c.currentTime; let s = S[k]; if (!s) { if (v < .001) return; s = S[k] = { s: this.c.createBufferSource(), f: this.filter(typ, f, q), g: this.c.createGain() }; s.s.buffer = b; s.s.loop = true; s.g.gain.value = 0; s.s.connect(s.f); s.f.connect(s.g); s.g.connect(this.um); s.s.start(t, this.r() * 2); } s.g.gain.setTargetAtTime(v, t, .25); s.f.frequency.setTargetAtTime(f, t, .25); }

  /* ---------- Umgebung: Werk, Zeichensaal, Wetter ---------- */
  // z: { ort: 'werk'|'design'|'karte'|'flug'|'stand'|'start', wetter, tempo, leute, bau, abstand, wind, schritt, ep }
  umgebung(z) {
    if (!this.c || !this.o.sound || this.c.state === 'suspended') return; const t = this.c.currentTime; if (t - this.takt < .12 && t >= this.takt) return; this.takt = t; this.ep = z.ep; const aussen = ['werk', 'flug', 'boden'].includes(z.ort), W = z.wetter, n = z.ort === 'werk' ? clamp(70 / Math.max(25, z.abstand), .25, 1) : 1, ro = this.rosa();
    const boe = 1 + .45 * Math.sin(t * .31) * Math.sin(t * .13 + 1);
    this.schleife('regen', W === 'regen' && aussen ? .2 : W === 'regen' && z.ort === 'design' ? .035 : 0, this.weiss(), 'bandpass', z.ort === 'design' ? 900 : 2600, .35); this.schleife('dach', W === 'regen' && z.ort === 'werk' ? .22 * n : 0, ro, 'bandpass', 520, .6);
    this.schleife('wind', aussen ? (W === 'schnee' ? .3 : W === 'regen' ? .2 : z.kalt ? .34 : .09) * boe : 0, ro, 'bandpass', (W === 'schnee' || z.kalt ? 420 : 300) * boe, 1.1); this.schleife('kanal', z.ort === 'design' && z.wind ? .42 : 0, ro, 'bandpass', 480, .5); this.schleife('saal', z.ort === 'design' || z.ort === 'stand' ? .035 : 0, ro, 'lowpass', 240);
    this.um.gain.setTargetAtTime(1, t, .2); const pro = (k, rate) => this.r() < rate * .12 && t > (this['w' + k] || 0), sperr = (k, d) => { this['w' + k] = t + d; };
    if (z.ort === 'werk' && z.tempo && z.leute) { const v = .2 * n * (W === 'nacht' ? .6 : 1), x = () => this.r() * 1.5 - .75, fl = z.bau ? 1 : .35;
      if (pro('niet', .32 * fl)) { const a = this.ort(x(), v * 1.1, .5), m = 7 + Math.floor(this.r() * 12); for (let i = 0; i < m; i++) { const q = t + .02 + i * .052; this.zisch(a, q, .035, .34, 1500, 1.4); this.note(a, 170, q, .04, .3, { f2: 110, typ: 'triangle' }); } sperr('niet', 1.6); }
      if (pro('hammer', .4 * fl)) { const a = this.ort(x(), v, .7), m = 2 + Math.floor(this.r() * 4), f = 620 + this.r() * 700, g = .36 + this.r() * .1; for (let i = 0; i < m; i++) { const q = t + .02 + i * g + this.r() * .03; for (const [k, h] of [[1, .22], [2.76, .15], [5.4, .09]]) this.note(a, f * k, q, .32 / k + .06, h); this.zisch(a, q, .02, .3, 3000, 1); } sperr('hammer', 1.8); }
      if (pro('bohr', .14 * fl)) { const a = this.ort(x(), v * .55, .4), d = .7 + this.r() * 1.3, f = 210 + this.r() * 120; for (const k of [1, 2.01, 5.02]) this.note(a, f * k * .6, t + .02, d, .16 / k, { typ: 'sawtooth', an: .15, f2: f * k, kurve: 'halt' }); this.zisch(a, t + .1, d, .1, 3800, 1.5, { an: .1 }); sperr('bohr', 4); }
      if (z.ep === 'papier' && pro('saege', .09 * fl)) { const a = this.ort(x(), v * .8, .4), m = 4 + Math.floor(this.r() * 5); for (let i = 0; i < m; i++) this.zisch(a, t + i * .3, .2, .22, i % 2 ? 1700 : 2300, 1.1, { an: .07 }); sperr('saege', 5); }
      if (pro('druck', .07)) { this.zisch(this.ort(x(), v * .8, .5), t, .5, .25, 4200, .7, { an: .01, f2: 2500 }); sperr('druck', 6); } }
    if (z.ort === 'werk' && ['klar', 'wolken'].includes(W) && pro('vogel', .16)) { const a = this.ort(this.r() * 1.8 - .9, .05), m = 2 + Math.floor(this.r() * 5), f = 2600 + this.r() * 1700; for (let i = 0; i < m; i++) this.note(a, f * (1 + this.r() * .25), t + i * (.11 + this.r() * .05), .09, .5, { f2: f * (.8 + this.r() * .5), an: .015 }); sperr('vogel', 2.5); }
    if (z.ort === 'werk' && W === 'nacht' && pro('grille', .5)) { const a = this.ort(this.r() * 1.6 - .8, .022); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) this.note(a, 4300, t + i * .2 + k * .035, .03, .5, { an: .008 }); sperr('grille', 1.1); }
    if (z.ort === 'design' && z.ep !== 'digital' && !z.wind && pro('stift', .22)) { const a = this.ort(this.r() * .8 - .4, .11, .1), m = 1 + Math.floor(this.r() * 4); for (let i = 0; i < m; i++) this.zisch(a, t + i * .17, .09 + this.r() * .07, .1, 3100 + this.r() * 1500, 1.2, { an: .03 }); sperr('stift', 1.3); }
    if (z.schritt) { const s = Math.floor(z.schritt); if (s !== this.sn) { this.sn = s; const a = this.ort(s % 2 ? .12 : -.12, .32, .18); this.note(a, 95, t, .09, .4, { f2: 55 }); this.zisch(a, t, .05, .1, W === 'schnee' ? 1400 : 800, .8); } }
    this.musik(z, t);
  }

  /* ---------- Musik: kleine Besetzung je Epoche, entsteht Takt für Takt ---------- */
  musik(z, t) {
    const leise = ['flug', 'boden', 'stand'].includes(z.ort) ? 0 : z.ort === 'start' ? .9 : .7; if (MUSIK[z.ep]?.length) { this.md.gain.setTargetAtTime(0, t, .6); if (!this.o.mus) return; if (!this.datei || this.dep !== z.ep) { this.datei?.pause(); this.dep = z.ep; const L = MUSIK[z.ep]; let i = Math.floor(this.r() * L.length); const a = this.datei = new Audio('assets/musik/' + L[i]); a.onended = () => { i = (i + 1) % L.length; a.src = 'assets/musik/' + L[i]; a.play().catch(() => {}); }; this.c.createMediaElementSource(a).connect(this.dg = this.c.createGain()); this.dg.connect(this.mu); a.play().catch(() => {}); } this.dg.gain.setTargetAtTime(leise, t, .6); return; }
    this.md.gain.setTargetAtTime(leise, t, .8); if (!this.o.mus) { this.mt = 0; return; } if (!this.mt || this.mt < t - 1) { this.mt = t + .6; this.ta = 0; } if (this.mep !== z.ep) { this.mep = z.ep; this.ta = 0; this.mt = Math.max(this.mt, t + 1); this.mel = null; }
    while (this.mt < t + 1.2) this.mt += this.taktSpielen(z.ep, this.ta++, this.mt);
  }
  // Ein Takt; liefert seine Länge. Nach 32 Takten folgt eine Pause, damit es nicht ermüdet.
  taktSpielen(ep, n, t) {
    const r = this.r, z = this.md, A = { papier: [76, 'jazz'], schalttafel: [92, 'bossa'], digital: [80, 'flaeche'] }[ep] || [76, 'jazz'], bt = 60 / A[0], len = bt * 4, k = n % 44; if (k >= 32) return len;
    // Akkorde [Grundton, Terz, Quinte, Septime, None] als Halbtöne über C, vier Teile AABA
    const M7 = [0, 4, 7, 11, 14], m7 = [0, 3, 7, 10, 14], D7 = [0, 4, 7, 10, 14], F = { jazz: { a: [[2, m7], [7, D7], [0, M7], [9, m7], [2, m7], [7, D7], [0, M7], [0, M7]], b: [[5, M7], [10, D7], [0, M7], [9, D7], [2, m7], [2, m7], [7, D7], [7, D7]] }, bossa: { a: [[0, M7], [0, M7], [2, D7], [2, D7], [2, m7], [7, D7], [0, M7], [7, D7]], b: [[5, M7], [5, m7], [4, m7], [9, D7], [2, m7], [7, D7], [4, m7], [9, D7]] }, flaeche: { a: [[9, m7], [5, M7], [0, M7], [7, [0, 4, 7, 9, 14]], [9, m7], [5, M7], [2, m7], [7, [0, 5, 7, 12, 14]]], b: [[5, M7], [7, [0, 4, 7, 9, 14]], [4, m7], [9, m7], [5, M7], [7, [0, 4, 7, 9, 14]], [9, m7], [9, m7]] } }[A[1]];
    const teil = Math.floor(k / 8), [g, ak] = F[teil === 2 ? 'b' : 'a'][k % 8], ton = i => 60 + g + ak[i], hum = () => (r() - .5) * .016, bass = 36 + (g > 7 ? g - 12 : g), leit = [0, 2, 4, 5, 7, 9, 11];
    // Melodie: Akkordtöne auf die Eins, dazwischen Tonleiterschritte; der A-Teil kehrt wieder, damit man ihn erkennt
    this.mel ??= {}; const mk = ep + (teil === 2 ? 'b' : 'a') + k % 8, mel = this.mel[mk] ??= (() => { if (k % 4 === 3 && r() < .75) return []; let p = this.mp ?? 74; const o = [], R = A[1] === 'flaeche' ? [[0, 3]] : [[0, 1.5], [1.5, 1], [2.5, 1.5]], R2 = [[0, 1], [1, .66], [1.66, 1.34], [3, 1]], L = r() < .5 ? R : A[1] === 'flaeche' ? [[0, 1.5], [1.5, 2.5]] : R2; L.forEach(([b, d], i) => { if (i && r() < .18) return; if (!i) { const C = [1, 2, 3, 4].flatMap(q => [ton(q), ton(q) + 12]).filter(q => q > 66 && q < 86).sort((a, b) => Math.abs(a - p) - Math.abs(b - p)); p = C[Math.floor(r() * 2)] ?? p; } else { const s = r() < .5 ? 1 : -1; for (let q = 1; q < 5; q++) if (leit.includes((p + s * q + 120) % 12)) { p += s * q; break; } p = clamp(p, 67, 85); } o.push([b, d, p]); }); this.mp = p; return o; })();
    const vib = (f, a, d, v) => { this.note(z, f, a, d + .9, v, { an: .003 }); this.note(z, f * 4, a, .22, v * .28, { an: .002 }); }, ep2 = (f, a, d, v) => { this.note(z, f, a, d + .5, v, { an: .006 }); this.note(z, f * 2, a, d * .5 + .2, v * .2, { an: .004 }); this.note(z, f * 7, a, .07, v * .07); }, tief = (m, a, d, v) => { this.note(z, hz(m), a, d, v, { typ: 'triangle', an: .012 }); this.note(z, hz(m) * 2, a, d * .6, v * .3); this.note(z, hz(m) * 3, a, .12, v * .12); }, besen = (a, v) => this.zisch(z, a, .13, v, 5200, .5, { an: .02 });
    if (A[1] === 'jazz') { const swing = b => b % 1 > .4 && b % 1 < .6 ? Math.floor(b) + .66 : b; [[0, bass], [1, bass + ak[1]], [2, bass + ak[2]], [3, r() < .5 ? bass + ak[3] - 12 : bass + ak[2]]].forEach(([b, m]) => tief(m, t + b * bt + hum(), bt * .9, .26)); for (const b of [0, 1, 1.66, 2, 3, 3.66]) besen(t + b * bt, b % 2 === 1 ? .05 : .025); for (const b of r() < .5 ? [.66, 2.66] : [1.66]) for (const i of [1, 3, 4]) ep2(hz(ton(i) - 12), t + b * bt + hum(), .35, .05); for (const [b, d, p] of mel) vib(hz(p), t + swing(b) * bt + hum(), d * bt, .15); }
    else if (A[1] === 'bossa') { [[0, 0], [1.5, 7], [2, 7], [3.5, 0]].forEach(([b, i]) => tief(bass + i, t + b * bt, bt * .8, .24)); for (let i = 0; i < 8; i++) this.zisch(z, t + i * bt / 2 + hum(), .05, i % 2 ? .03 : .018, 6800, .7); for (const b of [0, 1.5, 3]) this.note(z, 1750, t + b * bt, .03, .05); for (const b of [0, 1, 2.5]) for (const i of [1, 2, 3, 4]) ep2(hz(ton(i) - 12), t + b * bt + hum(), bt * .5, .045); for (const [b, d, p] of mel) ep2(hz(p), t + b * bt + hum(), d * bt, .13); }
    else { const f = this.filter('lowpass', 750, .6); f.connect(z); for (const i of [0, 1, 2, 3]) for (const de of [-.06, .06]) this.note(f, hz(ton(i) - 12 + de), t, len * 1.25, .03, { typ: 'sawtooth', an: len * .4, kurve: 'halt' }); tief(bass, t, len * .95, .2); if (k > 7) for (let i = 0; i < 8; i++) if ((i * 5 + k) % 3) this.note(z, hz(ton([0, 2, 1, 3, 2, 4, 1, 2][i]) + 12), t + i * bt / 2, .5, .035 + (i % 4 ? 0 : .015)); for (const [b, d, p] of mel) vib(hz(p), t + b * bt, d * bt, .1); }
    return len;
  }
}
