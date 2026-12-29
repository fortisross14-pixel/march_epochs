// Projectiles, smoke, sparks, rings and other short-lived things. Chunky on purpose.
import * as THREE from 'three';
interface Part { p: THREE.Vector3; v: THREE.Vector3; up: THREE.Vector3; t: number; life: number; s0: number; s1: number; g: number; smoke: boolean; r: number; gr: number; b: number; spin: number; }
interface Shot { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; arc: number; kind: ShotKind; trail: number; end?: () => void; }
interface Ring { p: THREE.Vector3; t: number; life: number; r0: number; r1: number; c: THREE.Color; }
export type ShotKind = 'arrow' | 'bullet' | 'ball' | 'plasma' | 'rail' | 'rocket' | 'stone' | 'bomb' | 'nuke';
const Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
class Pool { m: THREE.InstancedMesh; n = 0; constructor(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, public cap: number, order = 4) { this.m = new THREE.InstancedMesh(geo, mat, cap); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.m.frustumCulled = false; this.m.renderOrder = order; this.m.count = 0; root.add(this.m); } begin() { this.n = 0; } put(m: THREE.Matrix4, c: THREE.Color) { if (this.n >= this.cap) return; this.m.setMatrixAt(this.n, m); this.m.setColorAt(this.n++, c); } end() { this.m.count = this.n; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor!.needsUpdate = true; } } }
export class FX {
  parts: Part[] = []; shots: Shot[] = []; rings: Ring[] = []; private solid: Pool; private smoke: Pool; private bolt: Pool; private glow: Pool; private ringP: Pool; private discP: Pool; calm = false;
  private hoops: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  constructor(root: THREE.Object3D) {
    const thin = new THREE.RingGeometry(0.955, 1, 72).rotateX(-Math.PI / 2); for (let i = 0; i < 10; i++) { const h = new THREE.Mesh(thin, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); h.visible = false; h.renderOrder = 6; h.frustumCulled = false; root.add(h); this.hoops.push(h); }
    const ico = new THREE.IcosahedronGeometry(1, 0); const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ flatShading: true, ...o });
    this.solid = new Pool(root, ico, new THREE.MeshBasicMaterial(), 500); this.smoke = new Pool(root, new THREE.IcosahedronGeometry(1, 1), lam({ transparent: true, opacity: 0.72, depthWrite: false }), 600, 5);
    this.bolt = new Pool(root, new THREE.BoxGeometry(1, 1, 1), lam({}), 400); this.glow = new Pool(root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 300);
    const ring = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), disc = new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), flat = (op: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, toneMapped: false });
    this.ringP = new Pool(root, ring, flat(0.95), 700, 6); this.discP = new Pool(root, disc, flat(0.42), 1600, 6);
  }
  begin() { for (const p of [this.solid, this.smoke, this.bolt, this.glow, this.ringP, this.discP]) p.begin(); }
  ring(p: THREE.Vector3, r: number, c: THREE.Color | string) { Q.setFromUnitVectors(Y, S.copy(p).normalize()); M.compose(p, Q, new THREE.Vector3(r, r, r)); this.ringP.put(M, C.set(c as string)); }
  disc(p: THREE.Vector3, r: number, c: THREE.Color | string) { Q.setFromUnitVectors(Y, S.copy(p).normalize()); M.compose(p, Q, new THREE.Vector3(r, r, r)); this.discP.put(M, C.set(c as string)); }
  /** A dotted path that runs from one place to another and fades. */
  trail(ps: THREE.Vector3[], c: string) { if (this.trails.length < 12) this.trails.push({ ps, t: 0, c: new THREE.Color(c) }); }
  private trails: { ps: THREE.Vector3[]; t: number; c: THREE.Color }[] = [];
  ping(p: THREE.Vector3, c: string, r = 0.8) { this.rings.push({ p: p.clone(), t: 0, life: 0.55, r0: r * 1.5, r1: r * 0.25, c: new THREE.Color(c) }); }
  wave(p: THREE.Vector3, c: string, r: number, life = 0.8) { this.rings.push({ p: p.clone(), t: 0, life, r0: 0.2, r1: r, c: new THREE.Color(c) }); }
  puff(p: THREE.Vector3, o: { n?: number; c?: string; s?: number; v?: number; up?: number; life?: number; smoke?: boolean; g?: number } = {}) {
    if (this.parts.length > 900) return; const up = p.clone().normalize(), c = new THREE.Color(o.c ?? '#d8c6ae');
    for (let i = 0; i < (o.n ?? 4); i++) { const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); v.addScaledVector(up, -v.dot(up)).multiplyScalar((o.v ?? 0.7) * 2).addScaledVector(up, (o.up ?? 0.6) * (0.5 + Math.random())); const s = (o.s ?? 0.12) * (0.7 + Math.random() * 0.6), k = 0.92 + Math.random() * 0.16; this.parts.push({ p: p.clone().addScaledVector(v, 0.04), v, up, t: 0, life: (o.life ?? 0.8) * (0.75 + Math.random() * 0.5), s0: o.smoke === false ? s : s * 0.5, s1: o.smoke === false ? 0 : s * 1.7, g: o.g ?? 0, smoke: o.smoke !== false, r: c.r * k, gr: c.g * k, b: c.b * k, spin: Math.random() * 6 }); }
  }
  boom(p: THREE.Vector3, s = 1) { this.puff(p, { n: 6, c: '#ffb347', s: 0.2 * s, v: 0.9 * s, up: 1.1 * s, life: 0.4, smoke: false }); this.puff(p, { n: 4, c: '#fff0c0', s: 0.24 * s, v: 0.3, up: 0.5, life: 0.22, smoke: false }); this.puff(p, { n: 6, c: '#5a5058', s: 0.24 * s, v: 0.6 * s, up: 0.9 * s, life: 1.3 }); this.puff(p, { n: 5, c: '#8a6a4a', s: 0.07 * s, v: 1.6, up: 2.6, life: 0.7, smoke: false, g: 6 }); }
  shoot(a: THREE.Vector3, b: THREE.Vector3, kind: ShotKind, end?: () => void) {
    const d = a.distanceTo(b), sp = { arrow: 9, bullet: 26, ball: 11, plasma: 17, rail: 40, rocket: 9, stone: 6.5, bomb: 3.6, nuke: 9 }[kind], arc = { arrow: 0.17, bullet: 0, ball: 0.12, plasma: 0, rail: 0, rocket: 0.22, stone: 0.34, bomb: 0, nuke: 0.5 }[kind] * d;
    this.shots.push({ a: a.clone(), b: b.clone(), t: 0, dur: Math.max(0.05, d / sp), arc, kind, trail: 0, end });
  }
  update(dt: number, sp: number) {
    let hoop = 0; for (const h of this.hoops) h.visible = false;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; const k = r.t / r.life; if (k >= 1) { this.rings.splice(i, 1); continue; } const e = 1 - (1 - k) ** 3, q = r.r0 + (r.r1 - r.r0) * e;
      if (r.r1 <= 1.6) { this.ring(r.p, q, r.c); continue; } if (hoop >= this.hoops.length) continue;
      const h = this.hoops[hoop++], R = r.p.length(); h.visible = true; h.position.copy(r.p).multiplyScalar(1 - (q * q) / (2 * R * R)); h.quaternion.setFromUnitVectors(Y, S.copy(r.p).normalize()); h.scale.setScalar(q); h.material.color.copy(r.c); h.material.opacity = 0.75 * (1 - k) ** 1.3;
    }
    for (let i = this.trails.length - 1; i >= 0; i--) { const q = this.trails[i]; q.t += dt; if (q.t > 1.7) { this.trails.splice(i, 1); continue; } q.ps.forEach((p, j) => { const at = q.t - (j / q.ps.length) * 0.55; if (at <= 0) return; const s = at < 0.12 ? (at / 0.12) * 1.35 : at < 0.22 ? 1.35 - (at - 0.12) * 3.5 : at < 0.8 ? 1 : Math.max(0, 1 - (at - 0.8) / 0.35); if (s > 0.02) this.disc(p, 0.085 * s, q.c); }); }
    const ds = dt * Math.max(0.6, Math.min(2, sp));
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += ds / s.dur; const k = Math.min(1, s.t), at = (q: number) => s.a.clone().lerp(s.b, q).add(S.copy(s.a).normalize().multiplyScalar(Math.sin(q * Math.PI) * s.arc)), p = at(k), n = at(Math.min(1.01, k + 0.02)).sub(at(k - 0.01)).normalize(); Q.setFromUnitVectors(Z, n);
      const z = { arrow: [0.02, 0.02, 0.26, '#6b4a30'], bullet: [0.018, 0.018, 0.34, '#ffe6a0'], ball: [0.09, 0.09, 0.09, '#2f3036'], plasma: [0.05, 0.05, 0.3, '#7ff4ff'], rail: [0.03, 0.03, 0.9, '#ffd27a'], rocket: [0.06, 0.06, 0.24, '#efe6d8'], stone: [0.13, 0.13, 0.13, '#8c8479'], bomb: [0.07, 0.07, 0.2, '#3a3d42'], nuke: [0.16, 0.16, 0.7, '#f2f4f5'] }[s.kind] as [number, number, number, string];
      M.compose(p, Q, S.set(z[0], z[1], z[2])); (s.kind === 'bullet' || s.kind === 'plasma' || s.kind === 'rail' ? this.glow : this.bolt).put(M, C.set(z[3]));
      if (s.kind === 'rocket' || s.kind === 'nuke') { s.trail += dt; if (s.trail > 0.03) { s.trail = 0; this.puff(p, { n: 1, c: '#efe4d6', s: s.kind === 'nuke' ? 0.2 : 0.08, v: 0.1, up: 0.05, life: 0.7 }); } }
      if (s.t >= 1) { this.shots.splice(i, 1); s.end?.(); }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.t += dt; const k = p.t / p.life; if (k >= 1) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; }
      p.v.addScaledVector(p.up, -p.g * dt); p.v.multiplyScalar(1 - dt * (p.smoke ? 1.6 : 0.5)); p.p.addScaledVector(p.v, dt); const s = p.smoke ? (p.s0 + (p.s1 - p.s0) * Math.sqrt(k)) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) : p.s0 * (1 - k); Q.setFromAxisAngle(p.up, p.spin); M.compose(p.p, Q, S.set(s, s, s)); (p.smoke ? this.smoke : this.solid).put(M, C.setRGB(p.r, p.gr, p.b));
    }
  }
  end() { for (const p of [this.solid, this.smoke, this.bolt, this.glow, this.ringP, this.discP]) p.end(); }
}
