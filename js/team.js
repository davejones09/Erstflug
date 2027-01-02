// Führungskräfte: Bewerber, Charakter, Wirkung und was man ihnen abgeben kann.
// Ohne Angestellte sind alle Faktoren 1 und nichts läuft von selbst.
import * as D from './data.js';
import * as G from './sim.js';

export const ROLLEN = {
  ing: { name: 'Chefingenieur', w: 'Chefingenieurin', ort: 'Konstruktion, Forschung und Tests', lohn: [1500, 2700, 4800], text: 'Jeder Stern bringt 5 % mehr Entwicklungs- und Forschungstempo.' },
  werk: { name: 'Werksleiter', w: 'Werksleiterin', ort: 'Montage und Personal', lohn: [1300, 2400, 4300], text: 'Jeder Stern bringt 4 % mehr Arbeitsleistung und etwas bessere Qualität.' },
  vk: { name: 'Verkaufschef', w: 'Verkaufschefin', ort: 'Anfragen und Verträge', lohn: [1400, 2600, 4600], text: 'Jeder Stern bringt 4 % mehr Anfragen und bessere Abschlüsse.' },
};
// Jeder Charakterzug hat eine gute und eine schlechte Seite
export const ZUEGE = {
  genau: { r: 'ing', name: 'Gründlich', plus: '40 % weniger versteckte Mängel', minus: 'Entwicklung 8 % langsamer', f: { mangel: .6, dev: .92 } },
  vision: { r: 'ing', name: 'Träumt groß', plus: 'Forschung 20 % schneller', minus: 'Entwicklung 10 % langsamer', f: { forsch: 1.2, dev: .9 } },
  praxis: { r: 'ing', name: 'Mann und Frau der Praxis', plus: 'Entwicklung 15 % schneller', minus: 'Forschung 12 % langsamer', f: { dev: 1.15, forsch: .88 } },
  antreiber: { r: 'werk', name: 'Treibt an', plus: '12 % mehr Arbeitsleistung', minus: 'Mehr Baufehler', f: { arbeit: 1.12, quali: -.025 } },
  perfekt: { r: 'werk', name: 'Perfektionistisch', plus: 'Deutlich bessere Qualität', minus: '7 % weniger Arbeitsleistung', f: { quali: .045, arbeit: .93 } },
  sparsam: { r: 'werk', name: 'Sparsam', plus: 'Material 4 % billiger', minus: 'Etwas mehr Baufehler', f: { mat: .96, quali: -.012 } },
  hart: { r: 'vk', name: 'Verhandelt hart', plus: 'Abschlüsse 3 % höher', minus: '10 % weniger Anfragen', f: { preis: .03, anfragen: .9 } },
  charme: { r: 'vk', name: 'Charmant', plus: '15 % mehr Anfragen', minus: 'Abschlüsse 3 % niedriger', f: { anfragen: 1.15, preis: -.03 } },
  geduld: { r: 'vk', name: 'Hält Kunden bei Laune', plus: 'Anfragen laufen 30 Tage länger', minus: 'Nimmt sich mehr Zeit für jede Antwort', f: { frist: 30, traege: 3 } },
};
ZUEGE.praxis.name = 'Aus der Praxis';
export const AUFGABEN = {
  forschung: { r: 'ing', name: 'Forschung auswählen', text: 'Startet das nächste Projekt, sobald eins fertig ist.' },
  tests: { r: 'ing', name: 'Testflüge planen', text: 'Plant alle Tests und überführt, wenn das Wetter am Werk nicht passt.' },
  personal: { r: 'werk', name: 'Arbeiter einstellen und entlassen', text: 'Passt die Mannschaft jeden Monat an die Aufträge an.' },
  tempo: { r: 'werk', name: 'Arbeitstempo bestimmen', text: 'Eilig bei drohender Verspätung, sonst normal oder sorgfältig.' },
  verkauf: { r: 'vk', name: 'Anfragen beantworten', text: 'Verhandelt nach deinen Regeln, trifft den Höchstpreis aber nicht ganz.' },
};
const VM = ['Anton', 'Emil', 'Jakob', 'Henrik', 'Leon', 'Matteo', 'Oskar', 'Piet', 'Ruben', 'Silas', 'Tomas', 'Ulrik', 'Viggo', 'Yannis'], VW = ['Alma', 'Birgit', 'Clara', 'Dagny', 'Elena', 'Frieda', 'Greta', 'Helena', 'Ines', 'Johanna', 'Liv', 'Marta', 'Nora', 'Selma'], NN = ['Ahlgren', 'Bergholt', 'Castell', 'Dorn', 'Eskelund', 'Falkner', 'Grimm', 'Hovland', 'Ivarsen', 'Jansky', 'Kessling', 'Lorenz', 'Marchetti', 'Nyberg', 'Ostendorf', 'Petrakis', 'Quist', 'Rosendal', 'Steen', 'Thorvald', 'Ulmer', 'Vesterby', 'Wendel', 'Zoller'];

