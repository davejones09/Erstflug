// Rundgang: zu Fuß durchs Werk. WASD oder Pfeile und Maus, am Tablet linker Daumen laufen, rechter umsehen.
import * as THREE from '../vendor/three.module.min.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = THREE.MathUtils.clamp, EYE = 1.74;
export class Walk {
  constructor(world, canvas, hud) {
    this.w = world; this.cv = canvas; this.hud = hud; this.on = false; this.key = new Set(); this.ray = new THREE.Raycaster(); this.ray.near = 0;
    canvas.addEventListener('pointerdown', e => { if (!this.on) return; canvas.setPointerCapture?.(e.pointerId); const left = e.pointerType !== 'mouse' && e.clientX < innerWidth * .42 && !this.stick; if (left) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.hud.stick(this.stick); } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointermove', e => { if (!this.on) return; if (this.stick?.id === e.pointerId) { const s = this.stick, dx = e.clientX - s.x, dy = e.clientY - s.y, l = Math.max(1, Math.hypot(dx, dy) / 56); s.dx = dx / l / 56; s.dy = dy / l / 56; this.hud.stick(s); } else if (this.look?.id === e.pointerId) { const k = e.pointerType === 'mouse' ? .0036 : .0052; this.yaw -= (e.clientX - this.look.x) * k; this.pitch = C(this.pitch - (e.clientY - this.look.y) * k, -1.2, 1.3); this.look.x = e.clientX; this.look.y = e.clientY; } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => { if (this.stick?.id === e.pointerId) { this.stick = null; this.hud.stick(null); } if (this.look?.id === e.pointerId) this.look = null; });
    addEventListener('keydown', e => { if (!this.on) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'KeyQ', 'KeyE'].includes(e.code)) { this.key.add(e.code); e.preventDefault(); } }); addEventListener('keyup', e => this.key.delete(e.code)); addEventListener('blur', () => this.key.clear());
  }
  start(x = -2, z = 30, yaw = 0) { this.on = true; this.pos = V(x, EYE, z); this.yaw = yaw; this.pitch = .06; this.vel = V(0, 0, 0); this.bob = 0; this.acc = 0; this.w.ctl.enabled = false; this.w.fly = null; this.stick = this.look = null; }
  // Freier Platz mit möglichst viel Abstand zu den Flugzeugen
  spot(list) { let b = list[0], bd = -1; for (const [x, z] of list) { if (!this.free(x, z)) continue; let d = 99; for (const o of this.w.pool.values()) d = Math.min(d, Math.hypot(o.g.position.x - x, o.g.position.z - z) - o.g.userData.len * .5); if (d > bd) { bd = d; b = [x, z]; } } return b; }
  stop() { this.on = false; this.key.clear(); this.stick = this.look = null; this.hud.stick(null); this.w.ctl.enabled = true; this.w.cam.fov = 42; this.w.cam.updateProjectionMatrix(); }
  // Sperren: Gebäude und Wände als Kästen, Flugzeuge als Kapsel entlang des Rumpfs, falls der Bauch tief hängt
  solids() {
    const B = this.boxes ??= new Map(); for (const [k, h] of this.w.halls || []) if (!B.has(k) && h.w) { const l = [], q = new THREE.Box3(); h.g.updateWorldMatrix(true, true); h.g.traverse(o => { if (!o.isMesh || !o.geometry) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (q.min.y < 1.3 && q.max.y > .7 && q.max.x - q.min.x < 400) l.push(q.clone()); }); B.set(k, l); }
    return B;
  }
  free(x, z) {
    const r = .38; for (const l of this.base ??= this.scan()) if (x > l.min.x - r && x < l.max.x + r && z > l.min.z - r && z < l.max.z + r) return false;
    for (const l of this.solids().values()) for (const b of l) if (x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r) return false;
    for (const p of this.w.people) if (Math.hypot(p.position.x - x, p.position.z - z) < .62) return false;
    for (const o of this.w.pool.values()) { const u = o.g.userData, g = o.g, a = g.rotation.y, dx = x - g.position.x, dz = z - g.position.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a), rad = u.rad ??= this.belly(o.g); if (!rad.low) continue; const e = Math.max(0, Math.abs(lx - rad.c) - rad.h); if (Math.hypot(e, lz) < rad.r + .3) return false; }
    return x > -420 && x < 950 && z > -75 && z < 260;
  }
  belly(g) { const b = new THREE.Box3(), s = g.userData.parts.skin; s.geometry.computeBoundingBox(); b.copy(s.geometry.boundingBox); const low = b.min.y + g.position.y < 1.75; return { low, c: (b.min.x + b.max.x) / 2 + g.userData.len * .4, h: (b.max.x - b.min.x) / 2 * .86, r: Math.min(2.2, (b.max.z - b.min.z) / 2 * .8) }; }
  scan() { const l = [], q = new THREE.Box3(), skip = new Set([this.w.line, this.w.stand, this.w.park, this.w.air, this.w.sky, this.w.clouds, this.w.snow, this.w.rain, this.w.boden.gischt, this.w.leben.g, ...this.w.people]); for (const [, h] of this.w.halls || []) skip.add(h.g); const go = o => { if (skip.has(o)) return; if (o.isMesh && !o.isInstancedMesh && o.geometry) { o.updateWorldMatrix(true, false); o.geometry.boundingBox || o.geometry.computeBoundingBox(); q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (q.min.y < 1.3 && q.max.y > .8 && q.max.x - q.min.x < 130 && q.max.z - q.min.z < 130) l.push(q.clone()); } for (const c of o.children) go(c); }; go(this.w.scene); return l; }
  step(dt) {
    const k = this.key, s = this.stick; let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0); this.yaw += ((k.has('ArrowLeft') || k.has('KeyQ') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyE') ? 1 : 0)) * dt * 1.9; if (s) { f -= s.dy; r += s.dx; }
    const l = Math.max(1, Math.hypot(f, r)), v = k.has('ShiftLeft') || (s && Math.hypot(s.dx, s.dy) > .97) ? 7.5 : 3.4, sx = Math.sin(this.yaw), cx = Math.cos(this.yaw), tx = (-sx * f + cx * r) / l * v, tz = (-cx * f - sx * r) / l * v, q = 1 - Math.exp(-dt * 11); this.vel.x += (tx - this.vel.x) * q; this.vel.z += (tz - this.vel.z) * q;
    const n = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / .2) || 1, inside = !this.free(this.pos.x, this.pos.z); for (let i = 0; i < n; i++) { const nx = this.pos.x + this.vel.x * dt / n, nz = this.pos.z + this.vel.z * dt / n; if (inside || this.free(nx, this.pos.z)) this.pos.x = nx; else this.vel.x = 0; if (inside || this.free(this.pos.x, nz)) this.pos.z = nz; else this.vel.z = 0; }
    const sp = Math.hypot(this.vel.x, this.vel.z); this.bob += sp * dt * 1.9; const c = this.w.cam; c.position.set(this.pos.x, EYE + Math.sin(this.bob * 2) * .025 * Math.min(1, sp / 3), this.pos.z); c.rotation.order = 'YXZ'; c.rotation.set(this.pitch, this.yaw, 0); if (c.fov !== 62) { c.fov = 62; c.updateProjectionMatrix(); }
    this.acc += dt; if (this.acc > .2) { this.acc = 0; this.hud.near(this.around()); }
  }
  // Was ist vor mir? Mensch im Umkreis, sonst das Flugzeug, auf das ich zugehe
  around() {
    const d = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); let best = null, bd = 1e9; for (const p of this.w.people) { p.userData.face = null; const x = p.position.x - this.pos.x, z = p.position.z - this.pos.z, l = Math.hypot(x, z); if (l < 3.2 && (x * d.x + z * d.z) / l > .5 && l < bd) { bd = l; best = { man: p }; } } if (best) { const p = best.man.position; best.man.userData.face = { a: Math.atan2(p.z - this.pos.z, this.pos.x - p.x) }; return best; }
    for (const [k, o] of this.w.pool) { const x = o.g.position.x - this.pos.x, z = o.g.position.z - this.pos.z, l = Math.hypot(x, z), R = Math.max(o.g.userData.len, o.g.userData.span) * .6 + 5; if (l < R && ((x * d.x + z * d.z) / l > .25 || l < R * .45) && l / R < bd) { bd = l / R; best = { plane: k, mid: o.mid }; } } return best;
  }
}
