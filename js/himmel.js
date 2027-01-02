// Himmel, Wolken, Sterne und die Spiegelungen, die daraus entstehen. Dazu Regen und Schneefall auf der Grafikkarte.
import * as THREE from '../vendor/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Kachelbare Rauschtextur: r große Formen, g mittlere, b Knubbel (Zellen), a fein
export function rauschen(N = 256) {
  let sd = 91; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, K = [];
  const gitter = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return (u, v) => { u *= n; v *= n; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), A = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n]; return (A(x, y) * (1 - s) + A(x + 1, y) * s) * (1 - t) + (A(x, y + 1) * (1 - s) + A(x + 1, y + 1) * s) * t; }; };
  const fbm = (n, o) => { const L = Array.from({ length: o }, (_, i) => gitter(n << i)); return (u, v) => { let s = 0, a = .5, q = 0; for (const l of L) { s += l(u, v) * a; q += a; a *= .52; } return s / q; }; };
  const zelle = n => { const P = Array.from({ length: n * n }, () => [R(), R()]); return (u, v) => { u *= n; v *= n; const x = Math.floor(u), y = Math.floor(v); let m = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((y + j + n) % n) * n + (x + i + n) % n], a = x + i + p[0] - u, b = y + j + p[1] - v; m = Math.min(m, a * a + b * b); } return 1 - Math.sqrt(m); }; };
  const z1 = zelle(7), z2 = zelle(16), z3 = zelle(34); K.push(fbm(4, 6), fbm(13, 4), (u, v) => z1(u, v) * .58 + z2(u, v) * .28 + z3(u, v) * .14, fbm(44, 2));
  const d = new Uint8Array(N * N * 4); K.forEach((f, k) => { const a = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = f(x / N, y / N); const s = Float32Array.from(a).sort(), lo = s[s.length * .01 | 0], hi = s[s.length * .99 | 0]; for (let i = 0; i < a.length; i++) d[i * 4 + k] = Math.max(0, Math.min(255, (a[i] - lo) / (hi - lo) * 255)); });
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// Farben in linearem Licht; Tonwertkurve kommt am Ende der Bildkette dazu
export const LOOKS = {
  klar: { oben: [.075, .235, .62], unten: [.52, .68, .84], dunst: [.63, .73, .82], sonne: [1, .86, .66], sk: 1, dir: [110, 92, 100], si: 4.1, hi: .55, env: .8, deck: .5, hell: [1.25, 1.22, 1.16], schatten: [.47, .55, .68], fog: 10500, puffs: 21, ex: .92 },
  wolkig: { oben: [.16, .29, .5], unten: [.56, .64, .71], dunst: [.6, .66, .71], sonne: [1, .92, .8], sk: .55, dir: [110, 110, 100], si: 2.5, hi: .75, env: .9, deck: .68, hell: [1, .99, .97], schatten: [.4, .46, .55], fog: 6000, puffs: 26, ex: .95 },
  regen: { oben: [.13, .16, .19], unten: [.27, .31, .335], dunst: [.27, .31, .335], sonne: [.75, .84, .9], sk: 0, dir: [70, 150, 80], si: .75, hi: .8, env: 1, deck: 1.15, hell: [.4, .44, .47], schatten: [.15, .18, .21], fog: 1500, puffs: 0, ex: 1 },
  schnee: { oben: [.38, .44, .5], unten: [.62, .67, .71], dunst: [.63, .68, .72], sonne: [.95, .97, 1], sk: .12, dir: [90, 120, 90], si: 1.25, hi: .7, env: .8, deck: .95, hell: [.78, .82, .86], schatten: [.46, .52, .58], fog: 1250, puffs: 0, ex: .9 },
  nacht: { oben: [.0022, .0042, .0125], unten: [.0125, .0185, .034], dunst: [.0085, .0125, .023], sonne: [.5, .63, 1], sk: 0, dir: [-90, 120, 95], si: .5, hi: .11, env: 1.15, deck: .4, hell: [.03, .038, .058], schatten: [.006, .008, .015], fog: 4200, puffs: 9, nacht: 1, ex: 1.25 },
};
const KOPF = 'precision highp float;varying vec3 p;uniform vec3 a,b,c,hell,schatten,s;uniform float deck,sk,nacht,t,erde;uniform sampler2D nz;';
const HIMMEL = KOPF + `
float h21(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float dichte(vec2 u){vec4 n=texture2D(nz,u),m=texture2D(nz,u*3.1+.37);return n.r*.5+n.b*.2+m.g*.2+m.b*.1;}
void main(){
  vec3 d=normalize(p);float h=d.y,q=max(h,0.);
  vec3 col=mix(b,a,pow(clamp(q*1.25,0.,1.),.55));float sd=max(dot(d,s),0.);
  col+=c*sk*(pow(sd,5.)*.1+pow(sd,42.)*.3+pow(sd,420.)*.9);
  float sonne=smoothstep(.99955,.9998,sd)*sk*22.;
  if(nacht>.5){
    vec2 g=vec2(atan(d.z,d.x)*58.,asin(clamp(h,-1.,1.))*70.);vec2 i=floor(g),f=fract(g)-.5;float r=h21(i);vec2 o=(vec2(h21(i+7.),h21(i+13.))-.5)*.7;
    float st=step(.8,r)*smoothstep(.11*(.35+r*.65),0.,length((f-o)*vec2(cos(asin(h)),1.)));
    float milch=pow(max(0.,1.-abs(dot(d,normalize(vec3(.5,.45,-.74))))*3.2),2.)*texture2D(nz,g*.011).r;
    col+=vec3(.75,.85,1.)*st*pow((r-.8)*5.,3.)*1.5*(.75+.25*sin(t*2.5+r*90.))*smoothstep(.02,.25,h)+vec3(.011,.014,.024)*milch*smoothstep(0.,.3,h);
    vec3 mo=s;float md=dot(d,mo);float sch=smoothstep(.99975,.99982,md);vec3 mx=normalize(cross(mo,vec3(0.,1.,0.))),my=cross(mx,mo);vec2 mu=vec2(dot(d,mx),dot(d,my))*24.;
    col=mix(col,vec3(1.,.96,.86)*(1.1+.5*texture2D(nz,mu).r),sch);col+=vec3(.05,.065,.1)*pow(max(md,0.),260.)+vec3(.012,.016,.027)*pow(max(md,0.),16.);
  }
  float wo=0.;
  if(h>.004){
    vec2 u=d.xz/(h+.11);vec2 w=u*.085+vec2(t*.00045,t*.00018);
    float n=dichte(w),n2=dichte(w+s.xz*.016),lo=1.-deck*.86;wo=smoothstep(lo,lo+.2,n)*smoothstep(.004,.11,h);
    float li=clamp(.52+(n-n2)*3.4-(n-lo)*.55*min(1.,deck),0.,1.);vec3 wc=mix(schatten,hell,li);wc+=c*sk*pow(sd,9.)*(1.-wo)*.9;
    wc=mix(b*1.02,wc,smoothstep(0.,.24,h));
    float ci=smoothstep(.45,.95,texture2D(nz,u*vec2(.02,.055)+.2).r)*(.28-.2*min(1.,deck))*smoothstep(.06,.4,h);
    col=mix(col,mix(hell,b,.25),max(0.,ci)*(1.-nacht));col=mix(col,wc,wo*.96);
  }
  col+=c*sonne*(1.-wo);
  if(erde>.5&&h<0.)col=mix(b*.8,mix(vec3(.1,.115,.055),vec3(.16),.35)*(nacht>.5?.03:1.)*(.35+.9*b.g),smoothstep(0.,-.1,h));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function himmel(nz) {
  const u = { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() }, hell: { value: new THREE.Vector3() }, schatten: { value: new THREE.Vector3() }, s: { value: V(0, 1, 0) }, deck: { value: 0 }, sk: { value: 0 }, nacht: { value: 0 }, t: { value: 0 }, erde: { value: 0 }, nz: { value: nz } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HIMMEL });
  const o = new THREE.Mesh(new THREE.SphereGeometry(4700, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}
export function setzen(u, k) { u.a.value.set(...k.oben); u.b.value.set(...k.unten); u.c.value.set(...k.sonne); u.hell.value.set(...k.hell); u.schatten.value.set(...k.schatten); u.s.value.set(...k.dir).normalize(); u.deck.value = k.deck; u.sk.value = k.sk; u.nacht.value = k.nacht || 0; }
// Umgebungslicht aus demselben Himmel, je Wetter einmal berechnet
export function umgebung(r, nz) {
  const pm = new THREE.PMREMGenerator(r), merk = {}; return w => { if (merk[w]) return merk[w]; const s = new THREE.Scene(), o = himmel(nz); o.scale.setScalar(.01); setzen(o.material.uniforms, { ...LOOKS[w], sk: LOOKS[w].sk * .45 }); o.material.uniforms.erde.value = 1; s.add(o); const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; merk[w] = pm.fromScene(s, 0, .1, 100).texture; r.toneMapping = tm; o.geometry.dispose(); o.material.dispose(); return merk[w]; };
}
// Lichtzelt fürs Zeichenstudio: dunkles Blau mit hellen Leuchtbändern, damit Rundungen Glanzkanten bekommen
export function lichtzelt(r) {
  const s = new THREE.Scene(), M = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), M(0x3a6690, .55))); const P = (w, h, x, y, z, k, c = 0xfff6e8) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M(c, k)); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
  P(70, 9, 0, 34, 16, 7); P(70, 5, 0, 30, -22, 4.5, 0xdcecff); P(8, 30, 40, 12, 8, 3.2); P(8, 30, -40, 10, -8, 2.4, 0xbcd8ff); const f = new THREE.Mesh(new THREE.CircleGeometry(49, 24), M(0x16324c, .7)); f.rotation.x = -Math.PI / 2; f.position.y = -7; s.add(f); return new THREE.PMREMGenerator(r).fromScene(s, .015).texture;
}

// Haufenwolken aus weichen Flocken, die immer zur Kamera zeigen
export function wolken(nz, R) {
  const W = 26, J = 20, n = W * J, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; const o = new Float32Array(n * 3), e = new Float32Array(n * 4);
  for (let i = 0; i < W; i++) { const a = R() * 6.283, d = 520 + R() * 1900, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 300 + R() * 190 + d * .05, L = 70 + R() * 95; for (let k = 0; k < J; k++) { const f = (k + .5) / J * 2 - 1, kern = 1 - f * f, j = i * J + k, h = R() * R() * kern; o.set([x + f * L * 1.15 + (R() - .5) * 26, y + h * 62, z + (R() - .5) * 74 * (.4 + kern)], j * 3); e.set([(44 + R() * 42) * (.5 + .7 * kern), h, R(), i], j * 4); } }
  g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 3)); g.setAttribute('e', new THREE.InstancedBufferAttribute(e, 4)); g.instanceCount = n;
  const u = { nz: { value: nz }, hell: { value: V(1, 1, 1) }, schatten: { value: V(.5, .5, .5) }, dunst: { value: V(.5, .6, .7) }, s: { value: V(0, 1, 0) }, c: { value: V(1, 1, 1) }, t: { value: 0 }, fern: { value: 3000 }, al: { value: .9 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec3 o;attribute vec4 e;varying vec2 w;varying vec4 f;varying float di;varying vec3 r;uniform float t;void main(){w=uv;f=e;vec3 q=o;q.x=mod(q.x+t*(2.2+fract(e.w*.37)*1.2)+2500.,5000.)-2500.;vec4 v=viewMatrix*vec4(q,1.);float a=(e.z-.5)*1.6;v.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*e.x*vec2(1.7,1.25);di=length(v.xyz);r=q-cameraPosition;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'precision highp float;varying vec2 w;varying vec4 f;varying float di;varying vec3 r;uniform sampler2D nz;uniform vec3 hell,schatten,dunst,s,c;uniform float fern,al;void main(){vec2 p=w*2.-1.;float d=length(p);vec4 n=texture2D(nz,w*.34+f.zw*vec2(.71,.37));float k=n.b*.65+n.g*.35;float a=smoothstep(0.,.5,(1.-d)*1.2-(1.-k)*.62);if(a<.01)discard;float li=clamp(.34+f.y*1.15+p.y*.24+(k-.5)*.55,0.,1.);vec3 col=mix(schatten,hell,li);float sd=max(dot(normalize(r),s),0.);col+=c*pow(sd,10.)*(1.-a)*.8;float nb=smoothstep(fern*.12,fern*.95,di);col=mix(col,dunst,nb*.9);gl_FragColor=vec4(col,a*al*(1.-nb*.55)*smoothstep(8.,60.,di));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = -5; M.userData = { J, W }; return M;
}

// Regen und Schneefall: Bewegung rechnet die Grafikkarte
export function niederschlag(art, N) {
  const reg = art === 'regen', k = reg ? 2 : 1, p = new Float32Array(N * 3 * k), b = new Float32Array(N * k * 2); for (let i = 0; i < N; i++) { const x = Math.random() * 110, y = Math.random() * 60, z = Math.random() * 110, r = Math.random(); for (let j = 0; j < k; j++) { p.set([x, y, z], (i * k + j) * 3); b.set([j, r], (i * k + j) * 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('b', new THREE.BufferAttribute(b, 2)); const u = { t: { value: 0 }, mitte: { value: V(0, 0, 0) }, farbe: { value: new THREE.Color(1, 1, 1) } };
  const vs = `attribute vec2 b;uniform float t;uniform vec3 mitte;varying float vA;
#include <common>
void main(){
  vec3 q=position;${reg ? 'q.y-=t*(38.+b.y*9.);q.x+=t*2.6;' : 'q.y-=t*(2.6+b.y*2.);q.x+=t*(1.6+b.y)+sin(t*1.3+b.y*40.)*.5;q.z+=cos(t*1.1+b.y*60.)*.5;'}
  vec3 eck=mitte-vec3(55.,30.,55.);q=mod(q-eck,vec3(110.,60.,110.))+eck;${reg ? 'q.y+=b.x*(.75+b.y*.6);q.x-=b.x*.06;' : ''}
  vec3 transformed=q;vA=1.-smoothstep(30.,54.,length(q.xz-mitte.xz));
  #include <project_vertex>
  ${reg ? '' : 'gl_PointSize=clamp((1.1+b.y*1.5)*90./max(1.,-mvPosition.z),1.2,13.);'}
}`, fs = `uniform vec3 farbe;varying float vA;
#include <common>
void main() {
  ${reg ? 'float a=.2;' : 'float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d)*.85;'}
  gl_FragColor=vec4(farbe,a*vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false }), o = reg ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; return o;
}