// Bewerber wechseln alle 120 Tage; aus Startwert und Zeit berechnet, damit der Zufall des Spiels unberührt bleibt
export const RUNDE = 120;
export function bewerber(S, r) {
  const n = Math.floor(S.day / RUNDE), fak = 1 + Math.min(7, S.revenue / 2.5e7), z = Object.keys(ZUEGE).filter(k => ZUEGE[k].r === r), ri = Object.keys(ROLLEN).indexOf(r); return [0, 1, 2].map(i => {
    const h = k => G.hash(S.seed, 7001 + ri * 97 + i * 13, n, k), frau = h(1) < .5, st = S.rep < 30 && i === 2 && h(2) < .5 ? 2 : i + 1; return { id: `${n}-${i}`, name: `${(frau ? VW : VM)[Math.floor(h(3) * 14)]} ${NN[(Math.floor(h(4) * 8) * 3 + i) % NN.length]}`, frau, stern: st, zug: z[(Math.floor(G.hash(S.seed, 7001 + ri, n) * 3) + i * (1 + n % 2)) % 3], alter: Math.round(30 + st * 5 + h(6) * 14), lohn: Math.round(ROLLEN[r].lohn[st - 1] * D.LOCATIONS[S.loc].wage * fak * (.94 + h(7) * .12) / 50) * 50, bild: Math.floor(h(8) * 1e6), ep: 0, seit: 0 };
  }).filter(p => !(S.weg || []).includes(r + p.id));
}
export const chef = (S, r) => S.team?.[r] || null;
export const titel = (r, p) => p?.frau ? ROLLEN[r].w : ROLLEN[r].name;
export const abgegeben = (S, a) => !!(S.deleg?.[a] && chef(S, AUFGABEN[a].r));
export const lohn = S => Object.values(S.team || {}).reduce((a, p) => a + (p?.lohn || 0), 0);
export function einstellen(S, r, id) { const p = bewerber(S, r).find(x => x.id === id); if (!p) return 'Diese Person hat schon woanders zugesagt.'; if (S.cash < p.lohn) return 'Dafür fehlt Geld.'; const alt = chef(S, r); G.pay(S, p.lohn); S.team[r] = { ...p, seit: S.day, log: [] }; (S.weg ??= []).push(r + p.id); S.weg = S.weg.slice(-12); G.log(S, `${p.name} ist jetzt ${titel(r, p)}${alt ? ` und löst ${alt.name} ab` : ''}.`, 'good'); return null; }
export function entlassen(S, r) { const p = chef(S, r); if (!p) return; G.pay(S, p.lohn * 2); S.team[r] = null; for (const a in AUFGABEN) if (AUFGABEN[a].r === r) S.deleg[a] = false; G.log(S, `${p.name} verlässt die Firma. Abfindung: ${G.fx(p.lohn * 2)} Kr.`); }

