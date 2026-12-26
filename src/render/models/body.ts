// Six sculpted men (art-src/bodies), posed and dressed as every soldier, rider and worker in the game.
// Built in their own units (1 tall), then shrunk to game size. Joints bend smoothly: a vertex can follow a limb only part of the way.
import * as THREE from 'three';
import { AIM, GUN, TWO, ARM_L, ARM_R, LEG_A, LEG_B, MB, NOCK, THRUST, bend } from '../mb';
import type { Helmet, Shield, Weapon } from '../../data/civs';
import * as TUNIC from './body.gen';
import * as MORE from './bodies.gen';
import { GLOW, hasPart, palette, part, unpack, type Paint, type Part } from './kit';

type V = [number, number, number];
export type Kind = 'tribal' | 'tunic' | 'armour' | 'jacket' | 'modern' | 'future';
export interface Dress { kind: Kind; paint: Paint; team: string; hair: string; hcol: string; variant?: 'plain' | 'chest' | 'apron'; helmet: Helmet; hat: string; open: boolean; hairdo: string; beard: boolean; tash?: boolean; weapon: Weapon; shield: Shield; pack?: boolean; cape?: boolean; ride?: boolean; mood: number; }
/** Where each man bends. pit: the armpit, below which the arm hangs clear of the body by `out` per unit. hat: nudge for his skull. */
interface Rig { sh: V; el: V; gr: V; hip: V; pit: [number, number]; out: number; soft: number; hat: number; front: number; }
const RIG: Record<Kind, Rig> = {
  tunic: { sh: [0.165, 0.625, -0.06], el: [0.285, 0.455, -0.07], gr: [0.392, 0.262, -0.015], hip: [0.095, 0.24, -0.04], pit: [0.178, 0.5], out: 0.4, soft: 1, hat: 0, front: 0.12 },
  tribal: { sh: [0.18, 0.61, -0.045], el: [0.295, 0.46, -0.03], gr: [0.385, 0.3, 0.045], hip: [0.11, 0.24, -0.02], pit: [0.18, 0.52], out: 0.42, soft: 1, hat: -0.012, front: 0.17 },
  armour: { sh: [0.205, 0.62, -0.03], el: [0.325, 0.475, -0.02], gr: [0.41, 0.3, 0.06], hip: [0.12, 0.24, -0.02], pit: [0.212, 0.6], out: 0.21, soft: 0.55, hat: 0.018, front: 0.22 },
  jacket: { sh: [0.17, 0.615, -0.06], el: [0.3, 0.46, -0.06], gr: [0.385, 0.285, -0.02], hip: [0.105, 0.27, -0.05], pit: [0.172, 0.51], out: 0.42, soft: 1, hat: -0.014, front: 0.1 },
  modern: { sh: [0.19, 0.62, -0.04], el: [0.31, 0.47, -0.02], gr: [0.385, 0.3, 0.045], hip: [0.11, 0.28, -0.02], pit: [0.188, 0.51], out: 0.38, soft: 1, hat: 0.008, front: 0.17 },
  future: { sh: [0.195, 0.625, -0.075], el: [0.325, 0.465, -0.065], gr: [0.4, 0.3, -0.02], hip: [0.11, 0.28, -0.05], pit: [0.178, 0.51], out: 0.42, soft: 0.6, hat: 0.014, front: 0.13 },
};
export const BODY_K = 0.5; // his height in game units
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mt = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), rot = (x: number, y: number, z: number, o: THREE.EulerOrder = 'XYZ') => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, o)), scl = (x: number, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);
const about = (p: V, r: THREE.Matrix4) => mt(...p).multiply(r).multiply(mt(-p[0], -p[1], -p[2])), sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const R90 = -Math.PI / 2, len = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** An arm by joint angles (sh, el), or by where the upper arm and the forearm point (u, f). */
interface Arm { sh?: V; el?: V; u?: V; f?: V; }
const ARMS = {
  spear: { sh: [0.05, 0, -0.42], el: [R90 + 0.1, 0, 0.1] }, guard: { sh: [0.0, 0, -0.38], el: [-1.25, 0, 0] }, shield: { sh: [-0.32, 0, -0.3], el: [-1.05, 0, -0.55] }, rein: { sh: [-0.45, 0, -0.45], el: [-0.85, 0, -0.35] }, rest: { sh: [-0.05, 0, -0.32], el: [-0.55, 0, -0.35] },
  draw: { u: [0.93, -0.3, 0.02], f: [-0.42, 0.12, 0.9] }, hold: { u: [0.02, -0.08, 1], f: [0.08, 0, 1] },
} satisfies Record<string, Arm>;
/** Bends an arm so the hand lands on a point (right side coordinates), elbow towards `pole`. */
function reach(R: Rig, s: number, at: V, pole: V): Arm {
  const S = v3(R.sh[0] * s, R.sh[1], R.sh[2]), d = v3(...at).sub(S), a = len(R.sh, R.el), b = len(R.el, R.gr), L = Math.min(d.length(), (a + b) * 0.985); d.normalize(); const c = (a * a + L * L - b * b) / (2 * a * L), p = v3(...pole).addScaledVector(d, -v3(...pole).dot(d)).normalize(), u = d.clone().multiplyScalar(c).addScaledVector(p, Math.sqrt(Math.max(0, 1 - c * c))), f = d.clone().multiplyScalar(L).addScaledVector(u, -a).normalize(); return { u: [u.x, u.y, u.z], f: [f.x, f.y, f.z] };
}
function joints(R: Rig, a: Arm, s: number): [THREE.Matrix4, THREE.Matrix4] {
  const SH = R.sh, EL = R.el, UP = v3(EL[0] - SH[0], EL[1] - SH[1], EL[2] - SH[2]).normalize(), LO = v3(R.gr[0] - EL[0], R.gr[1] - EL[1], R.gr[2] - EL[2]).normalize(), side = (p: V): V => [p[0] * s, p[1], p[2]], f = (r: V = [0, 0, 0]): V => [r[0], r[1] * s, r[2] * s];
  if (a.u && a.f) { const q1 = new THREE.Quaternion().setFromUnitVectors(v3(UP.x * s, UP.y, UP.z), v3(...a.u).normalize()), q2 = new THREE.Quaternion().setFromUnitVectors(v3(LO.x * s, LO.y, LO.z).applyQuaternion(q1), v3(...a.f).normalize()).multiply(q1), E0 = side(EL), sh = about(side(SH), new THREE.Matrix4().makeRotationFromQuaternion(q1)), e = v3(...E0).applyMatrix4(sh); return [sh, mt(e.x, e.y, e.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q2)).multiply(mt(-E0[0], -E0[1], -E0[2]))]; }
  const sh = about(side(SH), rot(...f(a.sh), 'ZYX')); return [sh, sh.clone().multiply(about(side(EL), rot(...f(a.el), 'ZYX')))];
}
const cache = new Map<string, Part>(); const body = (n: string) => { let p = cache.get(n); if (!p) cache.set(n, (p = n in TUNIC.INDEX ? unpack(TUNIC.DATA, TUNIC.INDEX[n]) : unpack(MORE.DATA, MORE.INDEX[n]))); return p; };

