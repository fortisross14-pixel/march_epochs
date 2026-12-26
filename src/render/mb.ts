// Model builder: composes chunky low-poly shapes into one geometry with baked colours.
// Local space: +Y up, +Z forward. Limbs are animated in the vertex shader around a pivot.
import * as THREE from 'three';
import { GLOW, palette, part, type Paint } from './models/kit';

export const LEG_A = 1, LEG_B = 2, ARM_R = 3, ARM_L = 4, WHEEL = 5, SPIN = 6, FLAG = 7, HEAD = 8, WING_R = 9, WING_L = 10, TURN = 11, AIM = 13, NOCK = 14, THRUST = 15, GUN = 16, TWO = 17;
/** Marks a vertex that follows a limb only part of the way (w 0..1), for smooth joints. The shader reads the fraction back. */
export const bend = (id: number, w: number) => id + (1 - Math.min(1, Math.max(0, w))) * 0.45;
type V3 = [number, number, number];
export interface Opt { rx?: number; ry?: number; rz?: number; tx?: number; tz?: number; glow?: number; jit?: number; }
const col = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

export class MB {
  pos: number[] = []; nor: number[] = []; colr: number[] = []; dat: number[] = []; piv: number[] = []; idx: number[] = [];
  limbId = 0; pivot: V3 = [0, 0, 0]; private st: THREE.Matrix4[] = []; private m = new THREE.Matrix4();
  constructor() { seed = 7; }
  limb(id = 0, x = 0, y = 0, z = 0) { this.limbId = id; this.pivot = [x, y, z]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.m = this.st.pop()!; return this; }
  /** Like push, with any matrix. */
  mul(x: THREE.Matrix4) { this.st.push(this.m.clone()); this.m.multiply(x); return this; }
  clear() { this.pos = []; this.nor = []; this.colr = []; this.dat = []; this.piv = []; this.idx = []; return this; }
  /** Adds another build in the same space, all of it moving with one limb around a fixed point. */
  graft(o: MB, id: number, pv: V3) { const base = this.pos.length / 3, n = o.pos.length / 3; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { this.pos.push(o.pos[i * 3 + k]); this.nor.push(o.nor[i * 3 + k]); this.colr.push(o.colr[i * 3 + k]); this.piv.push(pv[k]); } this.dat.push(id, o.dat[i * 2 + 1]); } for (const k of o.idx) this.idx.push(base + k); return this; }
  /** Adds another build under the current transform, limbs and all. */
  absorb(o: MB) { const base = this.pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(this.m); for (let i = 0; i < o.pos.length; i += 3) { a.fromArray(o.pos, i).applyMatrix4(this.m); n.fromArray(o.nor, i).applyMatrix3(nm).normalize(); b.fromArray(o.piv, i).applyMatrix4(this.m); this.pos.push(a.x, a.y, a.z); this.nor.push(n.x, n.y, n.z); this.piv.push(b.x, b.y, b.z); this.colr.push(o.colr[i], o.colr[i + 1], o.colr[i + 2]); } for (const d of o.dat) this.dat.push(d); for (const k of o.idx) this.idx.push(base + k); return this; }
  at(x: number, y: number, z: number, ry: number, s: number, f: () => void) { this.push(x, y, z, ry, s); f(); this.pop(); return this; }
  /** Raw convex-ish shape: vertices and faces (each face a polygon, counter-clockwise from outside). */
  poly(v: V3[], faces: number[][], x: number, y: number, z: number, color: string, o: Opt = {}) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), S.set(1, 1, 1)).premultiply(this.m);
    const w = v.map((q) => new THREE.Vector3(...q).applyMatrix4(M)); const pv = new THREE.Vector3(...this.pivot).applyMatrix4(this.m);
    col.set(color); const jit = o.jit ?? 0.05;
    for (const f of faces) {
      const k = 1 + (rnd() - 0.5) * jit * 2, r = Math.min(1, col.r * k), g = Math.min(1, col.g * k), bl = Math.min(1, col.b * k);
      for (let i = 1; i < f.length - 1; i++) {
        a.copy(w[f[0]]); b.copy(w[f[i]]); c.copy(w[f[i + 1]]); n.copy(b).sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-14) continue; n.normalize();
        for (const q of [a, b, c]) { this.pos.push(q.x, q.y, q.z); this.nor.push(n.x, n.y, n.z); this.idx.push(this.idx.length ? this.pos.length / 3 - 1 : 0); this.colr.push(r, g, bl); this.dat.push(this.limbId, o.glow ?? 0); this.piv.push(pv.x, pv.y, pv.z); }
      }
    }
    return this;
  }
  /** Box standing on y (y is the bottom). tx, tz shrink the top. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, o: Opt = {}) {
    const p = w / 2, q = d / 2, tx = p * (o.tx ?? 1), tz = q * (o.tz ?? 1), r = o.rx || o.rz ? h / 2 : 0;
    return this.poly([[-p, -r, -q], [p, -r, -q], [p, -r, q], [-p, -r, q], [-tx, h - r, -tz], [tx, h - r, -tz], [tx, h - r, tz], [-tx, h - r, tz]], [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]], x, y + r, z, color, o);
  }
  /** Tapered cylinder standing on y. */
  cyl(rb: number, rt: number, h: number, s: number, x: number, y: number, z: number, color: string, o: Opt = {}) {
    const v: V3[] = [], f: number[][] = [], r = o.rx || o.rz ? h / 2 : 0;
    for (let i = 0; i < s; i++) { const t = ((i + 0.5) / s) * Math.PI * 2; v.push([Math.sin(t) * rb, -r, Math.cos(t) * rb]); }
    if (rt < 1e-4) { v.push([0, h - r, 0]); for (let i = 0; i < s; i++) f.push([i, (i + 1) % s, s]); }
    else { for (let i = 0; i < s; i++) { const t = ((i + 0.5) / s) * Math.PI * 2; v.push([Math.sin(t) * rt, h - r, Math.cos(t) * rt]); } for (let i = 0; i < s; i++) f.push([i, (i + 1) % s, s + ((i + 1) % s), s + i]); f.push(Array.from({ length: s }, (_, i) => s + i)); }
    f.push(Array.from({ length: s }, (_, i) => s - 1 - i));
    return this.poly(v, f, x, y + r, z, color, o);
  }
  cone(r: number, h: number, s: number, x: number, y: number, z: number, color: string, o: Opt = {}) { return this.cyl(r, 0, h, s, x, y, z, color, o); }
  /** Surface of revolution from [radius, height] pairs. */
  lathe(pts: [number, number][], s: number, x: number, y: number, z: number, color: string, o: Opt = {}) {
    const v: V3[] = [], f: number[][] = [];
    for (const [r, h] of pts) for (let i = 0; i < s; i++) { const t = ((i + 0.5) / s) * Math.PI * 2; v.push([Math.sin(t) * r, h, Math.cos(t) * r]); }
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < s; i++) { const j = (i + 1) % s; f.push([k * s + i, k * s + j, (k + 1) * s + j, (k + 1) * s + i]); }
    return this.poly(v, f, x, y, z, color, o);
  }
  ball(r: number, x: number, y: number, z: number, color: string, o: Opt & { sy?: number; sx?: number; sz?: number; seg?: number } = {}) {
    const s = o.seg ?? 6, R = 4, pts: [number, number][] = []; for (let i = 0; i <= R; i++) { const t = -Math.PI / 2 + (i / R) * Math.PI; pts.push([Math.max(0.0005, Math.cos(t) * r), Math.sin(t) * r * (o.sy ?? 1)]); }
    this.push(x, y, z); const v = this.m.clone(); if (o.sx || o.sz) this.m.multiply(new THREE.Matrix4().makeScale(o.sx ?? 1, 1, o.sz ?? 1)); this.lathe(pts, s, 0, 0, 0, color, o); this.m = v; return this.pop();
  }
  dome(r: number, h: number, s: number, x: number, y: number, z: number, color: string, o: Opt = {}) { const pts: [number, number][] = []; for (let i = 0; i <= 4; i++) { const t = (i / 4) * Math.PI / 2; pts.push([Math.max(0.0005, Math.cos(t) * r), Math.sin(t) * h]); } return this.lathe(pts, s, x, y, z, color, o); }
  /** Gabled roof: ridge along z. */
  gable(w: number, h: number, d: number, x: number, y: number, z: number, color: string, wall?: string, o: Opt = {}) {
    const p = w / 2, q = d / 2;
    this.poly([[-p, 0, -q], [p, 0, -q], [p, 0, q], [-p, 0, q], [0, h, -q], [0, h, q]], [[0, 4, 5, 3], [2, 5, 4, 1], [0, 1, 2, 3]], x, y, z, color, o);
    return this.poly([[-p, 0, -q], [p, 0, -q], [p, 0, q], [-p, 0, q], [0, h, -q], [0, h, q]], [[3, 2, 5], [1, 0, 4]], x, y, z, wall ?? color, o);
  }
  /** Hipped roof with a ridge of length k*d. */
  hip(w: number, h: number, d: number, x: number, y: number, z: number, color: string, k = 0.4, o: Opt = {}) { const p = w / 2, q = d / 2, r = q * k; return this.poly([[-p, 0, -q], [p, 0, -q], [p, 0, q], [-p, 0, q], [0, h, -r], [0, h, r]], [[0, 4, 5, 3], [2, 5, 4, 1], [3, 5, 2], [1, 4, 0], [0, 1, 2, 3]], x, y, z, color, o); }
  tube(p: V3, q: V3, r: number, color: string, s = 4) { // a stick between two points
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    this.push(p[0], p[1], p[2], 0); this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(e)); this.cyl(r, r, l, s, 0, 0, 0, color); return this.pop();
  }
  /** A sculpted part from the Blender kit. flip mirrors it to the other side of the body. */
  kit(name: string, paint: Paint | number[], flip = false) {
    const q = part(name), pal = Array.isArray(paint) ? paint : palette(paint), base = this.pos.length / 3, f = flip ? -1 : 1, nm = new THREE.Matrix3().getNormalMatrix(this.m), pv = new THREE.Vector3(...this.pivot).applyMatrix4(this.m), inv = this.m.determinant() < 0 !== flip;
    for (let i = 0; i < q.n; i++) { a.set(q.pos[i * 3] * f, q.pos[i * 3 + 1], q.pos[i * 3 + 2]).applyMatrix4(this.m); n.set(q.nor[i * 3] * f, q.nor[i * 3 + 1], q.nor[i * 3 + 2]).applyMatrix3(nm).normalize(); const k = q.mat[i] * 3, o = 0.18 + 0.82 * (q.ao[i] / 255); this.pos.push(a.x, a.y, a.z); this.nor.push(n.x, n.y, n.z); this.colr.push(pal[k] * o, pal[k + 1] * (o * 0.96 + 0.04 * o * o), pal[k + 2] * (o * 0.93 + 0.07 * o * o)); this.dat.push(this.limbId, q.mat[i] === GLOW ? 0.85 : 0); this.piv.push(pv.x, pv.y, pv.z); }
    for (let i = 0; i < q.idx.length; i += 3) this.idx.push(base + q.idx[i], base + q.idx[i + (inv ? 2 : 1)], base + q.idx[i + (inv ? 1 : 2)]);
    return this;
  }
  /** Adds another build under the current transform. */
  join(o: MB) { const base = this.pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(this.m); for (let i = 0; i < o.pos.length; i += 3) { a.set(o.pos[i], o.pos[i + 1], o.pos[i + 2]).applyMatrix4(this.m); n.set(o.nor[i], o.nor[i + 1], o.nor[i + 2]).applyMatrix3(nm).normalize(); this.pos.push(a.x, a.y, a.z); this.nor.push(n.x, n.y, n.z); this.piv.push(a.x, a.y, a.z); this.dat.push(0, o.dat[(i / 3) * 2 + 1]); this.colr.push(o.colr[i], o.colr[i + 1], o.colr[i + 2]); } for (const k of o.idx) this.idx.push(base + k); return this; }
  scaled(x: number, y: number, z: number) { this.m.multiply(new THREE.Matrix4().makeScale(x, y, z)); return this; }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.colr, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.dat, 2)); g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.piv, 3));
    g.setIndex(this.idx.length > 0 && this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeBoundingSphere(); return g;
  }
}
export const shade = (h: string, k: number) => { const q = new THREE.Color(h); q.offsetHSL(0, 0, k); return `#${q.getHexString()}`; };
export const mix = (h: string, w: string, k: number) => `#${new THREE.Color(h).lerp(new THREE.Color(w), k).getHexString()}`;
