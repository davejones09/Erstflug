// Ansprüche der Kunden: Was heute modern ist, wird morgen erwartet und fehlt übermorgen.
// seg: Kundengruppe -> [ab Jahr, Jahre bis zur vollen Wirkung, Abzug vom Wert]. Nach dem Startjahr wächst der Abzug langsam an.
import { ENGINES } from './data.js';
const E = d => ENGINES[d.engine] || {}, klein = d => d.mats?.rumpf !== 'holz';
const je = (segs, ...w) => Object.fromEntries(segs.split(' ').map(k => [k, w]));
export const ANSPRUECHE = [
  { id: 'metall', name: 'Metallrumpf', rat: 'Rumpf aus Stahlrohr oder Aluminium', ok: klein, seg: { ...je('airline fracht regional', 1954, 8, .3), ...je('busch insel', 1958, 10, .22), ...je('privat', 1958, 12, .22), ...je('schule', 1962, 12, .2) } },
  { id: 'glatt', name: 'Ganzmetall', rat: 'Rumpf und Flügel aus Aluminium oder besser', ok: d => ['rumpf', 'fluegel'].every(g => !['holz', 'stahl'].includes(d.mats?.[g])), seg: { ...je('airline fracht', 1962, 10, .18), ...je('privat insel busch', 1968, 14, .16), ...je('schule', 1975, 15, .14) } },
  { id: 'instrumente', name: 'Instrumentenflug', rat: 'Cockpit „Instrumente“', ok: d => d.cockpit >= 1, seg: je('schule privat', 1956, 10, .15) },
  { id: 'funknav', name: 'Funknavigation', rat: 'Cockpit „Funknavigation“', ok: d => d.cockpit >= 2, seg: { ...je('airline regional kurz lang business gfracht fracht insel', 1962, 8, .16), ...je('rettung offshore', 1968, 10, .14), ...je('privat busch', 1972, 12, .12), ...je('schule kran', 1982, 12, .1) } },
  { id: 'turbine', name: 'Turbinen statt Kolben', rat: 'Turboprop, Strahltriebwerk oder Elektroantrieb', ok: d => !!E(d).type, seg: { ...je('regional', 1962, 8, .3), ...je('rettung offshore kran', 1966, 10, .28), ...je('airline insel', 1970, 12, .26), ...je('fracht', 1974, 12, .24), ...je('busch', 1978, 14, .18) } },
  { id: 'fan', name: 'Mantelstrom-Triebwerke', rat: 'Leise und sparsam, zum Beispiel Falk F45 oder F95', ok: d => E(d).type !== 'jet' || E(d).sfc <= 70, seg: { ...je('kurz lang', 1970, 10, .36), ...je('regional gfracht', 1974, 10, .32), ...je('business', 1978, 10, .28) } },
  { id: 'schirm', name: 'Bildschirmcockpit', rat: 'Cockpit „Bildschirme“', ok: d => d.cockpit >= 3, seg: { ...je('kurz lang business', 1992, 10, .18), ...je('regional gfracht ueber', 1996, 10, .16), ...je('airline insel rettung offshore', 2004, 12, .14), ...je('privat schule fracht busch kran', 2012, 14, .12) } },
  { id: 'enden', name: 'Winglets', rat: 'Winglets am Flügel', ok: d => d.winglets || d.nur, seg: { ...je('kurz lang', 2000, 10, .1), ...je('business regional', 2004, 10, .08) } },
  { id: 'leicht', name: 'Leichtbau', rat: 'Flügel aus Kohlefaser', ok: d => d.mats?.fluegel === 'cfk', seg: { ...je('kurz lang', 2012, 14, .18), ...je('business gfracht', 2016, 14, .14), ...je('regional', 2020, 14, .12) } },
];
const c01 = v => Math.min(1, Math.max(0, v));
const wirkt = (d, a, seg) => a.seg[seg] && !(d.heli && ['metall', 'glatt', 'leicht', 'enden'].includes(a.id)) && !(d.heli === 'multi' && a.id === 'turbine');
// Alle Ansprüche einer Kundengruppe für diesen Entwurf: erfüllt, fehlend oder bald fällig
export function pruefe(d, seg, jahr, voraus = 6) {
  return ANSPRUECHE.filter(a => wirkt(d, a, seg) && jahr >= a.seg[seg][0] - voraus).map(a => { const [ab, dauer, k] = a.seg[seg]; return { a, ab, ok: a.ok(d), minus: a.ok(d) ? 0 : k * (.25 + .75 * c01((jahr - ab) / dauer)) * (jahr >= ab) }; });
}
// 1 = auf der Höhe der Zeit
export const technik = (d, seg, jahr) => pruefe(d, seg, jahr, 0).reduce((t, x) => t * (1 - x.minus), 1);
// Für Turbinen in kleinen Flugzeugen zahlen Kunden auch mehr, sonst lohnen sie sich nie
export const aufpreis = (d, seg, jahr) => ['airline', 'fracht', 'insel', 'busch'].includes(seg) && E(d).type ? 1 + .24 * c01((jahr - 1958) / 14) : 1;
// Technik wird mit den Jahren billiger: Cockpits auf ein Fünftel, Turboprops auf 60 %
export const cockpitPreis = (stufe, jahr) => Math.max(.2, 1 - Math.max(0, jahr - [1950, 1952, 1956, 1986][stufe]) * .03);
export const turboPreis = jahr => Math.max(.6, 1 - Math.max(0, jahr - 1955) * .025);
// Was in diesem Jahr neu erwartet wird: [{ a, segs }]
export const neuAb = jahr => ANSPRUECHE.map(a => ({ a, segs: Object.keys(a.seg).filter(k => a.seg[k][0] === jahr) })).filter(x => x.segs.length);