const disc = (m: MB, r: number, tall: number, c: string, rim: string, boss: string, seg: number) => { m.mul(rot(Math.PI / 2, 0, 0)); m.mul(scl(1, 1, tall)); m.lathe([[0.001, -0.012], [r, -0.012], [r * 1.04, 0.004], [r * 0.9, 0.018]], seg, 0, 0, 0, rim); m.lathe([[r * 0.9, 0.018], [r * 0.3, 0.032], [0.001, 0.034]], seg, 0, 0, 0, c); m.lathe([[r * 0.3, 0.03], [r * 0.2, 0.055], [0.001, 0.062]], seg > 9 ? 8 : 5, 0, 0, 0, boss); m.pop(); m.pop(); };
const tower = (m: MB, c: string, g: string, n: number) => { const w = 0.1, h = 0.17, z = (x: number) => 0.045 * (1 - (x / w) ** 2), strip = (y0: number, y1: number, k: number, o: number, col: string) => { for (let i = 0; i < n; i++) { const a = -w * k + (2 * w * k * i) / n, b = -w * k + (2 * w * k * (i + 1)) / n; m.poly([[a, y0, z(a) + o], [b, y0, z(b) + o], [b, y1, z(b) + o], [a, y1, z(a) + o], [a, y0, z(a) - 0.012], [b, y0, z(b) - 0.012], [b, y1, z(b) - 0.012], [a, y1, z(a) - 0.012]], [[0, 1, 2, 3], [7, 6, 5, 4], ...(o > 0.003 ? [[3, 2, 6, 7], [1, 0, 4, 5]] : []), ...(i === n - 1 ? [[2, 1, 5, 6]] : []), ...(i === 0 ? [[0, 3, 7, 4]] : [])], 0, 0, 0, col, { jit: 0 }); } }; strip(-h + 0.018, h - 0.018, 1, 0, c); strip(h - 0.02, h, 1.03, 0.006, g); strip(-h, -h + 0.02, 1.03, 0.006, g); m.box(0.014, 0.25, 0.012, 0, -0.125, 0.05, g); m.box(0.12, 0.014, 0.03, 0, -0.007, 0.032, g); m.mul(mt(0, 0, 0.05).multiply(rot(Math.PI / 2, 0, 0))); m.lathe([[0.034, 0], [0.024, 0.02], [0.001, 0.027]], n > 3 ? 8 : 5, 0, 0, 0, g); m.pop(); };