const LEER = { dev: 1, forsch: 1, mangel: 1, arbeit: 1, quali: 0, mat: 1, anfragen: 1, preis: 0, frist: 0, traege: 0 };
export function wirkung(S) {
  const T = S.team; if (!T || !(T.ing || T.werk || T.vk)) return LEER; const w = { ...LEER }; for (const p of Object.values(T)) if (p) for (const [k, v] of Object.entries(ZUEGE[p.zug].f)) ['quali', 'preis', 'frist', 'traege'].includes(k) ? w[k] += v : w[k] *= v;
  if (T.ing) { w.dev *= 1 + .05 * T.ing.stern; w.forsch *= 1 + .05 * T.ing.stern; } if (T.werk) { w.arbeit *= 1 + .04 * T.werk.stern; w.quali += .006 * T.werk.stern; } if (T.vk) w.anfragen *= 1 + .04 * T.vk.stern; return w;
}
const notiz = (S, r, t, kind, still) => { const p = chef(S, r); p.log.unshift({ d: S.day, t }); p.log.length = Math.min(4, p.log.length); if (!still) G.log(S, `${p.name}: ${t}`, kind); };

/* ---------- Was sie erledigen ---------- */
export const regel = S => S.regel ??= { marge: .2, frist: 420, rest: 50000, zweig: 'alle' };
// Abschlusspreis, den der Verkauf erreicht. Von Hand lässt sich mehr herausholen.
export const abschluss = (S, q) => Math.floor(q.will * Math.min(.995, .91 + .022 * S.team.vk.stern + wirkung(S).preis) / 100) * 100;
export const kosten = (S, q) => { const m = G.model(S, q.mid); return G.fullCost(S, m) + (m.kit && !q.job ? G.base(S, m.ref).frame : 0); };
function verkauf(S) {
  const R = regel(S), p = S.team.vk, warte = 5 - p.stern + wirkung(S).traege; for (const q of [...S.inquiries]) {
    q.seit ??= S.day; if (S.day - q.seit < warte) continue; const m = G.model(S, q.mid), c = kosten(S, q), x = abschluss(S, q), frist = G.leadTime(S, q.mid, q.qty), n = `${q.qty} × ${m.name}`; if (frist > R.frist) { G.decline(S, q); notiz(S, 'vk', `${q.cust} abgesagt, die Lieferung von ${n} würde ${frist} Tage dauern.`); S.tat.ab++; continue; }
    if (x < c * (1 + R.marge)) { G.decline(S, q); notiz(S, 'vk', `${q.cust} abgesagt, für ${n} wären nur ${G.fx(x)} Kr je Stück drin gewesen.`); S.tat.ab++; continue; }
    const r = G.bid(S, q, x); if (r.r === 'yes') { notiz(S, 'vk', `${n} an ${q.cust} verkauft, ${G.fx(x)} Kr je Stück.`, 'good', 1); S.tat.zu++; if (q.qty > 1) S.inbox.push({ type: 'note', kind: 'good', t: `${p.name} verkauft ${n} an ${q.cust}.` }); }
  }
}
function forschung(S) {
  const R = regel(S); if (S.research.active) return; const y = G.yearOf(S), L = Object.entries(D.RESEARCH).filter(([k, r]) => !S.research.done[k] && S.research.done[k] !== 0 && !G.missing(S, k) && (r.from || 0) <= y + 1 && S.cash - r.cost > R.rest); if (!L.length) return;
  const zw = L.filter(([, r]) => r.branch === R.zweig), [k, r] = (zw.length ? zw : L).sort((a, b) => a[1].cost - b[1].cost)[0]; if (!G.startResearch(S, k)) { notiz(S, 'ing', `Forschung an „${r.name}“ begonnen.`); S.inbox.push({ type: 'note', t: `${S.team.ing.name} startet die Forschung: ${r.name}.` }); }
}
function tests(S) {
  for (const m of S.models) { if (m.phase !== 'test' || m.job || m.fix > 0) continue; const offen = G.testsOf(m).filter(t => !G.canTest(S, m, t)); if (!offen.length) continue;
    const jetzt = offen.find(t => G.condAt(S, D.TESTS[t].cond, m.at)); if (jetzt) { G.planTest(S, m, jetzt); continue; }
    // Wo ist das passende Wetter am häufigsten? Warten am Ort ist gratis, Überführen kostet.
    const t = offen[0], c = D.TESTS[t].cond, mo = G.monthOf(S.day), P = s => { const o = s === 'home' ? D.LOCATIONS[S.loc] : D.SITES[s], sn = o.snow[mo], re = o.rain[mo]; return c === 'schnee' || c === 'kalt' ? s === 'frost' && c === 'kalt' ? 1 : sn : c === 'regen' ? re : 1 - sn - re; }; let ziel = m.at; if (P(m.at) < .14) for (const s of ['home', 'frost', 'kap']) if (P(s) > P(ziel) + .1) ziel = s;
    if (ziel !== m.at) { const f = G.ferryInfo(S, m, ziel); if (S.cash - f.cost < 0) ziel = m.at; else notiz(S, 'ing', `${m.name} für „${G.testName(m, t)}“ nach ${G.siteName(S, ziel)} geschickt.`); } G.planTest(S, m, t, ziel === m.at ? undefined : ziel); }
}
export function personal(S) {
  // So viele Leute, dass jeder Vertrag rechtzeitig fertig wird, mindestens aber die Last der nächsten 150 Tage
  const vor = S.workers, bau = S.models.filter(m => m.phase === 'proto').reduce((a, m) => a + (1 - m.p) * m.s.labor * 1.2, 0); let sum = bau, eng = 0; for (const o of [...S.orders].sort((a, b) => a.due - b.due)) { sum += (o.qty - o.done) * G.unitLabor(G.model(S, o.mid)); eng = Math.max(eng, sum / Math.max(30, o.due - S.day - 25)); }
  const ziel = Math.round(G.clamp(Math.max(sum / 150, eng * 1.1), 6, G.staffMax(S, 'workers'))), schritt = Math.max(2, Math.round(vor * .15)); let n = vor; if (ziel > vor && S.cash > regel(S).rest) n = Math.min(ziel, vor + schritt, G.staffMax(S, 'workers')); else if (ziel < vor - 2) n = Math.max(ziel, vor - schritt);
  if (n === vor) return; if (n > vor) G.pay(S, (n - vor) * 600); S.workers = n; notiz(S, 'werk', n > vor ? `${n - vor} Leute eingestellt, jetzt ${n} Arbeiter.` : `${vor - n} Leute entlassen, jetzt ${n} Arbeiter.`);
}
function tempo(S) { const eng = S.orders.filter(o => o.due - S.day < G.leadTime(S, o.mid, 0) * .8 + 15).length, t = eng ? 2 : S.orders.length ? 1 : 0; if (t > S.tempo || (t < S.tempo && S.day - (S.tempoAm || 0) >= 90)) { S.tempo = t; S.tempoAm = S.day; notiz(S, 'werk', `Arbeitstempo auf „${D.TEMPO[t].name}“ gestellt.`); } }

