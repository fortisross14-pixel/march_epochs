// Orbit camera for a small round world: looks at a point on the ground, tilts up as it comes closer.
import * as THREE from 'three';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export class Rig {
  cam = new THREE.PerspectiveCamera(38, 1, 0.3, 1200); focus = new THREE.Vector3(0, 0, 1); north = new THREE.Vector3(0, 1, 0); // north: the "up on screen" tangent
  dist = 17; want = 17; min = 5.5; max: number; tiltBias = 0; shake = 0; private fly: { to: THREE.Vector3; d: number } | null = null; private vel = new THREE.Vector2(); private spin = 0;
  constructor(public R: number, public ground: (d: THREE.Vector3) => number) { this.max = R * 2.7; }
  get far() { return clamp((this.dist - this.R * 0.55) / (this.R * 0.9), 0, 1); }
  jump(d: THREE.Vector3, dist?: number) { this.focus.copy(d).normalize(); this.fix(); this.fly = null; if (dist) this.dist = this.want = dist; }
  flyTo(d: THREE.Vector3, dist?: number) { this.fly = { to: d.clone().normalize(), d: dist ?? Math.min(this.want, 22) }; }
  private fix() { const f = this.focus; this.north.addScaledVector(f, -this.north.dot(f)); if (this.north.lengthSq() < 1e-6) this.north.set(1, 0, 0).addScaledVector(f, -f.x); this.north.normalize(); }
  /** Pan in screen directions, in world units along the ground. */
  pan(x: number, y: number) { if (x || y) this.fly = null; const e = new THREE.Vector3().crossVectors(this.north, this.focus); const ax = new THREE.Vector3().addScaledVector(e, x).addScaledVector(this.north, y), l = ax.length(); if (l < 1e-6) return; const axis = new THREE.Vector3().crossVectors(this.focus, ax).normalize(), a = l / this.R; this.focus.applyAxisAngle(axis, a).normalize(); this.north.applyAxisAngle(axis, a); this.fix(); }
  push(x: number, y: number) { this.vel.set(x, y); }
  turn(a: number) { this.spin = a; }
  rotate(a: number) { this.north.applyAxisAngle(this.focus, a); this.fix(); }
  zoom(k: number, toward?: THREE.Vector3 | null) { const o = this.want; this.want = clamp(this.want * k, this.min, this.max); if (toward && k < 1 && o < this.R) { const t = 1 - this.want / o; this.focus.lerp(toward, t * 0.55).normalize(); this.fix(); this.fly = null; } }
  /** Turn slowly back so the pole is up. */
  level(dt: number) { const t = new THREE.Vector3(0, 1, 0).addScaledVector(this.focus, -this.focus.y); if (t.lengthSq() < 0.02) return; t.normalize(); this.north.lerp(t, Math.min(1, dt)); this.fix(); }
  update(dt: number) {
    if (this.fly) { const k = 1 - Math.exp(-dt * 5.5), a = this.focus.angleTo(this.fly.to); if (a < 0.002) this.fly = null; else { const ax = new THREE.Vector3().crossVectors(this.focus, this.fly.to); if (ax.lengthSq() < 1e-9) ax.copy(this.north); ax.normalize(); this.focus.applyAxisAngle(ax, a * k); this.north.applyAxisAngle(ax, a * k); this.fix(); this.want += (this.fly.d - this.want) * k; } }
    if (this.vel.lengthSq() > 1e-6) { const s = (this.dist * 0.95 + 3) * dt; this.pan(this.vel.x * s, this.vel.y * s); }
    if (this.spin) this.rotate(this.spin * dt * 1.6);
    this.dist += (this.want - this.dist) * (1 - Math.exp(-dt * 11));
    const near = clamp((this.dist - this.min) / (this.R * 0.95), 0, 1), tilt = clamp(1.06 - Math.pow(near, 0.78) * 1.06 + this.tiltBias * (1 - near), 0, 1.22); // angle from straight down
    const h = this.ground(this.focus), P = this.focus.clone().multiplyScalar(this.R + h * 0.6), back = this.north.clone().multiplyScalar(-Math.sin(tilt)).addScaledVector(this.focus, Math.cos(tilt));
    this.cam.position.copy(P).addScaledVector(back, this.dist); this.cam.up.copy(this.north).addScaledVector(this.focus, 0.35).normalize(); this.cam.lookAt(P);
    this.cam.near = Math.max(0.3, this.dist * 0.06); this.cam.far = this.dist + this.R * 16;
    if (this.shake > 0.001) { const s = this.shake * this.shake * 0.35, t = performance.now() / 1000; this.cam.position.addScaledVector(this.north, Math.sin(t * 47) * s).addScaledVector(this.focus, Math.sin(t * 61 + 2) * s); this.shake = Math.max(0, this.shake - dt * 1.6); }
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  /** Direction on the globe under a screen point, or null for sky. */
  pick(nx: number, ny: number): THREE.Vector3 | null {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(nx, ny), this.cam); const o = r.ray.origin, d = r.ray.direction; let R = this.R + 0.25, out: THREE.Vector3 | null = null;
    for (let i = 0; i < 4; i++) { const b = o.dot(d), c = o.lengthSq() - R * R, D = b * b - c; if (D < 0) return out; const t = -b - Math.sqrt(D); if (t < 0) return out; out = o.clone().addScaledVector(d, t); const u = out.normalize(); R = this.R + Math.max(0, this.ground(u)); }
    return out;
  }
}