/** Weapons held up with both arms: the bearer keeps them level while there is a target. */
export const aimed = (w: Weapon) => w === 'bow' || w === 'longbow' || w === 'launcher' || GUNS.includes(w);
const GUNS: Weapon[] = ['crossbow', 'musket', 'rifle', 'mg', 'plasma', 'rail'];
/** lod 0 close, 1 crowded battles, 2 far away. helm and tool draw the plain blocky versions used from far. */
export function bodyMan(m: MB, d: Dress, lod: 0 | 1 | 2, helm: (m: MB, y: number) => void, tool: (m: MB) => void) {
  const R = RIG[d.kind], SH = R.sh, EL = R.el, GR = R.gr, HIP = R.hip, tunic = d.kind === 'tunic', pal = palette(d.paint), p = body((tunic ? d.variant ?? 'plain' : d.kind) + lod), o = new MB(), LO = v3(GR[0] - EL[0], GR[1] - EL[1], 0).normalize();
  const bow = d.weapon === 'bow' || d.weapon === 'longbow', gun = GUNS.includes(d.weapon), tube = d.weapon === 'launcher', two = d.weapon === 'greatsword', pole = d.weapon === 'spear' || d.weapon === 'javelin' || d.weapon === 'pike' || d.weapon === 'halberd' || d.weapon === 'lance', armed = d.weapon !== 'none', sh = d.shield !== 'none' && !gun && !two;
  const gx = SH[0] * 0.62, gz = R.front + 0.05, down: V = [0.35, -1, -0.1], one = d.ride && armed && !bow && !gun;
  const RA = joints(R, bow ? ARMS.draw : gun ? reach(R, 1, [gx, 0.49, gz], [0.9, -0.7, -0.5]) : tube ? reach(R, 1, [SH[0] + 0.01, 0.6, 0.2], down) : two ? reach(R, 1, [0.06, 0.45, R.front + 0.1], [1, -0.3, 0]) : one && pole ? ARMS.guard : pole ? ARMS.spear : armed ? ARMS.guard : d.ride ? ARMS.rein : ARMS.rest, 1);
  const LA = joints(R, bow ? ARMS.hold : gun ? reach(R, -1, [gx - 0.075, 0.505, gz + 0.13], [-0.5, -1, 0]) : tube ? reach(R, -1, [0.09, 0.57, 0.25], [-0.5, -1, 0]) : two ? reach(R, -1, [0.02, 0.38, R.front + 0.07], [-1, -0.3, 0]) : sh ? ARMS.shield : d.ride ? ARMS.rein : ARMS.rest, -1);
  const aim = bow || gun || tube, idR = bow ? AIM : aim ? GUN : pole && !d.ride ? THRUST : two ? TWO : ARM_R, idL = bow ? AIM : aim ? GUN : two ? TWO : ARM_L, J = [RA, LA], N = [0, 1].map((i) => J[i].map((q) => new THREE.Matrix3().getNormalMatrix(q)));
  const hat = !!d.hat && !d.open, tuck = hat && hasPart(d.hat) && low(d.hat) < 0.385, HAIR = 10, DARK = 8, SKIN = 0, LEATHER = 7, KNEE = 0.15;
  // vertices
  const q = v3(), a = v3(), b = v3(), n = v3(), na = v3(), nb = v3(), skull: boolean[] = [];
  for (let i = 0; i < p.n; i++) {
    q.fromArray(p.pos, i * 3); n.fromArray(p.nor, i * 3); const s = q.x >= 0 ? 1 : -1, ax = Math.abs(q.x), mt0 = p.mat[i], y0 = q.y; let id = 0, w = 0; skull.push(q.y > 0.925);
    if (mt0 === HAIR) q.y += (ax - 0.058) * d.mood * 0.42 - Math.max(0, d.mood) * 0.006; else if (tunic && mt0 === DARK && q.y < 0.79 && d.mood > 0.5) q.y = 1.53 - q.y; // eyebrows and mouth
    if (tuck && ax > 0.116 && q.y > 0.73 && ax < 0.17) q.x = s * 0.116;
    if (hat && q.y > 0.9) { const k = 1 - 0.14 * sm(0.905, 0.95, q.y); q.x *= k; q.z *= q.z > 0 ? 1 - 0.24 * sm(0.905, 0.935, q.y) : k; q.y -= Math.max(0, q.y - 0.93) * 0.35; }
    if (tunic && mt0 === 3 && q.y > 0.41) { q.x *= 1.05; q.z = -0.04 + (q.z + 0.04) * 1.11; }
    const line = R.pit[0] + Math.max(0, R.pit[1] - y0) * R.out, high = y0 > R.pit[1], arm = y0 > 0.17 && y0 < 0.8 && ax > (high ? SH[0] - 0.065 : line) && !(y0 > 0.7 && ax < 0.168);
    if (arm) { w = high ? sm(SH[0] - 0.045, SH[0] + 0.045, ax) : sm(line, line + 0.024, ax); if (R.soft < 1 && y0 > 0.575) w *= R.soft; const e = sm(-0.065, 0.055, (ax - EL[0]) * LO.x + (y0 - EL[1]) * LO.y), k = s > 0 ? 0 : 1; a.copy(q).applyMatrix4(J[k][0]); b.copy(q).applyMatrix4(J[k][1]); a.lerp(b, e); q.lerp(a, w); na.copy(n).applyMatrix3(N[k][0]); nb.copy(n).applyMatrix3(N[k][1]); n.lerp(na.lerp(nb, e), w).normalize(); id = s > 0 ? idR : idL; }
    else if (d.ride) { // in the saddle: thighs forward and out, shins down
      w = sm(HIP[1] + 0.1, HIP[1] - 0.02, y0) * sm(0, 0.05, ax); if (w > 0) { const kn = sm(KNEE + 0.045, KNEE - 0.045, y0), H0: V = [HIP[0] * s, HIP[1], HIP[2]], T = about(H0, rot(-1.12, s * 0.42, 0, 'YXZ')), S2 = T.clone().multiply(about([HIP[0] * s, KNEE, HIP[2]], rot(1.0, 0, 0))); a.copy(q).applyMatrix4(T); b.copy(q).applyMatrix4(S2); a.lerp(b, kn); q.lerp(a, w); na.copy(n).transformDirection(T); nb.copy(n).transformDirection(S2); n.lerp(na.lerp(nb, kn), w).normalize(); } w = 0;
    } else if (d.kind === 'tunic' ? ax < 0.24 && (mt0 === SKIN && y0 < 0.23 || mt0 === LEATHER && y0 < 0.15) : d.kind === 'tribal' ? mt0 === SKIN && y0 < 0.24 : d.kind === 'armour' ? mt0 !== 1 && y0 < 0.24 : y0 < 0.31 && ax > 0.004) { w = tunic || d.kind === 'tribal' || d.kind === 'armour' ? sm(0.23, 0.12, y0) : sm(0.31, 0.17, y0); id = s > 0 ? LEG_A : LEG_B; }
    if (w < 0.02) id = 0; const c = mt0 * 3, k = 0.3 + 0.7 * (p.ao[i] / 255); o.pos.push(q.x, q.y, q.z); o.nor.push(n.x, n.y, n.z); o.colr.push(pal[c] * k, pal[c + 1] * (k * 0.96 + 0.04 * k * k), pal[c + 2] * (k * 0.93 + 0.07 * k * k)); o.dat.push(id ? bend(id, w) : 0, mt0 === GLOW ? 0.9 : 0);
    if (id === LEG_A || id === LEG_B) o.piv.push(HIP[0] * s, HIP[1], HIP[2]); else o.piv.push(id ? SH[0] * s : 0, id ? SH[1] : 0, id ? SH[2] : 0);
  }
  for (let i = 0; i < p.idx.length; i += 3) { const t = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]; if (tuck && t.every((k) => skull[k])) continue; o.idx.push(...t); } // no one sees the top of a head inside a helmet
  // hat, hair and beard
  const g = new MB(), put = (s: number, id: number) => { o.graft(g, id, id ? [SH[0] * s, SH[1], SH[2]] : [0, 0, 0]); g.clear(); };
  const head = (name: string, s: V = [1.24, 1.4, 1.36], y = 0, z = 0, pt = pal) => { g.mul(mt(0, 0.905 + y, z + R.hat).multiply(scl(...s)).multiply(mt(0, -0.42, 0))); g.kit(name, pt); g.pop(); };
  if (lod) { g.mul(mt(0, 0.905, R.hat).multiply(scl(1 / BODY_K * 0.98))); helm(g, 0); g.pop(); if (d.beard && lod === 1) g.box(0.15, 0.075, 0.04, 0, 0.695, 0.145 + R.hat, d.hair, { tx: 0.8 }); }
  else { if (d.open) head(d.hairdo, [1.27, 1.42, 1.38]); else if (!tuck && hat) head('hair_short', [1.2, 1.2, 1.3], -0.035); if (d.hat) { if (d.hat === 'h_band') head(d.hat, [1.4, 1.7, 1.48], 0.02); else if (d.hat === 'h_straw' || d.hat === 'h_gat') head(d.hat, [1.02, 1.35, 1.08], 0.025, -0.02, d.hat === 'h_straw' ? palette({ c1: '#dcb96c', c2: '#c49a4e', team: d.team, leather: '#a9713f' }) : pal); else head(d.hat); } if (d.hat === 'h_roman') { g.mul(mt(0, 0.89, -0.135).multiply(rot(0.3, 0, 0))); g.box(0.215, 0.14, 0.03, 0, -0.14, 0, d.hcol, { tx: 0.95 }); g.pop(); } if (d.beard) head('beard', [1.72, 1.3, 1.86], -0.05, 0.004); else if (d.tash) head('mustache', [1.75, 1.5, 1.95], -0.004, 0); }
  put(1, 0);
  if (d.cape) { if (lod) g.box(0.32, 0.5, 0.03, 0, 0.14, -0.23, d.team, { rx: 0.14, tx: 0.8 }); else { g.mul(mt(0, 0.0, -0.06).multiply(scl(2.3))); g.kit('cape', pal); g.pop(); } put(1, 0); }
  if (d.pack) { g.mul(mt(0, 0.0, -0.02).multiply(scl(2.0))); if (lod) { g.box(0.13, 0.13, 0.075, 0, 0.17, -0.105, '#c79f63', { tx: 0.9 }); g.cyl(0.024, 0.024, 0.16, 5, 0, 0.235, -0.1, d.team, { rz: Math.PI / 2 }); } else g.kit('pack', pal); g.pop(); put(1, 0); }
  // weapon and shield, held in his real hands
  const hand = (s: number) => v3(GR[0] * s, GR[1], GR[2]).applyMatrix4(J[s > 0 ? 0 : 1][1]), hold = (s: number, k: number, of: V, r: V) => { const h = hand(s); g.mul(mt(h.x + of[0], h.y + of[1], h.z + of[2]).multiply(rot(...r, 'YXZ')).multiply(scl(k))); };
  if (bow) {
    const L = hand(-1), Q = hand(1), dir = L.clone().sub(Q).normalize(), H = d.weapon === 'longbow' ? 1.25 : 1, at = (h: number, f: number): V => { const e = L.clone().addScaledVector(dir, f); return [e.x, e.y + h * H, e.z]; }, W = '#6d3f20', pts: [number, number][] = lod === 2 ? [[-0.42, -0.13], [0, 0.04], [0.42, -0.13]] : [[-0.42, -0.13], [-0.3, -0.02], [-0.1, 0.03], [0.1, 0.03], [0.3, -0.02], [0.42, -0.13]], qq: V = [Q.x, Q.y, Q.z], sg = lod ? 3 : 5;
    for (let i = 0; i < pts.length - 1; i++) g.tube(at(...pts[i]), at(...pts[i + 1]), i === 2 ? 0.021 : 0.016, W, sg); if (lod < 2) { g.tube(at(-0.41, -0.13), qq, 0.004, '#f3e8cc', 3); g.tube(qq, at(0.41, -0.13), 0.004, '#f3e8cc', 3); } put(1, AIM);
    if (lod < 2) { g.tube(qq, at(0, 0.13), 0.008, '#d9b77a', sg); g.tube(at(0, 0.12), at(0, 0.17), 0.018, '#c9d2d8', sg); put(1, NOCK); }
    g.mul(mt(-0.04, 0.14, -0.045).multiply(scl(1.7))); if (lod) g.box(0.05, 0.15, 0.05, 0.045, 0.19, -0.09, '#8b5a35', { rz: 0.3 }); else g.kit('quiver', pal); g.pop(); put(1, 0);
  } else if (armed) {
    const kit = d.weapon === 'greatsword' ? 'w_great' : d.weapon === 'halberd' ? 'w_spear' : 'w_' + d.weapon, r: V = gun ? [0, -0.48, 0] : tube ? [0, -0.1, 0] : two ? [0.8, 0, 0.3] : d.weapon === 'lance' ? [-0.12, -0.06, 0] : one && pole ? [1.3, -0.1, 0] : d.weapon === 'pistol' ? [0, 0, 0] : pole ? [0, 0.08, -0.06] : [0.42, 0.06, -0.08]; hold(1, pole ? 2.05 : gun ? 1.75 : 2, gun ? [0, 0.01, 0.01] : tube ? [0, 0.1, -0.12] : [0, 0, 0], r); if (tube) { const c = lod ? 5 : 9, at = (z: number, r1: number, z2: number, r2: number, col: string) => { g.mul(rot(Math.PI / 2, 0, 0)); g.lathe([[0.001, z], [r1, z], [r2, z2], [0.001, z2]], c, 0, 0, 0, col); g.pop(); }; at(-0.19, 0.036, -0.12, 0.028, '#4e5834'); at(-0.12, 0.028, 0.16, 0.028, '#5f6b3f'); at(0.15, 0.022, 0.21, 0.05, '#8a8f6a'); at(0.21, 0.05, 0.31, 0.004, '#8a8f6a'); if (!lod) { g.box(0.018, 0.05, 0.022, 0, -0.06, 0.02, '#33343c'); g.box(0.012, 0.03, 0.05, -0.034, 0.012, 0.03, '#33343c'); } } else if (!lod && hasPart(kit) && !'hammer hatchet pick hoe'.includes(d.weapon)) g.kit(kit, pal); else tool(g); g.pop(); put(1, idR);
  }
  if (sh && !bow) {
    const seg = lod === 2 ? 7 : lod ? 9 : 14, rim = '#dfe3e0', gold = '#e0a93c'; if (d.shield === 'scutum' || d.shield === 'tower') { hold(-1, 1.95, [0, -0.02, 0.07], [-0.3, -0.04, 0]); tower(g, d.team, gold, lod ? 2 : 5); }
    else { hold(-1, d.shield === 'oval' ? 1.85 : 2.05, [-0.02, 0, 0.05], [-0.4, -0.05, 0]); if (d.shield === 'hoplon') { disc(g, 0.15, 1, d.team, '#d39a48', '#d39a48', seg); } else if (d.shield === 'hide') disc(g, 0.11, 1.15, '#b98a57', '#7c4a28', '#7c4a28', seg); else disc(g, d.shield === 'oval' ? 0.108 : 0.13, d.shield === 'oval' ? 1.45 : 1, d.team, rim, gold, seg); } g.pop(); put(-1, idL);
  }
  m.push(0, 0, 0, 0, BODY_K); m.absorb(o); m.pop();
}
const lows = new Map<string, number>(); function low(n: string) { let y = lows.get(n); if (y === undefined) { const p = part(n); y = 9; for (let i = 1; i < p.pos.length; i += 3) y = Math.min(y, p.pos[i]); lows.set(n, y); } return y; }
