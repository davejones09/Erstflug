// 3D-Welt: Werk mit Flugplatz, Zeichensaal und Testflüge.
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { buildPlane } from './plane.js';
import { buildEngine } from './engine3d.js';
import { base, isBig, sizeOf } from './sim.js';
import { film, lage } from './flug.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, C = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const RZ = -150, LINE = [-26, 0, 26, -216, -190, -164, 189, 215, 241], PROTO = V(-78, 0, 0), BIG = [357, 402, 447], PBIG = 312, MEGA = [657, 743, 829], PX = [-78, 312, 571], PZ = [33, 50, 102];
const LOOKS = {
  klar: { top: 0x3f7fb8, low: 0xcfe2e6, sun: 0xfff0d2, si: 3.1, hi: 1.05, fog: 2600, cloud: .9 },
  wolkig: { top: 0x7f9cae, low: 0xd3dcdb, sun: 0xf4efe2, si: 2, hi: 1.3, fog: 1900, cloud: .96 },
  regen: { top: 0x55646e, low: 0x8f9a9d, sun: 0xc9d2d6, si: .8, hi: 1.25, fog: 850, cloud: .5 },
  schnee: { top: 0x9aa9b3, low: 0xdde3e5, sun: 0xe8eef2, si: 1.1, hi: 1.6, fog: 700, cloud: .85 },
  nacht: { top: 0x070d1c, low: 0x1d2b42, sun: 0x9db4e6, si: .7, hi: .75, fog: 1700, cloud: .12 },
};

const A0 = a => ['start', 'landung', 'hauf'].includes(a);

