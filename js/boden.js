// Boden mit Nässe, Pfützen, Schnee und Spuren. Der Abgasstrahl wischt Wasser und Schnee weg und wirbelt sie auf.
import * as THREE from '../vendor/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = THREE.MathUtils.clamp;
const RZ = -150, KARTE = [-560, -215, 1660, 290]; // Ausschnitt der Wischkarte: x0, z0, Breite, Tiefe

const GLSL = `
varying vec3 vW;uniform sampler2D nz,karte,spiegel;uniform mat4 spM;uniform float uT,nass,regen,schnee,nacht,spAn,bahnL;uniform vec4 bl[4],bd[4];uniform vec3 schneeF;
float gPf,gSn,gFe,gWi;
vec2 ringe(vec2 p,float s){vec2 g=p*s,i=floor(g),f=fract(g)-.5;vec2 h=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5);float z=fract(uT*(.9+h.x*.5)+h.y);vec2 o=f-(h-.5)*.5;float d=length(o);float w=sin((d-z*.42)*62.)*smoothstep(.07,0.,abs(d-z*.42))*(1.-z);return o/max(d,.001)*w;}
// Strahl der Triebwerke: x Stärke, yz Richtung
vec3 strahl(vec2 g){vec3 r=vec3(0.);for(int i=0;i<4;i++){if(bl[i].w<.01)continue;vec2 d=bd[i].xy,o=g-bl[i].xy;float l=dot(o,d),q=dot(o,vec2(-d.y,d.x)),b=bd[i].w*.8+max(l,0.)*.16;float s=bl[i].w*smoothstep(-1.5,1.,l)*exp(-max(l,0.)/bd[i].z)*exp(-q*q/(b*b));r+=vec3(s,d*s);}return r;}
`;
// art: 0 Wiese, 1 Beton, 2 Startbahn, 3 Hallenboden
function einbau(m, U, art, tief) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    const hart = art > 0 ? '1.' : '0.';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 g=vW.xz;vec4 n1=texture2D(nz,g*.0093),n2=texture2D(nz,g*.063+.31),n3=texture2D(nz,g*.37);float fern=length(cameraPosition-vW);
  vec2 ku=(g-vec2(${KARTE[0].toFixed(1)},${KARTE[1].toFixed(1)}))/vec2(${KARTE[2].toFixed(1)},${KARTE[3].toFixed(1)});vec4 K=(ku.x>0.&&ku.x<1.&&ku.y>0.&&ku.y<1.)?texture2D(karte,ku):vec4(0.);vec3 st=strahl(g);gWi=st.x;
  ${art === 0 ? `vec4 n4=texture2D(nz,g*1.7),n5=texture2D(nz,g*vec2(5.3,4.1));float gr=mix(.72,1.22,n1.r)*mix(.86,1.12,n2.g)*mix(1.,mix(.72,1.2,n4.g*.55+n5.a*.45),smoothstep(70.,4.,fern));diffuseColor.rgb*=gr;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.28,1.06,.62),smoothstep(.55,.95,n1.b)*.5);`
      : `float gr=mix(.93,1.05,n2.r)*mix(.95,1.04,n3.a);diffuseColor.rgb*=gr;${art === 3 ? '' : 'diffuseColor.rgb*=mix(1.,.8,smoothstep(.62,.9,n1.g*.6+n2.b*.4));'}`}
  ${art === 2 ? `{float q=vW.z-(${RZ.toFixed(1)});float gu=exp(-q*q/26.)*(smoothstep(-470.,-330.,vW.x)*smoothstep(-60.,-250.,vW.x)+smoothstep(970.,850.,vW.x)*smoothstep(600.,780.,vW.x));diffuseColor.rgb*=1.-.45*gu*mix(.5,1.,n2.g);}` : ''}
  ${art === 3 ? 'gFe=0.;gPf=0.;gSn=0.;' : `
  float senke=n1.g*.42+n2.r*.4+n2.b*.18;gFe=nass*(1.-K.r*.45);gPf=nass*${art === 0 ? 'smoothstep(.74,.8,senke)*.8' : 'smoothstep(.5,.6,senke)'}*(1.-smoothstep(.25,.85,K.r+n3.a*.25-.12))*(1.-smoothstep(.3,1.1,st.x));
  diffuseColor.rgb*=mix(1.,${art === 0 ? '.68' : '.5'},gFe)*mix(1.,.55,gPf);
  float weh=n1.r*.35+n2.g*.35+n3.g*.18+n2.b*.12;${art === 2 ? 'float rand=smoothstep(5.,16.5,abs(vW.z-(' + RZ.toFixed(1) + ')));float gr2=mix(.57,.24,rand);' : art === 1 ? 'float gr2=.47;' : 'float gr2=.12;'}
  float frei=K.r*1.15+K.g*.55+st.x*.25;gSn=schnee*smoothstep(gr2,gr2+.16,weh-frei*.75);
  float fl=schnee*(st.x>.02?smoothstep(.45,.8,texture2D(nz,vec2(dot(g,normalize(st.yz+1e-5))*.02-uT*.9,dot(g,vec2(-st.z,st.y)/max(st.x,1e-4))*.3)).g)*min(1.,st.x*1.3):smoothstep(.62,.9,texture2D(nz,vec2(g.x*.012-uT*.11,g.y*.06)).g)*.3);gSn=max(gSn,fl*.8);
  diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.72,schnee*${hart}),schneeF*mix(.84,1.05,n2.g)*mix(.9,1.03,n3.a)*(1.-K.g*.12),gSn);`}
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,${art === 0 ? '.62' : '.3'},gFe);roughnessFactor=mix(roughnessFactor,mix(.035,.3,min(1.,gWi*1.5)),gPf);roughnessFactor=mix(roughnessFactor,.82,gSn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 g=vW.xz;float fern=length(cameraPosition-vW);vec3 nw=vec3(0.,1.,0.);float fq=gSn>.4?.37:1.9,e=.022/fq;float h0=texture2D(nz,g*fq).a;vec2 dh=vec2(texture2D(nz,(g+vec2(e,0.))*fq).a-h0,texture2D(nz,(g+vec2(0.,e))*fq).a-h0);float nah=smoothstep(mix(22.,90.,step(.4,gSn)),2.,fern);
  nw.xz-=dh*mix(mix(${art === 0 ? '.35,.3' : art === 3 ? '.03,.03' : '.2,.1'},gFe),.7,gSn)*(1.-gPf)*nah;
  if(gFe>.01){vec2 rr=(ringe(g,1.7)+ringe(g+3.7,2.9)*.7)*regen*smoothstep(70.,6.,fern);nw.xz+=rr*mix(.1,.3,gPf);
    if(gWi>.02){vec3 st=strahl(g);vec2 d=normalize(st.yz+1e-5);float w=texture2D(nz,vec2(dot(g,d)*.14-uT*2.2,dot(g,vec2(-d.y,d.x))*.35)).g-.5;float w2=texture2D(nz,vec2(dot(g,d)*.31-uT*3.1,dot(g,vec2(-d.y,d.x))*.2)).a-.5;nw.xz+=d*(w+w2)*min(1.,gWi*2.)*.55*gFe;}}
  normal=normalize((viewMatrix*vec4(normalize(nw),0.)).xyz);}`)
      .replace('#include <opaque_fragment>', `
{ vec3 vd=normalize(cameraPosition-vW);float fr=.03+.97*pow(1.-clamp(vd.y,0.,1.),5.);
  if(spAn>.5&&gFe>.01){vec4 q=spM*vec4(vW,1.);vec3 nwo=(vec4(normal,0.)*viewMatrix).xyz;vec2 uv2=q.xy/q.w+nwo.xz*vec2(.06,.16);vec4 rs=texture2D(spiegel,uv2);float ver=mix(${art === 0 ? '0.' : '.3'},1.,gPf);float k=rs.a*ver*gFe*(1.-gSn)*clamp(fr*1.5+.1,0.,.92);outgoingLight=mix(outgoingLight,rs.rgb/max(rs.a,.001),k);}
  ${art === 3 ? '' : `if(nacht>.01){float lx=abs(mod(vW.x+500.+15.,30.)-15.),lz=abs(abs(vW.z-(${RZ.toFixed(1)}))-18.);if(vW.x>-515.&&vW.x<1015.){float d2=lx*lx+lz*lz;outgoingLight+=diffuseColor.rgb*vec3(1.,.6,.42)*nacht*(exp(-d2*.13)*.75+.16/(1.+d2*.05));}}`}
}
#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'boden' + art + (tief || ''); return m;
}

