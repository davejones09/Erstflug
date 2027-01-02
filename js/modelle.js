// Fertige 3D-Modelle aus assets/modelle/, vorbereitet mit werkzeug/modell.py (Front +x, Meter, Räder als Knoten rad1, rad2 ...).
// Fehlt eine Datei oder lädt sie nicht, bleibt das per Code gebaute Fahrzeug stehen.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
export const MODELLE = { schlepper: { datei: 'schlepper.glb', sitz: [.56, -.15, -.24] } }; // sitz = Platz des Fahrers
const merk = {};
const lade = k => merk[k] ??= new GLTFLoader().loadAsync('assets/modelle/' + MODELLE[k].datei).then(({ scene }) => { scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 4; } }); return scene; }).catch(() => null);
// Tauscht das Code-Fahrzeug in g gegen das Modell, sobald es geladen ist
export function einsetzen(g, k) {
  const alt = [...g.children], u = g.userData, M = MODELLE[k]; lade(k).then(v => {
    if (!v) return; for (const o of alt) o.visible = false; const n = u.modell = v.clone(); g.add(n); u.rad = n.children.filter(o => o.name.startsWith('rad')).map(o => [o, o.position.y, o.position.x]); u.sitz = M.sitz; u.fahrer?.position.set(...M.sitz);
  }); return g;
}
