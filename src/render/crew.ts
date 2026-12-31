// The people you see at work: they walk out of town, move around the site, swing a tool, and go home when it is done.
import * as THREE from 'three';
import { CIVS } from '../data/civs';
import { dist, nearest } from '../sim/geo';
import { WORKER, cellDir } from './view';
import type { Building } from '../sim/types';
import type { View } from './view';

interface Hand { s: 'go' | 'work' | 'back' | 'cheer'; t: number; a: number; i: number; h: number; step: number; }
interface Gang { hands: Hand[]; tool: number; r: number; /** One clock for the whole crew, so blows fall in turn. */ beat: number; mid?: THREE.Vector3; }
/** Digging has no building: the crew follows the end of the line. */
type Site = Pick<Building, 'id' | 'n' | 'c' | 'city' | 'type' | 'crew' | 'workers' | 'prog'> & { up?: number };
/** Tools by work, as unit variants: hammer, axe, pick, hoe. */
const TOOL: Record<string, number> = { lumber: -4, quarry: -5, mine: -5, farm: -6 };
const P = new THREE.Vector3(), H = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), T = new THREE.Vector3(), M = new THREE.Matrix4();
/** A moment at the edge of town with a hand up, before setting off. */
const HAIL = 0.75;
/** Blows climb this scale as the work nears its end. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const WALK = 1.5, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Crews {
  private gangs = new Map<number, Gang>(); private first = true;
  constructor(private v: View) {}
  /** Newcomers on the road: from the open country to the door of their new home. */
  private road: { from: THREE.Vector3; to: number; t: number; L: number; i: number; done: () => void }[] = []; private came = 0;
  arrive(home: number, done: () => void, town = -1, late = 0) {
    const g = this.v.g, D = cellDir(g, home); if (this.v.rig.dist >= 36) return done(); let from = town, best = -1;
    if (town < 0) for (let k = 0; k < 14; k++) { const a = this.came * 1.9 + k * 2.4, r = 6 - (k % 3); this.mid = null; this.basis(home, -1); this.at(home, a, r); const o = nearest(g.w.geo, P.x, P.y, P.z, home); let open = 0; for (let q = 0; q < 6; q++) { T.copy(P).lerp(D, q / 6).normalize(); const c = nearest(g.w.geo, T.x, T.y, T.z, home); if (g.w.land[c] < 0 || g.w.rough[c] === 2) { open = -1; break; } if (!g.bAt[c]) open++; } if (open > best) { best = open; from = o; } }
    this.came++; if (from < 0) return done(); this.road.push({ from: cellDir(g, from).clone(), to: home, t: -late, L: dist(g.w.geo, from, home), i: this.came % 8, done });
  }
  private walkIn(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.v.g; for (const x of this.road) { x.t += dt * WALK; const B = cellDir(g, x.to), k = x.t / Math.max(0.1, x.L - 0.45); if (x.t < 0) continue; if (k >= 1) { x.done(); if (inView(this.v.cellPos(x.to), 2)) this.v.fx.puff(this.v.cellPos(x.to, 0.35), { n: 5, c: '#ffe9b0', s: 0.07, v: 0.7, up: 0.7, life: 0.6 }); x.L = -1; continue; }
      if (!inView(this.v.cellPos(x.to), 8)) continue; P.copy(x.from).lerp(B, (k * (x.L - 0.45)) / x.L).normalize(); H.copy(B).sub(P).normalize(); this.draw(nearest(g.w.geo, P.x, P.y, P.z, x.to), g.me, -2, x.t * 6 + x.i, 1, 0, x.i); }
    this.road = this.road.filter((x) => x.L >= 0);
  }
  update(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.v.g, near = this.v.rig.dist < 36, sp = Math.min(3, this.v.speed), fresh = this.first; this.first = false;
    if (!near) { this.gangs.clear(); this.first = true; for (const x of this.road) x.done(); this.road = []; return; }
    this.walkIn(Math.min(dt * sp, 0.4), inView);
    const digs: Site[] = g.digs.filter((d) => d.crew > 0 && d.at < d.cells.length).map((d) => ({ id: d.id, n: d.n, c: d.cells[d.at], city: g.ownCity[d.cells[d.at]], type: 'dig-' + d.k, crew: d.crew, workers: 0, prog: 1 }));
    for (const id of this.gangs.keys()) if (!g.blds.has(id) && !digs.some((d) => d.id === id)) this.gangs.delete(id);
    for (const b of [...g.blds.values(), ...digs] as Site[]) {
      const dig = b.type.startsWith('dig-'), tool = dig ? (b.type === 'dig-trench' || b.type === 'dig-mine' ? -5 : -3) : b.crew ? -3 : b.prog >= 1 ? TOOL[b.type] ?? 0 : 0, want = b.crew ? Math.min(8, b.crew) : tool ? Math.min(3, b.workers) : 0; let G = this.gangs.get(b.id);
      if ((!want && !G) || !(g.seen[b.c] || b.n === g.me || this.v.all)) continue;
      if (!G) this.gangs.set(b.id, (G = { hands: [], tool, r: 0.7, beat: 0 }));
      if (want && tool !== G.tool) G.tool = tool; if (dig) { const t = cellDir(g, b.c); if (!G.mid) G.mid = t.clone(); else G.mid.lerp(t, Math.min(1, dt * sp * 1.6)).normalize(); } this.mid = G.mid ?? null; G.r = dig ? 0.62 : b.type === 'city' ? (this.job(b) === 'wall' ? 3.45 : this.job(b) === 'road' ? 0.32 : 1.2) : G.tool === -6 ? 0.4 : 0.78;
      const city = g.cities.get(b.city), from = b.type === 'city' || !city ? -1 : city.c, L = from < 0 ? 0 : dist(g.w.geo, from, b.c), on = G.hands.filter((x) => x.s === 'go' || x.s === 'work'); let sent = 0;
      // finished: everybody on the job is glad about it
      if (!want && G.tool === -3 && !dig && b.prog >= 1 && (b.up ?? -1) < 0 && !this.job(b) && on.length) { let one = true; for (const x of on) if (x.s === 'work') { x.s = 'cheer'; x.t = -x.i * 0.05; if (one && b.n === g.me && inView(this.v.cellPos(b.c), 2)) this.v.onSound('cheer', this.v.cellPos(b.c), 0.8); one = false; } }
      for (let k = on.length; k < want; k++) { const old = G.hands.find((x) => x.s === 'back'); if (old) { old.s = 'go'; old.t = Math.max(0, L - G.r - 0.9 - old.t); } else { const i = [0, 1, 2, 3, 4, 5, 6, 7].find((q) => !G!.hands.some((x) => x.i === q)) ?? 0; G.hands.push({ s: fresh || L < 2 || L > 14 ? 'work' : 'go', t: -HAIL - (sent++) * 0.35, a: fresh ? i * 2.4 : 0, i, h: i * 0.37 % 1, step: 0 }); } }
      if (sent && !fresh && b.n === g.me && L >= 2 && L <= 14) this.path(from, b.c, L, G.r);
      for (let k = on.length; k > want; k--) { const x = on[k - 1]; if (x.s === 'cheer') continue; x.s = 'back'; x.t = 0; }
      this.move(b, G, from, L, Math.min(dt * sp, 0.4), inView); this.mid = null;
      G.hands = G.hands.filter((x) => (x.s !== 'back' && (x.s !== 'cheer' || x.t < 9)) || (from >= 0 && x.t < L - G!.r - 0.9)); if (!G.hands.length && !want) this.gangs.delete(b.id);
    }
    for (const f of this.fairs) { f.t += dt * sp; if (!inView(this.v.cellPos(f.c), 3)) continue; this.basis(f.c, -1); for (let i = 0; i < 14; i++) { const a = i * 0.449 + (i % 2) * 0.1, q = f.t - (i % 5) * 0.12; if (q < 0) continue; this.at(f.c, a, 1.15 + (i % 3) * 0.24); const on = nearest(g.w.geo, P.x, P.y, P.z, f.c); if (g.w.land[on] < 0) continue; this.lift = Math.abs(Math.sin(q * 7 + i)) * 0.09 * Math.min(1, Math.max(0, (6.5 - f.t) * 2)); this.draw(nearest(g.w.geo, P.x, P.y, P.z, f.c), g.blds.get(f.id)?.n ?? g.me, -2, 0, 0, f.t < 6.5 ? 0.06 + (i % 3) * 0.02 : 0, i); this.lift = 0; } }
    this.fairs = this.fairs.filter((f) => f.t < 7.5);
    // citizens with nothing to do stand about in the capital
    const cp = g.capital(g.me), n = g.nations[g.me]; if (cp && n.idle > 0 && inView(this.v.cellPos(cp.c), 4)) { this.basis(cp.c, -1); for (let i = 0; i < Math.min(5, n.idle); i++) { this.at(cp.c, 2.2 + i * 0.42, 1.25); this.draw(cp.c, g.me, -2, 0, 0, 0, i); } }
  }
  /** Dots on the ground from the town to the place people are going. */
  private path(from: number, to: number, L: number, r: number) {
    const g = this.v.g, A = cellDir(g, from).clone(), B = cellDir(g, to).clone(), ps: THREE.Vector3[] = []; for (let d = 1; d < L - r; d += 0.42) { const p = A.clone().lerp(B, d / L).normalize(), c = nearest(g.w.geo, p.x, p.y, p.z, to); ps.push(p.multiplyScalar(g.R + Math.max(0.03, this.v.planet.height(p.x, p.y, p.z, c)) + 0.05)); }
    if (ps.length) this.v.fx.trail(ps, '#fff0c4');
  }
  /** Half the town comes to look at a new wonder. */
  party(id: number, c: number) { this.fairs.push({ id, c, t: 0 }); }
  private fairs: { id: number; c: number; t: number }[] = [];
  private mid: THREE.Vector3 | null = null;
  private job(b: Site) { return b.type === 'city' ? this.v.g.cities.get(b.id)?.job ?? '' : ''; }
  /** Where the work is: at the building, or at the end of the road being laid. */
  private spot(b: Site) { const g = this.v.g; if (this.job(b) === 'road') { const r = g.roads.find((x) => x.a === b.id && x.k < 1); if (r) return r.cells[Math.min(r.cells.length - 1, Math.floor(r.k * r.cells.length))]; } return b.c; }
  /** Two directions along the ground at a site; the first one points to town. */
  private basis(c: number, from: number) { const g = this.v.g, d = this.mid ?? cellDir(g, c); if (from >= 0) E1.copy(cellDir(g, from)).sub(d); else E1.set(0, 1, 0).cross(d); E1.addScaledVector(d, -E1.dot(d)).normalize(); E2.crossVectors(d, E1); }
  private at(c: number, a: number, r: number) { const g = this.v.g, d = this.mid ?? cellDir(g, c); P.copy(d).addScaledVector(E1, (Math.cos(a) * r) / g.R).addScaledVector(E2, (Math.sin(a) * r) / g.R).normalize(); H.copy(d).sub(P).normalize(); }
  private lift = 0;
  private draw(hint: number, n: number, tool: number, phase: number, walk: number, atk: number, seed: number): boolean {
    const g = this.v.g; this.v.sidestep(P, H, this.v.planet.aside(P, H, nearest(g.w.geo, P.x, P.y, P.z, hint), 0.07, false)); const c = nearest(g.w.geo, P.x, P.y, P.z, hint), wet = g.w.land[c] < 0; if (wet && g.w.land[hint] >= 0) return false; const N = g.nations[n];
    this.v.frame(P, H.x, H.y, H.z, wet ? 0.1 : Math.max(0.04, this.v.planet.height(P.x, P.y, P.z, c)) + (c === hint && tool !== -2 ? 0.03 : 0) + this.lift, WORKER, M); this.v.batch(`u|${CIVS[N.civ].id}|settler|${N.age}|${tool}`).add(M, phase, walk, atk, seed, 0, 0); return true;
  }
  private move(b: Site, G: Gang, from: number, L: number, dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.v.g, R = g.R, bc = this.spot(b), out = this.job(b) === 'wall', show = inView(this.v.cellPos(bc), L + 2 + G.r), end = L - G.r - 0.9; this.basis(bc, from); const A = from >= 0 ? cellDir(g, from).clone() : null, B = cellDir(g, b.c).clone();
    const near = b.prog < 1 ? b.prog : (b.up ?? -1) >= 0 ? b.up! : 0.4, crewN = Math.max(1, G.hands.length); G.beat = (G.beat + dt * (G.tool === -3 ? 1.2 * (1 + 0.45 * Math.max(0, (near - 0.75) * 4)) : 0.95)) % 1;
    for (const [j, x] of G.hands.entries()) {
      if (x.s === 'cheer') { x.t += dt; if (x.t > 1.5) { x.s = 'back'; x.t = 0; continue; } if (!show) continue; this.at(bc, x.a, G.r); this.lift = Math.max(0, Math.sin(Math.max(0, x.t) * 10 + x.i)) * 0.1; this.draw(bc, b.n, G.tool, 0, 0, 0.06, x.i); this.lift = 0; continue; }
      if (x.s !== 'work') {
        x.t += dt * WALK; if (x.s === 'go' && x.t >= end) { x.s = 'work'; x.t = 0; x.a = 0; } if (!show || !A || x.t < -HAIL || x.s === 'work') continue; const hail = x.s === 'go' && x.t < 0;
        const k = (0.9 + (x.s === 'go' ? Math.max(0, x.t) : end - x.t)) / L; P.copy(A).lerp(B, Math.max(0, Math.min(1, k))).normalize(); H.copy(B).sub(A).multiplyScalar(x.s === 'go' ? 1 : -1).normalize(); T.crossVectors(P, H).normalize(); P.addScaledVector(T, ((x.i % 4) * 0.16 - 0.24) / R).normalize();
        const c = nearest(g.w.geo, P.x, P.y, P.z, b.c); if (g.w.land[c] < 0 || (g.bAt[c] && c !== b.c && c !== from)) continue; if (hail) this.lift = Math.max(0, Math.sin(((x.t + HAIL) / HAIL) * Math.PI)) * 0.13; this.draw(c, b.n, G.tool, x.t * 6 + x.i, hail ? 0 : 1, hail ? 0.06 : 0, x.i); this.lift = 0; continue;
      }
      // at work: a few blows here, then round to the next spot
      x.t += dt; const to = x.i * 2.4 + Math.floor((x.t + x.i * 1.3) / 5.5) * 0.85, d = wrap(to - x.a), w = (dt * 1.15) / G.r; let walk = 0; if (Math.abs(d) > w + 0.001) { x.a += Math.sign(d) * w; walk = 1; } else x.a += d;
      if (!show) continue; this.at(bc, x.a, G.r); if (out) H.negate(); const hint = out ? nearest(g.w.geo, P.x, P.y, P.z, bc) : bc; if (out && (g.w.land[hint] < 0 || g.w.rough[hint] === 2)) continue; if (walk) { T.crossVectors(P, H).normalize().multiplyScalar(Math.sign(d) * (out ? 1 : -1)); H.copy(T); this.draw(hint, b.n, G.tool, x.t * 9, 1, 0, x.i); continue; }
      const was = x.h; x.h = (G.beat + j / crewN) % 1; const ok = this.draw(hint, b.n, G.tool, 0, 0, 1.001 + x.h, x.i);
      if (ok && was < 0.62 && x.h >= 0.62 && x.h < 0.9 && this.v.rig.dist < 24) { P.addScaledVector(H, 0.17 / R).normalize(); T.copy(P).multiplyScalar(R + Math.max(0.04, g.w.elev[b.c]) + 0.12); this.v.fx.puff(T, { n: 2, c: G.tool === -5 || (G.tool === -3 && g.nations[b.n].age > 2 && x.i % 2) ? '#d9d2c8' : G.tool === -6 ? '#a9794a' : '#e6bd7c', s: 0.035, v: 0.55, up: 0.8, life: 0.4, smoke: false, g: 4 }); this.v.onSound?.(G.tool === -3 ? 'hammer' : G.tool === -5 ? 'pick' : 'chop', T, 0.5, G.tool === -3 ? 2 ** (SCALE[Math.min(7, Math.floor(near * 8))] / 12) : 1); }
    }
  }
}