export class Boden {
  constructor(r, nz) {
    this.r = r; const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, ...o }); this.karte = rt(2048, 384); this.karte.texture.generateMipmaps = false; this.sp = rt(512, 320, { depthBuffer: true, type: THREE.HalfFloatType });
    const U = this.U = { nz: { value: nz }, karte: { value: this.karte.texture }, spiegel: { value: this.sp.texture }, spM: { value: new THREE.Matrix4() }, uT: { value: 0 }, nass: { value: 0 }, regen: { value: 0 }, schnee: { value: 0 }, nacht: { value: 0 }, spAn: { value: 0 }, bahnL: { value: 0 }, bl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, bd: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 10, 1)) }, schneeF: { value: V(.8, .85, .92) } }; void U;
    // Wischkarte: rot = freigeblasen, grün = Reifenspur
    const [x0, z0, w, h] = KARTE; this.kc = new THREE.OrthographicCamera(x0, x0 + w, z0 + h, z0, 0, 2); this.ks = new THREE.Scene(); this.ks.matrixWorldAutoUpdate = true; this.pin = []; const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < 10; i++) { const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { f: { value: V(1, 0, 0) }, nz: { value: nz }, o: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 f;uniform vec2 o;uniform sampler2D nz;void main(){float n=texture2D(nz,v*vec2(.3,.12)+o).g;float a=max(0.,1.-length(v));gl_FragColor=vec4(f*a*(.5+n),1.);}' }), q = new THREE.Mesh(g, m); q.visible = false; this.ks.add(q); this.pin.push(q); } this.leeren();
    this.kam = new THREE.PerspectiveCamera(); this.bau();
  }
  material(art, o) { return einbau(new THREE.MeshStandardMaterial(o), this.U, art); }
  leeren() { const c = new THREE.Color(); this.r.getClearColor(c); const a = this.r.getClearAlpha(); this.r.setRenderTarget(this.karte); this.r.setClearColor(0, 1); this.r.clear(); this.r.setRenderTarget(null); this.r.setClearColor(c, a); for (const b of this.U.bl.value) b.w = 0; }
  wetter(w, neu) { const U = this.U; U.nass.value = w === 'regen' ? 1 : 0; U.regen.value = w === 'regen' ? 1 : 0; U.schnee.value = w === 'schnee' ? 1 : 0; U.nacht.value = w === 'nacht' ? 1 : w === 'regen' ? .1 : 0; if (neu) this.leeren(); }

  /* Gischt und Pulverschnee: Flocken, die die Grafikkarte bewegt */
  bau() {
    const N = this.N = 900, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k).fill(n === 't0' ? -99 : 0), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = { p0: A('p0', 3), v0: A('v0', 3), t0: A('t0', 4) }; g.instanceCount = N; this.i = 0;
    this.gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, nz: this.U.nz, farbe: { value: V(1, 1, 1) }, fall: { value: 1 } }, vertexShader: 'attribute vec3 p0,v0;attribute vec4 t0;uniform float t,fall;varying vec2 w;varying float a,bh;varying vec2 o;void main(){bh=0.;float q=(t-t0.x)/t0.y;w=uv;o=t0.zz*vec2(3.1,7.7);if(q<0.||q>1.){gl_Position=vec4(2.,2.,2.,1.);a=0.;return;}float s=t-t0.x;vec3 p=p0+v0*(1.-exp(-s*1.5))/1.5;p.y=max(.08+t0.z*.25*q,p.y-fall*s*s*.5);a=t0.w*smoothstep(0.,.1,q)*pow(1.-q,1.4);vec4 m=viewMatrix*vec4(p,1.);float r=t0.x*7.+s*(t0.z-.5);m.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy*t0.z*(.45+2.2*sqrt(q));bh=dot(viewMatrix[1].xyz,m.xyz)+cameraPosition.y;a*=smoothstep(.6,4.,-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'precision highp float;varying vec2 w,o;varying float a,bh;uniform sampler2D nz;uniform vec3 farbe;void main(){float d=length(w*2.-1.);float n=texture2D(nz,w*.3+o).b*.6+texture2D(nz,w*.9+o).g*.4;float k=smoothstep(0.,.7,(1.-d)*(.35+n))*smoothstep(.04,1.1,bh);gl_FragColor=vec4(farbe*(.82+.3*n),k*a);if(k*a<.004)discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.gischt = new THREE.Mesh(g, this.gm); this.gischt.frustumCulled = false; this.gischt.renderOrder = 4; this.gischt.visible = false;
  }
  flocke(p, v, leben, gr, al) { const i = this.i = (this.i + 1) % this.N, a = this.a; a.p0.setXYZ(i, p.x, p.y, p.z); a.v0.setXYZ(i, v.x, v.y, v.z); a.t0.setXYZW(i, this.U.uT.value, leben, gr, al); this.neu = true; }

  // f: laufender Flug; dt in Sekunden
  schritt(f, dt, w, k, u, pos) {
    const U = this.U, B = U.bl.value, D = U.bd.value, nass = U.nass.value, sch = U.schnee.value; for (const b of B) b.w = 0; for (const p of this.pin) p.visible = false; if (!f || dt <= 0) { this.gischt.visible = false; return; }
    const d = f.mo, jet = k.jet ?? f.jet, yaw = w[5], fx = Math.cos(yaw), fz = -Math.sin(yaw), sx = -fz, sz = fx, thr = C(w[7], 0, 1), v = w[6], hoch = f.hoch, bod = f.boden, span = u.span, R = Math.random, back = V(-fx, 0, -fz); let n = 0, pi = 0; this.gischt.visible = nass > 0 || sch > 0;
    const pin = (x, z, l, b, r, g) => { if (pi >= this.pin.length) return; const p = this.pin[pi++]; p.visible = true; p.position.set(x, z, -1); p.rotation.z = Math.atan2(fz, fx); p.scale.set(l * 2, b * 2, 1); p.material.uniforms.f.value.set(r, g, 0); p.material.uniforms.o.value.set(R(), R()); };
    const nE = Math.min(4, d.engCount || 1), Z = d.heli ? [0] : nE === 1 ? [0] : nE === 2 ? [-1, 1] : [-1, 1, -1.9, 1.9], ab = d.engPos === 'heck' ? d.dia * .75 : span * .17, kraft = d.heli ? 1 : thr * thr * (d.heli ? 1 : 1), naehe = Math.exp(-hoch / (jet ? 3.2 : 4)) * (d.heli ? C(1.4 - hoch / span, 0, 1) : 1), L = d.heli ? span * .5 : (jet ? 15 : 7) + k.len * (jet ? .55 : .3);
    const rueck = d.heli ? 0 : jet ? k.len * (d.engPos === 'heck' || d.engPos === 'rumpf' ? .42 : .06) : -k.len * .1, wasser = nass > 0, art = wasser || sch > 0;
    for (const z of Z) { const s = kraft * naehe, zz = nE === 1 ? 0 : z * (nE > 1 && d.engPos === 'heck' ? ab / Math.abs(z) : ab), x = pos.x - fx * rueck + sx * zz, q = pos.z - fz * rueck + sz * zz; if (n < 4) { B[n].set(x, q, 0, s); D[n].set(-fx, -fz, L, d.heli ? span * .5 : 1 + k.len * .035); n++; } if (!art || s < .03) continue;
      pin(x - fx * L * .75, q - fz * L * .75, L * 1.15, (d.heli ? span * .6 : 1.6 + L * .17), Math.min(.6, s * dt * (sch ? 1.5 : 2.6)), 0);
      const rate = s * (sch ? 62 : 46) * (jet ? 1.25 : 1) / Math.sqrt(Z.length), m = rate * dt + R(); for (let i = 0; i < Math.floor(m); i++) { const r = R(), wind = (jet ? 30 : 17) * (.35 + .65 * s) * (1 - r * .45); if (d.heli) { const a = R() * 6.283, c = V(Math.cos(a), 0, Math.sin(a)); this.flocke(V(x, .2, q).addScaledVector(c, span * (.25 + R() * .3)), c.multiplyScalar(9 + R() * 8).setY(1 + R() * 2.5), 1.3 + R() * 1.4, 1.6 + span * .12 * R(), .3); continue; } const o = r * L * .9; this.flocke(V(x - fx * o + sx * (R() - .5) * (1.5 + o * .25), .15 + R() * .3, q - fz * o + sz * (R() - .5) * (1.5 + o * .25)), V(-fx * wind + fx * v * .1 + sx * (R() - .5) * 7, (sch ? 1.6 : 2.1) + R() * (sch ? 4.2 : 3.2) * s, -fz * wind + fz * v * .1 + sz * (R() - .5) * 7), (sch ? 1.5 : .8) + R() * (sch ? 1.9 : .9), (1 + k.len * .05) * (.7 + R()) * (sch ? 1.25 : 1), (sch ? .34 : .2) * (.5 + .5 * s)); } }
    if (bod && art && v > 2 && !d.heli) { const mx = pos.x - fx * k.len * .03, mz = pos.z - fz * k.len * .03; for (const z of [-k.zm, k.zm, 0]) { const vor = z === 0 ? k.len * .36 : 0, x = mx + fx * vor + sx * z, q = mz + fz * vor + sz * z; pin(x, q, Math.max(1.2, v * dt * 1.6), z === 0 ? .55 : .75, 0, Math.min(.9, v * dt * .5)); const r = C((v - 7) / 40, 0, 1) * (z === 0 ? .5 : 1) * (sch ? 46 : 78), m = r * dt + R(); for (let i = 0; i < Math.floor(m); i++) { const se = (z === 0 ? (R() < .5 ? -1 : 1) : Math.sign(z)) * (R() < .7 ? 1 : -.6), a = v * (.28 + R() * .25); this.flocke(V(x - fx * R() * v * dt, .12, q - fz * R() * v * dt), V(fx * a + sx * se * v * (.05 + R() * .1), 1.2 + R() * v * (sch ? .05 : .085), fz * a + sz * se * v * (.05 + R() * .1)), .55 + R() * (sch ? 1.2 : .65), (.5 + k.len * .022) * (.7 + R() * .9), sch ? .36 : .27); } } }
    if (this.neu) { this.neu = false; for (const q of Object.values(this.a)) q.needsUpdate = true; }
    if (pi) { const r = this.r, ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.karte); r.render(this.ks, this.kc); r.setRenderTarget(null); r.autoClear = ac; }
  }
  // Spiegelbild von Flugzeug und Lichtern auf nasser Bahn
  spiegeln(szene, cam, zeigen, h = .06) {
    const r = this.r, K = this.kam; cam.updateMatrixWorld(); const S = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * h, 0, 0, 1, 0, 0, 0, 0, 1); K.matrixAutoUpdate = false; K.matrixWorldAutoUpdate = false; K.projectionMatrix.copy(cam.projectionMatrix); K.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    // Spiegeln an der Ebene und im Bild zurückdrehen, damit die Flächen richtig herum bleiben
    const F = new THREE.Matrix4().makeScale(1, -1, 1); K.matrixWorld.copy(S).multiply(cam.matrixWorld).multiply(F); K.matrixWorldInverse.copy(K.matrixWorld).invert(); const P = cam.projectionMatrix.clone(); P.elements[9] *= -1; K.projectionMatrix.copy(P); K.projectionMatrixInverse.copy(P).invert();
    this.U.spM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(K.projectionMatrix).multiply(K.matrixWorldInverse);
    const aus = []; for (const o of szene.children) if (o.visible && !zeigen.includes(o) && !o.isLight) { aus.push(o); o.visible = false; } const bg = szene.background, c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); szene.background = null; r.setClearColor(0, 0); const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.sp); r.clear(); r.render(szene, K); r.setRenderTarget(null); r.shadowMap.autoUpdate = sa; r.setClearColor(c, a); szene.background = bg; for (const o of aus) o.visible = true;
  }
}
