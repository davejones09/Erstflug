// Oberfläche und Spielablauf.
import * as D from './data.js';
import * as G from './sim.js';
import { World, oldLiv } from './world.js';
import { WorldMap } from './map.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = v => G.fx(Math.round(v)), kr = v => n0(v) + ' Kr', pc = v => Math.round(v * 100) + ' %';
const dstr = d => G.dateOf(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const KEY = 'erstflug.v1', OPT = 'erstflug.opt';
const COLORS = [['#1f4e79', '#e2582a'], ['#a4281f', '#e9c46a'], ['#2f6b4a', '#f0d58c'], ['#23282c', '#d9a62e'], ['#0f7b83', '#f2efe2'], ['#6b3f78', '#f0b04f']];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* egal */ } } };
const opt = Object.assign({ low: false, sound: true }, JSON.parse(store.get(OPT) || '{}'));

let S = null, tab = 'werk', speed = 0, back = 1, skip = 0, acc = 0, draft = null, sub = 'rumpf', modalQ = [], modalOpen = false, lastHtml = '', down = false, bids = {}, draftStats = null, um = null, rv = null, mapF = 0;
const world = new World($('#c'), opt.low);
const map = new WorldMap($('#map')); map.onPick = () => tab === 'karte' && render(true);
const liv = () => ({ color: S.color, color2: S.color2, name: S.name });

/* ---------- Ton ---------- */
let au = null; world.snd = (on, f) => {
  if (!opt.sound) on = false;
  if (on && !au) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = new A(), g = c.createGain(), lp = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator(); lp.type = 'lowpass'; lp.frequency.value = 420; o.type = 'sawtooth'; o2.type = 'square'; g.gain.value = 0; o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(c.destination); const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), ch = nb.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; const ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = nb; ns.loop = true; bp.type = 'bandpass'; bp.Q.value = .5; ng.gain.value = 0; ns.connect(bp); bp.connect(ng); ng.connect(c.destination); ns.start(); o.start(); o2.start(); au = { c, g, o, o2, lp, ng, bp }; }
  if (!au) return; const t = au.c.currentTime; if (!on) { au.g.gain.setTargetAtTime(0, t, .2); au.ng.gain.setTargetAtTime(0, t, .2); return; } au.c.resume();
  if (f) { const dist = world.cam.position.distanceTo(f.g.position), hz = 34 + f.thr * 42; au.o.frequency.setTargetAtTime(hz, t, .15); au.o2.frequency.setTargetAtTime(hz * 1.51, t, .15); au.lp.frequency.setTargetAtTime(260 + 9000 / Math.max(12, dist), t, .1); const jet = f.g.userData.jet, v = Math.min(.11, 2.2 / Math.max(14, dist)) * (.35 + f.thr); au.g.gain.setTargetAtTime(jet ? 0 : v, t, .1); au.ng.gain.setTargetAtTime(jet ? v * 2.4 : 0, t, .1); au.bp.frequency.setTargetAtTime(380 + f.thr * 900, t, .2); }
};

/* ---------- Speichern ---------- */
function save() { if (S && !S.over) { S.draft = draft; store.set(KEY, JSON.stringify(S)); } }
function boot(state) {
  S = G.migrate(state); um = null; rv = null; mapF = 0; map.pick = null; map.pl = []; draft = S.draft || null; speed = 0; skip = 0; bids = {}; modalQ = []; closeModal(true); world.sign(S.name); for (const o of world.pool.values()) { o.grp.remove(o.g); o.g.userData.dispose(); } world.pool.clear();
  ['#top', '#nav', '#panel'].forEach(q => $(q).hidden = false); open('werk'); world.setWeather(G.weather(S)); world.sync(S, liv()); setSpeed(1); save();
}

/* ---------- Zeit ---------- */
function setSpeed(v) { speed = v; if (v) back = v; skip = 0; top(); }
function loop() {
  requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.1, (now - loop.t) / 1000 || 0); loop.t = now;
  if (S && !S.over && !modalOpen && !world.flight && (speed || skip)) {
    acc += dt * D.DAYS_PER_SEC * (skip ? 90 : speed); let g = 0;
    while (acc >= 1 && g++ < 8) { acc -= 1; G.tick(S); if (skip && (S.inbox.length || ++skip > 200)) { skip = 0; setSpeed(back); acc = 0; } if (drain()) { acc = 0; break; } }
    if (g) { world.setWeather(G.weather(S)); world.sync(S, liv()); }
  }
  if (now - (loop.r || 0) > 400) { loop.r = now; if (S && !world.flight) { top(); render(); guide(); } }
  if (now - (loop.s || 0) > 15000) { loop.s = now; save(); }
  const onMap = S && tab === 'karte' && !world.flight && !$('#panel').hidden; $('#map').hidden = !onMap; const narrow = innerWidth <= 820; world.setInset(S && !$('#panel').hidden && !narrow ? $('#panel').offsetWidth : 0, S && !$('#panel').hidden && narrow ? $('#panel').offsetHeight - 60 : 0);
  if (world.flight) filmHud(); if (onMap) { map.layout(narrow ? 0 : $('#panel').offsetWidth + 84, $('#top').offsetHeight, narrow ? $('#panel').offsetHeight : 0); map.draw(S, mapF, dt, modalOpen ? 0 : skip ? 3 : speed); } else world.frame(speed);
}
function drain() { let stop = false; for (const e of S.inbox) { if (e.stop) { modalQ.push(e); stop = true; } else toast(e.t, e.kind); } S.inbox = []; if (stop) nextModal(); return stop; }

