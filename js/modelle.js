// Fertige 3D-Modelle aus assets/modelle/. Fehlt eine Datei oder lädt sie nicht, bleibt das per Code gebaute Fahrzeug stehen.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
// laenge in Metern; dreh = Drehung, bis die Front nach +x zeigt; sitz = Platz des Fahrers
export const MODELLE = { schlepper: { datei: 'schlepper.glb', laenge: 3.3, dreh: Math.PI / 2, sitz: [-.35, .12, -.34] } };
const merk = {};
const lade = k => merk[k] ??= new GLTFLoader().loadAsync('assets/modelle/' + MODELLE[k].datei).then(({ scene }) => {
  const M = MODELLE[k], v = new THREE.Group(); scene.rotation.y = M.dreh; v.add(scene); v.updateMatrixWorld(true); let b = new THREE.Box3().setFromObject(v); scene.scale.multiplyScalar(M.laenge / (b.max.x - b.min.x)); v.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(v);
  scene.position.sub(new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2)); v.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 4; } }); return v;
}).catch(() => null);
// Tauscht das Code-Fahrzeug in g gegen das Modell, sobald es geladen ist
export function einsetzen(g, k) {
  const alt = [...g.children]; lade(k).then(v => { if (!v) return; for (const o of alt) o.visible = false; const n = v.clone(); g.add(n); g.userData.modell = n; const f = g.userData.fahrer; if (f) f.position.set(...MODELLE[k].sitz); g.userData.sitz = MODELLE[k].sitz; }); return g;
}
