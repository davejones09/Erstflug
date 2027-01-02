// Spieldaten. Alle Zahlen fürs Balancing stehen hier.
export const START_YEAR = 1950;
export const DAYS_PER_SEC = 365 / 1800; // 1 Spieljahr = 30 Minuten bei 1x

export const LOCATIONS = {
  nord: { name: 'Halvik', land: 'Nordmark', wage: 1.12, grant: 60000, text: 'Schnee vor der Tür, hohe Löhne, kräftige Starthilfe.',
    rain: [.15,.15,.2,.25,.25,.25,.3,.3,.35,.35,.25,.15], snow: [.6,.6,.45,.15,0,0,0,0,0,.1,.4,.6], dist: { frost: 420, kap: 780 } },
  mitte: { name: 'Brückstadt', land: 'Mittelland', wage: 1, grant: 30000, text: 'Ausgewogen. Im Winter fällt ab und zu Schnee.',
    rain: [.25,.25,.3,.35,.3,.3,.25,.25,.25,.3,.35,.3], snow: [.25,.25,.08,0,0,0,0,0,0,0,.05,.2], dist: { frost: 1150, kap: 620 } },
  sued: { name: 'Porto Sero', land: 'Südküste', wage: .84, grant: 0, text: 'Günstige Löhne und viel Sonne. Für Schnee musst du weit weg.',
    rain: [.2,.2,.15,.1,.08,.03,.02,.03,.1,.18,.2,.22], snow: Array(12).fill(0), dist: { frost: 2300, kap: 1400 } },
};
export const SITES = {
  frost: { name: 'Frosthamn', what: 'Schnee', rain: Array(12).fill(.02), snow: Array(12).fill(.82) },
  kap: { name: 'Kap Nebel', what: 'Regen', rain: Array(12).fill(.78), snow: Array(12).fill(.02) },
};

export const DIFF = {
  leicht: { name: 'Gemütlich', cash: 420000, demand: 1.25, value: 1.08 },
  normal: { name: 'Normal', cash: 300000, demand: 1, value: 1 },
  schwer: { name: 'Pionier', cash: 220000, demand: .8, value: .95 },
};

export const MATERIALS = {
  holz: { name: 'Holz und Stoff', mass: .86, cost: .55, life: .5, time: .85, maxMtow: 2600, smooth: 1.06, text: 'Billig und leicht, hält aber nicht lange. Nur für Kleine.' },
  stahl: { name: 'Stahlrohr', mass: 1.17, cost: .72, life: .85, time: 1, maxMtow: 9000, smooth: 1.1, text: 'Sehr fest und günstig, aber schwer.' },
  alu: { name: 'Aluminium', mass: 1, cost: 1, life: 1, time: 1.05, maxMtow: 620000, smooth: 1, needs: 'ganzmetall', text: 'Guter Allrounder mit glatter Haut.' },
  titan: { name: 'Titan', mass: .84, cost: 4.6, life: 1.45, time: 1.45, maxMtow: 900000, smooth: 1, needs: 'titan', text: 'Fest, leicht und hitzefest. Sehr teuer und aufwendig zu bauen.' },
};
export const MAT_GROUPS = { rumpf: 'Rumpf', fluegel: 'Flügel', leitwerk: 'Leitwerk' };

export const ENGINES = {
  k4: { name: 'Falk K4', kw: 88, mass: 112, price: 3400, sfc: .31, rel: .9, noise: 68, prop: 1.9, text: 'Vierzylinder, sparsam' },
  k6: { name: 'Falk K6', kw: 170, mass: 205, price: 7200, sfc: .305, rel: .92, noise: 74, prop: 2.15, text: 'Sechszylinder, kräftig' },
  r9: { name: 'Orion R9', kw: 445, mass: 430, price: 19500, sfc: .30, rel: .88, noise: 83, prop: 2.8, text: 'Neunzylinder-Sternmotor, schwer' },
  t7: { name: 'Orion T7', type: 'tp', kw: 720, mass: 190, price: 46000, sfc: .36, noise: 79, prop: 2.5, needs: 'turboprop', text: 'Turboprop, leicht und zuverlässig' },
  t20: { name: 'Orion T20', type: 'tp', kw: 1750, mass: 520, price: 98000, sfc: .33, noise: 84, prop: 3.6, needs: 'turboprop', text: 'Turboprop für Regionalflugzeuge' },
  j14: { name: 'Falk J14', type: 'jet', kn: 14, mass: 210, price: 72000, sfc: 100, noise: 103, dia: .72, needs: 'strahl', text: 'Turbojet, klein, laut und durstig' },
  j40: { name: 'Falk J40', type: 'jet', kn: 42, mass: 1050, price: 165000, sfc: 88, noise: 109, dia: 1.02, needs: 'strahl', text: 'Turbojet für Regionaljets' },
  f16: { name: 'Vega F16', type: 'jet', kn: 17, mass: 330, price: 108000, sfc: 62, noise: 92, dia: .95, needs: 'mantel', text: 'Früher Turbofan, viel sparsamer und leiser' },
  j75: { name: 'Falk J75', type: 'jet', kn: 76, mass: 1900, price: 285000, sfc: 84, noise: 113, dia: 1.2, needs: 'verkehr', text: 'Großer Turbojet der ersten Langstreckenjets' },
  f95: { name: 'Vega F95', type: 'jet', kn: 94, mass: 2100, price: 410000, sfc: 56, noise: 100, dia: 1.6, needs: 'mantel', text: 'Turbofan für Kurz- und Mittelstrecke' },
  f220: { name: 'Vega F220', type: 'jet', kn: 216, mass: 4050, price: 980000, sfc: 38, noise: 102, dia: 2.35, needs: 'grossraum', text: 'Riesiger Fan für Großraumflugzeuge' },
  f45: { name: 'Vega F45', type: 'jet', kn: 47, mass: 1180, price: 235000, sfc: 58, noise: 97, dia: 1.32, needs: 'mantel', text: 'Turbofan für Regionaljets' },
};
export const COCKPIT = [
  { name: 'Einfach', mass: 15, cost: 500, text: 'Nur Sichtflug am Tag' },
  { name: 'Instrumente', mass: 38, cost: 1900, text: 'Nötig für Nacht, Regen und Schnee' },
  { name: 'Funknavigation', mass: 62, cost: 5200, needs: 'funknav', text: 'Airlines zahlen dafür mehr' },
  { name: 'Bildschirme', mass: 48, cost: 16000, needs: 'bildschirm', text: 'Leichter und übersichtlicher. Ab den 90ern erwarten Airlines das.' },
];
// Landeklappen: auf = mehr Auftrieb, m = Flügelgewicht, k = Kr je m² Flügel, h = Arbeitsstunden
export const KLAPPEN = {
  einfach: { name: 'Einfache Klappen', auf: 0, m: 1, k: 0, h: 0, text: 'Leicht, billig und robust. Reicht für kleine Flugzeuge.' },
  spalt: { name: 'Spaltklappen', needs: 'klappen', auf: .38, m: 1.03, k: 30, h: 2, text: 'Luft strömt durch den Spalt und hält den Auftrieb. Kürzere Landebahn, etwas mehr Gewicht.' },
  doppel: { name: 'Doppelspaltklappen', needs: 'doppelspalt', auf: .66, m: 1.08, k: 150, h: 8, text: 'Fahren weit nach hinten und in zwei Stufen nach unten. Beste Wirkung, aber schwer und teuer.' },
};
export const COMFORT = ['Spartanisch', 'Standard', 'Komfort'];
// Ladetore: f = Wert für Frachtkunden, from = Jahr, ab dem es das gibt
export const CARGO = [
  { name: 'Klappe', f: 0, mass: 0, cost: 0, text: 'Kleine Klappe für Koffer.' },
  { name: 'Ladetür', f: 1, mass: 14, cost: 650, text: 'Platz für Kisten und Post.' },
  { name: 'Großes Tor', f: 2, mass: 28, cost: 1300, text: 'Seitliches Frachttor, klappt nach oben auf.' },
  { name: 'Heckrampe', f: 2.4, mass: 90, cost: 3200, from: 1955, big: 1, high: 1, text: 'Fahrzeuge rollen direkt hinein. Nur für Hochdecker ab 1,50 m Durchmesser.' },
  { name: 'Unterflurluken', f: 2.3, mass: 36, cost: 2100, from: 1960, big: 1, text: 'Zwei Luken im Bauch wie bei modernen Airlinern: Fracht und Passagiere stören sich nicht.' },
  { name: 'Bugtor', f: 3, mass: 1400, cost: 240000, from: 1967, big: 1, hump: 1, text: 'Die ganze Nase klappt hoch. Braucht das hochgesetzte Cockpit, dafür passt auch sperrige Ladung hinein.' },
];

