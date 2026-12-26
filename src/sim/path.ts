import type { World } from './world';
import { F_ORE, F_ROCK, F_TREES, OCEAN } from './world';

/** What a traveller may cross. sail: 0 land only, 1 coastal waters too, 2 all water. */
export type Travel = 'land0' | 'land1' | 'land2' | 'land0v' | 'land1v' | 'land2v' | 'ship1' | 'ship2'; // v: on wheels or tracks

/** A* over cells with a binary heap. One instance per game; scratch arrays are reused. */
export class Pathfinder {
  private g: Float32Array; private from: Int32Array; private stamp: Int32Array; private done: Int32Array; private v = 0;
  /** Walls by cell (1 wall, 2 gate), roads (1 whole, 2 broken), and what a nation pays to pass a wall: 0 never. */
  wall?: Uint8Array; road?: Uint8Array; toll: (n: number, c: number) => number = () => 0;
  /** Trenches, wire and the like: which cells have any, and what crossing one costs this nation. */
  works?: Uint8Array; hard: (n: number, c: number, veh: boolean) => number = () => 0;
  /** Extra cost of coming ashore here: a walled town defends its quay. */
  quay: (n: number, c: number) => number = () => 0;
  private heap: Int32Array; private key: Float32Array; private size = 0;
  constructor(private w: World, private blocked: Uint8Array) {
    this.g = new Float32Array(w.n); this.from = new Int32Array(w.n); this.stamp = new Int32Array(w.n); this.done = new Int32Array(w.n);
    this.heap = new Int32Array(w.n * 4); this.key = new Float32Array(w.n * 4);
  }
  /** Cost to enter a cell, or 0 if it cannot be entered. */
  step(mode: Travel, a: number, b: number, n = -1): number {
    const w = this.w;
    if (w.land[b] >= 0) {
      if (mode[0] === 's') return 0;
      if (w.rough[b] === 2) return 0;
      if (this.blocked[b]) return this.wall?.[b] && n >= 0 ? this.toll(n, b) : 0;
      if (this.road?.[b] === 1) return w.land[a] < 0 ? 3.2 + (n >= 0 ? this.quay(n, b) : 0) : 0.7;
      const f = w.feat[b], c = (f === F_TREES ? 1.8 : f === F_ROCK || f === F_ORE ? 1.8 : 1) * (w.rough[b] ? 1.3 : 1); // people walk round woods and rocks when they can
      const x = this.works?.[b] && n >= 0 ? this.hard(n, b, mode[5] === 'v') : 0;
      return x + (w.land[a] < 0 ? c + 2.5 + (n >= 0 ? this.quay(n, b) : 0) : c);
    }
    if (mode[4] === '0') return 0;
    if (mode[4] === '1' && w.biome[b] === OCEAN) return 0;
    return mode[0] === 'l' ? (w.land[a] >= 0 ? 3.5 : 0.85) : 1;
  }
  private push(c: number, k: number) {
    let i = this.size++;
    const h = this.heap, q = this.key;
    while (i > 0) { const p = (i - 1) >> 1; if (q[p] <= k) break; h[i] = h[p]; q[i] = q[p]; i = p; }
    h[i] = c; q[i] = k;
  }
  private pop(): number {
    const h = this.heap, q = this.key, top = h[0], n = --this.size;
    if (n > 0) {
      const c = h[n], k = q[n]; let i = 0;
      for (;;) { let m = i * 2 + 1; if (m >= n) break; if (m + 1 < n && q[m + 1] < q[m]) m++; if (q[m] >= k) break; h[i] = h[m]; q[i] = q[m]; i = m; }
      h[i] = c; q[i] = k;
    }
    return top;
  }
  /** Path from a to b (excluding a). If b can't be reached, the path to the closest point that can. */
  find(mode: Travel, a: number, b: number, limit = 1e9, n = -1): number[] {
    if (a === b) return [];
    const { p, nb, R } = this.w.geo, v = ++this.v, bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2];
    const H = (c: number) => { const d = p[c * 3] * bx + p[c * 3 + 1] * by + p[c * 3 + 2] * bz; return Math.acos(d > 1 ? 1 : d < -1 ? -1 : d) * R * 0.84; };
    this.size = 0; this.g[a] = 0; this.from[a] = -1; this.stamp[a] = v;
    let best = a, bh = H(a), seen = 0;
    this.push(a, bh);
    const cap = this.heap.length - 8;
    while (this.size) {
      const c = this.pop();
      if (this.done[c] === v) continue;
      this.done[c] = v;
      if (c === b) { best = b; break; }
      const h = H(c);
      if (h < bh) { bh = h; best = c; }
      if (++seen > limit) break;
      for (let k = 0; k < 6; k++) {
        const m = nb[c * 6 + k];
        if (m < 0 || this.done[m] === v) continue;
        const s = this.step(mode, c, m, n);
        if (!s) continue;
        const g = this.g[c] + s;
        if (this.stamp[m] === v && this.g[m] <= g) continue;
        this.stamp[m] = v; this.g[m] = g; this.from[m] = c;
        if (this.size < cap) this.push(m, g + H(m));
      }
    }
    const out: number[] = [];
    for (let c = best; c !== a && c >= 0; c = this.from[c]) out.push(c);
    return out.reverse();
  }
}