/* ---------- Dialoge ---------- */
function toast(t, k = '') { const d = document.createElement('div'); d.className = k; d.textContent = t; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), 5200); }
function dialog(html, wide) { modalOpen = true; const m = $('#modal'); m.innerHTML = `<div class="dlg ${wide ? 'w' : ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; (m.querySelector('.b.p') || m.querySelector('button'))?.focus({ preventScroll: true }); }
function closeModal(silent) { modalOpen = false; $('#modal').hidden = true; if (!silent) nextModal(); }
function nextModal() {
  if (modalOpen || world.flight) return; const e = modalQ.shift(); if (!e) return;
  if (e.type === 'flight') return flight(e);
  if (e.type === 'broke') return broke();
  if (e.type === 'rollout') { open('projekte'); world.sync(S, liv()); return dialog(`<h2>${esc(e.title)}</h2><p>${esc(e.t)}</p><div class="acts"><button class="b p" data-a="close">Ansehen</button></div>`); }
  dialog(`<h2>${esc(e.title || 'Nachricht')}</h2><p>${esc(e.t)}</p><div class="acts"><button class="b p" data-a="close">Weiter</button></div>`);
}
function flight(e) {
  const m = G.model(S, e.mid), T = D.TESTS[e.test]; ['#top', '#nav', '#panel', '#guide'].forEach(q => $(q).hidden = true); $('#toasts').innerHTML = '';
  $('#film').innerHTML = `<div class="t"><h2>${G.testName(m, e.test)}: ${esc(m.name)}</h2><button class="b" data-a="skipfilm">Überspringen</button></div><div class="u"><span>${esc(G.siteName(S, e.site))}, ${e.cond === 'nacht' ? 'Nacht' : T.cond === 'kalt' ? 'Frost' : D.WEATHER[e.cond]}. ${T.cond === 'halle' ? 'Leitung' : 'Pilot'}: ${esc(D.PILOTS[S.pilot].name)}</span><b id="hud"></b></div>`; $('#film').hidden = false;
  world.startFlight(m, liv(), e.test, e.cond, e.result, () => {
    $('#film').hidden = true; ['#top', '#nav', '#panel'].forEach(q => $(q).hidden = false); open('projekte'); world.setWeather(G.weather(S)); world.sync(S, liv());
    const h = { ok: 'Bestanden', flaw: 'Mangel gefunden', crash: 'Notlandung', grounded: 'Kein Abheben' }[e.result];
    dialog(`<h2>${h}</h2><p>${esc(e.text)}</p><div class="acts"><button class="b p" data-a="close">Weiter</button></div>`);
  });
}
function filmHud() { const f = world.flight, h = $('#hud'); if (!f || !h) return; if (f.ground) { h.textContent = f.hud || ''; return; } const a = Math.max(0, f.g.position.y - f.gy) * 3; h.textContent = `${n0(Math.min(f.spd * 2.4, f.g.userData.jet ? 520 : 420))} km/h · ${n0(a)} m`; }
function broke() {
  const r = S.rescues, ms = S.models.filter(m => m.phase === 'serie' && !m.retired);
  dialog(`<h2>Das Geld ist aus</h2><p>Dein Konto steht seit 45 Tagen im Minus (${kr(S.cash)}). So kann es weitergehen:</p>
  ${r.loan ? '' : `<button class="card" data-a="rescue:loan"><b>Notkredit</b><span class="sm">100.000 Kr sofort, 120.000 Kr Schulden.</span></button>`}
  ${r.investor ? '' : `<button class="card" data-a="rescue:investor"><b>Anteile abgeben</b><span class="sm">160.000 Kr sofort. Ein Investor bekommt dauerhaft 12 % aller Einnahmen.</span></button>`}
  ${ms.map(m => `<button class="card" data-a="rescue:rights:${m.id}"><b>${esc(m.name)} samt Rechten verkaufen</b><span class="sm">Einmalig Geld. Du kannst das Muster danach nicht mehr anbieten.</span></button>`).join('')}
  <div class="acts"><button class="b" data-a="giveup">Firma aufgeben</button></div>`);
}

/* ---------- Kopfzeile, Navigation ---------- */
const I = { pause: '<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>', skip: '<svg viewBox="0 0 24 20"><path d="M2 3l8 7-8 7zM11 3l8 7-8 7zM20 3h2.5v14H20z"/></svg>',
  werk: '<path d="M3 20V9l6 4V9l6 4V5h6v15z"/>', entwurf: '<path d="M4 20l3-9 9-8 4 4-8 9zM7 11l5 5"/>', projekte: '<path d="M2 13l20-7-5 7 1 5-5-3-5 4-1-5z"/>', markt: '<path d="M4 8h16l-1.5 12h-13zM8 8a4 4 0 018 0"/>', umbau: '<path d="M14.5 6.5a4 4 0 00-5.3 5L3 17.7 6.3 21l6.2-6.2a4 4 0 005-5.3l-2.6 2.6-2.5-.5-.5-2.5z"/>', forschung: '<path d="M9 3h6M10 3v6L4.5 19a1.3 1.3 0 001 2h13a1.3 1.3 0 001-2L14 9V3M7.5 15h9"/>', firma: '<path d="M4 21V4h10v17M14 9h6v12M7 8h4M7 12h4M7 16h4M2 21h20"/>' };
const SUBTAB = { karte: 'markt', rival: 'markt', bau: 'werk' };
const TABS = { werk: 'Werk', entwurf: 'Entwurf', umbau: 'Umbau', projekte: 'Projekte', markt: 'Markt', forschung: 'Forschung', firma: 'Firma' };
function top() {
  if (!S || down) return; document.body.dataset.era = G.yearOf(S) >= 1965 ? 'schalttafel' : 'papier'; const w = G.weather(S), h = `<div class="num co">${esc(S.name)}</div><div class="k"><small>Kasse</small><b class="${S.cash < 0 ? 'neg' : ''}">${kr(S.cash)}</b></div><div class="k"><small>${D.WEATHER[w]}</small><b>${dstr(S.day)}</b></div><div class="k"><small>Ruf</small><b>${Math.round(S.rep)}</b></div>
  <div class="time"><button data-a="speed:0" aria-pressed="${!speed && !skip}" aria-label="Pause">${I.pause}</button>${[1, 3, 10].map(v => `<button data-a="speed:${v}" aria-pressed="${speed === v && !skip}">${v}×</button>`).join('')}<button data-a="skip" aria-pressed="${!!skip}" aria-label="Bis zum nächsten Ereignis vorspulen" title="Bis zum nächsten Ereignis">${I.skip}</button></div>`;
  if (top.h !== h) { top.h = h; $('#top').innerHTML = h; }
  const badge = { markt: S.inquiries.length, projekte: S.models.filter(m => m.phase === 'test' && !m.job && !m.fix).length };
  const nv = Object.entries(TABS).map(([k, t]) => `<button data-a="tab:${k}" aria-current="${(SUBTAB[tab] || tab) === k}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>${t}${badge[k] ? `<i>${badge[k]}</i>` : ''}</button>`).join(''); if (top.n !== nv) { top.n = nv; $('#nav').innerHTML = nv; }
}
function open(t) { const was = tab; tab = t; if (S.guide < 1 && t === (S.path === 'umruester' ? 'umbau' : 'entwurf')) S.guide = 1; if (t === 'entwurf') { if (draft) { refreshDraft(); world.goto('design'); } else world.goto('werk'); } else if (t === 'rival' && rv) { world.doorOn = false; world.setWind(false); const d = G.rivalDesign(rv.mo), R = G.rivalOf(rv.id); world.setDesign(d, G.computeStats(d, S), { color: R.color, color2: R.color2, name: R.short, reg: R.short.slice(0, 2).toUpperCase() + '-' + String(rv.mo.s % 900 + 100) }); world.goto('design'); } else if (t === 'umbau' && um) { showUm(); world.goto('design'); } else world.goto(t === 'projekte' ? 'proto' : t === 'bau' ? 'bau' : 'werk', world.mode === 'design'); world.sync(S, liv()); lastHtml = ''; top(); render(true); if (was !== t) $('#panel').scrollTop = 0; guide(); }
function render(force) {
  if (!S || $('#panel').hidden) return; if (!force && (down || (document.activeElement?.closest?.('#panel') && /INPUT|SELECT/.test(document.activeElement.tagName)))) return; if (tab === 'entwurf' && draft && !force) return;
  const h = P[tab](); if (h === lastHtml) return; lastHtml = h; const p = $('#panel'), y = p.scrollTop, a = document.activeElement?.dataset?.a; p.innerHTML = h; p.scrollTop = y; if (a) p.querySelector(`[data-a="${CSS.escape(a)}"]`)?.focus({ preventScroll: true });
}

/* ---------- Anleitung ---------- */
const GUIDE = [
  ['Dein erstes Flugzeug', 'Öffne „Entwurf“ und such dir ein Ziel aus. Für den Anfang ist das Schulflugzeug am einfachsten.', 'tab:entwurf', 'Zum Entwurf'],
  ['Entwerfen', 'Spiel mit den Reglern, das Modell ändert sich live. Gib deinem Flugzeug einen Namen und starte das Projekt.', 'tab:entwurf', 'Zum Entwurf'],
  ['Konstruktion läuft', 'Deine Ingenieure zeichnen die Pläne, danach wächst der Prototyp in der linken Halle. Spul ruhig vor.', 'skip', 'Vorspulen'],
  ['Zeit für den Erstflug', 'Unter „Projekte“ wartet dein Prototyp auf Testpilot und Wetter.', 'tab:projekte', 'Zu den Projekten'],
  ['Bei jedem Wetter', 'Für die Zulassung musst du auch bei Nacht, Regen und Schnee fliegen. Warte auf das Wetter oder überführe den Prototyp.', 'tab:projekte', 'Zu den Projekten'],
  ['Verkaufen', 'Dein Flugzeug ist zugelassen. Bald melden sich Kunden unter „Markt“. Nenn ihnen einen Preis.', 'tab:markt', 'Zum Markt'],
  ['Serie läuft', 'Im Werk wandert die Bestellung über drei Stationen. Mit der letzten Station ist ausgeliefert.', 'tab:werk', 'Zum Werk'],
  ['Jetzt bist du dran', 'Wie wäre es mit einem Linienflugzeug für kleine Airlines? Freie Frachtkapazität bringt dabei extra Geld.', 'endguide', 'Anleitung schließen'],
];
const GUIDE_U = {
  0: ['Dein erster Umbau', 'Im Hof stehen zwei ausgemusterte Atlas C-9. Öffne „Umbau“ und entwickle einen Umbausatz dafür.', 'tab:umbau', 'Zum Umbau'],
  1: ['Dein erster Umbau', 'Such dir einen Umbausatz aus. „Militär zu Zivil“ macht aus der C-9 ein Linienflugzeug.', 'tab:umbau', 'Zum Umbau'],
  2: ['Umbausatz entsteht', 'Deine Ingenieure zeichnen die Pläne, danach wird das erste Flugzeug in der linken Halle umgebaut. Spul ruhig vor.', 'skip', 'Vorspulen'],
  3: ['Zeit für den Erprobungsflug', 'Unter „Projekte“ wartet dein Umbau auf Testpilot und Wetter.', 'tab:projekte', 'Zu den Projekten'],
  4: ['Ergänzungszulassung', 'Ein Umbau braucht nur drei Testflüge statt sechs. Zwei fehlen noch.', 'tab:projekte', 'Zu den Projekten'],
  5: ['Aufträge', 'Kunden bringen dir ihr Flugzeug zum Umbau oder kaufen ein fertig umgebautes. Schau in den Markt.', 'tab:markt', 'Zum Markt'],
  6: ['Nachschub', 'Für Flugzeuge, die du selbst verkaufst, brauchst du Gebrauchte. Die findest du unter „Umbau“.', 'tab:umbau', 'Zum Gebrauchtmarkt'],
  7: ['Jetzt bist du dran', 'Entwickle weitere Umbausätze oder wag dich im Entwurf an dein erstes eigenes Flugzeug.', 'endguide', 'Anleitung schließen'],
};
function guide() { const g = $('#guide'); if (!S || S.guide > 7 || world.flight || $('#panel').hidden) { g.hidden = true; return; } const q = (S.path === 'umruester' && GUIDE_U[S.guide]) || GUIDE[S.guide], h = `<h3>${q[0]}</h3><p>${q[1]}</p>${q[2] === 'tab:' + tab ? '' : `<div><button class="b s" data-a="${q[2]}">${q[3]}</button></div>`}`; g.hidden = false; if (guide.h !== h) { guide.h = h; g.innerHTML = h; } }

