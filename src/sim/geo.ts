// The planet's grid: a subdivided icosahedron. Every vertex is a "cell" with six neighbours
// (twelve cells have five). Cells are about one unit apart; the sphere's radius follows.
export interface Geo {
  n: number; R: number;
  p: Float32Array;       // unit directions, xyz per cell
  nb: Int32Array;        // 6 per cell, counter-clockwise, -1 padding
  tri: Uint32Array;      // triangles, outward winding
}
const PHI = (1 + Math.sqrt(5)) / 2;
export function buildGeo(f: number): Geo {
  const v = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]]
    .map((a) => { const l = Math.hypot(...a); return a.map((x) => x / l); });
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const n = 10 * f * f + 2;
  const p = new Float32Array(n * 3);
  let count = 0;
  const key = new Map<string, number>();
  const tri = new Uint32Array(20 * f * f * 3);
  let ti = 0;
  const slerp = (a: number[], b: number[], t: number) => {
    const d = Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), o = Math.acos(d), s = Math.sin(o);
    if (s < 1e-9) return a;
    const x = Math.sin((1 - t) * o) / s, y = Math.sin(t * o) / s;
    return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
  };
  faces.forEach((fc) => {
    const [A, B, C] = fc.map((i) => v[i]);
    const id: number[][] = [];
    for (let i = 0; i <= f; i++) {
      id.push([]);
      const L = slerp(A, B, i / f), Q = slerp(A, C, i / f);
      for (let j = 0; j <= i; j++) {
        const q = i === 0 ? A : slerp(L, Q, j / i);
        const l = Math.hypot(q[0], q[1], q[2]);
        const x = q[0] / l, y = q[1] / l, z = q[2] / l;
        const edge = j === 0 || j === i || i === f;
        let ix = -1, k = '';
        if (edge) { k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`; ix = key.get(k) ?? -1; }
        if (ix < 0) { ix = count++; p[ix * 3] = x; p[ix * 3 + 1] = y; p[ix * 3 + 2] = z; if (edge) key.set(k, ix); }
        id[i].push(ix);
      }
    }
    for (let i = 0; i < f; i++) for (let j = 0; j <= i; j++) {
      tri[ti++] = id[i][j]; tri[ti++] = id[i + 1][j]; tri[ti++] = id[i + 1][j + 1];
      if (j < i) { tri[ti++] = id[i][j]; tri[ti++] = id[i + 1][j + 1]; tri[ti++] = id[i][j + 1]; }
    }
  });
  if (count !== n) throw new Error(`geo: expected ${n} cells, got ${count}`);
  // Neighbour rings from triangle fans.
  const nxt: Map<number, number>[] = Array.from({ length: n }, () => new Map());
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t], b = tri[t + 1], c = tri[t + 2];
    nxt[a].set(b, c); nxt[b].set(c, a); nxt[c].set(a, b);
  }
  const nb = new Int32Array(n * 6).fill(-1);
  for (let i = 0; i < n; i++) {
    let c = nxt[i].keys().next().value as number;
    for (let k = 0; k < nxt[i].size; k++) { nb[i * 6 + k] = c; c = nxt[i].get(c)!; }
  }
  return { n, R: Math.sqrt((n * 0.866) / (4 * Math.PI)), p, nb, tri };
}
/** Nearest cell to a direction, walking downhill from a hint. */
export function nearest(g: Geo, x: number, y: number, z: number, hint = 0): number {
  let c = hint, best = g.p[c * 3] * x + g.p[c * 3 + 1] * y + g.p[c * 3 + 2] * z;
  for (;;) {
    let to = -1;
    for (let k = 0; k < 6; k++) {
      const m = g.nb[c * 6 + k];
      if (m < 0) continue;
      const d = g.p[m * 3] * x + g.p[m * 3 + 1] * y + g.p[m * 3 + 2] * z;
      if (d > best) { best = d; to = m; }
    }
    if (to < 0) return c;
    c = to;
  }
}
/** Distance along the ground between two cells, in cells. */
export function dist(g: Geo, a: number, b: number): number {
  const d = g.p[a * 3] * g.p[b * 3] + g.p[a * 3 + 1] * g.p[b * 3 + 1] + g.p[a * 3 + 2] * g.p[b * 3 + 2];
  return Math.acos(d > 1 ? 1 : d < -1 ? -1 : d) * g.R;
}
const stampOf = new WeakMap<Geo, { s: Int32Array; v: number }>();
/** Cells within r steps, nearest first (breadth-first). */
export function disc(g: Geo, c: number, r: number): number[] {
  let st = stampOf.get(g);
  if (!st) stampOf.set(g, (st = { s: new Int32Array(g.n), v: 0 }));
  const v = ++st.v, s = st.s, out = [c];
  s[c] = v;
  let a = 0;
  for (let ring = 0; ring < r; ring++) {
    const e = out.length;
    for (; a < e; a++) for (let k = 0; k < 6; k++) { const m = g.nb[out[a] * 6 + k]; if (m >= 0 && s[m] !== v) { s[m] = v; out.push(m); } }
  }
  return out;
}