export const RESEARCH = {
  ganzmetall: { branch: 'Materialien', name: 'Ganzmetallbau', effort: 420, cost: 22000, text: 'Schaltet Aluminium frei.' },
  korrosion: { branch: 'Materialien', name: 'Korrosionsschutz', effort: 380, cost: 18000, needs: 'ganzmetall', text: 'Alle Flugzeuge halten 20 % länger.' },
  lehrenbau: { branch: 'Materialien', name: 'Lehrenbau', effort: 450, cost: 24000, text: 'Montage braucht 15 % weniger Arbeit.' },
  klappen: { branch: 'Aerodynamik', name: 'Spaltklappen', effort: 360, cost: 16000, text: 'Mehr Auftrieb, deutlich kürzere Landebahn. Danach im Entwurf unter Flügel wählbar.' },
  doppelspalt: { branch: 'Aerodynamik', name: 'Doppelspaltklappen', effort: 2800, cost: 260000, needs: ['klappen', 'pfeil'], from: 1960, text: 'Zweiteilige Klappen für schwere Jets auf kurzen Bahnen.' },
  laminar: { branch: 'Aerodynamik', name: 'Glatte Profile', effort: 520, cost: 28000, text: '8 % weniger Luftwiderstand.' },
  winglets: { branch: 'Aerodynamik', name: 'Flügelendscheiben', effort: 480, cost: 26000, needs: 'laminar', text: 'Schaltet Winglets frei: mehr Reichweite.' },
  fahrwerk: { branch: 'Antrieb und Technik', name: 'Einziehfahrwerk', effort: 400, cost: 20000, text: 'Schneller, aber schwerer und teurer.' },
  lader: { branch: 'Antrieb und Technik', name: 'Kompressorlader', effort: 500, cost: 30000, text: 'Zugekaufte Motoren leisten 10 % mehr.' },
  funknav: { branch: 'Antrieb und Technik', name: 'Funknavigation', effort: 440, cost: 25000, text: 'Schaltet das beste Cockpit frei.' },
  druckkabine: { branch: 'Materialien', name: 'Druckkabine', effort: 1500, cost: 60000, needs: 'ganzmetall', from: 1951, text: 'Fliegen über dem Wetter und Platz für größere Rümpfe. Vorsicht bei eckigen Fenstern!' },
  titan: { branch: 'Materialien', name: 'Titanverarbeitung', effort: 4800, cost: 420000, needs: 'druckkabine', from: 1960, text: 'Schaltet Titan frei.' },
  pfeil: { branch: 'Aerodynamik', name: 'Pfeilflügel', effort: 2400, cost: 140000, needs: 'laminar', from: 1954, text: 'Pfeilung bis 35°: Jets fliegen damit deutlich schneller.' },
  turboprop: { branch: 'Antrieb und Technik', name: 'Turboprop', effort: 2600, cost: 160000, needs: 'lader', from: 1953, text: 'Schaltet die Orion T7 und T20 frei.' },
  strahl: { branch: 'Antrieb und Technik', name: 'Strahltriebwerk', effort: 5200, cost: 450000, needs: ['turboprop', 'fahrwerk', 'druckkabine'], from: 1956, text: 'Schaltet Turbojets frei. Das Jetzeitalter beginnt.' },
  verkehr: { branch: 'Aerodynamik', name: 'Verkehrsflugzeuge', effort: 6500, cost: 1100000, needs: ['strahl', 'pfeil'], from: 1957, text: 'Rümpfe bis 48 m Länge und 200 Sitze. Schaltet die Falk J75 frei.' },
  grossraum: { branch: 'Aerodynamik', name: 'Großraumflugzeuge', effort: 14000, cost: 4500000, needs: ['verkehr', 'mantel'], from: 1967, text: 'Zwei Gänge, bis 450 Sitze und Bugtor. Schaltet die Vega F220 frei.' },
  mantel: { branch: 'Antrieb und Technik', name: 'Mantelstrom', effort: 7500, cost: 900000, needs: 'strahl', from: 1963, text: 'Turbofans: rund 35 % weniger Verbrauch und viel leiser.' },
};

export const TESTS = {
  erstflug: { name: 'Erstflug', cond: 'klar', days: 2, text: 'Grundverhalten bei gutem Wetter' },
  stall: { name: 'Strömungsabriss', cond: 'trocken', days: 2, text: 'Flügel und Schwerpunkt im Langsamflug' },
  abbruch: { name: 'Startabbruch', cond: 'trocken', days: 1, text: 'Bremsen, Fahrwerk und Landebahnlänge' },
  nacht: { name: 'Nachtflug', cond: 'nacht', days: 2, cockpit: 1, text: 'Cockpit und Beleuchtung im Dunkeln' },
  regen: { name: 'Regenflug', cond: 'regen', days: 2, cockpit: 1, text: 'Dichtigkeit, Sicht und nasser Bremsweg' },
  schnee: { name: 'Schneeflug', cond: 'schnee', days: 2, cockpit: 1, text: 'Vereisung und glatte Bahn' },
  biege: { name: 'Flügelbiegetest', cond: 'halle', days: 5, extra: 1, text: 'Flügel und Rumpf bis über die Grenze belasten' },
  kaelte: { name: 'Kältetest', cond: 'kalt', days: 4, extra: 1, text: 'Nach einer Frostnacht muss alles sofort laufen' },
  evak: { name: 'Evakuierung', cond: 'halle', days: 2, extra: 1, text: 'Alle müssen in 90 Sekunden draußen sein' },
};
export const WEATHER = { klar: 'Klar', wolkig: 'Wolkig', regen: 'Regen', schnee: 'Schnee' };

export const FLAWS = {
  kuehlung: { name: 'Motor überhitzt im Steigflug', test: 'erstflug', fix: 45 },
  flattern: { name: 'Leitwerk flattert bei hohem Tempo', test: 'erstflug', fix: 65, severe: 1 },
  struktur: { name: 'Tragende Teile verformen sich', test: 'erstflug', fix: 120, severe: 1 },
  trudeln: { name: 'Kippt beim Langsamflug zur Seite', test: 'stall', fix: 60 },
  schwerpunkt: { name: 'Schwerpunkt macht das Flugzeug unruhig', test: 'stall', fix: 80, severe: 1 },
  bremsen: { name: 'Bremsen werden zu heiß', test: 'abbruch', fix: 40 },
  blendung: { name: 'Instrumentenlicht blendet den Piloten', test: 'nacht', fix: 25 },
  undicht: { name: 'Wasser läuft in die Kabine', test: 'regen', fix: 35 },
  risse: { name: 'Risse an den Fensterecken', test: 'biege', fix: 260, severe: 1 },
  holm: { name: 'Flügelholm bricht zu früh', test: 'biege', fix: 190, severe: 1 },
  hydraulik: { name: 'Hydrauliköl wird zäh', test: 'kaelte', fix: 90 },
  gaenge: { name: 'Gedränge am hinteren Ausgang', test: 'evak', fix: 80 },
  flamme: { name: 'Triebwerk geht im Steigflug aus', test: 'erstflug', fix: 150, severe: 1 },
  vereisung: { name: 'Vergaser vereist', test: 'schnee', fix: 50, severe: 1 },
};

export const PILOTS = [
  { name: 'Jonte Brandt', skill: 1, wage: 900, text: 'Jung, mutig, wenig Erfahrung' },
  { name: 'Mara Lindqvist', skill: 2, wage: 1700, text: 'Ehemalige Postfliegerin, sehr aufmerksam' },
  { name: 'Viktor Sandoval', skill: 3, wage: 3200, text: 'Legende mit 9.000 Flugstunden' },
];

export const SEGMENTS = {
  schule: { name: 'Flugschule', perYear: 13, runway: [420, 950], qty: [1, 4] },
  privat: { name: 'Privatkunde', perYear: 21, runway: [380, 1050], qty: [1, 1] },
  airline: { name: 'Kleine Airline', perYear: 5.5, runway: [600, 1700], qty: [1, 3] },
  kurz: { name: 'Kurzstreckenairline', plural: 'Kurzstreckenairlines', perYear: 3.2, runway: [1500, 3000], qty: [2, 7], from: 1959 },
  lang: { name: 'Langstreckenairline', plural: 'Langstreckenairlines', perYear: 2.2, runway: [2100, 4000], qty: [1, 5], from: 1958 },
  gfracht: { name: 'Frachtairline', plural: 'Frachtairlines', perYear: 2.2, runway: [1800, 3900], qty: [1, 4], from: 1962 },
  regional: { name: 'Regionalairline', perYear: 3.6, runway: [1000, 2400], qty: [1, 4], from: 1952 },
  business: { name: 'Firmenkunde', perYear: 7, runway: [1000, 2300], qty: [1, 2], from: 1957 },
  fracht: { name: 'Frachtflieger', perYear: 5, runway: [700, 1700], qty: [1, 2] },
};
export const NAMES = {
  schule: ['Flugschule Kranich', 'Fliegerclub Amsel', 'Flugschule Nordwind', 'Aeroclub Lindental', 'Akademie Himmelblau', 'Fliegerschule Habicht'],
  privat: ['Dr. Elsa Wagner', 'Fabrikant Holm', 'Familie Castell', 'Winzer Moreau', 'Architektin Sand', 'Landarzt Petri', 'Reeder Thomsen', 'Gräfin Almeda', 'Ingenieur Kosta'],
  kurz: ['Mittelland Jet', 'Costa Jet', 'Nordstern Airlines', 'Ostmark International', 'Goldküsten Air', 'Perlen Airways'],
  lang: ['Transglobe', 'Königlich Nordmark Airways', 'Perlenstadt International', 'Weststrand World', 'Aero Valdez Intercontinental'],
  gfracht: ['Worldcargo', 'Brandner Luftfracht', 'Meridian Cargo', 'Hansen Overseas', 'Silva Heavy Lift'],
  regional: ['Aero Regional', 'Nordmark Luftverkehr', 'Costa Linien', 'Ostmark Air', 'Mittelland Express', 'Weststrand Airways'],
  business: ['Stahlwerke Holm', 'Bankhaus Castell', 'Reederei Thomsen', 'Filmstudio Almeda', 'Chemie Petri', 'Präsidialamt Valdez'],
  fracht: ['Güterflug Brandner', 'Eilfracht Nord', 'Luftcargo Silva', 'Postflug Meridian', 'Kontor Hansen'],
  airline: ['Inselflug Merle', 'Transalpin Linien', 'Küsten-Luftdienst', 'Aero Valdez', 'Nordstern Air', 'Talverbindung GmbH', 'Luftpost Ostmark'],
};

export const TEMPO = [
  { name: 'Sorgfältig', speed: .78, q: .97 },
  { name: 'Normal', speed: 1, q: .9 },
  { name: 'Eilig', speed: 1.28, q: .76 },
];