/* ---------- Bausteine ---------- */
const bar = (p, c = '') => `<div class="bar ${c}"><i style="width:${Math.round(G.clamp(p, 0, 1) * 100)}%"></i></div>`;
const seg = (act, opts, cur) => `<div class="seg">${opts.map(([v, t, dis]) => `<button data-a="${act}:${v}" aria-pressed="${String(v) === String(cur)}" ${dis ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
const pickOpt = (label, key, O, cur) => { const y = G.yearOf(S); return `<div class="f"><div class="l">${label}</div><div class="opts">${Object.entries(O).map(([k, w]) => `<button data-a="set:${key}:${k}" aria-pressed="${String(k) === String(cur)}" ${w.no || (w.from || 0) > y ? 'disabled' : ''}>${w.name}${(w.from || 0) > y ? `<small>ab ${w.from}</small>` : ''}</button>`).join('')}</div>${O[cur]?.text ? `<span class="sm">${O[cur].text}</span>` : ''}</div>`; };
const range = (k, label, note) => { const [a, b, st, u] = G.limits(S)[k]; return `<div class="f"><label for="r-${k}">${label}<output id="o-${k}">${val(k, u)}</output></label><input type="range" id="r-${k}" data-r="${k}" min="${a}" max="${b}" step="${st}" value="${draft[k]}">${note ? `<span class="sm" id="n-${k}">${note}</span>` : ''}</div>`; };
const val = (k, u = D.LIMITS[k][3]) => k === 'nose' ? (draft.nose < .35 ? 'stumpf' : draft.nose < .7 ? 'rundlich' : 'spitz') : k === 'tail' ? (draft.tail < .35 ? 'gerade' : draft.tail < .7 ? 'leicht hoch' : 'hochgezogen') : k === 'wx' ? pc(draft.wx) : G.fx(draft[k], k === 'dia' || k === 'chord' ? 2 : k === 'len' || k === 'span' ? 1 : 0) + (u === '°' ? '°' : u ? ' ' + u : '');

/* ---------- Bereiche ---------- */
const P = {
  werk() {
    const proto = S.models.find(m => m.phase === 'proto'), st = ['Rumpf', 'Flügel und Leitwerk', 'Motor und Lack'], sk = ['Zerlegen', 'Umbauen', 'Prüfen und Lack'];
    const open = S.orders.map(o => { const m = G.model(S, o.mid), late = S.day > o.due; return `<tr><td><b>${esc(o.cust)}</b><br><span class="sm">${o.done} von ${o.qty} × ${o.job ? 'Umbau zu ' : ''}${esc(m.name)}</span></td><td class="${late ? 'bad' : ''}">bis ${dstr(o.due)}<br><span class="sm">${kr(o.price)} je Stück</span></td></tr>`; }).join('');
    const ser = S.models.filter(m => m.phase === 'serie' && !m.retired);
    const hb = S.halls.find(h => h.p < 1);
    return `<div class="row sp"><h2>Werk</h2><button class="b s" data-a="tab:bau">Ausbauen</button></div>${hb ? `<div class="f"><div class="l">Neubau: ${D.BUILDINGS[hb.b].name}<output>${pc(hb.p)}</output></div>${bar(hb.p, 'sig')}</div>` : ''}<div class="sta">${S.line.map((u, i) => u ? `<div><b>${esc(G.model(S, u.mid).name)}</b><span class="sm">${(G.model(S, u.mid).kit ? sk : st)[i % 3]}${u.job ? ', Kundenflugzeug' : ''}</span>${bar(u.p * 3 - i % 3, 'sig')}</div>` : `<div class="e"><b>Frei</b><span>${st[i % 3]}</span></div>`).join('')}</div>${S.big ? `<h3>Großhalle</h3><div class="sta">${S.big.map((u, i) => u ? `<div><b>${esc(G.model(S, u.mid).name)}</b><span class="sm">${st[i]}</span>${bar(u.p * 3 - i, 'sig')}</div>` : `<div class="e"><b>Frei</b><span>${st[i]}</span></div>`).join('')}</div><button class="b s" data-a="see:gross0">Großhalle ansehen</button>` : ''}${S.workers > G.crewMax(S) ? '<p class="sm bad">Mehr Arbeiter, als an die Flugzeuge passen. Eine weitere Montagelinie hilft.</p>' : ''}
    ${S.noFrame && G.model(S, S.noFrame) ? `<p class="sm bad">Für ${esc(G.model(S, S.noFrame).name)} fehlt ein gebrauchtes Flugzeug. Kauf eins unter Umbau.</p>` : ''}${S.stall ? '<p class="sm bad">Es fehlt Geld für Material, die Linie wartet.</p>' : ''}
    ${proto ? `<div class="f"><div class="l">Prototyp ${esc(proto.name)}<output>${pc(proto.p)}</output></div>${bar(proto.p, 'sig')}${proto.halt ? `<span class="sm bad">Es fehlt Geld für das Material (${kr(G.protoCostOf(S, proto))}).</span>` : ''}</div>` : ''}
    <div class="f"><div class="l">Arbeitstempo</div>${seg('tempo', D.TEMPO.map((t, i) => [i, t.name]), S.tempo)}<span class="sm">Schneller bauen senkt die Qualität. Das kann später Nachbesserungen kosten.</span></div>
    ${ser.length ? `<h3>Auf Lager bauen</h3>${ser.map(m => `<div class="row sp"><div class="grow"><b>${esc(m.name)}</b><br><span class="sm">${S.stock[m.id] || 0} im Lager, ${m.built} ${m.kit ? 'umgebaut' : 'gebaut'}, ${kr(G.fullCost(S, m))} Kosten${m.kit ? ` plus Flugzeug, ${S.frames.filter(f => f.ref === m.ref).length} im Hof` : ''}</span></div><div class="row"><button class="b s" data-a="wish:${m.id}:-1" aria-label="Weniger ${esc(m.name)}">−</button><b class="num">${S.wish[m.id] || 0}</b><button class="b s" data-a="wish:${m.id}:1" aria-label="Mehr ${esc(m.name)}">+</button></div></div>`).join('')}` : ''}
    <h3>Aufträge</h3>${open ? `<table>${open}</table>` : `<p class="lead">${ser.length ? 'Noch keine offenen Aufträge. Schau im Markt nach Anfragen.' : 'Noch kein zugelassenes Flugzeug. Dein Weg beginnt im Entwurf.'}</p>`}
    <h3>Neuigkeiten</h3><table>${S.log.slice(0, 7).map(l => `<tr><td class="${l.kind === 'bad' ? 'bad' : l.kind === 'good' ? 'ok' : ''}">${esc(l.t)}</td><td class="sm">${dstr(l.d)}</td></tr>`).join('') || '<tr><td>Die Halle ist leer, die Lichter sind an.</td><td></td></tr>'}</table>`;
  },
  bau() {
    return `<div class="row sp"><h2>Werk ausbauen</h2><button class="b s" data-a="tab:werk">Zurück</button></div><p class="lead">Jeder Neubau bekommt seinen festen Bauplatz. Immer nur einer gleichzeitig.</p>
    ${Object.entries(D.BUILDINGS).map(([k, b]) => { const hs = S.halls.filter(h => h.b === k), now = hs.find(h => h.p < 1), full = hs.length >= (b.max || 1); return `<div class="item"><h3>${b.name}${hs.some(h => h.p >= 1) ? ` <span class="ok">${b.max ? `${hs.filter(h => h.p >= 1).length} von ${b.max}` : 'steht'}</span>` : ''}</h3><p>${b.text}</p>${hs.length ? `<div><button class="b s" data-a="see:${k}${hs.length - 1}">Ansehen</button></div>` : ''}${now ? `<div class="f"><div class="l sm">Im Bau<output>${pc(now.p)}</output></div>${bar(now.p, 'sig')}</div>` : full ? '' : `<div class="row sp"><span class="sm">${b.days} Tage Bauzeit, ${kr(b.upkeep)} Unterhalt im Monat</span><button class="b s ${S.cash >= b.cost && !S.halls.some(h => h.p < 1) ? 'p' : ''}" data-a="build:${k}">Bauen für ${kr(b.cost)}</button></div>`}</div>`; }).join('')}`;
  },
  karte() {
    const live = S.models.filter(m => m.phase === 'serie' || m.sold), i = map.pick, fm = mapF && G.model(S, mapF), reach = m => D.CITIES.filter((_, k) => G.runwayAt(S, k) >= m.s.runway).length;
    return `<div class="row sp"><h2>Live-Karte</h2><button class="b s" data-a="tab:markt">Zurück</button></div><p class="lead">${S.fleetList.length ? `${S.fleetList.length} deiner Flugzeuge sind im Einsatz${S.fleetList.length > 90 ? ', die neuesten 90 siehst du hier' : ''}.` : 'Sobald du auslieferst, fliegen deine Flugzeuge hier ihre Strecken.'}</p>
    ${live.length ? `<h3>Wohin passt dein Flugzeug?</h3><button class="card" data-a="mapf:0" aria-pressed="${!mapF}"><b>Alle zeigen</b></button>${live.map(m => `<button class="card" data-a="mapf:${m.id}" aria-pressed="${mapF === m.id}"><b>${esc(m.name)}</b><span class="sm">Braucht ${n0(m.s.runway)} m, erreicht ${reach(m)} von ${D.CITIES.length} Orten. ${m.sold} ausgeliefert.</span></button>`).join('')}${fm ? '<p class="sm">Rot umrandete Orte haben eine zu kurze Landebahn.</p>' : ''}` : ''}
    <h3>${i == null ? 'Orte' : D.CITIES[i][0]}</h3>${i == null ? '<p class="lead">Tippe einen Ort auf der Karte an.</p>' : `<table><tr><td>Landebahn heute</td><td>${n0(G.runwayAt(S, i))} m</td></tr><tr><td>Landebahn 1950</td><td>${n0(D.CITIES[i][3])} m</td></tr><tr><td>Hier stationiert</td><td>${S.fleetList.filter(f => f.h === i).length} Flugzeuge</td></tr>${live.map(m => `<tr><td>${esc(m.name)}</td><td class="${G.runwayAt(S, i) >= m.s.runway ? 'ok' : 'bad'}">${G.runwayAt(S, i) >= m.s.runway ? 'passt' : 'Bahn zu kurz'}</td></tr>`).join('')}</table>`}<p class="sm">Flughäfen verlängern ihre Landebahnen mit den Jahrzehnten.</p>`;
  },
  rival() {
    const R = G.rivalOf(rv.id), r = S.rivals.find(x => x.id === rv.id), d = G.rivalDesign(rv.mo), s = G.computeStats(d, S);
    return `<div class="row sp"><h2>${R.name}</h2><button class="b s" data-a="tab:markt">Zurück</button></div><p class="lead">${R.land}. ${R.text}</p><h3>Modelle</h3>${[...r.models].reverse().map((m, i) => `<button class="card" data-a="rival:${r.id}:${r.models.length - 1 - i}" aria-pressed="${m === rv.mo}"><b>${m.name}</b><span class="sm">${D.SEGMENTS[m.seg].name}, seit ${m.y}</span></button>`).join('')}<h3>${rv.mo.name}</h3><table><tr><td>Sitze</td><td>${d.seats || 'Frachter'}</td></tr><tr><td>Reichweite</td><td>${n0(s.range)} km</td></tr><tr><td>Reisetempo</td><td>${n0(s.cruise)} km/h</td></tr><tr><td>Landebahn</td><td>${n0(s.runway)} m</td></tr><tr><td>Freie Fracht</td><td>${n0(s.freeCargo)} kg</td></tr></table>`;
  },
  entwurf() {
    if (!draft) return `<h2>Neuer Entwurf</h2><p class="lead">Was soll dein Flugzeug können? Das Ziel gibt dir einen Startpunkt, ändern kannst du danach alles.</p>${Object.entries(D.PROFILES).map(([k, p]) => { const no = (p.req || []).filter(x => !G.has(S, x)); return `<button class="card" data-a="new:${k}" ${no.length ? 'disabled' : ''}><h3>${p.name}</h3><span>${p.text}</span>${no.length ? `<span class="sm fw">Erst erforschen: ${no.map(x => D.RESEARCH[x].name).join(', ')}</span>` : ''}<span class="sm">${p.goal.seats} Sitze, ${n0(p.goal.range)} km, Landebahn bis ${n0(p.goal.runway)} m, um ${kr(p.goal.price)}</span></button>`; }).join('')}
    ${S.models.some(m => !m.kit) ? `<h3>Auf Basis von</h3>${S.models.filter(m => !m.kit).map(m => `<button class="card" data-a="copy:${m.id}"><b>${esc(m.name)}</b><span class="sm">${m.d.seats} Sitze, ${n0(m.s.range)} km, ${n0(m.s.runway)} m Landebahn</span></button>`).join('')}` : ''}`;
    const d = draft, body = { rumpf: () => `<div class="f"><div class="l">Druckkabine</div>${seg('set:press', [['false', 'Ohne'], ['true', G.has(S, 'druckkabine') ? 'Mit' : 'Mit (Forschung)', !G.has(S, 'druckkabine')]], !!d.press)}<span class="sm">Fliegt hoch über dem Wetter. Nimm dazu runde, ovale oder moderne Fenster, sonst drohen Risse.</span></div>` + range('len', 'Länge') + range('dia', 'Durchmesser', 'Breiter heißt mehr Sitze nebeneinander und mehr Laderaum.') + range('nose', 'Nase') + range('tail', 'Heck') + mat('rumpf'),
      fluegel: () => range('span', 'Spannweite') + range('chord', 'Flügeltiefe', 'Große Flügel verkürzen die Landebahn, bremsen aber im Reiseflug.') + range('sweep', 'Pfeilung') + `<div class="f"><div class="l">Höhe am Rumpf</div>${seg('set:wingPos', [['tief', 'Tief'], ['mitte', 'Mitte'], ['hoch', 'Hoch']], d.wingPos)}</div>` + range('wx', 'Lage am Rumpf', '') + `<button class="b s" data-a="balance">Schwerpunkt ausgleichen</button><div class="f"><div class="l">Winglets</div>${seg('set:winglets', [['false', 'Ohne'], ['true', G.has(S, 'winglets') ? 'Mit' : 'Mit (Forschung)', !G.has(S, 'winglets')]], d.winglets)}</div><div class="f"><div class="l">Leitwerk</div>${seg('set:tailType', [['std', 'Standard'], ['T', 'T-Form'], ['V', 'V-Form']], d.tailType)}</div>` + mat('fluegel') + mat('leitwerk'),
      antrieb: () => { const E = D.ENGINES[d.engine], jet = E.type === 'jet', cur = jet ? d.engCount + (d.engPos === 'fluegel' ? 'f' : 'h') : String(d.engCount); return `<div class="f"><div class="l">Anordnung</div><div class="opts">${(jet ? [['2h', 'Zwei am Heck'], ['2f', 'Zwei unter dem Flügel'], ['3h', 'Drei am Heck'], ['4f', 'Vier unter dem Flügel']] : [['1', 'Einer in der Nase'], ['2', 'Zwei am Flügel'], ['4', 'Vier am Flügel']]).map(([v, t]) => `<button data-a="arr:${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div></div>${Object.entries(D.ENGINES).map(([k, e]) => { const no = e.needs && !G.has(S, e.needs); return `<button class="card" data-a="engine:${k}" aria-pressed="${d.engine === k}" ${no ? 'disabled' : ''}><b>${e.name}${no ? ` <small class="sm">Forschung: ${D.RESEARCH[e.needs].name}</small>` : ''}</b><span class="sm">${e.text}. ${e.kn ? G.fx(e.kn) + ' kN Schub' : n0(e.kw * (!e.type && G.has(S, 'lader') ? 1.1 : 1)) + ' kW'}, ${n0(e.mass)} kg, ${kr(e.price)}</span></button>`; }).join('')}${range('fuel', 'Treibstoff')}<div class="f"><div class="l">Fahrwerk</div>${seg('set:retract', [['false', 'Fest'], ['true', G.has(S, 'fahrwerk') ? 'Einziehbar' : 'Einziehbar (Forschung)', !G.has(S, 'fahrwerk')]], d.retract)}</div>`; },
      kabine: () => range('seats', 'Sitze') + pickOpt('Fenster', 'win', D.WINDOWS, d.win || 'rect') + pickOpt('Frontscheibe', 'shield', D.SHIELDS, d.shield || 'geteilt') + (d.dia >= 1.5 ? pickOpt('Haupttür', 'pdoor', D.DOORS, d.pdoor || 'std') + `<div class="f"><div class="l">Türposition</div>${seg('set:doorPos', [['vorn', 'Vorn'], ['hinten', 'Hinten']], d.doorPos || 'hinten')}</div>` : '<p class="sm">Ab 1,50 m Rumpfdurchmesser kannst du auch Türart und moderne Frachtluken wählen.</p>') + `<button class="b s" data-a="door:1" aria-pressed="${world.doorOn === '1'}">${world.doorOn === '1' ? 'Tür schließen' : 'Tür öffnen'}</button><div class="f"><div class="l">Ausstattung</div>${seg('set:comfort', D.COMFORT.map((t, i) => [i, t]), d.comfort)}</div><div class="f"><div class="l">Cockpit</div>${seg('set:cockpit', D.COCKPIT.map((c, i) => [i, c.name, c.needs && !G.has(S, c.needs)]), d.cockpit)}<span class="sm">${D.COCKPIT[d.cockpit].text}</span></div>` + range('cargo', 'Fracht neben den Passagieren', ' ') + pickOpt('Ladetor', 'door', D.CARGO.map(c => ({ ...c, no: (c.big && d.dia < 1.5) || (c.high && d.wingPos !== 'hoch') })), d.door) + (d.door > 0 && d.dia >= 1.5 ? `<button class="b s" data-a="door:cargo" aria-pressed="${world.doorOn === 'cargo'}">${world.doorOn === 'cargo' ? 'Ladetor schließen' : 'Ladetor öffnen'}</button>` : '') + '<p class="sm">Airlines zahlen für freie Frachtkapazität, mit besseren Toren noch mehr.</p>' }[sub]();
    return `<div class="row sp"><h2>Entwurf</h2><button class="b s" data-a="dropdraft">Anderes Ziel</button></div><div class="f"><label for="dn">Name</label><input type="text" id="dn" maxlength="18" value="${esc(d.name)}" placeholder="z. B. Lerche 100"></div>
    <div id="stats"></div><div id="warns"></div>${seg('sub', [['rumpf', 'Rumpf'], ['fluegel', 'Flügel'], ['antrieb', 'Antrieb'], ['kabine', 'Kabine']], sub)}${body}
    <button class="b s" data-a="wind" aria-pressed="${!!world.windOn}">${world.windOn ? 'Windkanal aus' : 'Windkanal an'}</button><div id="econ"></div><button class="b p" data-a="start" style="width:100%">Projekt starten</button>`;
  },
  umbau() {
    const cond = c => `<div class="f"><div class="l sm">Zustand<output>${pc(c)}</output></div>${bar(c)}</div>`;
    if (um) {
      const b = G.base(S, um.ref), t = um.ref.slice(2), docs = G.hasDocs(S, um.ref), k = um.kit && G.kitStats(S, um.ref, um.kit), now = G.computeStats(b.d, S), sv = S.survey;
      const fake = k && { kit: um.kit, ref: um.ref, d: k.d, s: k.s, built: 0 }, full = k && G.fullCost(S, fake), sale = k && G.saleValue(S, fake), job = k && G.jobValue(S, fake), line = (n, a, z) => `<tr><td>${n}</td><td>${k && a !== z ? `<span class="sm">${a}</span> → <b>${z}</b>` : a}</td></tr>`, cargo = (d, s) => n0(s.freeCargo) + ' kg', s2 = k ? k.s : now, d2 = k ? k.d : b.d;
      return `<div class="row sp"><h2>${esc(b.name)}</h2><button class="b s" data-a="umback">Zurück</button></div>${b.text ? `<p class="lead">${b.text}</p>` : ''}
      <h3>Umbausatz</h3>${b.kits.filter(x => G.kitWorks(S, um.ref, x)).map(x => { const has = S.models.some(m => m.ref === um.ref && m.kit === x && !m.retired); return `<button class="card" data-a="um:${um.ref.replace(':', '~')}:${x}" aria-pressed="${um.kit === x}" ${has ? 'disabled' : ''}><b>${D.KITS[x].name}${has ? ' <span class="ok">vorhanden</span>' : ''}</b><span class="sm">${D.KITS[x].text}</span></button>`; }).join('') || '<p>Dafür gibt es gerade nichts zu verbessern.</p>'}
      <table>${line('Sitze', b.d.seats, d2.seats)}${line('Freie Fracht', cargo(b.d, now), cargo(d2, s2))}${line('Motoren', `${b.d.engCount} × ${D.ENGINES[b.d.engine].name}`, `${d2.engCount} × ${D.ENGINES[d2.engine].name}`)}${line('Landebahn', n0(now.runway) + ' m', n0(s2.runway) + ' m')}${line('Reichweite', n0(now.range) + ' km', n0(s2.range) + ' km')}${line('Reisetempo', n0(now.cruise) + ' km/h', n0(s2.cruise) + ' km/h')}</table>
      ${k ? `<h3>Lohnt sich das?</h3><table><tr><td>Umbau je Stück</td><td>${kr(full)}</td></tr><tr><td>Kunde mit eigenem Flugzeug zahlt etwa</td><td class="${job > full ? 'ok' : 'bad'}">${kr(Math.round(job / 100) * 100)}</td></tr><tr><td>Gebrauchtes Flugzeug in gutem Zustand</td><td>${kr(b.frame)}</td></tr><tr><td>Fertig umgebaut verkauft, etwa</td><td class="${sale > full + b.frame ? 'ok' : 'bad'}">${kr(Math.round(sale / 500) * 500)}</td></tr><tr><td>Entwicklung, etwa ${n0(k.effort / G.teamPower(S))} Tage</td><td>${kr(G.kitCost(k.effort))}</td></tr></table><p class="sm">Nötige Tests: ${D.KITS[um.kit].tests.map(x => G.testName({ kit: um.kit }, x)).join(', ')}.</p>` : ''}
      ${docs ? (k ? `<button class="b p" data-a="kit" style="width:100%">Umbausatz entwickeln</button>` : '') : `<h3>Unterlagen</h3><p class="sm">Für fremde Flugzeuge brauchst du die Baupläne. Kauf sie vom Hersteller oder lass dein Team ein Exemplar vermessen.</p>${sv?.t === t ? `<div class="f"><div class="l">Vermessung<output>${pc(sv.p / sv.need)}</output></div>${bar(sv.p / sv.need, 'sig')}</div>` : ''}<div class="row"><button class="b p" data-a="license:${t}">Lizenz für ${kr(b.license)}</button>${sv ? '' : `<button class="b" data-a="survey:${t}">Selbst vermessen, etwa ${n0(b.survey / G.teamPower(S))} Tage</button>`}</div>`}`;
    }
    const own = S.models.filter(m => !m.kit && m.phase === 'serie' && m.sold > 4 && S.day - m.cert > 500).map(m => 'm:' + m.id), sell = f => Math.round(G.base(S, f.ref).frame * f.cond * .6);
    return `<h2>Umbau</h2><p class="lead">Mach aus alten Flugzeugen neue Chancen. Ein Umbausatz lässt sich für jedes Flugzeug desselben Typs nutzen.</p>
    ${[...Object.keys(D.TYPES).map(t => 't:' + t), ...own].map(r => { const b = G.base(S, r), have = S.models.filter(m => m.ref === r).length; return `<button class="card" data-a="um:${r.replace(':', '~')}"><b>${esc(b.name)}</b><span class="sm">${b.text || 'Dein eigenes Muster, jetzt reif für ein Upgrade.'}</span><span class="sm fw ${G.hasDocs(S, r) ? 'ok' : ''}">${G.hasDocs(S, r) ? 'Unterlagen vorhanden' : S.survey?.t === r.slice(2) ? `Wird vermessen: ${pc(S.survey.p / S.survey.need)}` : 'Unterlagen fehlen'}${have ? `, ${have} ${have > 1 ? 'Umbausätze' : 'Umbausatz'}` : ''}</span></button>`; }).join('')}
    <h3>Gebrauchtmarkt</h3>${S.used.map(u => { const b = G.base(S, u.ref); return `<div class="item"><div class="row sp"><b>${esc(b.name)}</b><span class="sm">noch ${Math.max(1, Math.ceil(u.until - S.day))} Tage</span></div>${cond(u.cond)}<div class="row sp"><span class="sm">Reparatur beim Umbau: ${kr(G.repair(S, u))}</span><button class="b s" data-a="buyf:${u.id}">Kaufen für ${kr(u.price)}</button></div>${u.cond < .55 ? '<span class="sm bad">Stark ermüdet: Der Umbau dauert deutlich länger.</span>' : ''}</div>`; }).join('') || '<p class="lead">Gerade steht nichts zum Verkauf. Schau in ein paar Wochen wieder rein.</p>'}
    <h3>In deinem Hof</h3>${S.frames.length ? `<table>${S.frames.map(f => `<tr><td><b>${esc(G.base(S, f.ref).name)}</b><br><span class="sm">Zustand ${pc(f.cond)}</span></td><td><button class="b s" data-a="sellf:${f.id}">Verkaufen (${kr(sell(f))})</button></td></tr>`).join('')}</table>` : '<p class="lead">Der Hof ist leer.</p>'}`;
  },
  projekte() {
    if (!S.models.length) return `<h2>Projekte</h2><p class="lead">Noch kein Projekt. Entwirf ein Flugzeug oder entwickle einen Umbausatz.</p><button class="b p" data-a="tab:entwurf">Zum Entwurf</button>`;
    return `<h2>Projekte</h2>${[...S.models].reverse().map(projectCard).join('')}`;
  },
  markt() {
    const live = S.models.filter(m => m.phase === 'serie' && !m.retired);
    return `<div class="row sp"><h2>Markt</h2><button class="b s" data-a="tab:karte">Live-Karte</button></div>${S.marketEvent ? `<p class="${S.marketEvent.k === 'bad' ? 'bad' : 'ok'} fw">${esc(S.marketEvent.t)}</p>` : ''}
    ${S.inquiries.map(q => { const m = G.model(S, q.mid), c = qCost(q), v = bids[q.id] ??= q.guess, lo = Math.round(c * .8 / 100) * 100, hi = Math.round(q.guess * 1.45 / 100) * 100; return `<div class="item"><div class="row sp"><h3>${esc(q.cust)}</h3><span class="sm">noch ${Math.max(0, Math.ceil(q.until - S.day))} Tage</span></div><p>${q.job ? `${D.SEGMENTS[q.seg].name} bringt ${q.qty > 1 ? q.qty + ' eigene Flugzeuge' : 'ein eigenes Flugzeug'} und möchte den Umbau zu <b>${esc(m.name)}</b>.` : `${D.SEGMENTS[q.seg].name} möchte <b>${q.qty} × ${esc(m.name)}</b>. Heimatplatz mit ${n0(q.field)} m Landebahn.`}</p>${q.msg ? `<p class="fw ${q.bad ? 'bad' : ''}">${esc(q.msg)}</p>` : ''}
      <div class="f"><label for="q-${q.id}">Preis je Stück<output id="qo-${q.id}">${kr(v)}</output></label><input type="range" id="q-${q.id}" data-q="${q.id}" min="${lo}" max="${hi}" step="100" value="${v}"><span class="sm" id="qm-${q.id}">${margin(v, c, q.qty)}</span><span class="sm">Dein Verkauf schätzt ${kr(q.guess)}. Lieferzeit ${n0(G.leadTime(S, q.mid, q.qty))} Tage.${q.rival ? ` Auch ${G.rivalOf(q.rival).short} bietet mit.` : ''}</span></div><div class="row"><button class="b p" data-a="bid:${q.id}">Anbieten</button><button class="b" data-a="decline:${q.id}">Absagen</button></div></div>`; }).join('') || `<p class="lead">${live.length ? 'Gerade keine Anfragen. Ein guter Ruf und kurze Landebahnen bringen mehr Kunden.' : 'Kunden melden sich, sobald ein Flugzeug zugelassen ist.'}</p>`}
    ${live.length ? `<h3>Deine Flugzeuge am Markt</h3><table>${live.map(m => `<tr><td><b>${esc(m.name)}</b><br><span class="sm">Braucht ${n0(m.s.runway)} m: passt auf ${pc(G.access(m.s.runway))} der Plätze${S.lost[m.id] ? `. ${S.lost[m.id] === 1 ? 'Ein Kunde hatte' : S.lost[m.id] + ' Kunden hatten'} eine zu kurze Landebahn` : ''}${G.ageFactor(S, m) < .97 ? `. Veraltet langsam: ${pc(G.ageFactor(S, m))} Marktwert` : ''}</span></td><td>${m.sold} verkauft</td></tr>`).join('')}</table>` : ''}
    <h3>Marktanteile</h3>${Object.entries(D.SEGMENTS).filter(([k]) => G.segOpen(S, k)).map(([k, g]) => { const s = G.marketShare(S, k), parts = [[S.name, s.me, S.color], ...s.rivals.map(r => [G.rivalOf(r.id).short, r.share, G.rivalOf(r.id).color])]; return `<div class="f"><div class="l">${g.name}<output>${s.a ? 'Du: ' + pc(s.me) : 'Kein Flugzeug von dir'}</output></div><div class="share" role="img" aria-label="${parts.map(p => esc(p[0]) + ' ' + pc(p[1])).join(', ')}">${parts.filter(p => p[1] > .005).map(p => `<i style="flex:${p[1].toFixed(3)};background:${p[2]}"></i>`).join('')}</div>${s.rivals.some(r => r.war) ? `<span class="sm bad">${s.rivals.filter(r => r.war).map(r => G.rivalOf(r.id).short).join(', ')}: Kampfpreise</span>` : ''}</div>`; }).join('')}
    <h3>Konkurrenz</h3>${S.rivals.map(r => { const R = G.rivalOf(r.id), mo = r.models[r.models.length - 1]; return `<button class="card" data-a="rival:${r.id}:${r.models.length - 1}"><b><i class="sq" style="background:${R.color}"></i>${R.name}</b><span class="sm">${R.text}</span><span class="sm">${mo ? `Neuestes Modell: ${mo.name} (${mo.y})` : ''}</span></button>`; }).join('')}`;
  },
  forschung() {
    const A = S.research.active, br = {}; for (const [k, r] of Object.entries(D.RESEARCH)) (br[r.branch] ??= []).push([k, r]);
    const busy = S.models.some(m => m.phase === 'dev' || m.fix > 0);
    return `<h2>Forschung</h2>${A ? `<div class="f"><div class="l">${D.RESEARCH[A.id].name}<output>${pc(A.p / A.need)}</output></div>${bar(A.p / A.need, 'sig')}</div>` : `<p class="lead">Such dir ein Projekt aus. Tests mit deinen Prototypen bringen zusätzliches Wissen.</p>`}
    ${A && busy ? `<div class="f"><div class="l">Woran arbeiten deine Ingenieure?</div>${seg('share', [[.3, 'Mehr Forschung'], [.6, 'Ausgewogen'], [.85, 'Mehr Flugzeuge']], S.devShare)}</div>` : ''}
    ${Object.entries(br).map(([b, rs]) => `<h3>${b}</h3>${rs.map(([k, r]) => { const done = S.research.done[k] != null, lock = !done && G.missing(S, k), early = (r.from || 0) > G.yearOf(S); return `<button class="card" data-a="research:${k}" ${done || lock || A ? 'disabled' : ''}><b>${r.name}${done ? ' <span class="ok">erforscht</span>' : ''}</b><span>${r.text}</span>${done ? '' : `<span class="sm">${lock ? 'Erst ' + D.RESEARCH[lock].name : `${kr(r.cost)}, etwa ${n0(G.needOf(S, k) / G.teamPower(S))} Tage`}${early ? `. Deiner Zeit voraus: ab ${r.from} geht es schneller` : ''}</span>`}</button>`; }).join('')}`).join('')}`;
  },
  firma() {
    const h = S.hist, mx = Math.max(1, ...h), mn = Math.min(0, ...h), pts = h.map((v, i) => `${(i / Math.max(1, h.length - 1) * 340).toFixed(1)},${(96 - (v - mn) / (mx - mn) * 90).toFixed(1)}`).join(' '), staff = (k, t, n, w, tx) => `<div class="row sp"><div class="grow"><b>${t}</b><br><span class="sm">${tx} ${kr(w)} im Monat je Person</span></div><div class="row"><button class="b s" data-a="hire:${k}:-1" aria-label="${t} entlassen">−</button><b class="num" style="min-width:26px;text-align:center">${n}</b><button class="b s" data-a="hire:${k}:1" aria-label="${t} einstellen">+</button></div></div>`;
    return `<h2>${esc(S.name)}</h2><p class="lead">${D.LOCATIONS[S.loc].name}, ${D.LOCATIONS[S.loc].land}. ${D.DIFF[S.diff].name}.</p>
    ${h.length > 1 ? `<div><div class="sm">Kassenstand je Monat, höchster Wert ${kr(mx)}</div><svg viewBox="0 0 340 100" width="100%" role="img" aria-label="Verlauf des Kassenstands"><line x1="0" x2="340" y1="${96 - (0 - mn) / (mx - mn) * 90}" y2="${96 - (0 - mn) / (mx - mn) * 90}" stroke="#b9c3bd"/><polyline points="${pts}" fill="none" stroke="#c9461b" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>` : ''}
    <table><tr><td>Fixkosten im Monat</td><td>${kr(G.fixedCost(S))}</td></tr><tr><td>Einnahmen im letzten Monat</td><td>${kr(S.last.in)}</td></tr><tr><td>Ausgaben im letzten Monat</td><td>${kr(S.last.out)}</td></tr><tr><td>Davon Service und Ersatzteile</td><td>${kr(S.service || 0)}</td></tr>${S.investor ? `<tr><td>Anteil des Investors</td><td>${pc(S.investor)}</td></tr>` : ''}<tr><td>Ausgeliefert</td><td>${S.delivered} Flugzeuge</td></tr>${S.jobs ? `<tr><td>Davon Umbauten für Kunden</td><td>${S.jobs}</td></tr>` : ''}</table>
    <h3>Team</h3>${staff('engineers', 'Ingenieure', S.engineers, G.wageEng(S), 'Konstruktion und Forschung.')}${staff('workers', 'Arbeiter', S.workers, G.wageWork(S), 'Prototypen und Serie.')}
    <div class="f"><div class="l">Testpilot</div>${D.PILOTS.map((p, i) => `<button class="card" data-a="pilot:${i}" aria-pressed="${S.pilot === i}"><b>${p.name}</b><span class="sm">${p.text}. ${kr(p.wage * D.LOCATIONS[S.loc].wage)} im Monat</span></button>`).join('')}</div>
    <h3>Kredit</h3><p>${S.loan ? `Du schuldest der Bank ${kr(S.loan)} zu 0,8 % im Monat.` : 'Du hast keine Schulden.'} Der Rahmen liegt bei ${kr(G.loanMax(S))}.</p><div class="row"><button class="b s" data-a="loan:25000" ${S.loan >= G.loanMax(S) ? 'disabled' : ''}>25.000 Kr leihen</button><button class="b s" data-a="loan:-25000" ${S.loan ? '' : 'disabled'}>25.000 Kr tilgen</button></div>
    <h3>Spiel</h3><div class="f"><div class="l">Grafik</div>${seg('gfx', [[0, 'Schön'], [1, 'Schnell']], opt.low ? 1 : 0)}</div><div class="f"><div class="l">Motorengeräusch</div>${seg('snd', [[1, 'An'], [0, 'Aus']], opt.sound ? 1 : 0)}</div><div class="row"><button class="b s" data-a="export">Spielstand als Datei</button><button class="b s" data-a="import">Datei laden</button><button class="b s" data-a="newgame">Neues Spiel</button></div><p class="sm">Gespeichert wird automatisch in diesem Browser. Mit der Datei nimmst du dein Spiel auf ein anderes Gerät mit.</p>`;
  },
};
const mat = g => `<div class="f"><div class="l">Material ${D.MAT_GROUPS[g]}</div><div class="opts">${Object.entries(D.MATERIALS).map(([k, m]) => { const no = m.needs && !G.has(S, m.needs); return `<button data-a="mat:${g}:${k}" aria-pressed="${draft.mats[g] === k}" ${no ? 'disabled' : ''}>${m.name}${no ? '<small>Forschung</small>' : ''}</button>`; }).join('')}</div><span class="sm">${D.MATERIALS[draft.mats[g]].text}</span></div>`;
const qCost = q => { const m = G.model(S, q.mid); return G.fullCost(S, m) + (m.kit && !q.job ? G.base(S, m.ref).frame : 0); };
const margin = (v, c, q) => { const g = v - c; return `Kosten etwa ${kr(c)}, ${g >= 0 ? 'Gewinn' : 'Verlust'} je Stück ${kr(Math.abs(g))}${q > 1 ? `, zusammen ${kr(Math.abs(g * q))}` : ''}.`; };
function projectCard(m) {
  const spec = `<p class="sm">${m.kit ? D.KITS[m.kit].name + '. ' : ''}${m.d.seats ? m.d.seats + ' Sitze' : 'Reiner Frachter'}, ${n0(m.s.range)} km, ${n0(m.s.cruise)} km/h, ${n0(m.s.runway)} m Landebahn, ${n0(m.s.freeCargo)} kg Fracht</p>`; let b = '';
  if (m.phase === 'dev') b = `<div class="f"><div class="l">Konstruktion<output>${pc(m.p)}</output></div>${bar(m.p, 'sig')}<span class="sm">Noch etwa ${n0((1 - m.p) * m.effort / G.teamPower(S))} Tage.</span></div>`;
  if (m.phase === 'proto') b = `<div class="f"><div class="l">Prototyp im Bau<output>${pc(m.p)}</output></div>${bar(m.p, 'sig')}${m.halt ? `<span class="sm bad">Es fehlen ${kr(G.protoCostOf(S, m))} für Material.</span>` : ''}</div>`;
  if (m.phase === 'cert') b = `<div class="f"><div class="l">Behörde prüft<output>${pc(m.p)}</output></div>${bar(m.p, 'sig')}</div>`;
  if (m.phase === 'serie') b = m.retired ? '<p class="sm">Rechte verkauft.</p>' : `<p class="ok fw">Zugelassen. ${m.sold} verkauft.</p>`;
  if (m.phase === 'test') {
    const j = m.job, w = G.weather(S, m.at);
    b = `<p>Der Prototyp steht in <b>${esc(G.siteName(S, m.at))}</b>. Wetter dort: ${D.WEATHER[w]}.</p>${m.fix > 0 ? `<p class="bad fw">Mangel wird behoben, noch etwa ${Math.ceil(m.fix / G.teamPower(S))} Tage.</p>` : ''}
    <div class="tests">${Object.entries(D.TESTS).filter(([k]) => G.testsOf(m).includes(k)).map(([k, T]) => { const s = m.tests[k], e = G.canTest(S, m, k), run = j && j.id === k; const ic = s === 'ok' ? '<svg viewBox="0 0 20 20" fill="none" stroke="#2c7047" stroke-width="3"><path d="M3 10l5 5 9-11"/></svg>' : s === 'again' || s === 'fail' ? '<svg viewBox="0 0 20 20" fill="none" stroke="#b3321c" stroke-width="2.5"><path d="M4 10a6 6 0 1 0 2-4.5M6 2v4h4"/></svg>' : '<svg viewBox="0 0 20 20" fill="none" stroke="#4a6275" stroke-width="2"><circle cx="10" cy="10" r="7"/></svg>';
      let act = '', det = ''; if (s === 'ok') act = '<span class="sm ok">Bestanden</span>';
      else if (run) { act = j.phase === 'wait' ? `<button class="b s" data-a="unwait:${m.id}">Abbrechen</button>` : ''; det = `<span class="sm fw">${j.phase === 'wait' ? `Wartet auf ${({ klar: 'gutes Wetter', trocken: 'trockenes Wetter', nacht: 'eine klare Nacht', regen: 'Regen', schnee: 'Schnee', kalt: 'strengen Frost' })[T.cond]}` : j.phase === 'ferry' ? `Überführung nach ${G.siteName(S, j.to)}, noch ${j.left} Tage` : 'Test läuft'}</span>`; }
      else if (!e) { const now = G.condAt(S, T.cond, m.at); act = `<button class="b s ${now ? 'p' : ''}" data-a="test:${m.id}:${k}">${now ? 'Starten' : 'Warten'}</button>`; const site = T.cond === 'schnee' || T.cond === 'kalt' ? 'frost' : T.cond === 'regen' ? 'kap' : 'home'; if (!now && m.at !== site || (m.at !== 'home' && site === 'home' && !now)) { const f = G.ferryInfo(S, m, site); det = `<button class="b s" data-a="test:${m.id}:${k}:${site}">Nach ${G.siteName(S, site)}: ${f.days} Tage, ${kr(f.cost)}</button>${f.stops ? `<span class="sm">${f.stops} ${f.stops > 1 ? 'Zwischenlandungen' : 'Zwischenlandung'}</span>` : ''}`; } }
      return `<div>${ic}<div><b>${G.testName(m, k)}</b><br><span class="sm">${!s && e && !run && e.startsWith('Braucht') ? e : T.text}</span></div>${act || '<span></span>'}${det ? `<div class="d">${det}</div>` : ''}</div>`; }).join('')}</div>
    ${m.at !== 'home' && !j ? `<button class="b s" data-a="home:${m.id}">Nach Hause fliegen (${kr(G.ferryInfo(S, m, 'home').cost)})</button>` : ''}${m.tests.erstflug === 'fail' || (m.d.cockpit < 1 && m.tests.erstflug === 'ok') && !m.kit ? `<button class="b s" data-a="rework:${m.id}">Entwurf überarbeiten</button>` : ''}`;
  }
  return `<div class="item"><h3>${esc(m.name)}</h3>${spec}${b}</div>`;
}

/* ---------- Umbau-Vorschau ---------- */
function showUm() { if (!um) return; world.doorOn = false; world.setWind(false); const k = um.kit && G.kitStats(S, um.ref, um.kit), d = k ? k.d : G.base(S, um.ref).d; world.setDesign(d, k ? k.s : G.computeStats(d, S), { ...(k ? liv() : oldLiv(S, um.ref)), reg: 'EF-' + String(S.nextId).padStart(3, '0') }); }

/* ---------- Entwurf live ---------- */
function refreshDraft(geo = true) {
  const s = draftStats = G.computeStats(draft, S); if (geo) { cancelAnimationFrame(refreshDraft.f); refreshDraft.f = requestAnimationFrame(() => draft && world.setDesign(draft, s, { ...liv(), reg: 'EF-' + String(S.nextId).padStart(3, '0') })); }
  const q = $('#stats'); if (!q) return; const g = draft.goal || {}, c = (t, v, ok) => `<div><small>${t}</small><b class="${ok == null ? '' : ok ? 'ja' : 'no'}">${v}</b></div>`;
  q.innerHTML = c('Landebahn', n0(s.runway) + ' m', g.runway && s.runway <= g.runway) + c('Reichweite', n0(s.range) + ' km', g.range && s.range >= g.range) + c('Reisetempo', n0(s.cruise) + ' km/h') + c('Frachtplatz', n0(s.freeCargo) + ' kg') + c('Gewicht', n0(s.mtow) + ' kg') + c('Steigen', G.fx(s.climb, 1) + ' m/s', s.climb > 2) + c('Balance', s.margin < 5 ? 'hinten' : s.margin > 34 ? 'vorn' : 'gut', s.margin >= 5 && s.margin <= 34) + c('Plätze', pc(G.access(s.runway)));
  $('#warns').innerHTML = s.block.length ? `<div class="warn">${s.block.map(x => `<span>${x}</span>`).join('')}</div>` : s.warns.length ? `<div class="warn y">${s.warns.map(x => `<span>${x.t}</span>`).join('')}</div>` : '';
  const cost = Math.round(s.matTotal * G.matP(S) + s.labor * G.wageWork(S) / 30), vs = Object.keys(D.SEGMENTS).map(k => [k, G.valueFor(k, draft, s, S)]).filter(x => x[1] > 0);
  $('#econ').innerHTML = `<h3>Lohnt sich das?</h3><table><tr><td>Baukosten je Stück</td><td>${kr(cost)}</td></tr>${vs.map(([k, v]) => `<tr><td>${D.SEGMENTS[k].name} zahlt etwa</td><td class="${v > cost * 1.15 ? 'ok' : 'bad'}">${kr(Math.round(v / 500) * 500)}</td></tr>`).join('')}<tr><td>Entwicklung, etwa ${n0(G.devEffort(s, draft, S) / G.teamPower(S))} Tage</td><td>${kr(G.devCost(s, draft, S))}</td></tr><tr><td>Prototyp</td><td>${kr(G.protoCost(s))}</td></tr><tr><td>Hält im Vergleich zum Durchschnitt</td><td>${pc(s.life)}</td></tr></table>`;
  const nc = $('#n-cargo'); if (nc) nc.textContent = `Der Laderaum fasst bis ${n0(s.cargoMax)} kg neben dem Gepäck.`; for (const k of Object.keys(D.LIMITS)) { const o = $('#o-' + k); if (o) o.textContent = val(k); const r = $('#r-' + k); if (r && document.activeElement !== r) r.value = draft[k]; }
}

/* ---------- Aktionen ---------- */
const A = {
  tab: t => open(t), speed: v => setSpeed(+v), skip: () => { skip = 1; top(); }, close: () => closeModal(), endguide: () => { S.guide = 8; guide(); },
  skipfilm: () => world.endFlight(), sub: v => { sub = v; render(true); refreshDraft(false); },
  new: k => { draft = G.fresh(k); if (k === 'linie') draft.mats.fluegel = 'stahl'; draft.wx = G.autoBalance(draft, S); sub = 'rumpf'; render(true); refreshDraft(); setTimeout(() => world.goto('design', true), 40); },
  copy: id => { const m = G.model(S, +id); draft = structuredClone(m.d); draft.name = ''; sub = 'rumpf'; render(true); refreshDraft(); setTimeout(() => world.goto('design', true), 40); },
  dropdraft: () => { draft = null; world.doorOn = false; world.setWind(false); world.goto('werk', true); render(true); },
  arr: v => { draft.engCount = +v[0]; draft.engPos = v[1] === 'f' ? 'fluegel' : 'heck'; render(true); refreshDraft(); },
  engine: k => { const was = D.ENGINES[draft.engine].type === 'jet', jet = D.ENGINES[k].type === 'jet'; draft.engine = k; if (jet && !was) { draft.engCount = 2; draft.engPos = 'heck'; draft.retract = true; if (G.has(S, 'druckkabine')) draft.press = true; } if (!jet && draft.engCount === 3) draft.engCount = 2; render(true); refreshDraft(); },
  set: (k, v) => { draft[k] = v === 'true' ? true : v === 'false' ? false : ['engCount', 'comfort', 'cockpit', 'door'].includes(k) ? +v : v; if (draft.door > 2 && (draft.dia < 1.5 || (draft.door === 3 && draft.wingPos !== 'hoch'))) { draft.door = 2; toast('Die Heckrampe braucht einen Hochdecker.'); } render(true); refreshDraft(); },
  mat: (g, v) => { draft.mats[g] = v; render(true); refreshDraft(); },
  balance: () => { draft.wx = G.autoBalance(draft, S); refreshDraft(); }, door: v => { world.setDoor(world.doorOn === v ? false : v); render(true); refreshDraft(false); }, wind: () => { world.setWind(!world.windOn); render(true); refreshDraft(false); },
  start: () => { draft.name = ($('#dn')?.value || '').trim(); if (!draft.name) { toast('Gib deinem Flugzeug noch einen Namen.', 'bad'); $('#dn').focus(); $('#panel').scrollTop = 0; return; } if (S.models.some(m => m.name === draft.name)) return toast('Den Namen gibt es schon.', 'bad'); const e = G.startProject(S, draft); if (e) return toast(e, 'bad'); draft = null; world.doorOn = false; world.setWind(false); toast('Projekt gestartet.', 'good'); open('projekte'); save(); },
  test: (id, t, site) => { const m = G.model(S, +id), e = G.planTest(S, m, t, site); if (e) toast(e, 'bad'); else if (!speed) setSpeed(back); world.sync(S, liv()); render(true); }, unwait: id => { G.cancelJob(S, G.model(S, +id)); render(true); }, home: id => { G.goHome(S, G.model(S, +id)); render(true); },
  rework: id => { const m = G.model(S, +id); S.models = S.models.filter(x => x !== m); draft = structuredClone(m.d); draft.name = m.name; open('entwurf'); setTimeout(() => world.goto('design', true), 40); },
  tempo: i => { S.tempo = +i; render(true); }, wish: (id, v) => { S.wish[id] = Math.max(0, Math.min(9, (S.wish[id] || 0) + +v)); render(true); },
  bid: id => { const q = S.inquiries.find(x => x.id === +id); if (!q) return; const r = G.bid(S, q, bids[id]); if (r.r === 'yes') toast(`Verkauft. Anzahlung: ${kr(r.dep)}`, 'good'); else if (r.r === 'gone') toast(`${q.cust} kauft woanders.`, 'bad'); else if (r.r === 'counter') { q.msg = `Gegenangebot: ${kr(r.price)}`; q.bad = 0; bids[id] = r.price; } else { q.msg = 'Viel zu teuer. Mach ein besseres Angebot.'; q.bad = 1; } drain(); world.sync(S, liv()); render(true); save(); },
  decline: id => { G.decline(S, S.inquiries.find(x => x.id === +id)); render(true); },
  research: k => { const e = G.startResearch(S, k); if (e) toast(e, 'bad'); render(true); }, share: v => { S.devShare = +v; render(true); },
  hire: (k, v) => { const n = S[k] + +v, min = k === 'engineers' ? 2 : 4; if (n < min) return toast('Weniger geht nicht.', 'bad'); if (+v > 0 && n > G.staffMax(S, k)) return toast(k === 'engineers' ? 'Kein Platz mehr. Ein Konstruktionsbüro schafft Raum für 50.' : 'Kein Platz mehr. Bau eine weitere Montagelinie.', 'bad'); if (+v > 0) { if (S.cash < 600) return toast('Dafür fehlt Geld.', 'bad'); G.pay(S, 600); } S[k] = n; render(true); },
  pilot: i => { S.pilot = +i; render(true); }, loan: v => { G.borrow(S, +v); render(true); },
  gfx: v => { opt.low = v === '1'; store.set(OPT, JSON.stringify(opt)); world.quality(opt.low); render(true); }, snd: v => { opt.sound = v === '1'; store.set(OPT, JSON.stringify(opt)); render(true); },
  export: () => { S.draft = draft; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'erstflug-spielstand.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
  import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const s = JSON.parse(await i.files[0].text()); if (s.v !== 1 || !Array.isArray(s.models) || !D.LOCATIONS[s.loc]) throw 0; boot(s); toast('Spielstand geladen.', 'good'); } catch { toast('Das ist kein Spielstand von Erstflug.', 'bad'); } }; i.click(); },
  newgame: () => dialog('<h2>Neues Spiel?</h2><p>Dein jetziger Spielstand wird dabei überschrieben. Sichere ihn vorher als Datei, wenn du ihn behalten willst.</p><div class="acts"><button class="b p" data-a="close">Zurück</button><button class="b" data-a="reallynew">Neu anfangen</button></div>'),
  reallynew: () => { store.del(KEY); S = null; ['#top', '#nav', '#panel', '#guide'].forEach(q => $(q).hidden = true); start(); },
  rescue: (h, id) => { G.rescue(S, h, +id); closeModal(); render(true); save(); }, giveup: () => { G.giveUp(S); store.del(KEY); dialog(`<h2>Das war's</h2><p>${esc(S.name)} schließt die Tore nach ${S.delivered} ausgelieferten Flugzeugen.</p><div class="acts"><button class="b p" data-a="reallynew">Neu anfangen</button></div>`); },
  um: (ref, kit) => { ref = ref.replace('~', ':'); um = { ref, kit: kit || null }; render(true); showUm(); setTimeout(() => world.goto('design', world.mode !== 'design'), 40); $('#panel').scrollTop = 0; }, umback: () => { um = null; world.goto('werk', true); render(true); },
  kit: () => { const e = G.startKit(S, um.ref, um.kit); if (e) return toast(e, 'bad'); um = null; toast('Umbausatz in Entwicklung.', 'good'); open('projekte'); save(); },
  license: t => { const e = G.buyLicense(S, t); if (e) toast(e, 'bad'); render(true); }, survey: t => { const e = G.startSurvey(S, t); if (e) toast(e, 'bad'); render(true); },
  buyf: id => { const e = G.buyFrame(S, +id); if (e) toast(e, 'bad'); world.sync(S, liv()); render(true); }, sellf: id => { G.sellFrame(S, +id); world.sync(S, liv()); render(true); },
  see: k => world.lookAtHall(k), build: b => { const e = G.build(S, b); if (e) return toast(e, 'bad'); toast('Der Bau beginnt.', 'good'); world.sync(S, liv()); render(true); world.lookAtHall(b + (S.halls.length ? S.halls[S.halls.length - 1].n : 0)); save(); }, mapf: id => { mapF = +id; render(true); }, rival: (id, i) => { rv = { id, mo: S.rivals.find(r => r.id === id).models[+i] }; open('rival'); },
  path: v => { form.path = v; start(); }, loc: v => { form.loc = v; start(); }, diff: v => { form.diff = v; start(); }, col: v => { form.col = +v; start(); }, cont: () => { const s = readSave(); if (s) boot(s); }, go: () => { const name = (form.name || '').trim() || 'Morgenrot Flugzeugbau'; boot(G.newGame({ name, loc: form.loc, diff: form.diff, path: form.path, color: COLORS[form.col][0], color2: COLORS[form.col][1] })); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, ...a] = b.dataset.a.split(':'); A[k]?.(...a); });