export function teamTag(S, neuerMonat) {
  const T = S.team; if (!T.ing && !T.werk && !T.vk) {
    if (!S.teamTipp && S.models.reduce((a, m) => a + m.sold, 0) >= 5) { S.teamTipp = 1; S.inbox.push({ type: 'msg', stop: 1, kind: 'good', title: 'Du musst nicht alles allein machen', go: 'team', t: 'Die Firma läuft. Ab jetzt lohnen sich Führungskräfte: Sie machen die Firma besser und nehmen dir Arbeit ab, wenn du willst. Du findest sie unter „Firma“ bei „Team“.' }); } return; } S.tat ??= { zu: 0, ab: 0 }; if (abgegeben(S, 'verkauf')) verkauf(S); if (abgegeben(S, 'forschung')) forschung(S); if (abgegeben(S, 'tests')) tests(S); if (S.day % 10 === 0 && abgegeben(S, 'tempo')) tempo(S); if (neuerMonat && abgegeben(S, 'personal')) personal(S);
  for (const [r, p] of Object.entries(T)) { if (!p) continue; p.ep++; const j = p.ep / 365;
    if (p.stern < 3 && p.ep === p.stern * 1460) { p.stern++; const alt = p.lohn; p.lohn = Math.round(p.lohn * 1.45 / 50) * 50; S.inbox.push({ type: 'note', kind: 'good', t: `${p.name} ist besser geworden (${p.stern} Sterne) und verdient jetzt ${G.fx(p.lohn - alt)} Kr mehr.` }); G.log(S, `${p.name} hat jetzt ${p.stern} Sterne.`, 'good'); }
    if (p.alter + j >= 66) { T[r] = null; S.inbox.push({ type: 'msg', stop: 1, title: 'Abschied in den Ruhestand', go: 'team', t: `${p.name} geht nach ${Math.max(1, Math.round(j))} ${Math.round(j) > 1 ? 'Jahren' : 'Jahr'} als ${titel(r, p)} in Rente. Unter „Firma“ findest du neue Bewerber.` }); G.log(S, `${p.name} geht in Rente.`); } }
}