export class World {
  constructor(canvas, lowQ) {
    this.low = lowQ; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = !lowQ; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.localClippingEnabled = true;
    this.cam = new THREE.PerspectiveCamera(42, 1, .3, 6000); this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: true, dampingFactor: .08, maxPolarAngle: 1.5, minDistance: 6, maxDistance: 420 });
    this.ctl.addEventListener('start', () => { this.fly = null; });
    this.scene = new THREE.Scene(); this.studio = new THREE.Scene(); this.mode = 'werk'; this.clock = new THREE.Clock(); this.inset = { r: 0, b: 0 }; this.pool = new Map(); this.w = null; this.t = 0;
    this.buildField(); this.buildStudio(); this.setWeather('klar'); this.resize(); this.goto('werk', true);
    addEventListener('resize', () => this.resize());
  }
  quality(low) { this.low = low; this.r.shadowMap.enabled = !low; this.sun.castShadow = !low; this.resize(); this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }

  /* ---------- Flugplatz ---------- */
  buildField() {
    const s = this.scene; s.fog = new THREE.Fog(0xcfe2e6, 300, 2600);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(b,a,pow(clamp(p.y*1.5,0.,1.),.6)),1.);\n#include <colorspace_fragment>\n}' })); s.add(this.sky);
    this.hemi = new THREE.HemisphereLight(0xdfeaf0, 0x6d6a4c, 1); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = !this.low; const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -75; sh.camera.right = sh.camera.top = 75; sh.camera.far = 420; sh.bias = -.0004; sh.normalBias = .05; s.add(this.hemi, this.sun, this.sun.target);
    const pm = new THREE.PMREMGenerator(this.r), e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12), this.sky.material.clone())); e.children[0].material.uniforms = { a: { value: new THREE.Color(0x86b0d2) }, b: { value: new THREE.Color(0xf0efe6) } }; const fl = new THREE.Mesh(new THREE.CircleGeometry(50, 20), new THREE.MeshBasicMaterial({ color: 0x77785c })); fl.rotation.x = -Math.PI / 2; fl.position.y = -6; e.add(fl); this.env = pm.fromScene(e, .03).texture; s.environment = this.env; s.environmentIntensity = .55; this.studio.environment = this.env;

    const tex = (w, h, f, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647; this.R = R;
    const grassT = tex(512, 512, (g, w, h) => { g.fillStyle = '#7f9157'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(96,114,62,.3)', 'rgba(150,158,98,.25)', 'rgba(120,140,80,.3)'][i % 3]; const a = 4 + R() * 26; const x = R() * w, y = R() * h, k = R() * 3; for (const u of [-w, 0, w]) for (const v of [-h, 0, h]) { if (x + u < -40 || x + u > w + 40 || y + v < -40 || y + v > h + 40) continue; g.beginPath(); g.ellipse(x + u, y + v, a, a * .5, k, 0, 7); g.fill(); } } }, 40, 40);
    this.grass = new THREE.MeshStandardMaterial({ map: grassT, roughness: 1 }); const gr = new THREE.Mesh(new THREE.CircleGeometry(3600, 48), this.grass); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; s.add(gr);
    const conc = tex(256, 256, (g, w, h) => { g.fillStyle = '#a9aaa2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() > .5 ? '60,60,55' : '220,220,210'},.07)`; g.fillRect(R() * w, R() * h, R() * 40, R() * 40); } g.strokeStyle = 'rgba(60,60,55,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, 1, 1);
    const slab = (w, d, x, z, y = .03, m) => { const t = conc.clone(); t.repeat.set(w / 8, d / 8); t.needsUpdate = true; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m || new THREE.MeshStandardMaterial({ map: t, roughness: .9 })); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; s.add(o); return o; };
    slab(210, 46, -20, 36); slab(18, 142, 92, -76, .04); slab(14, 40, 78, 30, .035); slab(18, 46, 92, 10, .038);
    const rw = tex(2048, 64, (g, w, h) => { g.fillStyle = '#5d6265'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() > .5 ? '30,32,34' : '130,134,136'},.08)`; g.fillRect(R() * w, R() * h, R() * 120, 3); } g.fillStyle = '#e9e7da'; for (let x = 90; x < w - 90; x += 52) g.fillRect(x, 31, 28, 2); for (const x of [14, w - 50]) for (let y = 8; y < 60; y += 8) g.fillRect(x, y, 36, 3.5); g.fillRect(0, 2, w, 1.5); g.fillRect(0, 60, w, 1.5); });
    this.runway = slab(1500, 32, 250, RZ, .06, new THREE.MeshStandardMaterial({ map: rw, roughness: .9 }));
    // Bahnlichter
    const lp = []; for (let x = -500; x <= 1000; x += 30) lp.push(x, .5, RZ - 18, x, .5, RZ + 18); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); this.lights = new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffd58a, size: 2.2, fog: true, transparent: true, depthWrite: false, map: tex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }) })); this.lights.visible = false; s.add(this.lights);

    this.buildHall(s); this.buildSide(s);
    // Bäume, Hügel, Wolken
    const spots = []; while (spots.length < (this.low ? 260 : 620)) { const a = R() * 6.3, q = 160 + Math.pow(R(), .7) * 1100, x = Math.cos(a) * q, z = Math.sin(a) * q; if (Math.abs(z - RZ) < 75 || (x > -290 && x < 930 && z > -170 && z < 230)) continue; for (let k = 0; k < 3; k++) spots.push([x + R() * 22, z + R() * 22, .7 + R() * .9]); }
    const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .4, 3, 5), new THREE.MeshStandardMaterial({ color: 0x5d4a35 }), spots.length), crownG = new THREE.IcosahedronGeometry(2.7, 1); this.leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }); const cr = new THREE.InstancedMesh(crownG, this.leaf, spots.length), M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), col = new THREE.Color();
    spots.forEach(([x, z, k], i) => { M.compose(V(x, 1.5 * k, z), q0, V(k, k, k)); tr.setMatrixAt(i, M); q0.setFromEuler(new THREE.Euler(0, i, 0)); M.compose(V(x, 5 * k, z), q0, V(k, k * (1.1 + (i % 3) * .2), k)); cr.setMatrixAt(i, M); cr.setColorAt(i, col.setHSL(.23 + R() * .07, .42, .13 + R() * .08)); }); s.add(tr, cr);
    const hillM = this.hill = new THREE.MeshStandardMaterial({ color: 0x7c8f66, roughness: 1, flatShading: true }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .2, q = 2100 + R() * 800, h = 130 + R() * 330, g = new THREE.ConeGeometry(420 + R() * 330, h, 9, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const X = Math.round(p.getX(j)), Y = Math.round(p.getY(j)), Z = Math.round(p.getZ(j)), n = Math.sin(X * 12.9 + Y * 78.2 + Z * 37.7 + i) * 43758.5, q1 = n - Math.floor(n); p.setXYZ(j, X + (q1 - .5) * 110, Y + (q1 - .5) * 60, Z + (q1 * 7 % 1 - .5) * 110); } g.computeVertexNormals(); const o = new THREE.Mesh(g, hillM); o.position.set(Math.cos(a) * q, h * .36, Math.sin(a) * q); s.add(o); }
    this.cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .93, emissive: 0x8fa0ac, emissiveIntensity: .35, fog: false }); this.clouds = new THREE.Group(); const cg = new THREE.IcosahedronGeometry(1, 2); for (let i = 0; i < 16; i++) { const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const o = new THREE.Mesh(cg, this.cloudM); o.position.set((k - 2.5) * 30 + R() * 14, R() * 12, R() * 34); const z = 22 + R() * 22; o.scale.set(z * 1.25, z * .52, z); g.add(o); } g.position.set((R() - .5) * 2800, 330 + R() * 150, (R() - .5) * 2800); this.clouds.add(g); } s.add(this.clouds);
    const N = this.low ? 2200 : 5000, pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pp[i * 3] = (Math.random() - .5) * 120; pp[i * 3 + 1] = Math.random() * 60; pp[i * 3 + 2] = (Math.random() - .5) * 120; } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); this.snow = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: .26, transparent: true, opacity: .9, depthWrite: false })); this.snow.frustumCulled = false;
    const rp = new Float32Array(N * 6); for (let i = 0; i < N; i++) { const x = (Math.random() - .5) * 110, y = Math.random() * 60, z = (Math.random() - .5) * 110; rp.set([x, y, z, x + .1, y + 1.3, z], i * 6); } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc4d3dc, transparent: true, opacity: .34, depthWrite: false })); this.rain.frustumCulled = false; s.add(this.snow, this.rain);
    this.line = new THREE.Group(); this.stand = new THREE.Group(); this.park = new THREE.Group(); this.air = new THREE.Group(); s.add(this.line, this.stand, this.park, this.air);
  }
  buildHall(s) {
    const wall = new THREE.MeshStandardMaterial({ color: 0xb06a4a, roughness: .9 }), trim = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: .8 }), iron = new THREE.MeshStandardMaterial({ color: 0x3c5360, roughness: .6, metalness: .4 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfd6dc, roughness: .15, metalness: .1, emissive: 0x9fc0c8, emissiveIntensity: .18 }), floor = new THREE.MeshStandardMaterial({ color: 0xa5a294, roughness: .7 }), roof = new THREE.MeshStandardMaterial({ color: 0x6b7a80, roughness: .7, metalness: .25, side: THREE.DoubleSide });
    this.glass = glass; const B = (w, h, d, m, x, y, z, g = s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const hall = (x0, w, g0 = s) => {
      const B = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g0.add(o); return o; };
      const d = 32, h = 10; B(w, .12, d, floor, x0, .05, 0); B(w, 3, .6, wall, x0, 1.5, -d / 2); B(w, 4.6, .3, glass, x0, 5.3, -d / 2); B(w, 2.5, .6, wall, x0, h - 1.2, -d / 2);
      for (let i = 0; i <= w / 4; i++) B(.22, 4.6, .5, iron, x0 - w / 2 + i * 4, 5.3, -d / 2); for (const q of [-1, 1]) { B(.6, h, d * .55, wall, x0 + q * w / 2, h / 2, -d * .225); B(.9, h, .9, trim, x0 + q * w / 2, h / 2, d * .06); B(.5, h, .5, iron, x0 + q * w / 2, h / 2, d / 2); }
      // Bogendach: hinten gedeckt, vorn offen als Schnittmodell
      const arc = z => { const a = []; for (let i = 0; i <= 14; i++) { const t = i / 14; a.push(V(0, h + Math.sin(t * Math.PI) * 4.2, L(-d / 2, d / 2, t))); } return a; };
      const pts = arc(), n = Math.ceil(w / 8); for (let i = 0; i <= n; i++) { const x = x0 - w / 2 + i * w / n, t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .16, 5), iron); t.position.x = x; t.castShadow = true; g0.add(t); B(.16, .16, d, iron, x, h, 0); for (let k = 2; k < 13; k += 2) B(.09, pts[k].y - h, .09, iron, x, (pts[k].y + h) / 2, pts[k].z); }
      const g = new THREE.BufferGeometry(), p = [], id = []; for (let i = 0; i <= 5; i++) p.push(x0 - w / 2 - .4, pts[i].y + .2, pts[i].z, x0 + w / 2 + .4, pts[i].y + .2, pts[i].z); for (let i = 0; i < 5; i++) id.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const o = new THREE.Mesh(g, roof); o.castShadow = o.receiveShadow = true; g0.add(o);
      B(w, .5, .4, iron, x0, h, d / 2);
    };
    this.mkHall = hall; this.hm = { wall, trim, iron, glass, roof, floor };
    hall(0, 84); hall(-78, 34);
    // Bodenlinien, Werkbänke, Regale, Gerüste, Menschen
    const yel = new THREE.MeshStandardMaterial({ color: 0xe2b23a, roughness: .8 }), wood = new THREE.MeshStandardMaterial({ color: 0xa27b4c, roughness: .9 }), blue = new THREE.MeshStandardMaterial({ color: 0x3b6a8c, roughness: .8 }), skinM = new THREE.MeshStandardMaterial({ color: 0xd6a47e });
    for (const x of [-13, 13]) B(.25, .02, 27, yel, x, .13, 0); for (const x of [-26, 0, 26, -78]) { for (const k of [-9, -4, 4, 9]) { B(2.6, .12, 1, wood, x + k, 1.02, -13.6); for (const q of [-1.1, 1.1]) B(.12, 1, .8, iron, x + k + q, .5, -13.6); B(.5, .32, .4, k % 2 ? yel : blue, x + k + .5, 1.25, -13.6); } }
    for (const x of [-39, 39, -92]) for (let y = .4; y < 4; y += 1.1) B(1, .1, 8, wood, x, y, -9); for (const x of [-39, 39, -92]) for (let i = 0; i < 9; i++) B(.7, .7, .8, i % 3 ? wood : blue, x, .8 + (i % 3) * 1.1, -12 + Math.floor(i / 3) * 3);
    const stair = (x, z) => { B(1.6, .1, 1.3, yel, x, 1.9, z); for (const a of [-.7, .7]) for (const b of [-.55, .55]) B(.07, 1.9, .07, yel, x + a, .95, z + b); for (let i = 0; i < 6; i++) B(.35, .06, 1.1, yel, x + .95 + i * .28, 1.75 - i * .31, z); }; stair(-20, 7); stair(7, -8); stair(-86, 7); stair(33, 8);
    this.people = []; const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1f22 }); const suits = [0x3d5c74, 0x3d5c74, 0x8a5a3a, 0x5b6b4a, 0xd8d2c0]; const P = (x, z, work) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: suits[this.people.length % 5], roughness: .9 }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .62, 3, 8), m); b.position.y = 1.08; const h = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), skinM); h.position.y = 1.72; const c = new THREE.Mesh(new THREE.CylinderGeometry(.17, .18, .1, 10), m); c.position.y = 1.83; for (const q of [-.11, .11]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .08, .75, 6), m); l.position.set(0, .38, q); g.add(l); } for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.02, 6, 6), eyeM); e.position.set(.148, 1.74, q * .055); const a = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .5, 3, 6), m); a.position.set(.05, 1.12, q * .3); a.rotation.set(q * -.12, 0, .22); const d = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), skinM); d.position.set(.13, .8, q * .34); g.add(e, a, d); } const br = new THREE.Mesh(new THREE.BoxGeometry(.16, .025, .2), m); br.position.set(.2, 1.79, 0); g.add(br); g.add(b, h, c); g.traverse(o => o.castShadow = true); g.position.set(x, .1, z); g.userData = { x, z, p: this.people.length * 1.7, work }; this.people.push(g); s.add(g); };
    for (const x of [-26, 0, 26]) { P(x + 3, 4.5, 1); P(x - 4, -4, 1); P(x + 6, -12, 0); } P(-74, 5, 1); P(-83, -4, 1); P(-70, 13, 0); P(-45, 22, 0); P(30, 24, 0);
    // Schild
    this.signC = document.createElement('canvas'); this.signC.width = 1024; this.signC.height = 128; this.signT = new THREE.CanvasTexture(this.signC); this.signT.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.2), new THREE.MeshStandardMaterial({ map: this.signT, roughness: .7 })); sg.position.set(0, 11.9, 16.3); s.add(sg); for (const x of [-12, 12]) B(.15, 2, .15, iron, x, 10.8, 16.1);
  }
  sign(name) { const g = this.signC.getContext('2d'); g.fillStyle = '#17324d'; g.fillRect(0, 0, 1024, 128); g.strokeStyle = '#e8e0cc'; g.lineWidth = 5; g.strokeRect(8, 8, 1008, 112); g.fillStyle = '#f4efe0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 84px "Barlow Condensed", sans-serif'; g.fillText(name.toUpperCase(), 512, 70, 960); this.signT.needsUpdate = true; }
  buildSide(s) {
    const wh = new THREE.MeshStandardMaterial({ color: 0xe9e4d4, roughness: .85 }), gl = new THREE.MeshStandardMaterial({ color: 0x6f95a5, roughness: .1, metalness: .3 }), red = new THREE.MeshStandardMaterial({ color: 0xc8502d, roughness: .7 }), iron = new THREE.MeshStandardMaterial({ color: 0x4a5a62 });
    const B = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; s.add(o); return o; };
    B(7, 14, 7, wh, 122, 7, -60); B(9.5, 3, 9.5, gl, 122, 15.5, -60); B(10.5, .6, 10.5, red, 122, 17.3, -60); B(16, 5, 9, wh, 133, 2.5, -60); B(17, .5, 10, red, 133, 5.2, -60);
    for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5, 20), wh); o.position.set(125 + i * 8, 2.5, 0); o.castShadow = true; s.add(o); }
    const pole = B(.15, 8, .15, iron, 104, 4, -118); this.sock = new THREE.Mesh(new THREE.ConeGeometry(.75, 4, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xe2582a, side: THREE.DoubleSide })); this.sock.geometry.rotateZ(Math.PI / 2 * -1); this.sock.geometry.translate(2, 0, 0); this.sock.position.set(104, 7.8, -118); s.add(this.sock); void pole;
    for (let i = 0; i < 30; i++) { B(.12, 1.2, .12, wh, -130 + i * 9, .6, 64); } B(262, .1, .06, wh, 0, 1.1, 64); B(262, .1, .06, wh, 0, .6, 64);
  }

  /* ---------- Neubauten ---------- */
  building(h) {
    const g = new THREE.Group(), { wall, trim, iron, glass, roof, floor } = this.hm, yel = new THREE.MeshStandardMaterial({ color: 0xe2b23a, roughness: .7 });
    const B = (w, hh, d, m, x, y, z, t = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; t.add(o); return o; }, H = new THREE.Group();
    const block = (w, hh, d, fl, flat) => { B(w, hh, d, wall, 0, hh / 2, 0, H); B(w + .5, .4, d + .5, flat ? trim : roof, 0, hh + .2, 0, H); for (let f = 0; f < fl; f++) for (const z of [1, -1]) for (let i = 0; i < w / 3 - .5; i++) B(1.7, hh / fl * .5, .12, glass, -w / 2 + 2 + i * 3, hh / fl * (f + .55), z * d / 2, H); };
    let x = 0, z = 0, w = 20;
    if (h.b === 'montage') { x = h.n ? 215 : -190; w = 84; this.mkHall(0, 84, H); B(96, .1, 34, floor, 0, .02, 32); for (const k of [-13, 13]) B(.25, .02, 27, yel, k, .13, 0, H); for (const k of [-20, 7, 33]) B(1.6, 1.9, 1.3, yel, k, .95, 7, H); }
    if (h.b === 'gross') { x = 380; w = 188; this.mkHall(0, 130, H); for (const k of [-31, 0, 31]) B(.25, .02, 27, yel, k - 15.5, .13, 0, H); for (const k of [-58, -20, 12, 44]) { B(1.3, 2.6, 1.2, yel, k, 1.3, 8, H); B(1.2, 2, 1, trim, k + 4, 1, -11, H); } B(212, .1, 62, floor, 0, .02, 52); }
    if (h.b === 'mega') { x = 700; w = 338; this.mkHall(0, 130, H); for (const k of [-33, 0, 33]) B(.25, .02, 27, yel, k - 16.5, .13, 0, H); for (const k of [-58, -24, 9, 42]) { B(.8, 1.6, .8, yel, k, .8, 8, H); B(.8, 1.3, .7, trim, k + 3, .65, -11, H); B(.8, 1.6, .8, yel, k + 16, .8, 9, H); } B(372, .1, 150, floor, 0, .02, 112); }
    if (h.b === 'takt') { x = 503; z = 14; w = 40; block(40, 9, 26, 2, 1); for (const k of [-12, 0, 12]) { B(7, 5, .4, trim, k, 2.5, 13.2, H); B(5, .7, 14, iron, k, .5, 21, H); B(3.6, 1.8, 2.6, yel, k, 1.8, 20 + k * .3, H); } }
    if (h.b === 'zentrum') { x = 190; z = 48; w = 34; block(34, 16, 15, 4, 1); B(6, 3.4, .4, trim, 0, 1.7, 7.6, H); B(9, .3, 3, iron, 0, 3.6, 8.6, H); B(10, 3, 8, trim, 8, 17.6, 0, H); }
    if (h.b === 'buero') { x = 57; z = -6; w = 16; block(16, 12, 12, 3, 1); B(4, 3, .4, trim, 0, 1.5, 6.1, H); B(6, .3, 2, iron, 0, 3.1, 7, H); }
    if (h.b === 'lager') { x = -113; z = -2; w = 24; block(24, 8, 26, 1); B(7, 5.5, .3, iron, 0, 2.75, 13.1, H); for (let i = 0; i < 5; i++) B(2, 1.5, 1.6, i % 2 ? yel : trim, -9 + i * 3, .75, 17); }
    if (h.b === 'kantine') { x = 57; z = 30; w = 15; block(15, 4.5, 10, 1, 1); for (let i = 0; i < 4; i++) { B(2, .1, 1, trim, -5 + i * 3.4, .8, 8); B(.15, .8, .15, iron, -5 + i * 3.4, .4, 8); } B(.9, 3, .9, wall, 5, 5.9, -3, H); }
    if (h.b === 'motoren') { x = 57; z = -58; w = 30; block(30, 9, 18, 1); B(6, 5, .3, iron, 0, 2.5, 9.1, H); B(2.4, 15, 2.4, trim, 11, 7.5, -3, H); B(2, 13, 2, trim, 7, 6.5, -5, H); const t = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 7, 20, 1, true), iron); t.rotation.z = Math.PI / 2; t.position.set(-18, 2.6, 0); t.castShadow = true; H.add(t); }
    if (h.b === 'pruef') { x = -78; z = -44; w = 34; block(34, 10, 20, 1); B(12, 7, .3, iron, 0, 3.5, 10.1, H); B(1.4, 7, 1.4, trim, 13, 13, -4, H); }
    const sc = h.b === 'gross' ? 1.45 : h.b === 'mega' ? 2.6 : 1; H.scale.set(sc, sc, sc); g.add(H); g.position.set(x, 0, z); const cr = new THREE.Group(); B(.8, 26, .8, yel, w / 2 + 3, 13, -4, cr); B(30, .7, .7, yel, w / 2 - 7, 25, -4, cr); B(3, 1.6, 1.6, iron, w / 2 + 6, 24.4, -4, cr); B(.08, 12, .08, iron, w / 2 - 14, 18.6, -4, cr); for (let i = 0; i < 3; i++) B(w * .9, .12, .12, iron, 0, 3 + i * 3, 9, cr); g.add(cr);
    this.scene.add(g); return { g, H, cr, x, z, w, sc };
  }
  // Kamera auf einen Neubau richten
  lookAtHall(k) { const o = this.halls?.get(k); if (!o) return; const r = Math.max(54, o.w * .95); this.fly = { t: V(o.x, 3, o.z), p: V(o.x + r * .5, r * .62, o.z + r * 1.05) }; }
  syncHalls(S) { this.halls ??= new Map(); const live = new Set(); for (const h of S.halls) { if (h.b === 'zweig') continue; const k = h.b + h.n; live.add(k); if (!this.halls.has(k)) this.halls.set(k, this.building(h)); const o = this.halls.get(k); o.H.scale.y = o.sc * (h.p >= 1 ? 1 : .04 + .9 * h.p); o.cr.visible = h.p < 1; } for (const [k, o] of this.halls) if (!live.has(k)) { this.scene.remove(o.g); this.halls.delete(k); } }

  /* ---------- Zeichensaal ---------- */
  buildStudio() {
    const s = this.studio; s.background = new THREE.Color(0x1d4468); s.fog = new THREE.Fog(0x1d4468, 50, 130); s.environmentIntensity = .75;
    const k = new THREE.DirectionalLight(0xfff4e0, 2.6); k.position.set(14, 22, 16); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 80 }); k.shadow.bias = -.0005; k.shadow.normalBias = .04; const b = new THREE.DirectionalLight(0x9cc8f0, 1.3); b.position.set(-16, 9, -14); this.key = k; s.add(k, b, new THREE.HemisphereLight(0xcfe3f4, 0x1a3a58, .9));
    const g1 = new THREE.GridHelper(200, 200, 0x3f6f98, 0x2f5f88), g2 = new THREE.GridHelper(200, 40, 0x6b9cc4, 0x4f82ac); g2.position.y = .004; this.grids = new THREE.Group(); this.grids.add(g1, g2); s.add(this.grids); const sh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .32 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; sh.position.y = .008; s.add(sh);
    this.dims = new THREE.Group(); s.add(this.dims); this.wind = null;
  }
  label(t, size = 1) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '600 44px "Barlow Condensed", sans-serif'; g.fillStyle = '#eaf3fa'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 34); const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); o.scale.set(4 * size, size, 1); return o; }
  setDesign(d, st, liv) { this.ddoor = d.door;
    this.clearEngine(); if (this.dp) { this.studio.remove(this.dp); this.dp.userData.dispose(); } const p = this.dp = buildPlane(d, liv); this.studio.add(p); this.ds = d;
    this.dims.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); this.dims.clear();
    const m = new THREE.LineBasicMaterial({ color: 0xbfd9ee }), ln = (...a) => { const g = new THREE.BufferGeometry().setFromPoints(a); this.dims.add(new THREE.LineSegments(g, m)); }, x1 = d.len * .4, x0 = x1 - d.len, z = d.span / 2 + 1.1, k = d.len / 11;
    ln(V(x0, .03, z), V(x1, .03, z), V(x0, .03, z - .4), V(x0, .03, z + .4), V(x1, .03, z - .4), V(x1, .03, z + .4)); const a = this.label(d.len.toLocaleString('de-DE', { minimumFractionDigits: 1 }) + ' m', .9 * k); a.position.set((x0 + x1) / 2, .5, z + .5); this.dims.add(a);
    const xx = x0 - 1.4; ln(V(xx, .03, -d.span / 2), V(xx, .03, d.span / 2), V(xx - .4, .03, -d.span / 2), V(xx + .4, .03, -d.span / 2), V(xx - .4, .03, d.span / 2), V(xx + .4, .03, d.span / 2)); const b = this.label(d.span.toLocaleString('de-DE', { minimumFractionDigits: 1 }) + ' m', .9 * k); b.position.set(xx - .6, .5, 0); this.dims.add(b);
    // Schwerpunkt und Auftriebspunkt
    const mark = (x, c) => { const o = new THREE.Mesh(new THREE.ConeGeometry(.16, .42, 4), new THREE.MeshBasicMaterial({ color: c })); o.position.set(x1 - x * d.len, .25, 0); this.dims.add(o); const g = new THREE.BufferGeometry().setFromPoints([V(x1 - x * d.len, 0, 0), V(x1 - x * d.len, p.position.y + d.dia, 0)]); this.dims.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: .7 }))); }; mark(st.cg, 0xffb02e); mark(st.np, 0x7fe3ff);
    { const q = Math.max(d.len, d.span), f = this.studio.fog; f.near = Math.max(50, q * 1.5); f.far = Math.max(130, q * 4); const k = this.key, e = Math.max(25, q * .62); k.position.set(e * .6, e * .95, e * .7); Object.assign(k.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: e * 3.4 }); k.shadow.camera.updateProjectionMatrix(); this.grids.scale.setScalar(q > 40 ? 2 : 1); }
    if (this.cabOn) p.userData.cabin(true); if (this.doorOn) p.userData.door(true);
    if (this.windOn) this.setWind(true);
  }
  // Tür zeigen: Kamera schwenkt auf die linke Seite
  setCabin(on) { this.cabOn = on; if (!this.dp) return; this.dp.userData.cabin(on); if (on) { const u = this.ds, r = u.len; this.fly = { p: V(r * .1, r * .82 + 3, r * .55 + 1), t: V(0, 1, 0) }; } else this.goto('design'); }
  setDoor(on) { this.doorOn = on; if (!this.dp) return; this.dp.userData.door(!!on); if (on) { const u = this.ds, r = Math.max(u.span * .62, u.len * .85) + 2, x = u.len * .4 - u.len * .55, c = on === 'cargo'; this.fly = c && u && this.ddoor === 5 ? { p: V(u.len * .85, u.len * .22, u.len * .75), t: V(u.len * .2, 2, 0) } : { p: V(x - r * (c ? .55 : .25), r * .28 + 1, c ? r : -r), t: V(x, 1.5, 0) }; } else this.goto('design'); }
  // Triebwerk im Zeichensaal
  setEngine(d, e, liv) { this.clearEngine(); this.en = buildEngine(d, e, liv.color, liv.color2); this.studio.add(this.en); if (this.dp) this.dp.visible = false; this.dims.visible = false; if (this.wind) this.setWind(false); }
  clearEngine() { if (!this.en) return; this.studio.remove(this.en); this.en.userData.dispose(); this.en = null; if (this.dp) this.dp.visible = true; this.dims.visible = true; }
  // Prüfstand
  startBench(d, e, liv, test, result, done) {
    this.setEngine(d, e, liv); const g = this.en, u = g.userData, c = new THREE.Group(), M = (k, r = .9) => new THREE.MeshStandardMaterial({ color: k, roughness: r }), B = (w, h, q, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, q), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; c.add(o); return o; }, con = M(0x8d9294), yel = M(0xe2b23a, .6);
    B(90, .3, 60, M(0x6f7577), 0, -.13, 0); B(90, 14, .5, con, 0, 7, -7); for (let i = -11; i <= 11; i++) B(.25, 14, .3, M(0x777d80), i * 3.6, 7, -6.7); B(3.2, .5, 2.4, yel, 0, .25, 0); for (const x of [-1, 1]) B(.3, g.position.y * .9, .5, yel, x, g.position.y * .45, -.9); B(5, 1.9, .15, M(0x17242c, .2), 8, 3, -6.6); for (let i = 0; i < 5; i++) B(.5, .5, .1, M([0x2c7047, 0xe2b23a, 0xb3321c][i % 3], .4), 6.4 + i * .8, 3, -6.5); if (u.flame) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 5, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x59615f, side: THREE.DoubleSide, roughness: .8 })); t.rotation.z = Math.PI / 2; t.position.set(-9.5, g.position.y, 0); c.add(t); }
    const pn = 70, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pn * 3).fill(-50), 3)); const sm = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x2a2624, size: 1.5, transparent: true, opacity: .6, depthWrite: false, map: this.lights.material.map })); sm.frustumCulled = false; c.add(sm); const fl = new THREE.PointLight(0xff7a2a, 0, 26); fl.position.set(-1, g.position.y + .6, 2); c.add(fl); this.studio.add(c);
    this.bg = this.studio.background; this.studio.background = new THREE.Color(0x3a4246); this.studio.fog.color.set(0x3a4246); this.ctl.enabled = false; this.flight = { bench: true, e, g, c, sm, fl, y: g.position.y, t: 0, T: test === 'dauer' ? 15 : 13, test, result, done, thr: 0, pv: Array.from({ length: pn }, () => null) }; this.view(); this.snd?.(true);
  }
  stepBench(dt) {
    const f = this.flight, u = f.g.userData, t = f.t += dt, fail = f.result !== 'ok', bang = 7.4, c = this.cam; let thr = f.test === 'lauf' ? .55 * smooth(t, 1.5, 5) : f.test === 'last' ? smooth(t, 1.2, 5.5) : .45 * smooth(t, 1, 3) + .45 * smooth(t, 4, 6) + (t > 6 ? .1 * Math.sin(t * 2.2) : 0); if (t > f.T - 2.5) thr *= 1 - smooth(t, f.T - 2.5, f.T - .4); if (fail && t > bang) thr *= Math.max(0, 1 - (t - bang) * .55);
    f.thr = thr; u.spin(thr * .62 + .01); u.heat(thr * (fail && t > bang - 2.5 && t < bang ? 1 + (t - bang + 2.5) * .5 : 1), t); const sh = thr * .012 + (fail && t > bang - 1.5 && t < bang + 1.5 ? .07 : 0); f.g.position.set((Math.random() - .5) * sh, f.y + (Math.random() - .5) * sh, (Math.random() - .5) * sh); f.fl.intensity = fail && t > bang && t < bang + .5 ? 900 : thr * 24;
    if (fail && t > bang) { const a = f.sm.geometry.attributes.position; for (let i = 0; i < f.pv.length; i++) { let p = f.pv[i]; if (!p && Math.random() < dt * 9) p = f.pv[i] = { v: V((Math.random() - .5) * 1.4, 1 + Math.random() * 1.6, (Math.random() - .5) * 1.2), a: 0 }, a.setXYZ(i, -1 + (Math.random() - .5), f.y, (Math.random() - .5)); if (p) { a.setXYZ(i, a.getX(i) + p.v.x * dt, a.getY(i) + p.v.y * dt, a.getZ(i) + p.v.z * dt); } } a.needsUpdate = true; }
    const q = .95 - t * .035; c.position.set(Math.cos(q) * 10.5, f.y + 2.1, Math.sin(q) * 10.5); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(-.6, f.y, 0); f.hud = fail && t > bang ? 'Notabschaltung' : `${Math.round(thr * 100)} % Leistung`; this.snd?.(thr > .01, f); if (t >= f.T) { this.studio.remove(f.c); f.c.traverse(o => { o.geometry?.dispose(); if (o.material && !o.material.map) o.material.dispose(); }); this.studio.background = this.bg; this.studio.fog.color.set(0x1d4468); this.flight = null; this.snd?.(false); this.view(); this.goto('engine', true); f.g.position.set(0, f.y, 0); u.heat(0); f.done(); }
  }
  endBench() { if (this.flight?.bench) { this.flight.t = this.flight.T; } }
  setWind(on) {
    this.windOn = on; if (this.wind) { this.studio.remove(this.wind); this.wind.geometry.dispose(); this.wind.material.dispose(); this.wind = null; } if (!on || !this.dp) return;
    const d = this.ds, cy = this.dp.position.y, rows = [], N = 46, x1 = d.len * .4; for (const y of [-.9, -.35, .3, .85, 1.5]) for (let i = -9; i <= 9; i++) rows.push([y * d.dia, i / 9 * d.span * .56]);
    const pos = [], off = []; rows.forEach(([y, z]) => { const o = Math.random(); for (let i = 0; i < N - 1; i++) for (const k of [i, i + 1]) { const t = k / (N - 1), x = L(d.len * .95, -d.len * 1.15, t), s = (x1 - x) / d.len; let yy = y, zz = z; if (s > -.25 && s < 1.15) { const r = Math.hypot(y, z), R = d.dia * .62 * Math.sin(Math.PI * C((s + .2) / 1.3, 0, 1)); if (r < R * 2.4 && R > .01) { const q = Math.sqrt(r * r + R * R) / Math.max(.05, r); yy = y * q; zz = z * q; } } const w = s - d.wx; if (w > -.1) { const near = Math.exp(-((y - this.dp.userData.wy) ** 2) / .5); yy += near * (w < .12 ? Math.sin(C((w + .1) / .22, 0, 1) * Math.PI) * .32 : -C((w - .12) * 1.4, 0, 1) * .55) * (Math.abs(z) < d.span / 2 ? 1 : .1); } pos.push(x, cy + yy, zz); off.push(t * .9 + o); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(off, 1)); this.wind = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float o;varying float v;void main(){v=o;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;uniform float t;void main(){float f=fract(v-t*.55);gl_FragColor=vec4(.78,.93,1.,.12+.75*pow(f,5.));}' })); this.studio.add(this.wind);
  }

  /* ---------- Wetter ---------- */
  setWeather(w) {
    if (w === this.w) return; this.w = w; const k = LOOKS[w]; this.sky.material.uniforms.a.value.set(k.top); this.sky.material.uniforms.b.value.set(k.low); this.scene.fog.color.set(k.low); this.scene.fog.far = k.fog; this.scene.fog.near = k.fog * .12; this.sun.color.set(k.sun); this.sun.intensity = k.si; this.hemi.intensity = k.hi; this.scene.environmentIntensity = w === 'nacht' ? .07 : w === 'regen' ? .35 : .55;
    this.cloudM.opacity = k.cloud; this.cloudM.emissiveIntensity = w === 'nacht' ? 0 : .35; this.cloudM.color.set(w === 'regen' ? 0x8a949b : 0xffffff); this.snow.visible = w === 'schnee'; this.rain.visible = w === 'regen'; this.lights.visible = w === 'nacht' || w === 'regen' || w === 'schnee'; this.runway.material.roughness = w === 'regen' ? .25 : .9; this.runway.material.emissive.set(w === 'schnee' ? 0x8b979f : 0); this.runway.material.color.set(w === 'schnee' ? 0xffffff : w === 'regen' ? 0x9aa0a4 : 0xffffff);
    const sn = w === 'schnee'; this.grass.color.set(sn ? 0xffffff : 0xffffff); this.grass.emissive.set(sn ? 0xb9c4ca : 0); this.grass.emissiveIntensity = sn ? .75 : 0; this.leaf.emissive.set(sn ? 0x93a0a6 : 0); this.hill.color.set(sn ? 0xd6dee2 : 0x7c8f66); this.glass.emissive.set(w === 'nacht' ? 0xffc873 : 0x9fc0c8); this.glass.emissiveIntensity = w === 'nacht' ? 1.1 : .18;
  }

  /* ---------- Werk füllen ---------- */
  sync(S, liv) {
    this.syncHalls(S);
    const want = new Map(), put = (k, m, p, x, z, ry, grp) => want.set(k, { m, p, x, z, ry, grp });
    // Umbau: erst altes Flugzeug, dann grundiert, dann neu lackiert
    const conv = (k, m, p, x, z, ry, grp) => p < .3 ? put(k + 'a', { id: m.id, d: base(S, m.ref).d, old: oldLiv(S, m.ref) }, 1, x, z, ry, grp) : p < .78 ? put(k + 'b', m, .82, x, z, ry, grp) : put(k + 'c', m, 1, x, z, ry, grp);
    S.line.forEach((u, i) => { if (!u) return; const m = model(S, u.mid); (m.kit ? conv : put)('u' + u.n, m, u.p, LINE[i], 0, 0, this.line); }); S.big?.forEach((u, i) => { if (!u || i > 2) return; const m = model(S, u.mid); (m.kit ? conv : put)('u' + u.n, m, u.p, BIG[i], 0, 0, this.line); }); S.mega?.forEach((u, i) => { if (!u || i > 2) return; const m = model(S, u.mid); (m.kit ? conv : put)('u' + u.n, m, u.p, MEGA[i], 0, 0, this.line); });
    const last = [...S.models].reverse().find(m => ['dev', 'proto', 'test', 'cert'].includes(m.phase)); this.bigProto = last ? sizeOf(last.d) : 0;
    S.models.forEach(m => { if (m.phase === 'proto' && m.paid) (m.kit ? conv : put)('p' + m.id, m, m.p * .999, PX[sizeOf(m.d)], 0, 0, this.stand); else if (m.phase === 'test' && m.at === 'home' && !(m.job && m.job.phase === 'ferry') || m.phase === 'cert') put('p' + m.id, m, 1, PX[sizeOf(m.d)] + (m.id % 2) * 3, PZ[sizeOf(m.d)], -.5, this.stand); });
    let i = 0, b = 0, c2 = 0; for (const m of S.models) if (sizeOf(m.d) === 2) { for (let k = 0; k < Math.min(2, S.stock[m.id] || 0) && c2 < 3; k++) put('s' + m.id + k, m, 1, 672 + c2++ * 84, 112, -.5, this.park); } else if (isBig(m.d)) { for (let k = 0; k < Math.min(2, S.stock[m.id] || 0) && b < 3; k++) put('s' + m.id + k, m, 1, 365 + b++ * 42, 52, -.5, this.park); } else for (let k = 0; k < Math.min(3, S.stock[m.id] || 0); k++) if (i < 5) put('s' + m.id + k, m, 1, -44 + i++ * 22, 30, -.6, this.park);
    S.frames.filter(f => !isBig(base(S, f.ref).d)).slice(0, 5 - i).forEach((f, j) => put('f' + f.id, { id: f.id, d: base(S, f.ref).d, old: oldLiv(S, f.ref) }, 1, 44 - j * 24, 31, -.6, this.park));
    for (const [k, o] of this.pool) if (!want.has(k) || want.get(k).grp !== o.grp) { o.grp.remove(o.g); o.g.userData.dispose(); this.pool.delete(k); }
    for (const [k, w] of want) { let o = this.pool.get(k); if (!o) { const g = buildPlane(w.m.d, { ...(w.m.old || liv), lod: 1, reg: 'EF-' + String(w.m.id).padStart(3, '0') }); o = { g, grp: w.grp, st: -1, mid: w.m.id }; w.grp.add(g); this.pool.set(k, o); g.position.x = w.x; }
      o.tx = w.x + w.m.d.len * .1; o.g.position.z = w.z; o.g.rotation.y = w.ry; const q = Math.floor(w.p * 60); if (q !== o.st) { o.st = q; o.g.userData.stage(w.p >= 1 ? 1 : w.p); } }
  }

  /* ---------- Kamera ---------- */
  goto(mode, now) {
    const st = mode === 'design' || mode === 'engine'; if (mode !== 'engine') this.clearEngine(); this.mode = st ? 'design' : mode; let p, t, d = 20;
    if (mode === 'engine') { const y = this.en ? this.en.position.y : 2; t = V(0, y, 0); p = V(5.6, y + 2.8, 10.2); } else
    if (mode === 'design' && this.ds) { d = Math.max(this.ds.span, this.ds.len) * 1.72; t = V(0, 1.4, 0); p = V(d * .72, d * .42, d * .72); }
    else if (mode === 'bau') { t = V(-62, 0, -10); p = V(0, 150, 262); }
    else if (mode === 'proto' && this.bigProto === 2) { t = V(585, 5, 30); p = V(680, 48, 205); }
    else if (mode === 'proto' && this.bigProto) { t = V(316, 3, 12); p = V(368, 27, 96); }
    else if (mode === 'proto') { t = V(-78, 2, 4); p = V(-52, 15, 44); }
    else { t = V(4, 3, -9); p = V(36, 32, 82); }
    const ar = (innerWidth - this.inset.r) / Math.max(1, innerHeight - this.inset.b - 60); if (ar < 1) p.sub(t).multiplyScalar(Math.min(1.9, mode === 'design' ? .98 / ar : .8 / ar + .2)).add(t); // schmaler Bildausschnitt
    if (now || st !== (this.was === 'design')) { this.cam.position.copy(p); this.ctl.target.copy(t); this.fly = null; } else this.fly = { p, t }; this.was = st ? 'design' : mode; this.ctl.enabled = true;
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1 : 1.75)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.view(); }
  view() { const w = innerWidth, h = innerHeight, f = this.flight || this.walk?.on; const x = f ? 0 : this.inset.r / 2, y = f ? 0 : this.inset.b / 2; this.cam.setViewOffset(w, h, x, y, w, h); this.cam.updateProjectionMatrix(); }
  setInset(r, b) { if (r !== this.inset.r || b !== this.inset.b) { this.inset = { r, b }; this.view(); } }

  /* ---------- Testflug ---------- */
  // Bodentests: Biegetest, Kältetest, Evakuierung
  startGround(m, liv, test, cond, result, done) {
    this.keep = this.w; this.setWeather(cond); const g = buildPlane(m.d, { ...liv, reg: 'EF-' + String(m.id).padStart(3, '0') }), x = new THREE.Group(); this.air.add(g, x); const cx = sizeOf(m.d) === 2 ? 585 : -20, cz = sizeOf(m.d) === 2 ? 112 : 40; g.position.set(cx, g.position.y, cz); const yel = new THREE.MeshStandardMaterial({ color: 0xe8b62c, roughness: .7 }), u = g.userData, hs = u.span / 2, f = { g, x, cz, gy: g.position.y, ground: test, t: 0, T: { biege: 15, kaelte: 14, evak: 17 }[test], test, cond, result, done, spd: 0, thr: 0, pos: V(0, 0, 0), ppl: [], jk: [], mo: m.d };
    if (test === 'biege') for (const s of [1, -1]) for (const k of [.45, .7, .95]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .5), yel); o.castShadow = true; o.userData = { z: s * hs * k, k }; x.add(o); f.jk.push(o); }
    if (sizeOf(m.d) === 2) this.stand.visible = false; if (test === 'evak') { u.door('evak'); const d = u.doorAt, run = d.y + f.gy, mat = [0x3d5c74, 0x8a5a3a, 0x5b6b4a, 0xb8442e, 0xd8d2c0].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 })), sk = new THREE.MeshStandardMaterial({ color: 0xd6a47e }), bg = new THREE.CapsuleGeometry(.24, .9, 3, 8), hg = new THREE.SphereGeometry(.17, 10, 8); f.d = { x: g.position.x + d.x, y: run, z: d.z, run: run * 1.25 };
      const len = Math.hypot(run, f.d.run), sl = new THREE.Mesh(new THREE.BoxGeometry(1.1, .22, len), yel); sl.castShadow = true; sl.position.set(f.d.x, run / 2, cz - d.z - f.d.run / 2); sl.rotation.x = -Math.atan2(run, f.d.run); x.add(sl);
      for (let i = 0; i < 26; i++) { const p = new THREE.Group(), b = new THREE.Mesh(bg, mat[i % 5]), h = new THREE.Mesh(hg, sk); b.position.y = .75; h.position.y = 1.55; b.castShadow = true; p.add(b, h); p.visible = false; p.userData = { a: (i % 9 - 4) * .22, s: i }; x.add(p); f.ppl.push(p); } }
    this.flight = f; this.ctl.enabled = false; this.view(); if (test === 'kaelte') this.snd?.(true);
  }
  stepGround(dt) {
    const f = this.flight, g = f.g, u = g.userData, t = f.t += dt, c = this.cam, big = Math.max(u.len, u.span), bad = f.result !== 'ok', hs = u.span / 2; let a = .9 + t * .05, h = .3, r = 1.25;
    if (f.test === 'biege') { const q = smooth(t, 2, 10.5), top = hs * .24, brk = bad && t > 9.5; let b = top * (brk ? .62 + .06 * Math.sin(t * 30) * Math.exp(-(t - 9.5) * 2) : q); if (t > 12 && !bad) b = top * (1 - smooth(t, 12, 15) * .9); u.bend(b + (t > 7 && !brk ? Math.sin(t * 40) * .008 : 0)); for (const o of f.jk) { const y = f.gy + u.wy + b * o.userData.k ** 2 - .12; o.scale.y = Math.max(.1, y); o.position.set(g.position.x + u.len * .4 - u.len * .46, y / 2, f.cz + o.userData.z); } f.hud = `${Math.round(b / top * 150)} % Last`; a = .25 + t * .03; h = .16; }
    if (f.test === 'kaelte') { f.thr = t < 5 ? 0 : t < 8 ? (bad ? (Math.sin(t * 9) > .2 ? .25 : 0) : .2 * smooth(t, 5, 8)) : bad ? .12 : smooth(t, 8, 11); u.spin(f.thr ? .1 + f.thr * .9 : 0); this.snd?.(f.thr > 0, f); f.hud = `−38 °C · ${f.thr > .5 ? 'läuft' : t < 5 ? 'eine Nacht im Frost' : 'Startversuch'}`; }
    if (f.test === 'evak') { const d = f.d; let out = 0; for (const p of f.ppl) { const q = t - 1.5 - p.userData.s * (bad ? .55 : .42); p.visible = q > 0; if (q <= 0) continue; out++; const s = Math.min(1, q / 1.1); if (s < 1) p.position.set(d.x + p.userData.a * .5, d.y * (1 - s), f.cz - d.z - d.run * s); else { const w = (q - 1.1) * 3.4; p.position.set(d.x + p.userData.a * (1 + w * .9), Math.abs(Math.sin(q * 11)) * .08, f.cz - d.z - d.run - w); } } f.hud = `${Math.min(90, Math.round(t * (bad ? 5.6 : 4.7)))} s`; a = -2.35 + t * .03; h = .3; r = .95; }
    if (f.test !== 'kaelte') this.snd?.(true, f);
    const e = g.position; c.position.set(e.x + Math.cos(a) * big * r, Math.max(1.5, big * h), e.z + Math.sin(a) * big * r); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(e.x - (f.test === 'evak' ? u.len * .1 : 0), f.gy * .8, e.z); if (t >= f.T) this.endFlight();
  }
  startFlight(m, liv, test, cond, result, done) {
    if (['biege', 'kaelte', 'evak'].includes(test)) return this.startGround(m, liv, test, cond, result, done);
    this.keep = this.w; this.setWeather(cond); const g = buildPlane(m.d, { ...liv, reg: 'EF-' + String(m.id).padStart(3, '0') }); this.air.add(g); const gy = g.position.y;
    let ex = null; if (test === 'schau') { ex = new THREE.Group(); const n = 90, cg = new THREE.CapsuleGeometry(.24, .95, 3, 7), hg = new THREE.SphereGeometry(.16, 8, 6), cols = [0xb8442e, 0x3b6a8c, 0xe2b23a, 0x5b6b4a, 0xf1efe6, 0x8a5a3a], body = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: .9 }), n), head = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ color: 0xd6a47e, roughness: .9 }), n), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const a = (i * 7919 % 97) / 97, b = (i * 6131 % 89) / 89; o.position.set(-170 + a * 150, .72, RZ + 36 + b * 9); o.updateMatrix(); body.setMatrixAt(i, o.matrix); body.setColorAt(i, c.setHex(cols[i % 6])); o.position.y = 1.55; o.updateMatrix(); head.setMatrixAt(i, o.matrix); } body.castShadow = true; ex.add(body, head);
      for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(6, 3.2, 4), new THREE.MeshStandardMaterial({ color: cols[i % 3], roughness: .8 })), w = new THREE.Mesh(new THREE.BoxGeometry(8, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xf3f2ec, roughness: .9 })); t.rotation.y = Math.PI / 4; t.position.set(-175 + i * 38, 4.2, RZ + 58); w.position.set(-175 + i * 38, 1.3, RZ + 58); t.castShadow = w.castShadow = true; ex.add(t, w); } this.air.add(ex); }
    const fm = film(m.d, m.s, g.userData, test, cond, result, 1 + (m.id * 7 + test.length * 13 + (this.fn = (this.fn || 0) + 1)) % 97), pf = new THREE.Group(); this.air.add(pf);
    this.flight = { mo: m.d, g, x: ex, pf, film: fm, heli: !!m.d.heli, gy, T: fm.T, t: 0, test, cond, result, done, cut: -1, ping: [], cgx: m.d.heli ? 0 : fm.k.main + fm.k.xn / 9, spd: 0, thr: 0, look: V(0, 0, 0), cv: V(0, 0, 0), cp: V(0, 0, 0), hdg: 0 }; this.ctl.enabled = false; this.view(); this.snd?.(true);
  }
  endFlight() { const f = this.flight; if (!f) return; if (f.bench) return this.endBench(); this.flight = null; this.park.visible = this.stand.visible = true; this.air.remove(f.g); if (f.pf) { this.air.remove(f.pf); for (const o of f.pf.children) o.material.dispose(); } if (f.x) { this.air.remove(f.x); f.x.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } f.g.userData.dispose(); this.setWeather(this.keep); this.cam.up.set(0, 1, 0); this.snd?.(false); this.goto('proto', true); this.view(); f.done(); }
  stepFlight(dt) {
    if (this.flight.bench) return this.stepBench(dt); if (this.flight.ground) return this.stepGround(dt);
    const f = this.flight, g = f.g, u = g.userData; f.t += dt; if (f.t >= f.T) return this.endFlight(); const P = lage(f.film, f.t), w = P.w, s = P.s, t = P.t, neu = P.i !== f.i, pos = V(w[0], w[1], w[2] + RZ), k = f.film.k;
    // Lage: um den Schwerpunkt gedreht, nicht um die Rumpfmitte
    g.rotation.order = 'YZX'; g.rotation.set(w[4], w[5], w[3]); g.position.copy(pos).sub(V(f.cgx, 0, 0).applyEuler(g.rotation)); f.spd = w[6]; f.thr = w[7]; f.boden = w[9] > 0; f.hoch = Math.max(0, w[1] - (s.art === 'bauch' ? k.belly : k.hc)); f.art = s.art; u.spin(f.heli ? .1 + w[7] * .55 : .15 + w[7] * .9); u.gearQ ? u.gearQ(s.art === 'bauch' ? 0 : w[8]) : u.gearUp?.(s.art === 'bauch' || w[8] < .5);
    const fw = V(Math.cos(w[5]), 0, -Math.sin(w[5])), vel = fw.clone().multiplyScalar(w[6]); for (const e of s.ev) if (!neu && e[1] > f.ts && e[1] <= t) { f.ping.push(e); if (e[0] === 'rad' || (e[0] === 'auf' && s.art === 'bauch')) for (const z of [1, -1]) for (let i = 0; i < 4; i++) this.puff(pos.clone().add(V(-k.len * .04 - i * .5, -k.hc + .3, 0)).add(V(0, 0, z * k.zm)), .5 + k.len * .035, s.art === 'bauch' ? 0x8a7a58 : 0xdfe3e4, .55, vel.clone().multiplyScalar(.12 + i * .05)); } f.ts = t;
    if (s.art === 'bauch' && f.boden && w[6] > 4) this.puff(pos.clone().add(V(-k.len * .2, -k.belly + .2, (Math.random() - .5) * k.len * .12)), .9 + k.len * .05, 0x8a7a58, .5, vel.clone().multiplyScalar(.25)); if (s.art === 'not' && t > 2.3 || (s.art === 'bauch' && !f.boden)) if (Math.random() < dt * 26) this.puff(pos.clone().add(V(0, k.hc * .15, 0)), .7 + k.len * .03, 0x2a2b2c, .6, vel.clone().multiplyScalar(.55)); this.puffs(f, dt);
    // Landescheinwerfer: von vorn gesehen hell, im Dunst weithin sichtbar
    f.ls ??= [1, -1].map(z => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.lights.material.map, color: 0xfff3d6, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); o.position.set(f.heli ? k.len * .3 : k.len * .12, -k.hc * .25, z * Math.min(u.span * .12, 3.4)); g.add(o); return o; }); { const z = this.cam.position.clone().sub(pos), l = z.length(), v = C((z.dot(fw) / l - .55) * 2.2, 0, 1), an = A0(s.art) || this.w === 'nacht'; for (const o of f.ls) { o.visible = an && v > .01; o.material.opacity = v * (this.w === 'klar' ? .6 : 1); o.scale.setScalar((.22 + l * .0022) * (.6 + v)); } }
    /* Kamera: geführt wie von Hand, mit Trägheit */
    const c = this.cam, big = Math.max(k.len, u.span), ev = n => s.ev.find(e => e[0] === n), rot = ev('rot')?.[1] ?? ev('stop')?.[1] ?? 99, ab = ev('ab')?.[1] ?? 99, td = ev('auf'), tt = td?.[1] ?? 99, B = s.B, at = q => B[C(Math.round(q * 60), 0, B.length - 1)], A = s.art;
    let cut, art, off, fix, mn = 5, rate = 1.3;
    if (A === 'start') { cut = t < rot - 2.2 ? 0 : t < ab + 1.3 ? 1 : 2; if (cut === 0) off = V(big * 1.25, big * .1 + 1, big * .95); else if (cut === 1) off = V(-big * .25, big * .13 + 1, big * 1.5); else { const q = at(ab + 4.4); fix = V(q[0], 2.2, RZ + 22 + big * .5); } }
    else if (A === 'abbruch') { const e = ev('stop')?.[1] ?? 8; cut = t < e - 1.6 ? 0 : t < e + 3.2 ? 1 : 2; if (cut === 0) off = V(big * 1.25, big * .1 + 1, big * .95); else if (cut === 1) off = V(big * .55, big * .1 + 1, big * 1.35); else { const q = B[B.length - 1]; fix = V(q[0] + big * 1.3, 2.3, RZ + 14 + big * .5); } }
    else if (A === 'landung') { cut = t < tt - 1.5 ? 0 : t < tt + 3.4 ? 1 : 2; if (cut === 0) fix = V((td?.[2] ?? 0) + 70 + big * 1.6, 2.4, RZ + 15 + big * .4); else if (cut === 1) { off = V(big * .35, big * .06 + 1, big * 1.3); rate = 2.4; } else { const q = at(tt + 7); fix = V(q[0], 2.3, RZ + 20 + big * .45); } }
    else if (A === 'bauch') { cut = 0; const q = at(tt + 1.6); fix = V(q[0] + big * .8, 3, RZ + q[2] + 26 + big * .5); } else if (A === 'vorbei' || A === 'steil') { cut = 0; fix = V(-95, 2.1, RZ + 52); mn = 11; }
    else if (A === 'hab') { cut = t < 8.2 ? 0 : 1; fix = cut ? V(-280, 2.2, RZ + 34) : V(-380 + big * 1.15, 1.9, RZ + big * 1.05); } else if (A === 'hauf') { cut = 0; const q = B[B.length - 1]; fix = V(q[0] + big * 1.4, 2.2, RZ + q[2] + big * 1.2); }
    else { cut = t < s.T * .55 ? 0 : 1; art = 1; } cut += P.i * 10; const first = neu || cut !== f.cut; f.cut = cut; f.i = P.i; const ease = q => 1 - Math.exp(-dt * q);
    if (first) { f.look.copy(pos); f.hdg = w[5]; f.cv.copy(vel); } f.cv.lerp(vel, ease(2.2)); f.look.lerp(pos, ease(7)).addScaledVector(f.cv, dt * .86);
    if (fix) c.position.copy(fix); else if (off) { const z = pos.clone().add(off).setY(Math.max(1.3, pos.y - k.hc + off.y)); if (first) f.cp.copy(z); f.cp.addScaledVector(f.cv, dt).lerp(z, ease(rate)); c.position.copy(f.cp); }
    else if (art) { let d = w[5] - f.hdg; d = Math.atan2(Math.sin(d), Math.cos(d)); f.hdg += d * ease(.55); const a = (cut % 10 ? 2.75 : .62) + t * .035, q = V(Math.cos(a) * big * 1.9, big * (cut % 10 ? .5 : -.12), Math.sin(a) * big * 1.9).applyAxisAngle(V(0, 1, 0), f.hdg).add(pos); if (first) f.cp.copy(q); f.cp.addScaledVector(f.cv, dt).lerp(q, ease(1.6)); c.position.copy(f.cp); }
    const ds = c.position.distanceTo(pos), fov = C(Math.atan(big * (fix ? .95 : .75) / Math.max(5, ds)) * 114.6, mn, fix ? 46 : 44); if (first) f.fov = fov; f.fov += (fov - f.fov) * ease(3); const sh = f.fov * .00035 * (1 + Math.min(3, 40 / ds) * f.thr); c.fov = f.fov; c.updateProjectionMatrix(); c.lookAt(f.look.x + Math.sin(f.t * 1.7) * sh * ds, f.look.y + big * .04 + Math.sin(f.t * 2.3 + 1) * sh * ds, f.look.z + Math.sin(f.t * 1.3) * sh * ds); this.snd?.(true, f); f.ping.length = 0;
  }
  // Rauch und Staub
  puff(p, r, col, al, v) { const f = this.flight; let o = f.pf.children.length < 48 ? null : f.pf.children.find(q => !q.visible); if (!o) { if (f.pf.children.length >= 48) return; o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.lights.material.map, transparent: true, depthWrite: false })); f.pf.add(o); } o.visible = true; o.material.color.setHex(col); o.position.copy(p); o.userData = { a: 0, r, al, v, w: Math.random() * .6 + .4 }; }
  puffs(f, dt) { for (const o of f.pf.children) if (o.visible) { const d = o.userData; d.a += dt / 1.7; if (d.a >= 1) { o.visible = false; continue; } d.v.multiplyScalar(1 - dt * 2); o.position.addScaledVector(d.v, dt); o.position.y += dt * d.w * .9; o.scale.setScalar(d.r * (1 + d.a * 4.5)); o.material.opacity = d.al * (1 - d.a) ** 1.4; } }

  /* ---------- Bild ---------- */
  frame(speed) {
    const dt = Math.min(.05, this.clock.getDelta()); this.t += dt; const t = this.t;
    if (this.flight) this.stepFlight(dt); else if (this.walk?.on) this.walk.step(dt); else {
      if (this.cam.fov !== 42) { this.cam.fov = 42; this.cam.updateProjectionMatrix(); }
      if (this.fly) { const k = 1 - Math.exp(-dt * 3.2); this.cam.position.lerp(this.fly.p, k); this.ctl.target.lerp(this.fly.t, k); if (this.cam.position.distanceTo(this.fly.p) < .4) this.fly = null; }
      this.ctl.update(); if (this.cam.position.y < 1) this.cam.position.y = 1;
    }
    if ((this.mode === 'design' && !this.flight) || this.flight?.bench) { if (this.en && !this.flight) this.en.userData.spin(.02); if (this.flight) { this.r.render(this.studio, this.cam); return; } if (this.dp) this.dp.userData.spin(this.windOn ? .5 : .012); if (this.wind) this.wind.material.uniforms.t.value = t; this.r.render(this.studio, this.cam); return; }
    for (const o of this.pool.values()) { o.g.position.x = L(o.g.position.x, o.tx, C(dt * 1.5, 0, 1)); }
    for (const p of this.people) { const u = p.userData; if (this.walk?.on && u.face) { let q = u.face.a - p.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); p.rotation.y += q * C(dt * 7, 0, 1); continue; } if (u.work) { p.position.y = .1 + Math.abs(Math.sin(t * 2 + u.p)) * .04 * (speed ? 1 : 0); p.rotation.y = Math.sin(t * .5 + u.p) * .8 + (u.z > 0 ? 1.57 : -1.57); } else { const a = t * .22 + u.p; p.position.x = u.x + Math.sin(a) * 6; p.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; } }
    this.clouds.position.x = (t * 2.2) % 900 - 450; this.sock.rotation.set(0, .3 + Math.sin(t * .7) * .15, -.15 + Math.sin(t * 2) * .06);
    const c = this.cam.position, f = this.flight ? this.flight.g.position : this.walk?.on ? this.walk.pos : this.ctl.target; this.sun.target.position.set(f.x, 0, f.z); this.sun.position.set(f.x + 90, 150, f.z + 110); this.sky.position.set(c.x, 0, c.z);
    for (const [o, v, h] of [[this.snow, 5, 60], [this.rain, 42, 60]]) if (o.visible) { o.position.set(c.x, c.y - 30 - 0, c.z); const a = o.geometry.attributes.position, s = o === this.rain ? 2 : 1; for (let i = 0; i < a.count; i += s) { let y = a.getY(i) - v * dt; if (y < 0) y += h; a.setY(i, y); if (s === 2) a.setY(i + 1, y + 1.3); else a.setX(i, a.getX(i) + Math.sin(t + i) * .012); } a.needsUpdate = true; }
    this.r.render(this.scene, this.cam);
  }
}
export function oldLiv(S, ref) { if (ref[0] === 'm') return { color: S.color, color2: S.color2 }; return base(S, ref).mil ? { base: '#6d7350', color: '#4f5639', color2: '#d9cf9c' } : ref === 't:m7' ? { base: '#c4ccce', color: '#7a2f2a', color2: '#33474f' } : { base: '#dccfa8', color: '#56705a', color2: '#7d4a2c' }; }
const model = (S, id) => S.models.find(m => m.id === id);