addEventListener('pointerdown', () => down = true, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => down = false, 60), true);
document.addEventListener('input', e => { const t = e.target; if (t.dataset.r) { draft[t.dataset.r] = +t.value; if (draft.door > 2 && draft.dia < 1.5) draft.door = 2; refreshDraft(); } else if (t.dataset.q) { const q = S.inquiries.find(x => x.id === +t.dataset.q); if (!q) return; bids[q.id] = +t.value; $('#qo-' + q.id).textContent = kr(+t.value); $('#qm-' + q.id).textContent = margin(+t.value, qCost(q), q.qty); } else if (t.id === 'dn') draft.name = t.value; else if (t.id === 'cn') form.name = t.value; });
document.addEventListener('change', e => { if (e.target.type === 'range') e.target.blur(); });
addEventListener('keydown', e => { if (!S || modalOpen || world.flight || /INPUT/.test(e.target.tagName) && e.target.type === 'text') return; if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); setSpeed(speed ? 0 : back); } else if (e.key === '1') setSpeed(1); else if (e.key === '2') setSpeed(3); else if (e.key === '3') setSpeed(10); });
addEventListener('visibilitychange', () => { if (document.hidden) { save(); world.snd(false); } }); addEventListener('pagehide', save);

/* ---------- Start ---------- */
const form = { path: 'hersteller', name: '', loc: 'mitte', diff: 'normal', col: 0 };
function readSave() { try { const s = JSON.parse(store.get(KEY)); return s && s.v === 1 ? s : null; } catch { return null; } }
function start() {
  const s = readSave(), y = $('.dlg') ? $('#modal').scrollTop : 0; world.sign(form.name || 'Erstflug');
  dialog(`<div class="start"><div><h1>Erstflug</h1><p class="lead">1950. Eine leere Halle, eine Handvoll Ingenieure und deine Idee vom Fliegen.</p></div>${s ? `<button class="b p" data-a="cont">Weiterspielen: ${esc(s.name)}, ${dstr(s.day)}</button>` : ''}
  <div class="f"><label for="cn">Name deiner Firma</label><input type="text" id="cn" maxlength="24" value="${esc(form.name)}" placeholder="Morgenrot Flugzeugbau"></div>
  <div class="f"><div class="l">Womit fängst du an?</div><div class="cols two">${Object.entries(D.PATHS).map(([k, l]) => `<button class="card" data-a="path:${k}" aria-pressed="${form.path === k}"><b>${l.name}</b><span class="sm">${l.text}</span></button>`).join('')}</div></div>
  <div class="f"><div class="l">Standort</div><div class="cols">${Object.entries(D.LOCATIONS).map(([k, l]) => `<button class="card" data-a="loc:${k}" aria-pressed="${form.loc === k}"><b>${l.name}, ${l.land}</b><span class="sm">${l.text}</span></button>`).join('')}</div></div>
  <div class="f"><div class="l">Schwierigkeit</div>${seg('diff', Object.entries(D.DIFF).map(([k, d]) => [k, `${d.name}, ${n0(d.cash / 1000)}.000 Kr`]), form.diff)}</div>
  <div class="f"><div class="l">Hausfarben</div><div class="sw">${COLORS.map((c, i) => `<button data-a="col:${i}" aria-pressed="${form.col === i}" aria-label="Farbe ${i + 1}" style="background:linear-gradient(${c[0]} 66%,${c[1]} 66%)"></button>`).join('')}</div></div>
  <div class="acts"><button class="b ${s ? '' : 'p'}" data-a="go">Firma gründen</button>${s ? '' : '<button class="b" data-a="import">Spielstand laden</button>'}</div></div>`, true); $('#modal').scrollTop = y;
}
window.__ef = { get S() { return S; }, world, G, A, drain: () => drain() }; // für Tests
document.fonts.load('700 40px "Barlow Condensed"').finally(() => { start(); loop.t = performance.now(); loop(); });