/* ---------- Gesicht als kleine Zeichnung ---------- */
export function gesicht(p, jahr = 1950) {
  const b = p.bild, q = n => Math.floor(b / n), haut = ['#eec3a0', '#dca57c', '#c48a5e', '#96633f', '#f3d1b3'][b % 5], grau = p.alter + p.ep / 365 > 54, haar = grau ? ['#a9a6a0', '#c9c6c0'][q(5) % 2] : ['#3a2a1e', '#1f1a17', '#6b4a2c', '#a0693a', '#c79a55'][q(5) % 5], jk = jahr < 1985 ? ['#2f4a63', '#5b4638', '#465241', '#6b2f2f'][q(25) % 4] : ['#26343f', '#3c4a57', '#54606a', '#1f3d5a'][q(25) % 4], sch = ['#b8442e', '#2c6e63', '#c99a2e', '#1f4e79'][q(100) % 4], br = q(400) % 3 === 0, bart = !p.frau && q(1200) % 3 === 0, glatze = !p.frau && q(3600) % 5 === 0;
  return `<svg class="ges" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><rect width="64" height="64" rx="8" fill="#c9d6dc"/>${p.frau ? `<path d="M16 30Q14 9 32 9T48 30L50 47Q44 50 42 44L22 44Q20 50 14 47Z" fill="${haar}"/>` : ''}<path d="M8 66Q9 48 25 46H39Q55 48 56 66Z" fill="${jk}"/><path d="M25 46L32 56L39 46L36 41H28Z" fill="#f5f2ea"/>${p.frau ? '' : `<path d="M30.4 49.5H33.6L35 62L32 65L29 62Z" fill="${sch}"/>`}<path d="M27 36H37V46Q32 50 27 46Z" fill="${haut}"/><ellipse cx="32" cy="27" rx="11.5" ry="14" fill="${haut}"/><ellipse cx="20.6" cy="28" rx="2" ry="3" fill="${haut}"/><ellipse cx="43.4" cy="28" rx="2" ry="3" fill="${haut}"/>${p.frau ? `<path d="M20 27Q20 12 32 12T44 27Q40 19 ${q(7) % 2 ? 27 : 35} 18Q23 20 20 27Z" fill="${haar}"/>` : glatze ? `<path d="M20 27Q19 21 21.5 18Q22 24 21.5 28ZM44 27Q45 21 42.5 18Q42 24 42.5 28Z" fill="${haar}"/>` : `<path d="M19.6 27Q18 11 32 11T44.4 27Q43.5 19 ${q(7) % 2 ? 38 : 32} 18.5Q22 18 19.6 27Z" fill="${haar}"/>`}<path d="M24.5 24.3Q27 23 29 24.3M35 24.3Q37 23 39.5 24.3" stroke="${haar}" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="27" cy="27.6" r="1.4" fill="#22282c"/><circle cx="37" cy="27.6" r="1.4" fill="#22282c"/>${br ? '<g fill="none" stroke="#2a2e31" stroke-width="1.2"><circle cx="27" cy="27.6" r="3.8"/><circle cx="37" cy="27.6" r="3.8"/><path d="M30.8 27.3H33.2"/></g>' : ''}<path d="M32 28.5L30.9 32.4H32.8" stroke="#00000044" stroke-width="1.1" fill="none"/>${bart ? `<path d="M25.5 34.5Q32 31.5 38.5 34.5Q38 42 32 42T25.5 34.5Z" fill="${haar}"/>` : ''}<path d="M28.6 36.2Q32 ${38 + q(11) % 2} 35.4 36.2" stroke="${bart ? '#e8b9a5' : '#9b4a3c'}" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;
}
