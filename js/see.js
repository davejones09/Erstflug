// Der See hinter der Startbahn: Wasser, Ufer, Kielwasser, Gischt und der Wasserplatz.
import * as THREE from '../vendor/three.module.min.js';
const C = THREE.MathUtils.clamp, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const WZ = -560, MITTE = [230, -610], RX = 1020, RZ = 285, HOEHE = .09; // Landebahn auf dem Wasser, Seemitte und Halbachsen
const ufer = a => 1 + .07 * Math.sin(a * 3 + .6) + .05 * Math.sin(a * 5 + 2.1) + .03 * Math.sin(a * 9 + 4) + .012 * Math.sin(a * 23);
// Abstand zum Ufer in Metern, im Wasser positiv
export const tiefe = (x, z) => { const u = (x - MITTE[0]) / RX, v = (z - MITTE[1]) / RZ, q = Math.hypot(u, v) || 1e-6, a = Math.atan2(v, u); return (ufer(a) - q) * RZ * 1.2; };

const FS = `precision highp float;
varying vec3 vW;varying float vU;uniform sampler2D nz,spiegel;uniform mat4 spM;uniform float t,sk,nacht,regen,schnee,wind,spAn,fog;uniform vec3 oben,unten,sonne,dir,dunst,hell;
vec2 ringe(vec2 p,float s){vec2 g=p*s,i=floor(g),f=fract(g)-.5;vec2 h=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5);float z=fract(t*(.9+h.x*.5)+h.y);vec2 o=f-(h-.5)*.5;float d=length(o);return o/max(d,.001)*sin((d-z*.42)*62.)*smoothstep(.07,0.,abs(d-z*.42))*(1.-z);}
void main(){
  vec2 g=vW.xz;vec3 vd=cameraPosition-vW;float di=length(vd);vd/=di;float nah=smoothstep(900.,30.,di);
  float wob=(texture2D(nz,g*.021).g-.5)*9.+(texture2D(nz,g*.11).r-.5)*2.;float u=vU+wob;
  vec2 n=vec2(0.);float e=.0045;
  #define W(f,vx,vz,k){vec2 p=g*f+vec2(vx,vz)*t;float h=texture2D(nz,p).g;n+=(vec2(texture2D(nz,p+vec2(e,0.)).g,texture2D(nz,p+vec2(0.,e)).g)-h)*k;}
  W(.011,.0045,.0022,2.2) W(.037,-.009,.011,2.) W(.13,.03,-.021,1.6*nah)
  n*=wind;if(regen>.5)n+=(ringe(g,1.3)+ringe(g+3.7,2.3))*.16*smoothstep(80.,8.,di);
  vec3 N=normalize(vec3(-n.x,1.,-n.y));N=normalize(mix(vec3(0.,1.,0.),N,mix(.35,1.,nah)));
  float nv=max(dot(N,vd),0.);float fr=.02+.98*pow(1.-nv,5.);vec3 r=reflect(-vd,N);r.y=abs(r.y);
  vec3 hi=mix(unten,oben,pow(clamp(r.y*1.25,0.,1.),.55));
  float berg=texture2D(nz,vec2(atan(r.z,r.x)*.31,.37)).r*.13+.035;hi=mix(mix(vec3(.05,.075,.04)*(.25+hell.g),dunst,.45)*mix(1.,.12,nacht),hi,smoothstep(berg-.02,berg+.03,r.y));
  float wo=smoothstep(.45,.75,texture2D(nz,r.xz/(r.y+.15)*.085+vec2(t*.00045,t*.00018)).r);hi=mix(hi,hell,wo*.45*smoothstep(.05,.3,r.y));
  float licht=max(dot(hell,vec3(.33)),.085);vec3 grund=mix(vec3(.016,.075,.085),vec3(.05,.17,.15),exp(-max(u,0.)*.05))*(licht*.85+.02);grund=mix(grund,vec3(.32,.29,.19)*licht*.6,exp(-max(u,0.)*.42));
  vec3 col=mix(grund,hi,fr);
  float gl=max(dot(r,dir),0.);col+=sonne*(sk*(pow(gl,900.)*26.+pow(gl,90.)*.35)+nacht*pow(gl,260.)*.7);
  if(spAn>.5){vec4 q=spM*vec4(vW,1.);vec4 s=texture2D(spiegel,q.xy/q.w+N.xz*vec2(.1,.22));col=mix(col,s.rgb/max(s.a,.001),s.a*clamp(fr*1.7+.12,0.,.85));}
  float sch=texture2D(nz,g*.16+t*.006).b;float br=smoothstep(3.4,0.,abs(u-1.1-sin(t*.7+wob)*.9))*smoothstep(.35,.7,sch)+smoothstep(.9,0.,abs(u-.3))*.7;
  float kr=smoothstep(.74,.9,texture2D(nz,g*.055+vec2(t*.01,0.)).g*.6+sch*.4)*smoothstep(1.1,1.9,wind);col=mix(col,vec3(.85)*licht+.015,clamp(br*.75+kr*.6*nah,0.,.9));
  // Strand und Schnee am Rand
  vec3 sand=mix(vec3(.42,.36,.24),vec3(.3,.27,.19),texture2D(nz,g*.07).g)*mix(.55,1.,smoothstep(0.,-3.5,u))*licht*.82;sand=mix(sand,vec3(.78,.83,.9)*licht,schnee*smoothstep(-1.,-4.,u));
  float na=smoothstep(.25,-.25,u);col=mix(col,sand,na);float al=u>0.?1.:smoothstep(-15.,-7.,u);
  col=mix(col,dunst,smoothstep(fog*.08,fog,di));gl_FragColor=vec4(col,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class See {
  constructor(welt) {
    this.w = welt; const s = welt.scene, nz = welt.nz, B = welt.boden.U, v3 = () => ({ value: V(0, 0, 0) });
    const u = this.u = { nz: { value: nz }, spiegel: B.spiegel, spM: B.spM, t: { value: 0 }, sk: { value: 1 }, nacht: { value: 0 }, regen: { value: 0 }, schnee: { value: 0 }, wind: { value: 1 }, spAn: { value: 0 }, fog: { value: 6000 }, oben: v3(), unten: v3(), sonne: v3(), dir: v3(), dunst: v3(), hell: v3() };
    const na = 160, nr = 14, p = [], d = [], ix = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * Math.PI * 2, q = j < 9 ? j / 9 * .9 : .9 + (j - 8) / 6 * .24, x = MITTE[0] + Math.cos(a) * RX * ufer(a) * q, z = MITTE[1] + Math.sin(a) * RZ * ufer(a) * q; p.push(x, HOEHE, z); d.push(tiefe(x, z)); }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ab', new THREE.Float32BufferAttribute(d, 1)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, vertexShader: 'attribute float ab;varying vec3 vW;varying float vU;void main(){vU=ab;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: FS })); this.m.renderOrder = -2; s.add(this.m);
    // Kielwasser: Band hinter dem Flugzeug, das breiter wird und verblasst
    const N = this.N = 220, kg = new THREE.BufferGeometry(), A = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * 2 * k), k); a.setUsage(THREE.DynamicDrawUsage); kg.setAttribute(n, a); return a; }; this.kp = A('position', 3); this.kq = A('q', 3); const ki = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ki.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } kg.setIndex(ki);
    this.ku = { nz: { value: nz }, t: u.t, licht: { value: 1 } }; this.k = new THREE.Mesh(kg, new THREE.ShaderMaterial({ uniforms: this.ku, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -24, vertexShader: 'attribute vec3 q;varying vec3 f;varying vec2 w;void main(){f=q;w=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec3 f;varying vec2 w;uniform sampler2D nz;uniform float t,licht;void main(){float a=abs(f.x),n=texture2D(nz,w*.13).b*.55+texture2D(nz,w*.41+t*.01).g*.45;float rand=smoothstep(.16,0.,abs(a-.84))*.8,mitte=smoothstep(.75,0.,a)*(1.-f.z*.75);float k=(rand+mitte)*f.y*smoothstep(f.z*.75,f.z*.75+.35,n+.12);if(k<.01)discard;gl_FragColor=vec4(vec3(.93,.96,.97)*licht,min(.9,k));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.k.frustumCulled = false; this.k.renderOrder = -1; this.k.visible = false; s.add(this.k); this.spur = [];
  }
  wetter(k, w) { const u = this.u; u.oben.value.set(...k.oben); u.unten.value.set(...k.unten); u.sonne.value.set(...k.sonne); u.dir.value.set(...k.dir).normalize(); u.dunst.value.set(...k.dunst); u.hell.value.set(...k.hell); u.sk.value = k.sk; u.nacht.value = k.nacht || 0; u.regen.value = w === 'regen' ? 1 : 0; u.schnee.value = w === 'schnee' ? 1 : 0; this.wind0 = { klar: .8, wolkig: 1.1, regen: 1.35, schnee: 1, nacht: .6 }[w] || 1; u.wind.value = this.wind0; u.fog.value = k.fog; this.ku.licht.value = Math.max(.05, k.hell[1] * .8); }
  leeren() { this.spur.length = 0; this.k.visible = false; this.u.wind.value = this.wind0; }
  // f: laufender Flug auf dem Wasser, k: Kennwerte, pos: Schwerpunkt
  schritt(f, dt, w, k, u, pos, neu) {
    const B = this.w.boden, g = B.gischt, v = w[6], T = this.u.t.value, fx = Math.cos(w[5]), fz = -Math.sin(w[5]), sx = -fz, sz = fx, boot = f.mo.wasser === 'boot', zb = boot ? 0 : k.zm, br = boot ? f.mo.dia * .5 : k.len * .04, R = Math.random, S = this.spur; if (neu) S.length = 0;
    this.u.wind.value = this.wind0 + (k.wh > .2 ? 1 : 0); g.visible = true; if (this.u.nacht.value || (!this.u.regen.value && !this.u.schnee.value)) B.gm.uniforms.farbe.value.set(.9, .95, .98).multiplyScalar(this.u.nacht.value ? .06 : .95); const nass = f.boden && dt > 0;
    if (S.length && (!nass || Math.hypot(pos.x - S[0].x, pos.z - S[0].z) > .9) || (!S.length && nass)) { const p = { x: pos.x - fx * k.len * .12, z: pos.z - fz * k.len * .12, sx, sz, t: T, s: nass ? C(v / 9, 0, 1) : 0, b: zb + br * 1.3 }; if (nass || S[0]?.s) S.unshift(p); if (S.length > this.N) S.length = this.N; }
    this.k.visible = S.length > 2; if (this.k.visible) { const P = this.kp, Q = this.kq; for (let i = 0; i < this.N; i++) { const q = S[Math.min(i, S.length - 1)], a = T - q.t, b = q.b + Math.min(a, 9) * .95, al = q.s * Math.exp(-a * .16) * C((S.length - i) / 20, 0, 1); for (const j of [0, 1]) { const e = j ? 1 : -1; P.setXYZ(i * 2 + j, q.x + q.sx * e * b, HOEHE + .03, q.z + q.sz * e * b); Q.setXYZ(i * 2 + j, e, al, C(a / 11, 0, 1)); } } P.needsUpdate = Q.needsUpdate = true; }
    if (!nass) { if (B.neu) { B.neu = false; for (const q of Object.values(B.a)) q.needsUpdate = true; } return; }
    // Spritzwasser seitlich an der Stufe, beim Verdrängen auch am Bug; Propeller zerstäuben die Oberfläche
    const schnell = C(v / k.vs, 0, 1), buckel = Math.exp(-(((v - k.vs * .38) / (k.vs * .24)) ** 2)), rate = (C((v - 3) / 9, 0, 1) * 70 + buckel * 110) * dt + R(); for (const z of boot ? [0] : [-zb, zb]) for (let i = 0; i < rate / (boot ? 1 : 2); i++) { const s = R() < .5 ? -1 : 1, vor = k.len * (R() * .24 * (1 - schnell * .7) - .04), hoch = 1.3 + v * (.05 + .07 * buckel) * (.5 + R()), q = v * (.1 + .13 * R()), vw = v * (.45 + .25 * R()); B.flocke(V(pos.x + fx * vor + sx * (z + s * br), HOEHE + .12, pos.z + fz * vor + sz * (z + s * br)), V(fx * vw + sx * s * q, hoch, fz * vw + sz * s * q), .6 + R() * .7, (.45 + k.len * .024) * (.6 + R() * .9), .34 + .2 * buckel); }
    if (w[7] > .5 && v < k.vs * .6) for (let i = 0; i < 26 * dt + R() - .5; i++) { const z = (R() - .5) * (k.span * .3); B.flocke(V(pos.x - fx * k.len * .1 * R() + sx * z, HOEHE + .1, pos.z - fz * k.len * .1 * R() + sz * z), V(-fx * 9 * R(), .8 + R(), -fz * 9 * R()), .7, 1 + R(), .13); }
    if (B.neu) { B.neu = false; for (const q of Object.values(B.a)) q.needsUpdate = true; }
  }
  platsch(pos, k, st, v, f) { const R = Math.random, boot = f.mo.wasser === 'boot', n = 46; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, z = (boot ? 0 : (i % 4 > 1 ? 1 : -1) * k.zm) + s * (boot ? f.mo.dia * .5 : .4); this.w.boden.flocke(V(pos.x - R() * k.len * .15, HOEHE + .1, pos.z + z), V(v * (.5 + R() * .4), 1.6 + R() * (2.2 + st * 2.4), s * (1.5 + R() * 4)), .5 + R() * .7, (.5 + k.len * .024) * (.5 + R()), .42); } }
  // Wasserplatz: Rampe, Steg, Werkstatt, Bojen
  hafen(g, B, m) {
    const x0 = 40, z0 = (() => { let z = -300; while (tiefe(x0, z) < 0 && z > -420) z -= 1; return z; })(), H = new THREE.Group(), { wall, trim, iron, glass, roof, platte } = m, holz = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .9 }), rot = new THREE.MeshStandardMaterial({ color: 0xd2482a, roughness: .55 }), b = (w, h, d, mm, x, y, z) => B(w, h, d, mm, x, y, z, H);
    b(20, 7, 14, wall, 34, 3.5, 18); b(21, .4, 15, roof, 34, 7.2, 18); b(9, 5, .3, iron, 30, 2.5, 10.9); for (let i = 0; i < 2; i++) b(2.4, 1.6, .15, glass, 38 + i * 3.4, 3.6, 10.95); b(4, 3, 4, trim, 50, 1.5, 14); b(4.4, .3, 4.4, rot, 50, 3.1, 14);
    const r = B(17, .3, 40, platte, 4, .02, -4, g); r.rotation.x = .012; B(12, .07, 150, platte, 4, .01, 92, g); // Rampe und Weg zur Startbahn
    for (let i = 0; i < 11; i++) { b(3, .14, 3.4, holz, 24, .78, 2 - i * 3.5); if (i % 2) for (const q of [-1.4, 1.4]) b(.24, 2.4, .24, holz, 24 + q, .3, 2 - i * 3.5); } b(16, .14, 3, holz, 32, .78, -36); for (const q of [27, 33, 39]) b(.24, 2.4, .24, holz, q, .3, -37.2);
    for (const [x, z] of [[-60, -70], [70, -70], [-60, -130], [200, -130], [330, -70], [200, -70]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.7, 16, 12), rot); o.position.set(x, .35, z); o.castShadow = true; H.add(o); }
    { const o = new THREE.Group(), q = (w, h, d, mm, x, y, z) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); c.position.set(x, y, z); c.castShadow = true; o.add(c); }; const ru = new THREE.Shape(); ru.moveTo(-3, -1); ru.lineTo(1.6, -1); ru.quadraticCurveTo(3, -.8, 3.6, 0); ru.quadraticCurveTo(3, .8, 1.6, 1); ru.lineTo(-3, 1); const rg = new THREE.ExtrudeGeometry(ru, { depth: .9, bevelEnabled: false }); rg.rotateX(-Math.PI / 2); const rm = new THREE.Mesh(rg, trim); rm.position.y = -.25; rm.castShadow = true; o.add(rm); q(1.7, 1.1, 1.3, trim, -.6, 1.2, 0); q(1.9, .12, 1.5, rot, -.6, 1.8, 0); q(.05, .6, 1.2, glass, .28, 1.35, 0); o.position.set(36, .05, -39.5); this.boot = o; H.add(o); }
    return { H, x: x0, z: z0 };
  }
}
