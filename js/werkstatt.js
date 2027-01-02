// Formwerkstatt: Bauplan zum Ziehen. Jede Linie des Flugzeugs besteht aus Punkten mit Griffen.
import { nasenmotor } from './anordnung.js';
import { kurve, weich, teilen, passen, querschnitt, rumpfForm, fluegelForm, heckForm } from './kurve.js';
import { rumpfStart, fluegelStart, heckStart, zeichenMass } from './plane.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r4 = v => Math.round(v * 1e4) / 1e4, T = { seite: 'Seite', oben: 'Von oben', schnitt: 'Querschnitt', fluegel: 'Flügel', vorn: 'Flügel von vorn', seitenl: 'Seitenleitwerk', hoehenl: 'Höhenleitwerk' };
const TIPP = { seite: 'Zieh an einem Punkt oder direkt an der Linie. Auch das Cockpitfenster lässt sich verschieben.', oben: 'Beide Seiten bewegen sich gleich.', schnitt: 'Oben einen Schnitt wählen, dann die Ecken runder oder kantiger ziehen.', fluegel: 'Oben ist die Vorderkante, unten die Hinterkante.', vorn: 'Hier knickst oder biegst du den Flügel nach oben.', seitenl: 'Der oberste Punkt ändert auch die Höhe.', hoehenl: 'Beide Seiten bewegen sich gleich.' };
export class Werkstatt {
  // on: { change(fertig), close(), info(), cam(ansicht), toast(text) }
  constructor(el, on) {
    this.el = el; this.on = on; this.offen = false; this.zeigen = new Map();
    el.innerHTML = '<div class="fk"><div class="ft" role="group" aria-label="Ansicht"></div><div class="fr"><button data-f="undo" aria-label="Rückgängig" title="Rückgängig"><svg viewBox="0 0 24 24"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12h-1" transform="translate(0 -3)"/></svg></button><button data-f="redo" aria-label="Wiederholen" title="Wiederholen"><svg viewBox="0 0 24 24"><path d="m15 7 5 5-5 5M20 12H10a6 6 0 0 0 0 12h1" transform="translate(0 -3)"/></svg></button><button class="fp" data-f="close">Fertig</button></div></div><svg class="fz" tabindex="0" aria-label="Bauplan"></svg><div class="fb"><div class="fw"></div><div class="fi" aria-live="polite"></div></div>';
    this.svg = el.querySelector('.fz'); el.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && !b.disabled) this.tun(b.dataset.f, b.dataset.v); });
    const s = this.svg; s.addEventListener('pointerdown', e => this.runter(e)); s.addEventListener('pointermove', e => this.zieh(e)); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, e => this.hoch(e));
    s.addEventListener('wheel', e => { e.preventDefault(); this.zoomen(Math.exp(-e.deltaY * .0016), ...this.ort(e)); }, { passive: false });
    addEventListener('keydown', e => { if (!this.offen || e.target.tagName === 'INPUT') return; const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'; if (z || (e.ctrlKey && e.key === 'y')) { e.preventDefault(); this.tun(z && !e.shiftKey ? 'undo' : 'redo'); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.tun('weg'); } else if (e.key === 'Escape') this.tun('close'); else if (/^Arrow/.test(e.key) && this.wahl && document.activeElement === s) { e.preventDefault(); this.stups(e.key); } });
    new ResizeObserver(() => this.offen && this.malen()).observe(s);
  }
  open(d, tab = 'seite') {
    const neu = []; if (!rumpfForm(d)) { d.form = rumpfStart(d); neu.push('form'); } else if (Math.abs(d.form.l - d.len / (d.dia / 2)) > 1e-4) d.form = passen(d.form, d.len / (d.dia / 2)); if (!fluegelForm(d)) { d.flf = fluegelStart(d); neu.push('flf'); } if (d.tailType !== 'V' && !heckForm(d)) { d.lwf = heckStart(d); neu.push('lwf'); }
    this.neu = neu; this.d = d; this.st = [this.bild()]; this.si = 0; this.offen = true; this.wahl = null; this.zug = null; this.zeigen.clear(); this.el.hidden = false; this.orig = true; this.q = 1; this.tab = null; this.ansicht(tab); this.on.change(true);
  }
  close() { // Unberührte Teile folgen weiter den normalen Reglern
    if (!this.offen) return; const d = this.d, gl = (a, k) => JSON.stringify(k.map(x => a[x])) === JSON.stringify(k.map(x => a.o[x])); if (d.form && gl(d.form, ['top', 'bot', 'wid', 'quer']) && JSON.stringify(d.form.cw) === '[0,0,1]') delete d.form; if (d.flf && gl(d.flf, ['v', 'h', 'y'])) delete d.flf; if (d.lwf && gl(d.lwf, ['v', 'h', 'sv', 'sh']) && d.lwf.H === 1) delete d.lwf; this.offen = false; this.el.hidden = true; this.on.close();
  }
  bild() { const d = this.d; return JSON.stringify([d.form, d.flf, d.lwf || null]); }
  merken() { const b = this.bild(); if (b === this.st[this.si]) return; this.st.length = this.si + 1; this.st.push(b); if (this.st.length > 120) this.st.shift(); this.si = this.st.length - 1; }
  laden(i) { this.si = i; const [a, b, c] = JSON.parse(this.st[i]); this.d.form = a; this.d.flf = b; if (c) this.d.lwf = c; this.wahl = null; this.fertig(false); }
  fertig(m = true) { if (m) this.merken(); this.mass(); this.malen(); this.on.change(true); this.leiste(); }
  tabs() { const d = this.d; return Object.keys(T).filter(k => !(k === 'seitenl' && d.tailType === 'V') && !(k === 'hoehenl' && (d.tailType === 'V' || !d.lwf?.sv))); }
  ansicht(t) { if (!this.tabs().includes(t)) t = 'seite'; const neu = t !== this.tab; this.tab = t; this.wahl = null; this.mass(); if (neu) { this.ganz(innerWidth < 600 && t === 'seite' ? 'nase' : undefined); this.on.cam(t); } this.malen(); this.leiste(); }
  mass() { const { F, w, h } = zeichenMass(this.d); this.F = F; this.w = w; this.h = h; }
  // Linien dieser Ansicht: P = Punkte, zu = Formwert -> Meter (rechts, oben), von = zurück, y = erlaubter Bereich
  linien() {
    const { d, w, h } = this, R = d.dia / 2, f = d.form, jn = f.k[0] === 'j', rumpf = { zu: (x, y) => [-x * R, y * R], von: (u, v) => [-u / R, v / R] }, fest = jn ? 3 : f.k[0] === 'k' && nasenmotor(d) ? 1 : 0;
    if (this.tab === 'seite') return [{ id: 'top', P: f.top, O: f.o.top, y: [-1, 2.4], fest, ...rumpf }, { id: 'bot', P: f.bot, O: f.o.bot, y: [-2, 1.2], fest, ...rumpf }];
    if (this.tab === 'oben') return [{ id: 'wid', P: f.wid, O: f.o.wid, y: [0, 1.6], fest, spiegel: 1, ...rumpf }];
    const ch = d.chord; if (this.tab === 'fluegel') { const m = { zu: (q, y) => [q * w.half, -w.tan * q - y * ch], von: (u, v) => { const q = u / w.half; return [q, (-v - w.tan * q) / ch]; } }; return [{ id: 'v', P: d.flf.v, O: d.flf.o.v, y: [-3, 4], ...m }, { id: 'h', P: d.flf.h, O: d.flf.o.h, y: [-3, 4], ...m }]; }
    if (this.tab === 'vorn') return [{ id: 'y', P: d.flf.y, O: d.flf.o.y, y: [-.25, .5], start: 1, zu: (q, y) => [q * w.half, y * w.half], von: (u, v) => [u / w.half, v / w.half] }];
    if (this.tab === 'seitenl') { const H = h.H, m = { hoch: 1, zu: (q, y) => [-y * h.fc, q * H], von: (u, v) => [v / H, -u / h.fc] }; return [{ id: 'v', P: d.lwf.v, O: d.lwf.o.v, y: [-3.2, 2], ...m }, { id: 'h', P: d.lwf.h, O: d.lwf.o.h, y: [-3.2, 2], ...m }]; }
    if (this.tab === 'hoehenl') { const m = { zu: (q, y) => [q * h.th, -y * h.tc], von: (u, v) => [u / h.th, -v / h.tc] }; return [{ id: 'v', P: d.lwf.sv, O: d.lwf.o.sv, y: [-3, 3], ...m }, { id: 'h', P: d.lwf.sh, O: d.lwf.o.sh, y: [-3, 3], ...m }]; }
    return [];
  }
  /* ---------- Ausschnitt ---------- */
  rect() { const r = this.svg.getBoundingClientRect(); return [Math.max(50, r.width), Math.max(50, r.height), r.left, r.top]; }
  ganz(teil) {
    const [W, H] = this.rect(), R = this.d.dia / 2; let b = [1e9, 1e9, -1e9, -1e9]; const nimm = ([u, v]) => { b = [Math.min(b[0], u), Math.min(b[1], v), Math.max(b[2], u), Math.max(b[3], v)]; };
    if (this.tab === 'schnitt') { nimm([-R * 1.25, -R * 1.25]); nimm([R * 1.25, R * (this.d.doppel ? 1.7 : 1.25)]); } else for (const l of this.linien()) for (let i = 0; i <= 40; i++) { const x = l.P[0][0] + (l.P.at(-1)[0] - l.P[0][0]) * i / 40, y = kurve(l.P)(x); nimm(l.zu(x, y)); if (l.spiegel) nimm(l.zu(x, -y)); }
    if (this.tab === 'vorn') { const m = (b[1] + b[3]) / 2; b[1] = Math.min(b[1], m - 1); b[3] = Math.max(b[3], m + 1); } const L = b[2] - b[0]; if (teil === 'nase') b[0] = b[2] - Math.min(L, R * 6); if (teil === 'heck') b[2] = b[0] + Math.min(L, R * 8);
    this.k = Math.min((W - 70) / (b[2] - b[0]), (H - 56) / (b[3] - b[1])); this.cx = (b[0] + b[2]) / 2; this.cy = (b[1] + b[3]) / 2;
  }
  auf([u, v]) { const [W, H] = this.rect(); return [W / 2 + (u - this.cx) * this.k, H / 2 - (v - this.cy) * this.k]; }
  ab(x, y) { const [W, H] = this.rect(); return [this.cx + (x - W / 2) / this.k, this.cy - (y - H / 2) / this.k]; }
  ort(e) { const [, , l, t] = this.rect(); return [e.clientX - l, e.clientY - t]; }
  zoomen(f, x, y) { const a = this.ab(x, y); this.k = clamp(this.k * f, 4, 2500); const b = this.ab(x, y); this.cx += a[0] - b[0]; this.cy += a[1] - b[1]; this.malen(); }
  /* ---------- Zeichnen ---------- */
  weg(l, P, sp = 1) { const pt = (x, y) => this.auf(l.zu(x, y * sp)).map(v => v.toFixed(1)).join(' '); let s = ''; P.forEach((p, i) => { if (!i) { s = 'M' + pt(p[0], p[1]); return; } const a = P[i - 1], h = p[0] - a[0], k1 = a[4] > h ? h / a[4] : 1, k2 = -p[2] > h ? h / -p[2] : 1; s += `C${pt(a[0] + a[4] * k1, a[1] + a[5] * k1)} ${pt(p[0] + p[2] * k2, p[1] + p[3] * k2)} ${pt(p[0], p[1])}`; }); return s; }
  malen() {
    if (!this.offen) return; const [W, H] = this.rect(); let s = ''; const st = [1, 2, 5, 10].find(m => m * this.k > 38) || 20, lo = this.ab(0, H), hi = this.ab(W, 0); let g = '';
    for (let u = Math.ceil(lo[0] / st) * st; u < hi[0]; u += st) { const x = this.auf([u, 0])[0].toFixed(1); g += `M${x} 0V${H}`; } for (let v = Math.ceil(lo[1] / st) * st; v < hi[1]; v += st) { const y = this.auf([0, v])[1].toFixed(1); g += `M0 ${y}H${W}`; } s += `<path class="g" d="${g}"/><text class="t" x="10" y="${H - 10}">Raster ${st} m</text>`;
    s += this.tab === 'schnitt' ? this.malSchnitt() : this.malLinien(); this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); this.svg.innerHTML = s;
  }
  malLinien() {
    const L = this.linien(), { F, d } = this, R = d.dia / 2; let s = '';
    if (L.length > 1) { const a = this.weg(L[0], L[0].P), r = []; for (let i = 60; i >= 0; i--) { const P = L[1].P, x = P[0][0] + (P.at(-1)[0] - P[0][0]) * i / 60; r.push('L' + this.auf(L[1].zu(x, kurve(P)(x))).map(v => v.toFixed(1)).join(' ')); } s += `<path class="fl" d="${a}${r.join('')}Z"/>`; } else if (L[0].spiegel) s += `<path class="fl" d="${this.weg(L[0], L[0].P)}"/><path class="fl" d="${this.weg(L[0], L[0].P, -1)}"/>`;
    if (this.orig) for (const l of L) { s += `<path class="o" d="${this.weg(l, l.O)}"/>`; if (l.spiegel) s += `<path class="o" d="${this.weg(l, l.O, -1)}"/>`; }
    const kl = F.cabEnd - F.cs; if (['seite', 'oben'].includes(this.tab)) { const h = this.tab === 'seite', p = (x, y) => this.auf([-x, y]).map(v => v.toFixed(1)).join(' '); if (kl > 0 && d.seats && !F.small) { const o = h ? Math.min(F.floor + 1.88, F.at((F.cs + F.cabEnd) / 2).t * .94) : R * .85, u = h ? F.floor : -R * .85; s += `<path class="k" d="M${p(F.cs, u)}L${p(F.cabEnd, u)}L${p(F.cabEnd, o)}L${p(F.cs, o)}Z"/><text class="t" x="${this.auf([-(F.cs + F.cabEnd) / 2, 0])[0]}" y="${this.auf([0, (o + u) / 2])[1] + 5}" text-anchor="middle">Kabine</text>`; }
      if (!h) { const w = this.w, q = [0, .25, .5, .75, 1]; for (const z of [1, -1]) s += `<path class="k" d="M${[...q.map(x => this.auf([w.leX(x), z * w.half * x])), ...q.reverse().map(x => this.auf([w.leX(x) - w.root0 * w.fix(x), z * w.half * x]))].map(a => a.map(v => v.toFixed(1)).join(' ')).join('L')}Z"/>`; }
      if (h && F.nf) { const N = F.nf, [x0, y0] = this.auf([-N.x.at(-1), N.y1]), xv = (() => { let a = 0, b = N.L * 1.5; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; N.top(m) < (N.y0 + N.y1) / 2 ? a = m : b = m; } return a; })(), [x1, y1] = this.auf([-xv, N.y0]); this.fenster = [x0, y0, x1, y1]; s += `<rect class="cw${this.wahl?.id === 'cw' ? ' s' : ''}" x="${x0}" y="${y0}" width="${Math.max(6, x1 - x0)}" height="${Math.max(5, y1 - y0)}" rx="4"/>`; } else this.fenster = null; }
    for (const l of L) { s += `<path class="l" d="${this.weg(l, l.P)}"/>`; if (l.spiegel) s += `<path class="l m" d="${this.weg(l, l.P, -1)}"/>`; }
    if (this.tab === 'vorn') { const [x, y] = this.auf([0, 0]), r = R * this.k; s += `<circle class="k" cx="${x}" cy="${y - (this.F.R ? (-this.w.wy) * this.k : 0)}" r="${r}"/>`; }
    for (const l of L) { const w = this.wahl; if (w?.id === l.id && l.P[w.i]) { const p = l.P[w.i], a = this.auf(l.zu(p[0], p[1])); for (const [n, j] of this.griffe(l, w.i)) { const b = this.auf(l.zu(p[0] + p[j], p[1] + p[j + 1])); s += `<path class="h" d="M${a}L${b}"/><circle class="hp" cx="${b[0]}" cy="${b[1]}" r="6"/>`; void n; } } l.P.forEach((p, i) => { const [x, y] = this.auf(l.zu(p[0], p[1])), c = `p${w?.id === l.id && w.i === i ? ' s' : ''}${this.gesperrt(l, i) ? ' z' : ''}`; s += p[6] ? `<rect class="${c}" x="${x - 6.5}" y="${y - 6.5}" width="13" height="13"/>` : `<circle class="${c}" cx="${x}" cy="${y}" r="7.5"/>`; }); }
    return s;
  }
  schnittMass(i = this.q) { const F = this.F, x = this.d.form.quer[i][0] * F.R, c = F.at(x); return { c, x, s: (k, n) => this.d.form.quer[i][k] }; }
  malSchnitt() {
    const { c } = this.schnittMass(), p = []; for (let j = 0; j <= 120; j++) { const [y, z] = this.F.pt(c, j / 120 * Math.PI * 2); p.push(this.auf([z, y]).map(v => v.toFixed(1)).join(' ')); } let s = `<path class="l fl2" d="M${p.join('L')}Z"/>`; const g = this.ecken(c); s += `<path class="h" d="M${this.auf([-c.w, c.m])}L${this.auf([c.w, c.m])}"/>`; for (const [id, u, v] of g) for (const z of id === 'm' ? [1] : [1, -1]) { const [x, y] = this.auf([u * z, v]); s += `<circle class="p${this.wahl?.id === id ? ' s' : ''}" cx="${x}" cy="${y}" r="8.5"/>`; }
    return s;
  }
  ecken(c) { const e = n => .5 ** (1 / n); return [['m', c.w, c.m], ['no', c.w * e(c.n), c.m + (c.t - c.m) * e(c.n)], ['nu', c.w * e(c.u), c.m - (c.m - c.b) * e(c.u)]]; }
  griffe(l, i) { const n = l.P.length - 1, o = []; if (i > 0) o.push(['a', 2]); if (i < n) o.push(['b', 4]); return o; }
  gesperrt(l, i) { const n = l.P.length - 1; return (i === 0 && ((l.fest & 1) || l.start)) || (i === n && (l.fest & 2)); }
  /* ---------- Anfassen ---------- */
  treffer(x, y, r) {
    const nah = (a, b) => Math.hypot(a - x, b - y); if (this.tab === 'schnitt') { let b = null, bd = r + 6; for (const [id, u, v] of this.ecken(this.schnittMass().c)) for (const z of [1, -1]) { const k = nah(...this.auf([u * z, v])); if (k < bd) { bd = k; b = { id, z }; } } return b; }
    const L = this.linien(), w = this.wahl, l0 = w && L.find(l => l.id === w.id); let b = null, bd = r; if (l0 && l0.P[w.i]) for (const [, j] of this.griffe(l0, w.i)) { const p = l0.P[w.i], k = nah(...this.auf(l0.zu(p[0] + p[j], p[1] + p[j + 1]))); if (k < bd) { bd = k; b = { id: l0.id, i: w.i, g: j }; } }
    for (const l of L) l.P.forEach((p, i) => { const k = nah(...this.auf(l.zu(p[0], p[1]))) - (b?.g ? 0 : 1); if (k < bd) { bd = k; b = { id: l.id, i }; } }); if (b) return b;
    if (this.fenster && x > this.fenster[0] - 8 && x < this.fenster[2] + 8 && y > this.fenster[1] - 8 && y < this.fenster[3] + 8) return { id: 'cw' };
    bd = Math.min(r, 15); for (const l of L) for (const sp of l.spiegel ? [1, -1] : [1]) { const f = kurve(l.P), n = 300, a = l.P[0][0], e = l.P.at(-1)[0]; for (let i = 3; i < n - 2; i++) { const t = i / n, q = a + (e - a) * (l.zu(0, 0)[1] === 0 && l.id.length === 3 ? t * t : t), k = nah(...this.auf(l.zu(q, f(q) * sp))); if (k < bd) { bd = k; b = { id: l.id, x: q, neu: 1, sp }; } } } return b;
  }
  runter(e) {
    this.svg.setPointerCapture(e.pointerId); this.svg.focus({ preventScroll: true }); const o = this.ort(e); this.zeigen.set(e.pointerId, o); if (this.zeigen.size === 2) { if (this.zug?.start) this.hochZug(); this.zug = null; const [a, b] = [...this.zeigen.values()]; this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; } if (this.zeigen.size > 2) return;
    const t = this.treffer(...o, e.pointerType === 'mouse' ? 13 : 24); if (!t) { this.zug = { pan: o, c: [this.cx, this.cy], tap: 1 }; return; }
    if (t.neu) { const l = this.linien().find(l => l.id === t.id); if (l.P.length >= 24) return this.on.toast('Mehr als 24 Punkte je Linie gehen nicht.'); t.i = teilen(l.P, t.x); this.on.ton?.('punkt'); }
    this.wahl = t; if (t.id !== 'cw' && this.tab !== 'schnitt') { const l = this.linien().find(l => l.id === t.id), p = l.P[t.i], g = t.g || 0, z = this.auf(l.zu(p[0] + (g ? p[g] : 0), p[1] + (g ? p[g + 1] : 0))); this.zug = { t, start: 1, v: [z[0] - o[0], (z[1] - o[1])] }; if (t.sp === -1) this.zug.v = [0, 0], this.zug.sp = -1; } else this.zug = { t, start: 1, von: o, cw: this.d.form.cw.slice() };
    this.malen(); this.leiste();
  }
  zieh(e) {
    if (!this.zeigen.has(e.pointerId)) return; const o = this.ort(e); this.zeigen.set(e.pointerId, o); if (this.zeigen.size === 2 && this.pinch) { const [a, b] = [...this.zeigen.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; this.cx -= (m[0] - this.pinch.m[0]) / this.k; this.cy += (m[1] - this.pinch.m[1]) / this.k; this.zoomen(d / this.pinch.d, ...m); this.pinch = { d, m }; return; }
    const z = this.zug; if (!z) return; if (z.pan) { if (Math.hypot(o[0] - z.pan[0], o[1] - z.pan[1]) > 5) z.tap = 0; this.cx = z.c[0] - (o[0] - z.pan[0]) / this.k; this.cy = z.c[1] + (o[1] - z.pan[1]) / this.k; return this.malen(); }
    const t = z.t, R = this.d.dia / 2; z.bewegt = 1;
    if (this.tab === 'schnitt') { const Q = this.d.form.quer[this.q], { c } = this.schnittMass(), [u, v] = this.ab(...o); if (t.id === 'm') Q[1] = r4(clamp((v - c.b) / (c.t - c.b), .15, .85)); else { const h = t.id === 'no' ? c.t - c.m : c.m - c.b, q = clamp((Math.abs(u) / c.w + Math.max(0, t.id === 'no' ? v - c.m : c.m - v) / h) / 2, .58, .93); Q[t.id === 'no' ? 2 : 3] = r4(clamp(Math.log(.5) / Math.log(q), 1.3, 7)); } }
    else if (t.id === 'cw') { const cw = this.d.form.cw; cw[0] = r4(clamp(z.cw[0] - (o[0] - z.von[0]) / this.k / R, -1.2, 3)); cw[1] = r4(clamp(z.cw[1] - (o[1] - z.von[1]) / this.k / R, -.8, .9)); }
    else { const l = this.linien().find(l => l.id === t.id); let [x, y] = l.von(...this.ab(o[0] + z.v[0], o[1] + z.v[1])); if (z.sp) y = -y; t.g ? this.griffZu(l, t.i, t.g, x, y) : this.punktZu(l, t.i, x, y); }
    this.mass(); this.malen(); this.on.change(false);
  }
  punktZu(l, i, x, y) {
    if (this.gesperrt(l, i)) return; const P = l.P, n = P.length - 1, p = P[i], e = (P[n][0] - P[0][0]) * .004; if (l.hoch && i === n) { this.d.lwf.H = r4(clamp(this.d.lwf.H * x, .55, 1.7)); } x = i === 0 ? P[0][0] : i === n ? P[n][0] : clamp(x, P[i - 1][0] + e, P[i + 1][0] - e); y = clamp(y, ...l.y);
    const g = this.linien().find(k => k.id !== l.id && !k.spiegel); if (g && g.id !== 'y') { const q = kurve(g.P)(x), vorn = ['top', 'bot'].includes(l.id), sp = vorn && i === 0 ? 0 : .04; if (l.id === 'top') y = Math.max(y, q + sp); if (l.id === 'bot') y = Math.min(y, q - sp); if (l.id === 'v') y = Math.min(y, q - .06); if (l.id === 'h') y = Math.max(y, q + .06); }
    if (i === 0 && (l.id === 'top' || l.id === 'bot')) { const a = this.d.form.top[0], b = this.d.form.bot[0]; if (a[1] - b[1] < .03) { a[1] = b[1] = r4(clamp(y, -1, 1)); return; } } p[0] = r4(x); p[1] = r4(y);
  }
  griffZu(l, i, j, x, y) {
    const P = l.P, p = P[i]; let dx = x - p[0], dy = clamp(y, l.y[0] - 1, l.y[1] + 1) - p[1]; if (j === 2) dx = clamp(dx, P[i - 1][0] - p[0], 0); else dx = clamp(dx, 0, P[i + 1][0] - p[0]); p[j] = r4(dx); p[j + 1] = r4(dy); const k = 6 - j, m = this.griffe(l, i).some(g => g[1] === k); if (p[6] || !m) return;
    const o = l.zu(0, 0), len = (a, b) => { const q = l.zu(a, b); return Math.hypot(q[0] - o[0], q[1] - o[1]); }, h = len(p[k], p[k + 1]), f = h / (len(dx, dy) || 1); p[k] = r4(-dx * f); p[k + 1] = r4(-dy * f);
  }
  hochZug() { const z = this.zug; this.zug = null; if (z?.start) { if (z.t.g) z.t.g = 0; this.fertig(); if (z.bewegt) this.on.ton?.('los'); if (this.tab === 'seitenl') { const l = this.linien()[0], y = this.auf(l.zu(1, 0))[1]; if (y < 8 || y > this.rect()[1] * .5) { this.ganz(); this.malen(); } } } }
  hoch(e) { if (!this.zeigen.delete(e.pointerId)) return; if (this.pinch) { if (!this.zeigen.size) this.pinch = null; return; } if (this.zug?.pan) { if (this.zug.tap && this.wahl) { this.wahl = null; this.malen(); this.leiste(); } this.zug = null; return; } this.hochZug(); }
  get zieht() { return !!this.zug?.start; }
  stups(k) { const w = this.wahl, l = this.linien().find(l => l.id === w.id); if (!l) return; const p = l.P[w.i], [u, v] = l.zu(p[0], p[1]), s = 2 / this.k; this.punktZu(l, w.i, ...l.von(u + (k === 'ArrowRight' ? s : k === 'ArrowLeft' ? -s : 0), v + (k === 'ArrowUp' ? s : k === 'ArrowDown' ? -s : 0))); this.fertig(); }
  /* ---------- Knöpfe ---------- */
  tun(f, v) {
    const w = this.wahl, l = w && this.linien().find(l => l.id === w.id), d = this.d;
    if (f === 'tab') return this.ansicht(v); if (f === 'close') return this.close(); if (f === 'undo') return this.si > 0 && this.laden(this.si - 1); if (f === 'redo') return this.si < this.st.length - 1 && this.laden(this.si + 1);
    if (f === 'balance') { this.on.balance(); return this.fertig(false); }
    if (f === 'zoom') { this.ganz(v); return this.malen(); } if (f === 'plus' || f === 'minus') { const [W, H] = this.rect(); return this.zoomen(f === 'plus' ? 1.4 : 1 / 1.4, W / 2, H / 2); } if (f === 'orig') { this.orig = !this.orig; this.malen(); return this.leiste(); }
    if (f === 'rund' && l) { weich(l.P, w.i); if (w.i === 0 && ['top', 'bot', 'wid'].includes(l.id) && d.form.k[0] === 'g' && !nasenmotor(d)) { const q = l.P[1]; l.P[0][4] = 0; l.P[0][5] = (q[1] - l.P[0][1]) * .55; } l.P[w.i] = l.P[w.i].map(r4); return this.fertig(); }
    if (f === 'ecke' && l) { const p = l.P[w.i]; if (!p[6]) { p[6] = 1; const a = l.P[w.i - 1], b = l.P[w.i + 1]; if (a) { p[2] = r4((a[0] - p[0]) / 3); p[3] = r4((a[1] - p[1]) / 3); } if (b) { p[4] = r4((b[0] - p[0]) / 3); p[5] = r4((b[1] - p[1]) / 3); } } return this.fertig(); }
    if (f === 'weg') { if (!l || w.i === 0 || w.i === l.P.length - 1) return; l.P.splice(w.i, 1); this.wahl = null; return this.fertig(); }
    if (f === 'schnitt') { this.q = +v; this.wahl = null; this.malen(); return this.leiste(); } if (f === 'mehr') { const Q = d.form.quer, i = Math.min(this.q, Q.length - 2), x = (Q[i][0] + Q[i + 1][0]) / 2; if (Q.length >= 12) return; Q.splice(i + 1, 0, [x, ...querschnitt(Q)(x)].map(r4)); this.q = i + 1; return this.fertig(); } if (f === 'weniger') { const Q = d.form.quer; if (Q.length < 3) return; Q.splice(this.q, 1); this.q = Math.min(this.q, Q.length - 1); return this.fertig(); }
    if (f === 'groesser' || f === 'kleiner') { const c = d.form.cw; c[2] = r4(clamp(c[2] * (f === 'groesser' ? 1.08 : 1 / 1.08), .6, 1.8)); return this.fertig(); }
    if (f === 'reset') { const c = x => structuredClone(x); if (this.tab === 'seite') { d.form.top = c(d.form.o.top); d.form.bot = c(d.form.o.bot); d.form.cw = [0, 0, 1]; } else if (this.tab === 'oben') d.form.wid = c(d.form.o.wid); else if (this.tab === 'schnitt') { d.form.quer = c(d.form.o.quer); this.q = Math.min(this.q, d.form.quer.length - 1); } else if (this.tab === 'fluegel') { d.flf.v = c(d.flf.o.v); d.flf.h = c(d.flf.o.h); } else if (this.tab === 'vorn') d.flf.y = c(d.flf.o.y); else if (this.tab === 'seitenl') { d.lwf.v = c(d.lwf.o.v); d.lwf.h = c(d.lwf.o.h); d.lwf.H = 1; } else { d.lwf.sv = c(d.lwf.o.sv); d.lwf.sh = c(d.lwf.o.sh); } this.wahl = null; this.fertig(); }
  }
  leiste() {
    const b = (f, t, o = {}) => `<button data-f="${f}"${o.v != null ? ` data-v="${o.v}"` : ''}${o.an != null ? ` aria-pressed="${o.an}"` : ''}${o.aus ? ' disabled' : ''}>${t}</button>`, w = this.wahl, l = w && this.linien().find(l => l.id === w.id), q = this.d.form.quer; this.el.querySelector('.ft').innerHTML = this.tabs().map(k => b('tab', T[k], { v: k, an: this.tab === k })).join('');
    this.el.querySelector('[data-f=undo]').disabled = this.si < 1; this.el.querySelector('[data-f=redo]').disabled = this.si >= this.st.length - 1;
    const p = l?.P[w.i], rand = l && (w.i === 0 || w.i === l.P.length - 1); let s = ''; if (this.tab === 'schnitt') s = q.map((x, i) => b('schnitt', `${Math.round(x[0] / this.d.form.l * 100)} %`, { v: i, an: i === this.q })).join('') + b('mehr', 'Schnitt dazu') + b('weniger', 'Schnitt löschen', { aus: q.length < 3 });
    else if (p) s = this.gesperrt(l, w.i) ? '<span>Dieser Punkt sitzt fest am Triebwerk oder Rumpf.</span>' : b('rund', 'Weich', { an: !p[6] }) + b('ecke', 'Ecke', { an: !!p[6] }) + b('weg', 'Punkt löschen', { aus: rand }); else if (w?.id === 'cw') s = b('kleiner', 'Fenster kleiner') + b('groesser', 'Fenster größer'); else s = `<span>${TIPP[this.tab]}</span>`;
    const z = this.tab === 'schnitt' ? '' : b('zoom', 'Ganz') + (['seite', 'oben'].includes(this.tab) ? b('zoom', 'Nase', { v: 'nase' }) + b('zoom', 'Heck', { v: 'heck' }) : '') + b('minus', '−') + b('plus', '+') + b('orig', 'Grundform zeigen', { an: this.orig });
    this.el.querySelector('.fw').innerHTML = `<div>${s}</div><div>${z}${b('reset', 'Zurücksetzen')}</div>`; this.stand();
  }
  stand() { this.el.querySelector('.fi').innerHTML = this.on.info(); }
}
