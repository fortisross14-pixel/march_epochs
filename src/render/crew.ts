// The people you see at work: they walk out of town, move around the site, swing a tool, and go home when it is done.
import * as THREE from 'three';
import { CIVS } from '../data/civs';
import { dist, nearest } from '../sim/geo';
import { WORKER, cellDir } from './view';
import type { Building } from '../sim/types';
import type { View } from './view';

interface Hand { s: 'go' | 'work' | 'back'; t: number; a: number; i: number; h: number; step: number; }
interface Gang { hands: Hand[]; tool: number; r: number; mid?: THREE.Vector3; }
/** Digging has no building: the crew follows the end of the line. */
type Site = Pick<Building, 'id' | 'n' | 'c' | 'city' | 'type' | 'crew' | 'workers' | 'prog'>;
/** Tools by work, as unit variants: hammer, axe, pick, hoe. */
const TOOL: Record<string, number> = { lumber: -4, quarry: -5, mine: -5, farm: -6 };
const P = new THREE.Vector3(), H = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), T = new THREE.Vector3(), M = new THREE.Matrix4();
const WALK = 1.5, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Crews {
  private gangs = new Map<number, Gang>(); private first = true;
  constructor(private v: View) {}
  update(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.v.g, near = this.v.rig.dist < 36, sp = Math.min(3, this.v.speed), fresh = this.first; this.first = false;
    if (!near) { this.gangs.clear(); this.first = true; return; }
    const digs: Site[] = g.digs.filter((d) => d.crew > 0 && d.at < d.cells.length).map((d) => ({ id: d.id, n: d.n, c: d.cells[d.at], city: g.ownCity[d.cells[d.at]], type: 'dig-' + d.k, crew: d.crew, workers: 0, prog: 1 }));
    for (const id of this.gangs.keys()) if (!g.blds.has(id) && !digs.some((d) => d.id === id)) this.gangs.delete(id);
    for (const b of [...g.blds.values(), ...digs] as Site[]) {
      const dig = b.type.startsWith('dig-'), tool = dig ? (b.type === 'dig-trench' || b.type === 'dig-mine' ? -5 : -3) : b.crew ? -3 : b.prog >= 1 ? TOOL[b.type] ?? 0 : 0, want = b.crew ? Math.min(8, b.crew) : tool ? Math.min(3, b.workers) : 0; let G = this.gangs.get(b.id);
      if ((!want && !G) || !(g.seen[b.c] || b.n === g.me || this.v.all)) continue;
      if (!G) this.gangs.set(b.id, (G = { hands: [], tool, r: 0.7 }));
      if (want && tool !== G.tool) G.tool = tool; if (dig) { const t = cellDir(g, b.c); if (!G.mid) G.mid = t.clone(); else G.mid.lerp(t, Math.min(1, dt * sp * 1.6)).normalize(); } this.mid = G.mid ?? null; G.r = dig ? 0.62 : b.type === 'city' ? (this.job(b) === 'wall' ? 3.45 : this.job(b) === 'road' ? 0.32 : 1.2) : G.tool === -6 ? 0.4 : 0.7;
      const city = g.cities.get(b.city), from = b.type === 'city' || !city ? -1 : city.c, L = from < 0 ? 0 : dist(g.w.geo, from, b.c), on = G.hands.filter((x) => x.s !== 'back');
      for (let k = on.length; k < want; k++) { const old = G.hands.find((x) => x.s === 'back'); if (old) { old.s = 'go'; old.t = Math.max(0, L - G.r - 0.9 - old.t); } else { const i = [0, 1, 2, 3, 4, 5, 6, 7].find((q) => !G!.hands.some((x) => x.i === q)) ?? 0; G.hands.push({ s: fresh || L < 2 || L > 14 ? 'work' : 'go', t: -k * 0.35, a: fresh ? i * 2.4 : 0, i, h: i * 0.37 % 1, step: 0 }); } }
      for (let k = on.length; k > want; k--) { const x = on[k - 1]; x.s = 'back'; x.t = 0; }
      this.move(b, G, from, L, Math.min(dt * sp, 0.4), inView); this.mid = null;
      G.hands = G.hands.filter((x) => x.s !== 'back' || (from >= 0 && x.t < L - G!.r - 0.9)); if (!G.hands.length && !want) this.gangs.delete(b.id);
    }
    // citizens with nothing to do stand about in the capital
    const cp = g.capital(g.me), n = g.nations[g.me]; if (cp && n.idle > 0 && inView(this.v.cellPos(cp.c), 4)) { this.basis(cp.c, -1); for (let i = 0; i < Math.min(5, n.idle); i++) { this.at(cp.c, 2.2 + i * 0.42, 1.25); this.draw(cp.c, g.me, -2, 0, 0, 0, i); } }
  }
  private mid: THREE.Vector3 | null = null;
  private job(b: Site) { return b.type === 'city' ? this.v.g.cities.get(b.id)?.job ?? '' : ''; }
  /** Where the work is: at the building, or at the end of the road being laid. */
  private spot(b: Site) { const g = this.v.g; if (this.job(b) === 'road') { const r = g.roads.find((x) => x.a === b.id && x.k < 1); if (r) return r.cells[Math.min(r.cells.length - 1, Math.floor(r.k * r.cells.length))]; } return b.c; }
  /** Two directions along the ground at a site; the first one points to town. */
  private basis(c: number, from: number) { const g = this.v.g, d = this.mid ?? cellDir(g, c); if (from >= 0) E1.copy(cellDir(g, from)).sub(d); else E1.set(0, 1, 0).cross(d); E1.addScaledVector(d, -E1.dot(d)).normalize(); E2.crossVectors(d, E1); }
  private at(c: number, a: number, r: number) { const g = this.v.g, d = this.mid ?? cellDir(g, c); P.copy(d).addScaledVector(E1, (Math.cos(a) * r) / g.R).addScaledVector(E2, (Math.sin(a) * r) / g.R).normalize(); H.copy(d).sub(P).normalize(); }
  private draw(hint: number, n: number, tool: number, phase: number, walk: number, atk: number, seed: number): boolean {
    const g = this.v.g; this.v.sidestep(P, H, this.v.planet.aside(P, H, nearest(g.w.geo, P.x, P.y, P.z, hint), 0.07, false)); const c = nearest(g.w.geo, P.x, P.y, P.z, hint), wet = g.w.land[c] < 0; if (wet && g.w.land[hint] >= 0) return false; const N = g.nations[n];
    this.v.frame(P, H.x, H.y, H.z, wet ? 0.1 : Math.max(0.04, this.v.planet.height(P.x, P.y, P.z, c)) + (c === hint && tool !== -2 ? 0.03 : 0), WORKER, M); this.v.batch(`u|${CIVS[N.civ].id}|settler|${N.age}|${tool}`).add(M, phase, walk, atk, seed, 0, 0); return true;
  }
  private move(b: Site, G: Gang, from: number, L: number, dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.v.g, R = g.R, bc = this.spot(b), out = this.job(b) === 'wall', show = inView(this.v.cellPos(bc), L + 2 + G.r), end = L - G.r - 0.9; this.basis(bc, from); const A = from >= 0 ? cellDir(g, from).clone() : null, B = cellDir(g, b.c).clone();
    for (const x of G.hands) {
      if (x.s !== 'work') {
        x.t += dt * WALK; if (x.s === 'go' && x.t >= end) { x.s = 'work'; x.t = 0; x.a = 0; } if (!show || !A || x.t < 0 || x.s === 'work') continue;
        const k = (0.9 + (x.s === 'go' ? x.t : end - x.t)) / L; P.copy(A).lerp(B, Math.max(0, Math.min(1, k))).normalize(); H.copy(B).sub(A).multiplyScalar(x.s === 'go' ? 1 : -1).normalize(); T.crossVectors(P, H).normalize(); P.addScaledVector(T, ((x.i % 4) * 0.16 - 0.24) / R).normalize();
        const c = nearest(g.w.geo, P.x, P.y, P.z, b.c); if (g.w.land[c] < 0 || (g.bAt[c] && c !== b.c && c !== from)) continue; this.draw(c, b.n, G.tool, x.t * 6 + x.i, 1, 0, x.i); continue;
      }
      // at work: a few blows here, then round to the next spot
      x.t += dt; const to = x.i * 2.4 + Math.floor((x.t + x.i * 1.3) / 5.5) * 0.85, d = wrap(to - x.a), w = (dt * 1.15) / G.r; let walk = 0; if (Math.abs(d) > w + 0.001) { x.a += Math.sign(d) * w; walk = 1; } else x.a += d;
      if (!show) continue; this.at(bc, x.a, G.r); if (out) H.negate(); const hint = out ? nearest(g.w.geo, P.x, P.y, P.z, bc) : bc; if (out && (g.w.land[hint] < 0 || g.w.rough[hint] === 2)) continue; if (walk) { T.crossVectors(P, H).normalize().multiplyScalar(Math.sign(d) * (out ? 1 : -1)); H.copy(T); this.draw(hint, b.n, G.tool, x.t * 9, 1, 0, x.i); continue; }
      const was = x.h; x.h = (x.h + dt * (G.tool === -3 ? 1.25 : 0.95)) % 1; const ok = this.draw(hint, b.n, G.tool, 0, 0, 1.001 + x.h, x.i);
      if (ok && was < 0.62 && x.h >= 0.62 && this.v.rig.dist < 24) { P.addScaledVector(H, 0.17 / R).normalize(); T.copy(P).multiplyScalar(R + Math.max(0.04, g.w.elev[b.c]) + 0.12); this.v.fx.puff(T, { n: 2, c: G.tool === -5 || (G.tool === -3 && g.nations[b.n].age > 2 && x.i % 2) ? '#d9d2c8' : G.tool === -6 ? '#a9794a' : '#e6bd7c', s: 0.035, v: 0.55, up: 0.8, life: 0.4, smoke: false, g: 4 }); this.v.onSound?.(G.tool === -3 ? 'hammer' : G.tool === -5 ? 'pick' : 'chop', T, 0.5); }
    }
  }
}