export const PROFILES = {
  schule: { name: 'Schulflugzeug', text: 'Zweisitzer für Flugschulen. Billig, gutmütig, kommt mit Gras aus.', goal: { seats: 2, range: 550, runway: 550, price: 20000 },
    d: { seats: 2, len: 7.2, dia: 1.1, nose: .3, tail: .5, span: 10.4, chord: 1.5, sweep: 0, wingPos: 'hoch', wx: .33, tailType: 'std', engCount: 1, engine: 'k4', fuel: 95, cargo: 20, cockpit: 1, comfort: 0, door: 0 } },
  reise: { name: 'Reiseflugzeug', text: 'Viersitzer für Privatkunden. Tempo, Reichweite und Komfort zählen.', goal: { seats: 4, range: 950, runway: 750, price: 28000 },
    d: { seats: 4, len: 8.4, dia: 1.25, nose: .45, tail: .5, span: 11, chord: 1.55, sweep: 0, wingPos: 'tief', wx: .33, tailType: 'std', engCount: 1, engine: 'k6', fuel: 250, cargo: 40, cockpit: 1, comfort: 1, door: 0 } },
  linie: { name: 'Kleines Linienflugzeug', text: 'Zweimotorig für kleine Airlines. Sitze, Fracht und Kosten entscheiden.', goal: { seats: 12, range: 900, runway: 1000, price: 110000 },
    d: { seats: 12, len: 13.2, dia: 1.75, nose: .5, tail: .5, span: 19, chord: 2.15, sweep: 0, wingPos: 'tief', wx: .36, tailType: 'std', engCount: 2, engine: 'r9', fuel: 1000, cargo: 400, cockpit: 1, comfort: 1, door: 1 } },
};
Object.assign(PROFILES, {
  regio: { name: 'Regional-Turboprop', req: ['turboprop', 'druckkabine'], text: 'Druckkabine, zwei Turboprops, 40 Sitze. Sparsam auf kurzen Strecken.', goal: { seats: 40, range: 1400, runway: 1300, price: 460000 },
    d: { seats: 40, len: 23.5, dia: 2.7, nose: .5, tail: .6, span: 27, chord: 2.6, sweep: 0, wingPos: 'hoch', wx: .4, tailType: 'std', engCount: 2, engine: 't20', fuel: 3600, cargo: 700, cockpit: 1, comfort: 1, door: 1, press: true, retract: true, win: 'oval', pdoor: 'treppe', shield: 'geteilt' } },
  business: { name: 'Business Jet', req: ['strahl'], text: 'Schnell, leise Kabine, hohe Reichweite. Firmen zahlen dafür gut.', goal: { seats: 8, range: 2400, runway: 1600, price: 300000 },
    d: { seats: 8, len: 13.8, dia: 1.7, nose: .85, tail: .6, span: 13.6, chord: 2, sweep: 18, wingPos: 'tief', wx: .46, tailType: 'T', engCount: 2, engPos: 'heck', engine: 'j14', fuel: 4200, cargo: 120, cockpit: 1, comfort: 2, door: 0, press: true, retract: true, win: 'oval', pdoor: 'treppe', shield: 'geteilt' } },
  regiojet: { name: 'Regionaljet', req: ['strahl'], text: 'Jet-Tempo für Regionalairlines. Braucht längere Landebahnen.', goal: { seats: 52, range: 1700, runway: 1800, price: 750000 },
    d: { seats: 52, len: 26.5, dia: 2.8, nose: .6, tail: .6, span: 24.5, chord: 3.2, sweep: 16, wingPos: 'tief', wx: .46, tailType: 'T', engCount: 2, engPos: 'heck', engine: 'j40', fuel: 8600, cargo: 900, cockpit: 1, comfort: 1, door: 1, press: true, retract: true, win: 'oval', pdoor: 'treppe', shield: 'geteilt' } },
});
export const LIMITS_BIG = { seats: [2, 70, 1, ''], len: [6, 32, .1, 'm'], dia: [1, 3.3, .05, 'm'], span: [8, 36, .1, 'm'], chord: [1, 4.4, .05, 'm'], fuel: [50, 15000, 50, 'l'], cargo: [0, 4500, 20, 'kg'] };
export const abreast = dia => dia >= 9 ? 20 : dia >= 6.3 ? 10 : dia >= 5.8 ? 9 : dia >= 5.3 ? 8 : dia >= 4.9 ? 7 : dia >= 3.5 ? 6 : dia >= 3.1 ? 5 : dia >= 2.55 ? 4 : dia >= 1.95 ? 3 : dia >= 1.1 ? 2 : 1;
export const LIMITS = {
  seats: [2, 19, 1, ''], len: [6, 18, .1, 'm'], dia: [1, 2.4, .05, 'm'], nose: [0, 1, .05, ''], tail: [0, 1, .05, ''],
  span: [8, 27, .1, 'm'], chord: [1, 3, .05, 'm'], sweep: [0, 20, 1, '°'], wx: [.2, .55, .005, ''], fuel: [50, 2400, 10, 'l'], cargo: [0, 1600, 10, 'kg'],
};

