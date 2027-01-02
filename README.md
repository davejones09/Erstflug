# Erstflug

Gründe in den 1950ern eine Flugzeugwerkstatt: entwerfen, bauen, erstfliegen, zulassen, verkaufen. Ein 3D-Spiel für PC und iPad, direkt im Browser.

## Spielen

Über GitHub Pages oder lokal:

```
python3 -m http.server 8080
```

Dann `http://localhost:8080` öffnen. Ein Doppelklick auf `index.html` reicht nicht, weil das Spiel aus Modulen besteht.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/data.js` | Alle Spieldaten und Zahlen fürs Balancing |
| `js/sim.js` | Spielkern ohne Grafik: Flugwerte, Tests, Werk, Markt, Geld |
| `js/plane.js` | Baut aus einem Entwurf das 3D-Flugzeug |
| `js/world.js` | Werk, Zeichensaal, Wetter und Testflüge in 3D |
| `js/walk.js` | Rundgang zu Fuß |
| `js/nur.js` | Nurflügler in 3D |
| `js/nase.js` | Nasenformen und Cockpitscheiben nach echten Vorbildern |
| `js/flug.js` | Flugphysik der Testflüge: Auftrieb, Strömungsabriss, Fahrwerk, Böen, Autopilot, Szenenablauf, Kundenübergabe |
| `js/himmel.js` | Himmel, Wolken, Sterne, Spiegelungen, Regen und Schneefall als Shader |
| `js/modelle.js` | Lädt fertige 3D-Modelle aus `assets/modelle/`. Neue Dateien vorher mit `werkzeug/modell.py` umwandeln |
| `js/einbau.js`, `js/teile.js` | Sitze, Räder und Cockpit. `teile.js` erzeugt `werkzeug/teil.py` aus texturlosen GLBs |
| `js/anordnung.js` | Triebwerke und Fahrwerk frei anordnen: Lage, Schwerpunkt, Prüfungen |
| `js/see.js` | See hinter der Startbahn: Wasser, Ufer, Kielwasser, Gischt, Wasserplatz |
| `js/schwimmer.js` | Schwimmer, Bootsrumpf, Amphibienfahrwerk, Transportwagen |
| `js/boden.js` | Nasse und verschneite Flächen, Spuren, Gischt und Jetblast |
| `js/bild.js` | Nachbearbeitung: Überstrahlen, Tonwerte, Randabdunklung |
| `js/halle.js` | Leben im Werk: Arbeitsabläufe, Deckenkran, Schlepper, Stapler, Lastwagen |
| `js/menschen.js` | Menschen mit Gelenken, Kleidung, Werkzeug und Bewegungen |
| `js/klappen.js` | Landeklappen und Störklappen am 3D-Flügel |
| `js/lack.js` | Lackierungen: Farbrollen, Logos, Flossenmuster, Vorlagen |
| `js/lackiererei.js` | Lackiererei: Editor für die Bemalung |
| `js/ton.js` | Ton: Motoren, Werkstatt, Wetter, Bedienung und Musik, alles berechnet. Eigene Stücke nach `assets/musik/` legen und oben in der Datei unter `MUSIK` eintragen |
| `js/kurve.js` | Formkurven (Punkte mit Griffen) und ihre Wirkung auf Widerstand, Kabine und Flügel |
| `js/werkstatt.js` | Formwerkstatt: Bauplan zum Ziehen für Rumpf, Flügel und Leitwerk |
| `js/heli.js` | Hubschrauber aus dem Entwurf in 3D |
| `js/team.js` | Führungskräfte: Bewerber, Charakter, Wirkung und abgegebene Aufgaben |
| `js/anspruch.js` | Was Kunden in welchem Jahrzehnt erwarten und wie Muster dadurch veralten |
| `js/versuch.js` | Versuchsflugzeuge: Technik vor der Zeit, Wissen aus Testflügen, Weltrekorde |
| `js/motor.js` | Triebwerkssparte: Kreisprozess, Prüfstand, Verkauf |
| `js/engine3d.js` | Triebwerk als 3D-Schnittmodell |
| `js/map.js` | Live-Karte |
| `js/main.js` | Oberfläche, Zeit, Speichern |
| `test/` | Test des Spielkerns samt automatischem Probespieler |

Es gibt keinen Build-Schritt. Three.js und die Schrift Barlow liegen mit ihren Lizenzen im Repo.

## Testen

```
node test/sim.test.mjs
```