/* ---------- Umrüstbetrieb ---------- */
// Fremde Flugzeuge, die es gebraucht gibt. d = Entwurf wie im Zeichensaal.
const W = { rumpf: 'stahl', fluegel: 'stahl', leitwerk: 'holz' }, ALU = { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' };
export const TYPES = {
  c9: { name: 'Atlas C-9', mil: 1, frame: 26000, license: 26000, survey: 190, kits: ['zivil', 'fracht'], seats: 14, text: 'Ausgemusterter Militärtransporter. Robust, geräumig und billig zu haben.',
    d: { seats: 6, len: 14.8, dia: 1.95, win: 'rund', pdoor: 'doppel', nose: .25, tail: .7, span: 22, chord: 2.3, sweep: 0, wingPos: 'hoch', wx: .36, tailType: 'std', engCount: 2, engine: 'r9', fuel: 1200, cargo: 900, cockpit: 0, comfort: 0, door: 1, mats: ALU } },
  t3: { name: 'Atlas T-3', mil: 1, frame: 4200, license: 6000, survey: 90, kits: ['zivil'], seats: 2, text: 'Alter Militärtrainer. Flugschulen nehmen ihn gern, wenn er zivil zugelassen ist.',
    d: { seats: 2, len: 7.8, dia: 1.15, nose: .2, tail: .3, span: 11, chord: 1.7, sweep: 0, wingPos: 'tief', wx: .3, tailType: 'std', engCount: 1, engine: 'k6', fuel: 150, cargo: 10, cockpit: 0, comfort: 0, door: 0, mats: W } },
  m7: { name: 'Merkur 7', frame: 11000, license: 24000, survey: 170, kits: ['technik', 'fracht'], text: 'Linienflugzeug aus den Dreißigern. Gute Zelle, schwache Motoren.',
    d: { seats: 12, len: 13.4, win: 'oval', dia: 1.7, nose: .35, tail: .4, span: 18.5, chord: 2.2, sweep: 0, wingPos: 'tief', wx: .36, tailType: 'std', engCount: 2, engine: 'k6', fuel: 650, cargo: 160, cockpit: 0, comfort: 0, door: 1, mats: { rumpf: 'alu', fluegel: 'stahl', leitwerk: 'stahl' } } },
  r2: { name: 'Rondo Reisevogel', frame: 4200, license: 7000, survey: 90, kits: ['technik'], text: 'Beliebter Viersitzer. Mit stärkerem Motor wird er richtig munter.',
    d: { seats: 4, len: 8, dia: 1.2, nose: .3, tail: .4, span: 11.4, chord: 1.6, sweep: 0, wingPos: 'hoch', wx: .3, tailType: 'std', engCount: 1, engine: 'k4', fuel: 170, cargo: 20, cockpit: 0, comfort: 0, door: 0, mats: { rumpf: 'stahl', fluegel: 'holz', leitwerk: 'holz' } } },
};
export const KITS = {
  zivil: { name: 'Militär zu Zivil', short: 'Zivil', tests: ['erstflug', 'nacht', 'regen'], text: 'Kabine, Instrumente und zivile Zulassung.' },
  fracht: { name: 'Umbau zum Frachter', short: 'F', tests: ['erstflug', 'abbruch', 'regen'], text: 'Großes Frachttor, verstärkter Boden, Sitze raus.' },
  technik: { name: 'Technik-Upgrade', short: 'Plus', tests: ['erstflug', 'stall', 'nacht'], text: 'Stärkere Motoren, neues Cockpit, bessere Kabine.' },
};
export const PATHS = {
  hersteller: { name: 'Hersteller', text: 'Du entwickelst eigene Flugzeuge. Mehr Risiko, mehr Gewinn.' },
  umruester: { name: 'Umrüster', text: 'Du baust alte Flugzeuge um. 30 % weniger Startgeld, dafür zwei C-9 samt Unterlagen im Hof.' },
};

/* ---------- Fenster und Türen ---------- */
// life/val/mass/cost wirken auf Haltbarkeit, Kundenwert, Gewicht und Baukosten
export const WINDOWS = {
  rect: { name: 'Eckig', text: 'Einfach und günstig.' },
  rund: { name: 'Rund', life: 1.04, text: 'Bullaugen verteilen die Kräfte besser: hält 4 % länger.' },
  oval: { name: 'Oval', life: 1.02, val: 1.01, cost: 70, text: 'Hält etwas länger und wirkt elegant, kostet aber mehr.' },
  modern: { name: 'Modern', from: 1965, val: 1.03, life: 1.02, cost: 160, text: 'Große, gerundete Kabinenfenster der Jet-Ära.' },
  dimm: { name: 'Dimmbar', from: 2008, val: 1.07, mass: 1, cost: 480, text: 'Übergroße Scheiben, die sich elektrisch abdunkeln.' },
  panorama: { name: 'Panorama', val: 1.04, mass: 4, cost: 130, life: .97, text: 'Viel Aussicht, Kunden zahlen mehr. Schwerer und weniger haltbar.' },
};
export const SHIELDS = { geteilt: { name: 'Geteilt' }, rund: { name: 'Durchgehend' }, maske: { name: 'Schwarze Maske', from: 2005 } };
export const DOORS = {
  std: { name: 'Standard', text: 'Leicht und einfach.' },
  treppe: { name: 'Mit Treppe', mass: 42, cost: 1300, air: 1.035, text: 'Klappt als Treppe herunter. Airlines brauchen keine Treppe am Platz.' },
  plug: { name: 'Druckdicht', from: 1960, mass: 18, cost: 900, air: 1.025, life: 1.02, text: 'Moderne Kabinentür, schwenkt parallel zum Rumpf nach vorn.' },
  doppel: { name: 'Doppeltür', mass: 55, cost: 1700, air: 1.01, load: 5, text: 'Breiter Einstieg, auch für sperrige Fracht.' },
};

/* ---------- Konkurrenz ---------- */
// pow = Stärke je Kundengruppe, 1 entspricht einem guten Flugzeug von dir
export const RIVALS = [
  { id: 'kestrel', name: 'Kestrel Aircraft', short: 'Kestrel', land: 'Westinseln', color: '#8a2b2b', color2: '#e8d9a8', text: 'Platzhirsch bei Flugschulen. Solide und günstig.', pow: { schule: .62, privat: .5, airline: .2, fracht: .15, regional: .3, business: .3 } },
  { id: 'volanta', name: 'Volanta', short: 'Volanta', land: 'Südküste', color: '#2c6e63', color2: '#f2c14e', text: 'Elegante Reiseflugzeuge für Leute mit Geld.', pow: { schule: .25, privat: .62, airline: .3, fracht: .15, regional: .2, business: .62 } },
  { id: 'borealis', name: 'Borealis Werke', short: 'Borealis', land: 'Nordmark', color: '#3d4f7d', color2: '#c7d3de', text: 'Robuste Zweimotorige für Airlines und Fracht.', pow: { schule: .15, privat: .25, airline: .62, fracht: .55, regional: .62, business: .2 } },
];
/* ---------- Werksausbau ---------- */
export const BUILDINGS = {
  montage: { name: 'Zweite Montagelinie', cost: 260000, days: 120, upkeep: 2600, max: 2, text: 'Drei weitere Stationen. Lohnt sich ab etwa 30 Arbeitern.' },
  buero: { name: 'Konstruktionsbüro', cost: 110000, days: 75, upkeep: 1100, text: 'Ingenieure arbeiten 25 % schneller, Platz für 50.' },
  lager: { name: 'Materiallager', cost: 70000, days: 50, upkeep: 600, text: 'Material 7 % günstiger, Knappheit trifft dich nicht.' },
  zentrum: { name: 'Entwicklungszentrum', cost: 1800000, days: 200, upkeep: 15000, text: 'Platz für 120 weitere Ingenieure. Große Projekte bekommen größere Teams.' },
  mega: { name: 'Endmontagewerk', cost: 4200000, days: 260, upkeep: 32000, text: 'Für Flugzeuge über 36 m Länge oder 38 m Spannweite. Riesige Halle mit drei Plätzen.' },
  takt: { name: 'Taktstraße', cost: 1100000, days: 140, upkeep: 9000, after: 'gross', text: 'Zubringerhalle mit Förderbändern: Doppelt so viele Leute können an jedem Platz in Großhalle und Endmontagewerk arbeiten.' },
  gross: { name: 'Großhalle', cost: 420000, days: 150, upkeep: 5200, text: 'Prototypenstand und Montagelinie für Flugzeuge über 18 m Länge oder 27 m Spannweite.' },
  kantine: { name: 'Werkskantine', cost: 60000, days: 45, upkeep: 900, text: 'Zufriedene Leute bauen 10 % schneller.' },
  pruef: { name: 'Prüfhalle', cost: 95000, days: 70, upkeep: 800, text: 'Bodentests finden viele Mängel schon vor dem Erstflug.' },
};
/* ---------- Welt (1 Einheit = 5 km), rw = Landebahn 1950, g = Wachstum bis 2000 ---------- */
export const CITIES = [
  ['Halvik', 430, 110, 1300, 1.2], ['Brückstadt', 500, 270, 1700, 1.3], ['Porto Sero', 480, 490, 1400, 1.4], ['Frosthamn', 400, 40, 900, .6], ['Kap Nebel', 385, 230, 1000, .7],
  ['Ostmark', 625, 250, 1800, 1.3], ['Lindental', 560, 330, 650, .3], ['Grauspitz', 545, 385, 480, .1], ['Merlehafen', 300, 330, 620, .4], ['Insel Amsel', 262, 300, 420, .1], ['Valdez', 590, 480, 1500, 1.4],
  ['Santa Coral', 400, 540, 800, .8], ['Nordwacht', 520, 70, 760, .4], ['Hochried', 600, 350, 540, .1], ['Silbersee', 660, 160, 720, .5], ['Weststrand', 190, 210, 1600, 1.5], ['Neu Hallig', 150, 300, 1000, 1], ['Kestrel Bay', 230, 130, 1250, 1],
  ['Steppenau', 760, 210, 900, .9], ['Karavan', 800, 330, 1100, 1.2], ['Goldküste', 870, 430, 1700, 1.4], ['Perlenstadt', 900, 250, 2000, 1.3], ['Dschungelpass', 790, 470, 460, .1], ['Feuerinsel', 660, 560, 600, .5], ['Eiskap', 720, 70, 560, .2], ['Teufelsgrat', 455, 330, 500, .1],
];

/* ---------- Triebwerkssparte ---------- */
export const ETYPES = {
  kolben: { name: 'Kolbenmotor', text: 'Für kleine Propellerflugzeuge. Günstig und gutmütig.' },
  tp: { name: 'Turboprop', needs: 'turboprop', text: 'Gasturbine treibt einen Propeller an. Sparsam bis etwa 550 km/h.' },
  jet: { name: 'Turbojet', needs: 'strahl', text: 'Die ganze Luft geht durch den Kern. Einfach, aber laut und durstig.' },
  fan: { name: 'Turbofan', needs: 'mantel', text: 'Ein Fan schiebt Luft am Kern vorbei: leiser und viel sparsamer.' },
};
// [min, max, Schritt, Einheit]
export const ELIMITS = {
  zyl: [4, 14, 1, ''], hub: [.6, 3.4, .1, 'l'], lade: [1, 1.8, .05, 'bar'],
  luft: [4, 120, 1, 'kg/s'], druck: [4, 40, .5, ': 1'], temp: [900, 1700, 10, 'K'], neben: [.3, 9, .1, ': 1'],
};
export const EMATS = {
  stahl: { name: 'Stahl', mass: 1, cost: 1, heat: 1080, text: 'Bewährt und günstig, verträgt bis 1.080 K.' },
  titan: { name: 'Titan', mass: .86, cost: 1.22, needs: 'titan', text: 'Leichter Verdichter, teurer.' },
  legierung: { name: 'Hochtemperatur-Legierung', mass: 1, cost: 1.28, heat: 1310, needs: 'legierung', text: 'Die Turbine verträgt über 1.300 K, jedes Jahr etwas mehr.' },
};
export const CHAMBERS = {
  rohr: { name: 'Einzelkammern', mass: 1.06, eff: 1, text: 'Mehrere Rohre rund um die Welle. Robust und leicht zu reparieren.' },
  ring: { name: 'Ringbrennkammer', mass: .95, eff: 1.035, from: 1960, risk: .05, text: 'Ein durchgehender Ring: leichter und sparsamer, aber schwerer zu beherrschen.' },
};
export const BENCH = {
  lauf: { name: 'Probelauf', days: 6, stress: .55, text: 'Anlassen, Leerlauf, erste Messwerte' },
  last: { name: 'Volllast', days: 10, stress: 1, text: 'Zehn Minuten am Anschlag' },
  dauer: { name: 'Dauerlauf', days: 25, stress: 1.25, text: '150 Stunden ohne Pause' },
};
Object.assign(BUILDINGS, { motoren: { name: 'Triebwerkswerk', cost: 340000, days: 110, upkeep: 3600, text: 'Eigene Triebwerke entwickeln, auf dem Prüfstand testen und verkaufen.' } });
RESEARCH.legierung = { branch: 'Materialien', name: 'Hochtemperatur-Legierung', effort: 3200, cost: 260000, needs: 'turboprop', from: 1958, text: 'Heißere Turbinen für deine eigenen Triebwerke: mehr Leistung, weniger Verbrauch.' };

/* ---------- Airliner ---------- */
Object.assign(PROFILES, {
  kurzjet: { name: 'Kurzstreckenjet', req: ['verkehr', 'mantel'], text: 'Sechs Sitze je Reihe, zwei Turbofans unter dem Flügel. Das Arbeitspferd der Airlines.', goal: { seats: 120, range: 2800, runway: 2200, price: 2200000 },
    d: { len: 32.5, dia: 3.75, nose: .55, tail: .55, span: 29.5, chord: 3.7, sweep: 25, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 2, engPos: 'fluegel', engine: 'f95', fuel: 15500, cargo: 2500, cockpit: 1, comfort: 1, door: 4, press: true, retract: true, win: 'modern', pdoor: 'plug', shield: 'geteilt', doorPos: 'vorn', cab: { f: 0, b: 2, y: 18, py: .81, wc: 3, gal: 2 }, seats: 0 } },
  langjet: { name: 'Langstreckenjet', req: ['verkehr'], text: 'Vier Triebwerke, ein Gang, über die Ozeane. Der Star der frühen Sechziger.', goal: { seats: 150, range: 6500, runway: 3000, price: 3900000 },
    d: { len: 46.5, dia: 3.75, nose: .6, tail: .5, span: 43, chord: 6, sweep: 33, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 4, engPos: 'fluegel', engine: 'j75', fuel: 86000, cargo: 5000, cockpit: 1, comfort: 1, door: 4, press: true, retract: true, win: 'oval', pdoor: 'plug', shield: 'geteilt', doorPos: 'vorn', cab: { f: 2, b: 3, y: 21, py: .84, wc: 4, gal: 3 }, seats: 0 } },
  grossraum: { name: 'Großraumjet', req: ['grossraum'], text: 'Zwei Gänge, hochgesetztes Cockpit, riesiger Laderaum. Passagiere und Fracht in einem.', goal: { seats: 360, range: 8500, runway: 3300, price: 13500000 },
    d: { len: 70, dia: 6.5, nose: .5, tail: .5, span: 60, chord: 8.9, sweep: 35, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 4, engPos: 'fluegel', engine: 'f220', fuel: 182000, cargo: 20000, cockpit: 1, comfort: 1, door: 4, press: true, retract: true, win: 'modern', pdoor: 'plug', shield: 'geteilt', doorPos: 'vorn', buckel: true, cab: { f: 3, b: 6, y: 29, py: .84, wc: 12, gal: 6 }, seats: 0 } },
});
export const LIMITS_AIR = { seats: [2, 220, 1, ''], len: [6, 48, .1, 'm'], dia: [1, 4.1, .05, 'm'], span: [8, 47, .1, 'm'], chord: [1, 7.5, .05, 'm'], fuel: [50, 95000, 250, 'l'], cargo: [0, 45000, 100, 'kg'] };
export const LIMITS_WIDE = { seats: [2, 480, 1, ''], len: [6, 76, .1, 'm'], dia: [1, 6.7, .05, 'm'], span: [8, 66, .1, 'm'], chord: [1, 11, .05, 'm'], fuel: [50, 210000, 500, 'l'], cargo: [0, 125000, 250, 'kg'] };
// Klassen: Anteil der Sitze je Reihe, Reihenabstand, Gewicht, was Airlines dafür rechnen
export const CLASSES = { f: { name: 'Erste Klasse', k: .46, pitch: 1.5, mass: 62, pay: 4.4, cost: 2600, color: '#b8442e' }, b: { name: 'Business', k: .67, pitch: 1.02, mass: 30, pay: 2.3, cost: 900, color: '#e2b23a' }, y: { name: 'Economy', k: 1, pitch: .81, mass: 13, pay: 1, cost: 240, color: '#3b6a8c' } };
export const perRow = (cls, dia) => Math.max(2, Math.round(abreast(dia) * CLASSES[cls].k));
export const upperRow = d => Math.max(4, abreast(d.dia) - 2);
export const upperSeats = d => d.doppel && d.cab ? (d.cab.o || 0) * upperRow(d) : 0;
export const cabinSeats = d => d.cab ? ['f', 'b', 'y'].reduce((a, c) => a + d.cab[c] * perRow(c, d.dia), 0) + upperSeats(d) : d.seats;
// Reihenfolge in der Kabine von vorn nach hinten: Liste aus {k, x, l, n}
export function cabinLayout(d) {
  const out = []; let x = .3; const add = (k, l, n = 0) => { out.push({ k, x, l, n }); x += l; };
  if (!d.cab) { const ab = abreast(d.dia), rows = Math.ceil(d.seats / ab), p = .78 + d.comfort * .1; for (let i = 0; i < rows; i++) add('y', p, Math.min(ab, d.seats - i * ab)); return { items: out, len: x + .2 }; }
  const c = d.cab, wide = abreast(d.dia) >= 7, gw = wide ? .5 : .72, ww = wide ? .38 : .52, rows = c.f + c.b + c.y; let g = c.gal, w = c.wc; const gF = Math.ceil(g / 2), wF = Math.ceil(w / 3); add('door', .75); add('gal', gF * gw); add('wc', wF * ww); g -= gF; w -= wF;
  for (const k of ['f', 'b', 'y']) for (let i = 0; i < c[k]; i++) { add(k, k === 'y' ? c.py : CLASSES[k].pitch, perRow(k, d.dia)); if (rows > 24 && k === 'y' && i === Math.floor(c.y / 2)) { add('door', .9); const wm = Math.ceil(w / 2), gm = Math.floor(g / 2); add('wc', wm * ww); add('gal', gm * gw); w -= wm; g -= gm; } }
  add('wc', w * ww); add('gal', g * gw); add('door', .75); return { items: out.filter(i => i.l > 0), len: x + .2 };
}
RIVALS.push({ id: 'aerion', name: 'Aerion Transcontinental', short: 'Aerion', land: 'Perlenstadt', color: '#5b3a78', color2: '#e6a84a', text: 'Baut Verkehrsflugzeuge für die ganze Welt. Groß, reich und selbstbewusst.', pow: { schule: .05, privat: .05, airline: .1, fracht: .1, regional: .35, business: .2, kurz: .66, lang: .68, gfracht: .6 } });
for (const r of RIVALS) { const add = { kestrel: [.3, .1, .1], volanta: [.25, .2, .1], borealis: [.35, .25, .3] }[r.id]; if (add) Object.assign(r.pow, { kurz: add[0], lang: add[1], gfracht: add[2] }); }
for (const [k, t] of Object.entries({ schule: 'Flugschulen', privat: 'Privatkunden', airline: 'kleine Airlines', fracht: 'Frachtflieger', regional: 'Regionalairlines', business: 'Firmenkunden' })) SEGMENTS[k].plural = t;
ELIMITS.luft[1] = 200;

/* ---------- Staatsaufträge ---------- */
RESEARCH.hochleistung = { branch: 'Aerodynamik', name: 'Hochleistungsflug', effort: 2400, cost: 230000, needs: ['pfeil', 'strahl'], from: 1956, text: 'Triebwerk im Rumpf und Pfeilung bis 50°. Für Düsentrainer und Jäger der Luftwaffen.' };
RESEARCH.nachbrenner = { branch: 'Antrieb und Technik', name: 'Nachbrenner', effort: 3200, cost: 420000, needs: 'hochleistung', from: 1960, text: 'Treibstoff in den Abgasstrahl: Jäger starten kürzer und fliegen schneller als der Schall.' };
LIMITS.seats[0] = 1;
Object.assign(LIMITS_BIG, { cargo: [0, 16000, 50, 'kg'] });
Object.assign(PROFILES, {
  mtrainer: { mil: 1, name: 'Militärtrainer', text: 'Robuster Zweisitzer mit Sternmotor. Luftwaffen suchen ihn in großen Stückzahlen.', goal: { seats: 2, range: 800, runway: 700, price: 62000 },
    d: { mil: 'trainer', paint: 'orange', seats: 2, len: 8.9, dia: 1.3, nose: .3, tail: .45, span: 12, chord: 1.9, sweep: 0, wingPos: 'tief', wx: .33, tailType: 'std', engCount: 1, engine: 'r9', fuel: 420, cargo: 10, cockpit: 1, comfort: 0, door: 0 } },
  mtransport: { mil: 1, name: 'Militärtransporter', req: ['ganzmetall', 'druckkabine', 'turboprop'], text: 'Hochdecker mit Heckrampe und vier Turboprops. Landet, wo andere nicht hinkommen.', goal: { seats: 0, range: 2200, runway: 1100, price: 1150000 },
    d: { mil: 'transport', paint: 'grau', seats: 0, len: 27.5, dia: 3.3, nose: .25, tail: .8, span: 36, chord: 3.9, sweep: 0, wingPos: 'hoch', wx: .38, tailType: 'std', engCount: 4, engine: 't20', fuel: 9000, cargo: 9000, cockpit: 1, comfort: 0, door: 3, retract: true, win: 'rund', pdoor: 'std', doorPos: 'vorn' } },
  jettrainer: { mil: 1, name: 'Düsentrainer', req: ['hochleistung'], text: 'Zwei Sitze hintereinander, ein kleines Triebwerk im Rumpf. Hier lernen Piloten den Strahlflug.', goal: { seats: 2, range: 1000, runway: 1300, price: 260000 },
    d: { mil: 'trainer', paint: 'orange', seats: 2, len: 10.2, dia: 1.35, nose: .6, tail: .4, span: 10.4, chord: 2, sweep: 10, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 1, engPos: 'rumpf', intake: 'seite', engine: 'j14', fuel: 1100, cargo: 0, cockpit: 1, comfort: 0, door: 0, press: true, retract: true, win: 'oval' } },
  jaeger: { mil: 1, name: 'Jäger', req: ['hochleistung'], text: 'Ein Sitz, ein starkes Triebwerk, Pfeilflügel. Schützt den Luftraum und zählt vor allem durch Tempo und Steigen.', goal: { seats: 1, range: 1100, runway: 1500, price: 520000 },
    d: { mil: 'jaeger', paint: 'silber', seats: 1, len: 11.6, dia: 1.45, nose: .5, tail: .4, span: 10.2, chord: 2.6, sweep: 38, wingPos: 'mitte', wx: .42, tailType: 'std', engCount: 1, engPos: 'rumpf', intake: 'nase', engine: 'j40', fuel: 2300, cargo: 0, cockpit: 1, comfort: 0, door: 0, press: true, retract: true, win: 'oval' } },
});
export const PAINTS = { silber: { name: 'Silber', base: '#c4cacd' }, grau: { name: 'Grau', base: '#8b969b' }, oliv: { name: 'Oliv', base: '#5f6646' }, tarn: { name: 'Tarnmuster', base: '#77764f' }, orange: { name: 'Trainer-Orange', base: '#e0662a' } };
KITS.militaer = { name: 'Zivil zu Militär', short: 'M', tests: ['erstflug', 'abbruch', 'nacht'], text: 'Bänke statt Sessel, großes Tor, verstärkter Boden. Nur für Staatsaufträge.' };
KITS.see = { name: 'Seeüberwachung', short: 'See', tests: ['erstflug', 'nacht', 'regen'], text: 'Zusatztanks, Radar und Beobachterplätze. Sucht nach Schiffen in Not.' };
TYPES.m7.kits.push('militaer', 'see'); TYPES.c9.kits.push('see');
// Ausschreibungen: prof = Vergleichsflugzeug, aus dem die Anforderungen entstehen
export const TENDERS = {
  trainer: { name: 'Schulflugzeug der Luftwaffe', prof: 'mtrainer', from: 1951, qty: [10, 26], days: 700, need: { runway: 1.08, range: .85, vmax: .9 }, text: 'Die Luftwaffe bildet viele neue Piloten aus und sucht einen robusten Trainer.' },
  see: { name: 'Seeüberwachung', kit: 'see', from: 1952, qty: [3, 8], days: 560, text: 'Die Küstenwache stellt eigene Flugzeuge und sucht jemanden, der sie für lange Suchflüge umbaut.' },
  militaer: { name: 'Umbau zu Truppentransportern', kit: 'militaer', from: 1951, qty: [4, 9], days: 560, text: 'Die Armee hat zivile Flugzeuge übernommen und lässt sie zu Transportern umbauen.' },
  regierung: { name: 'Regierungsflugzeug', from: 1951, qty: [1, 3], days: 420, text: 'Ministerin und Delegation brauchen ein Reiseflugzeug. Ein ziviles Muster mit guter Ausstattung genügt.' },
  transport: { name: 'Militärtransporter', prof: 'mtransport', from: 1955, qty: [5, 14], days: 1000, need: { runway: 1.1, range: .82, cargo: .85 }, text: 'Hilfsgüter und Fahrzeuge sollen auf kurze, schlechte Pisten. Eine Heckrampe ist Pflicht.' },
  jettrainer: { name: 'Düsentrainer', prof: 'jettrainer', from: 1957, qty: [10, 24], days: 900, need: { runway: 1.1, range: .82, vmax: .9 }, text: 'Der Nachwuchs soll auf Strahlflugzeuge umsteigen.' },
  jaeger: { name: 'Jäger für die Luftpolizei', prof: 'jaeger', from: 1958, qty: [10, 30], days: 1050, need: { runway: 1.1, range: .8, vmax: .94, climb: .85 }, text: 'Die Luftwaffe will den eigenen Luftraum sichern. Tempo und Steigleistung zählen.' },
};
export const NEEDS = { runway: ['Landebahn höchstens', 'm', -1], range: ['Reichweite mindestens', 'km', 1], cargo: ['Nutzlast mindestens', 'kg', 1], vmax: ['Höchsttempo mindestens', 'km/h', 1], climb: ['Steigen mindestens', 'm/s', 1], cruise: ['Reisetempo mindestens', 'km/h', 1], seats: ['Sitze mindestens', '', 1] };
export const STATES = ['Republik Nordmark', 'Königreich Valdez', 'Ostmark', 'Föderation Karavan', 'Republik Weststrand', 'Inselstaat Goldküste'];

/* ---------- Großprojekte ---------- */
MATERIALS.cfk = { name: 'Kohlefaser', mass: .77, cost: 3.1, life: 1.55, time: 1.2, maxMtow: 900000, smooth: .94, needs: 'verbund', text: 'Leicht, rostfrei und spiegelglatt. Macht jedes Flugzeug sparsamer, verträgt aber keine Überschallhitze.' };
RESEARCH.bildschirm = { branch: 'Antrieb und Technik', name: 'Bildschirmcockpit', effort: 9000, cost: 1400000, needs: 'funknav', from: 1982, text: 'Bildschirme statt Rundinstrumente. Neue Cockpitstufe im Entwurf.' };
RESEARCH.verbund = { branch: 'Materialien', name: 'Verbundwerkstoffe', effort: 16000, cost: 6000000, needs: 'titan', from: 1978, text: 'Schaltet Kohlefaser frei: 23 % leichter als Aluminium.' };
RESEARCH.ueberschall = { branch: 'Aerodynamik', name: 'Überschallverkehr', effort: 15000, cost: 5500000, needs: ['verkehr', 'titan'], from: 1965, text: 'Deltaflügel und doppelte Schallgeschwindigkeit. Schaltet die Falk J170 frei.' };
RESEARCH.doppeldeck = { branch: 'Aerodynamik', name: 'Doppeldecker', effort: 22000, cost: 9000000, needs: 'grossraum', from: 1985, text: 'Zwei durchgehende Decks für bis zu 850 Sitze. Schaltet die Vega F320 frei.' };
ENGINES.j170 = { name: 'Falk J170', type: 'jet', kn: 155, mass: 2900, price: 890000, sfc: 92, noise: 119, dia: 1.25, needs: 'ueberschall', text: 'Turbojet mit Nachbrenner für Überschallflugzeuge' };
ENGINES.f320 = { name: 'Vega F320', type: 'jet', kn: 318, mass: 6300, price: 2100000, sfc: 31, noise: 97, dia: 2.95, needs: 'doppeldeck', text: 'Der stärkste und sparsamste Fan' };
export const LIMITS_SST = { chord: [1, 17, .05, 'm'], len: [6, 76, .1, 'm'], fuel: [50, 210000, 500, 'l'] };
export const LIMITS_DD = { seats: [1, 860, 1, ''], len: [6, 80, .1, 'm'], dia: [1, 7.2, .05, 'm'], span: [8, 80, .1, 'm'], chord: [1, 17, .05, 'm'], fuel: [50, 330000, 500, 'l'], cargo: [0, 160000, 500, 'kg'] };
SEGMENTS.ueber = { name: 'Überschall-Airline', plural: 'Überschall-Airlines', perYear: 1.1, runway: [2800, 4300], qty: [1, 4], from: 1968 };
NAMES.ueber = ['Transglobe Concourse', 'Königlich Nordmark Airways', 'Perlenstadt Mach 2', 'Weststrand World'];
for (const r of RIVALS) r.pow.ueber = { aerion: .5, kestrel: .2, volanta: .15, borealis: .35 }[r.id] ?? .1;
Object.assign(PROFILES, {
  ueber: { name: 'Überschalljet', req: ['ueberschall'], text: 'Deltaflügel, spitze Nase, über 2.000 km/h. Wenige Kunden, aber die zahlen fast jeden Preis. Ein Prestigeprojekt.', goal: { seats: 100, range: 6000, runway: 3500, price: 17000000 },
    d: { len: 61, dia: 2.9, nose: 1, tail: .5, span: 25.6, chord: 14.8, sweep: 0, delta: true, wingPos: 'tief', wx: .4, tailType: 'std', engCount: 4, engPos: 'fluegel', engine: 'j170', fuel: 118000, cargo: 800, cockpit: 2, comfort: 2, door: 0, press: true, retract: true, win: 'rund', pdoor: 'plug', shield: 'geteilt', doorPos: 'vorn', cab: { f: 0, b: 0, y: 25, py: .94, wc: 3, gal: 3 }, seats: 0 } },
  doppel: { name: 'Doppeldecker', req: ['doppeldeck'], text: 'Zwei volle Decks. Der größte Verkehrsjet der Welt, für die vollsten Strecken. Braucht lange Pisten.', goal: { seats: 560, range: 11000, runway: 3500, price: 26000000 },
    d: { len: 72.5, dia: 7, nose: .4, tail: .5, span: 78, chord: 11.6, sweep: 33, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 4, engPos: 'fluegel', engine: 'f320', fuel: 265000, cargo: 14000, cockpit: 2, comfort: 1, door: 4, press: true, retract: true, win: 'modern', pdoor: 'plug', shield: 'maske', doorPos: 'vorn', doppel: true, cab: { f: 2, b: 8, y: 30, o: 24, py: .84, wc: 15, gal: 8 }, seats: 0 } },
});
BUILDINGS.zweig = { name: 'Zweigwerk im Ausland', cost: 6500000, days: 300, upkeep: 42000, after: 'mega', text: 'Je drei weitere Plätze für Großhalle und Endmontage. Steht in einer anderen Stadt, deshalb siehst du es hier nicht.' };
// Flugschau alle zwei Jahre
export const SHOW_YEARS = 2;
TESTS.schau = { name: 'Luftfahrtschau', cond: 'klar', days: 1, hidden: 1, text: '' };

/* ---------- Hubschrauber ---------- */
RESEARCH.rotor = { branch: 'Antrieb und Technik', name: 'Drehflügler', effort: 700, cost: 42000, from: 1951, text: 'Schaltet Hubschrauber frei: eigener Baukasten mit Rotor, Blättern und Heckausleger.' };
RESEARCH.grossrotor = { branch: 'Antrieb und Technik', name: 'Großrotoren', effort: 3600, cost: 300000, needs: ['rotor', 'turboprop'], from: 1958, text: 'Rotoren bis 26 m, Tandemrotor, Koaxialrotor und Rümpfe bis 17 m.' };
export const ROTORS = {
  heck: { name: 'Heckrotor', text: 'Ein Hauptrotor, hinten gleicht ein kleiner Rotor das Drehmoment aus. Einfach und günstig.' },
  tandem: { name: 'Tandem', needs: 'grossrotor', text: 'Zwei große Rotoren hintereinander. Hebt viel und hat einen langen Laderaum.' },
  koax: { name: 'Koaxial', needs: 'grossrotor', text: 'Zwei Rotoren übereinander, kein Heckrotor. Kurz, wendig und stark im Schweben.' },
};
const HM = { rumpf: 'alu', fluegel: 'alu', leitwerk: 'alu' };
Object.assign(PROFILES, {
  hleicht: { heli: 1, name: 'Leichter Hubschrauber', req: ['rotor'], text: 'Vier Plätze, Kolbenmotor, landet auf jeder Wiese. Für Rettungsdienste und Polizei.', goal: { seats: 4, range: 350, hover: 1500, price: 95000 },
    d: { heli: 'heck', seats: 4, len: 9.4, dia: 1.5, nose: .5, tail: .5, span: 11.2, chord: .3, blades: 2, sweep: 0, wingPos: 'hoch', wx: .32, tailType: 'std', engCount: 1, engine: 'r9', fuel: 260, cargo: 40, cockpit: 1, comfort: 0, door: 0, skids: true, mats: HM } },
  hmittel: { heli: 1, name: 'Turbinenhubschrauber', req: ['rotor', 'turboprop'], text: 'Zwei Turbinen und Platz für zwölf. Fliegt zu Bohrinseln, auf Berge und bei Nacht.', goal: { seats: 12, range: 600, hover: 2500, price: 560000 },
    d: { heli: 'heck', seats: 12, len: 13.4, dia: 2.2, nose: .6, tail: .5, span: 14.8, chord: .45, blades: 4, sweep: 0, wingPos: 'hoch', wx: .32, tailType: 'std', engCount: 2, engine: 't7', fuel: 1150, cargo: 200, cockpit: 1, comfort: 1, door: 0, skids: false, mats: HM } },
  hlast: { heli: 1, name: 'Lastenhubschrauber', req: ['grossrotor'], text: 'Tandemrotor und großer Laderaum. Trägt Masten, Maschinen und ganze Häuserteile.', goal: { seats: 0, range: 400, hover: 1500, price: 1400000 },
    d: { heli: 'tandem', seats: 0, len: 15.6, dia: 2.5, nose: .4, tail: .5, span: 18.2, chord: .6, blades: 3, sweep: 0, wingPos: 'hoch', wx: .4, tailType: 'std', engCount: 2, engine: 't20', fuel: 2200, cargo: 5500, cockpit: 1, comfort: 0, door: 3, skids: false, mats: HM } },
});
Object.assign(SEGMENTS, {
  rettung: { name: 'Rettungsdienst', plural: 'Rettungsdienste', perYear: 7, runway: [60, 400], qty: [1, 3], from: 1952, heli: 1 },
  offshore: { name: 'Inselversorger', plural: 'Inselversorger', perYear: 4, runway: [60, 400], qty: [1, 4], from: 1958, heli: 1 },
  kran: { name: 'Bauunternehmen', plural: 'Bauunternehmen', perYear: 2.6, runway: [60, 400], qty: [1, 2], from: 1960, heli: 1 },
});
Object.assign(NAMES, { rettung: ['Bergrettung Nordmark', 'Luftrettung Valdez', 'Polizei Karavan', 'Rotes Kreuz Ostmark', 'Küstenwache Halvik'], offshore: ['Inselflug Goldküste', 'Nordplattform', 'Weststrand Offshore', 'Meridian Inseldienst'], kran: ['Brandner Hochbau', 'Seilbahn Ostmark', 'Karavan Energie', 'Hansen Montage'] });
for (const r of RIVALS) Object.assign(r.pow, { rettung: { kestrel: .45, volanta: .5, borealis: .3 }[r.id] ?? .15, offshore: { kestrel: .4, volanta: .48, borealis: .35 }[r.id] ?? .2, kran: { borealis: .52 }[r.id] ?? .3 });
TESTS.auto = { name: 'Autorotation', cond: 'trocken', days: 2, extra: 1, heli: 1, text: 'Triebwerk aus: Der Rotor muss allein sicher zu Boden bringen' };
Object.assign(FLAWS, { schwingung: { name: 'Zelle schüttelt im Takt des Rotors', test: 'erstflug', fix: 70 }, getriebe: { name: 'Getriebe wird zu heiß', test: 'auto', fix: 110, severe: 1 }, heckrotor: { name: 'Heckrotor verliert bei Seitenwind die Wirkung', test: 'auto', fix: 90 } });
NEEDS.hover = ['Schwebeflug mindestens bis', 'm', 1];
TENDERS.seenot = { name: 'Rettungshubschrauber der Küstenwache', prof: 'hmittel', heli: 1, from: 1957, qty: [4, 12], days: 800, need: { range: .85, hover: .8, seats: .8 }, text: 'Die Küstenwache will Schiffbrüchige direkt aus dem Wasser holen.' };
LIMITS.blades = [2, 7, 1, ''];

/* ---------- Zukunft ---------- */
RESEARCH.akku = { branch: 'Antrieb und Technik', name: 'Elektroantrieb', effort: 9000, cost: 2600000, needs: 'funknav', from: 2012, text: 'Elektromotoren und Flugakkus mit 260 Wh je Kilo. Leise und billig im Betrieb, aber schwer.' };
RESEARCH.akku2 = { branch: 'Antrieb und Technik', name: 'Feststoffakku', effort: 15000, cost: 6500000, needs: 'akku', from: 2027, text: 'Akkus mit 440 Wh je Kilo: Alle Elektroflugzeuge fliegen rund 70 % weiter.' };
RESEARCH.lufttaxi = { branch: 'Aerodynamik', name: 'Lufttaxis', effort: 9000, cost: 3200000, needs: ['akku', 'rotor'], from: 2019, text: 'Acht kleine Rotoren und ein Flügel. Startet senkrecht mitten in der Stadt.' };
RESEARCH.wasserstoff = { branch: 'Antrieb und Technik', name: 'Wasserstoff', effort: 24000, cost: 12000000, needs: ['mantel', 'akku'], from: 2022, text: 'Turbinen mit flüssigem Wasserstoff. Der Treibstoff ist leicht, braucht aber riesige Tanks im Rumpf.' };
RESEARCH.nurfluegel = { branch: 'Aerodynamik', name: 'Nurflügler', effort: 30000, cost: 16000000, needs: ['verbund', 'grossraum'], from: 2026, text: 'Rumpf und Flügel verschmelzen: gut ein Fünftel weniger Verbrauch.' };
Object.assign(ENGINES, {
  e110: { name: 'Volta E110', type: 'el', kw: 115, mass: 42, price: 6200, sfc: 0, noise: 58, prop: 1.9, needs: 'akku', text: 'Elektromotor für kleine Flugzeuge, flüsterleise' },
  e700: { name: 'Volta E700', type: 'el', kw: 720, mass: 165, price: 42000, sfc: 0, noise: 66, prop: 2.7, needs: 'akku', text: 'Elektromotor für Zubringer und Lufttaxis' },
  e1900: { name: 'Volta E1900', type: 'el', kw: 1900, mass: 410, price: 84000, sfc: 0, noise: 72, prop: 3.7, needs: 'akku', text: 'Elektromotor für Regionalflugzeuge' },
});
const CFK = { rumpf: 'cfk', fluegel: 'cfk', leitwerk: 'cfk' };
Object.assign(ROTORS, { multi: { name: 'Lufttaxi', needs: 'lufttaxi', text: 'Acht Rotoren zum Schweben, im Reiseflug trägt der Flügel. Braucht Elektromotoren.' } });
Object.assign(PROFILES, {
  eschule: { zk: 1, name: 'Elektro-Schulflugzeug', req: ['akku', 'ganzmetall'], text: 'Leise Platzrunden ohne Sprit. Reicht für eine Flugstunde, und mehr braucht eine Flugschule selten.', goal: { seats: 2, range: 220, runway: 600, price: 32000 },
    d: { seats: 2, len: 7.6, dia: 1.1, nose: .6, tail: .5, span: 11.6, chord: 1.35, sweep: 0, wingPos: 'tief', wx: .33, tailType: 'std', engCount: 1, engine: 'e110', fuel: 210, cargo: 10, cockpit: 2, comfort: 0, door: 0, win: 'panorama' } },
  eregio: { zk: 1, name: 'Elektro-Zubringer', req: ['akku', 'druckkabine'], text: 'Zwei Elektromotoren, 36 Sitze, kurze Strecken. Fast lautlos und sehr billig im Betrieb.', goal: { seats: 36, range: 350, runway: 1400, price: 620000 },
    d: { seats: 36, len: 22.5, dia: 2.6, nose: .6, tail: .6, span: 27, chord: 2.7, sweep: 0, wingPos: 'hoch', wx: .4, tailType: 'std', engCount: 2, engine: 'e1900', fuel: 4200, cargo: 200, cockpit: 2, comfort: 1, door: 1, press: true, retract: true, winglets: true, win: 'dimm', pdoor: 'treppe', shield: 'rund' } },
  taxi: { zk: 1, heli: 1, name: 'Lufttaxi', req: ['lufttaxi', 'verbund'], text: 'Vier Plätze, acht Rotoren, vom Hochhausdach zum Flughafen. Hier zählt vor allem, wie leise es ist.', goal: { seats: 4, range: 90, hover: 1000, price: 420000 },
    d: { heli: 'multi', seats: 4, len: 7.4, dia: 1.6, nose: .7, tail: .5, span: 11, chord: .3, blades: 5, sweep: 0, wingPos: 'hoch', wx: .4, tailType: 'std', engCount: 1, engine: 'e700', fuel: 520, cargo: 20, cockpit: 2, comfort: 1, door: 0, skids: false, mats: CFK } },
  h2jet: { zk: 1, name: 'Wasserstoffjet', req: ['wasserstoff', 'verkehr', 'verbund'], text: 'Kurzstreckenjet mit Tank hinter der Kabine. Aus den Triebwerken kommt nur Wasserdampf.', goal: { seats: 120, range: 2200, runway: 2300, price: 3100000 },
    d: { len: 42, dia: 3.9, nose: .6, tail: .5, span: 35.5, chord: 3.8, sweep: 25, wingPos: 'tief', wx: .42, tailType: 'std', engCount: 2, engPos: 'fluegel', engine: 'f95', h2: true, fuel: 46000, cargo: 1500, cockpit: 2, comfort: 1, door: 4, press: true, retract: true, winglets: true, win: 'dimm', pdoor: 'plug', shield: 'maske', doorPos: 'vorn', cab: { f: 0, b: 2, y: 18, py: .81, wc: 3, gal: 2 }, seats: 0, mats: CFK } },
  nurfluegel: { zk: 1, name: 'Nurflügler', req: ['nurfluegel'], text: 'Keine Röhre mehr: Die Passagiere sitzen im Flügel. Extrem sparsam, aber mitten drin gibt es keine Fenster.', goal: { seats: 380, range: 12000, runway: 3000, price: 22000000 },
    d: { nur: true, len: 42, dia: 12, nose: .5, tail: .5, span: 65, chord: 8.2, sweep: 32, wingPos: 'mitte', wx: .42, tailType: 'std', engCount: 3, engPos: 'heck', engine: 'f320', fuel: 108000, cargo: 12000, cockpit: 2, comfort: 1, door: 4, press: true, retract: true, win: 'dimm', pdoor: 'plug', shield: 'maske', doorPos: 'vorn', cab: { f: 1, b: 3, y: 15, py: .84, wc: 10, gal: 6 }, seats: 0, mats: CFK } },
});
SEGMENTS.taxi = { name: 'Stadtflug-Betreiber', plural: 'Stadtflug-Betreiber', perYear: 8, runway: [60, 400], qty: [2, 9], from: 2022, heli: 1 };
NAMES.taxi = ['Dachlinie Brückstadt', 'Skyhop Valdez', 'Metroflug Ostmark', 'Libellenflug', 'Perlen Shuttle'];
for (const r of RIVALS) r.pow.taxi = { volanta: .5, aerion: .35 }[r.id] ?? .2;

/* ---------- Wasserflugzeuge ---------- */
export const WASSER = {
  schwimmer: { name: 'Schwimmer', needs: 'schwimmer', text: 'Zwei Schwimmer statt Rädern. Passt an kleine Flugzeuge bis 9 t, bremst aber im Flug.' },
  boot: { name: 'Flugboot', needs: 'flugboot', text: 'Der Rumpf selbst ist das Boot. Braucht hohe Flügel und Motoren weit über dem Wasser.' },
};
RESEARCH.schwimmer = { branch: 'Aerodynamik', name: 'Schwimmer', effort: 320, cost: 15000, text: 'Flugzeuge mit Schwimmern starten und landen auf Seen. Dort, wo es keine Landebahn gibt.' };
RESEARCH.flugboot = { branch: 'Aerodynamik', name: 'Flugboote', effort: 900, cost: 55000, needs: ['schwimmer', 'ganzmetall'], from: 1951, text: 'Bootsrumpf mit Stufe und Stützschwimmern: große Wasserflugzeuge und Amphibien.' };
BUILDINGS.hafen = { name: 'Wasserplatz', cost: 48000, days: 40, upkeep: 500, text: 'Rampe, Steg und Werkstatt am See hinter der Startbahn. Nötig für alle Wasserflugzeuge.' };
Object.assign(SEGMENTS, {
  busch: { name: 'Buschflieger', plural: 'Buschflieger', perYear: 7, runway: [450, 1500], qty: [1, 3], wasser: 1 },
  insel: { name: 'Inselfluglinie', plural: 'Inselfluglinien', perYear: 4.5, runway: [700, 2200], qty: [1, 4], from: 1951, wasser: 1 },
});
Object.assign(NAMES, { busch: ['Seenflug Halvik', 'Fischereidienst Nordwacht', 'Wildnisflug Karavan', 'Goldsucher AG', 'Jagdhütte Silbersee', 'Postboot Merle'], insel: ['Inselflug Amsel', 'Lagunenlinie', 'Küstenflug Coral', 'Archipel Airways', 'Hafenlinie Hallig'] });
for (const r of RIVALS) Object.assign(r.pow, { busch: { kestrel: .3, borealis: .46 }[r.id] ?? .2, insel: { volanta: .46, borealis: .4 }[r.id] ?? .2 });
TESTS.seegang = { name: 'Wellengang', cond: 'trocken', days: 2, see: 1, text: 'Start und Landung bei hohen Wellen' };
Object.assign(FLAWS, { stampfen: { name: 'Stampft beim Start über die Wellen', test: 'seegang', fix: 60 }, gischt: { name: 'Gischt schlägt in die Propeller', test: 'seegang', fix: 50 }, leck: { name: 'Nähte unter der Wasserlinie sind undicht', test: 'seegang', fix: 40 } });
Object.assign(PROFILES, {
  busch: { see: 1, name: 'Buschflugzeug', req: ['schwimmer'], text: 'Hochdecker auf Schwimmern. Bringt Post, Fischer und Werkzeug an Seen ohne Straße.', goal: { seats: 6, range: 800, runway: 900, price: 70000 },
    d: { wasser: 'schwimmer', seats: 6, len: 9.8, dia: 1.45, nose: .35, tail: .5, span: 15, chord: 2, sweep: 0, wingPos: 'hoch', wx: .33, tailType: 'std', engCount: 1, engine: 'r9', fuel: 420, cargo: 200, cockpit: 1, comfort: 0, door: 1, mats: { rumpf: 'stahl', fluegel: 'stahl', leitwerk: 'holz' } } },
  boot: { see: 1, name: 'Flugboot', req: ['flugboot'], text: 'Linienflugzeug für Inseln. Der Hafen ist der Flughafen, eine Landebahn braucht niemand.', goal: { seats: 18, range: 900, runway: 1400, price: 170000 },
    d: { wasser: 'boot', seats: 18, len: 17.4, dia: 2.35, nose: .5, tail: .6, span: 25.5, chord: 2.6, sweep: 0, wingPos: 'hoch', wx: .38, tailType: 'std', engCount: 2, engine: 'r9', fuel: 1300, cargo: 200, cockpit: 1, comfort: 1, door: 1, win: 'rund' } },
  loesch: { see: 1, name: 'Löschflugzeug', req: ['flugboot', 'turboprop', 'fahrwerk'], text: 'Amphibium mit Platz für fünf Tonnen Löschwasser. Forstbehörden suchen es ab 1961 per Ausschreibung.', goal: { seats: 0, range: 1100, runway: 1500, price: 1100000 },
    d: { wasser: 'boot', amph: true, seats: 0, len: 19.6, dia: 2.7, nose: .5, tail: .6, span: 28.5, chord: 3.3, sweep: 0, wingPos: 'hoch', wx: .38, tailType: 'T', engCount: 2, engine: 't20', fuel: 3200, cargo: 5000, cockpit: 1, comfort: 0, door: 2, retract: true, win: 'rund' } },
});
TENDERS.loesch = { name: 'Löschflugzeug der Forstbehörde', prof: 'loesch', wasser: 'boot', from: 1961, qty: [3, 9], days: 900, need: { runway: 1.12, range: .7, cargo: .85 }, text: 'Nach einem schlimmen Waldbrandsommer soll Wasser direkt aus den Seen auf das Feuer.' };

Object.assign(FLAWS, { ausbruch: { name: 'Bricht beim Ausrollen zur Seite aus', test: 'abbruch', fix: 45 }, fahrwerk: { name: 'Fahrwerk sitzt falsch zum Schwerpunkt', test: 'abbruch', fix: 90, severe: 1 }, spur: { name: 'Kippelt auf dem schmalen Fahrwerk', test: 'abbruch', fix: 55 } });

/* ---------- Versuchsflugzeuge ---------- */
TESTS.grenz = { name: 'Grenzflug', cond: 'klar', days: 3, x: 1, text: 'Vollgas und volle Höhe. Hier fallen Rekorde' };
Object.assign(PROFILES, {
  xschnell: { x: 1, name: 'Schnellflieger', text: 'Ein Sitz, ein Strahltriebwerk, gepfeilte Flügel. Jagt den Temporekord.', goal: { seats: 1, range: 900, runway: 1400, price: 0 }, d: { ...PROFILES.jettrainer.d, mil: undefined, paint: undefined, versuch: true, seats: 1, sweep: 35, nose: .9, engine: 'j14' } },
  xkurz: { x: 1, name: 'Kurzstarter', text: 'Riesige Flügel, starke Motoren, große Klappen. Startet fast aus dem Stand.', goal: { seats: 2, range: 600, runway: 350, price: 0 }, d: { ...PROFILES.linie.d, versuch: true, seats: 2, len: 11, dia: 1.5, span: 19, chord: 2.8, wingPos: 'hoch', engine: 't7', klappen: 'doppel', fuel: 500, cargo: 0, door: 0, cockpit: 1 } },
  xweit: { x: 1, name: 'Dauerflieger', text: 'Lange, schlanke Flügel und ein Rumpf voller Treibstoff. Fliegt, bis der Pilot einschläft.', goal: { seats: 1, range: 6000, runway: 1500, price: 0 }, d: { ...PROFILES.reise.d, versuch: true, seats: 2, len: 9, span: 17, chord: 1.5, fuel: 1100, cargo: 0, comfort: 0, retract: true } },
});
// Weltrekorde der übrigen Welt: [Jahr, Wert]. min = kleiner ist besser
export const REKORDE = {
  tempo: { name: 'Höchsttempo', u: 'km/h', k: 'vmax', welt: [[1950, 760], [1955, 930], [1960, 1100], [1970, 1700], [1980, 2250], [2010, 2500]] },
  weite: { name: 'Größte Reichweite', u: 'km', k: 'range', welt: [[1950, 4200], [1960, 8500], [1970, 12000], [1985, 15000], [2005, 18000], [2040, 20000]] },
  steigen: { name: 'Schnellstes Steigen', u: 'm/s', k: 'climb', welt: [[1950, 40], [1955, 52], [1960, 62], [1970, 85], [1990, 110]] },
  kurz: { name: 'Kürzeste Landebahn', u: 'm', k: 'runway', min: 1, text: 'ab 1.500 kg Gewicht', welt: [[1950, 430], [1960, 360], [1975, 310], [2000, 280]] },
  gross: { name: 'Schwerstes Flugzeug', u: 'kg', k: 'mtow', welt: [[1950, 60000], [1960, 160000], [1970, 360000], [1988, 560000], [2020, 640000]] },
};
