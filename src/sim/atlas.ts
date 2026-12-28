// Planets for the campaign: real coastlines laid over one side of the small globe, with the rest left to the ocean.
import { createNoise3D } from 'simplex-noise';
import { RARES } from '../data/base';
import { COASTS, COAST_N } from '../data/campaign/coasts.gen';
import { buildGeo, disc, dist, nearest, type Geo } from './geo';
import { Rng } from './rng';
import { DESERT, F_GAME, F_NONE, F_OIL, F_ORE, F_ROCK, F_RUIN, F_TREES, ICE, OCEAN, SAVANNA, SHALLOW, TAIGA, TUNDRA, type World } from './world';

/** A stroke on the map, in degrees: land or sea to add, mountains, hills, open ground, woods, or a kind of land. */
export type Brush = [kind: 'land' | 'sea' | 'ridge' | 'hills' | 'flat' | 'woods' | 'paint', width: number, points: number[][], biome?: number];
export interface Part {
  coast?: keyof typeof COASTS;
  /** Without a coast: the middle and half width of an invented map, in degrees. */
  at?: [number, number]; w?: number;
  /** How much of the globe it covers, as an angle in radians from its middle, and where the middle lies. */
  th?: number; on?: [number, number];
  draw?: Brush[]; bio: (lon: number, lat: number, m: number) => number;
}
export type Spot = [lon: number, lat: number, part?: number];
export interface MapDef {
  f: number; parts: Part[]; places: Record<string, Spot>;
  /** Places that get open ground, woods, rocks, ore and game around them, like the start of any match. */
  homes: string[];
  trees?: number; hills?: number; shelf?: number; ruins?: number; oil?: number; wildOil?: boolean; rares?: [string, string][]; lairs?: string[]; rocks?: number; seed?: number;
}
export interface Atlas extends World { place: Record<string, number>; }
const RAD = Math.PI / 180, cache = new Map<string, Uint8Array>();
const bitsOf = (k: keyof typeof COASTS) => { let b = cache.get(k); if (!b) { const s = atob(COASTS[k].bits); b = new Uint8Array(COAST_N * COAST_N); for (let i = 0; i < b.length; i++) b[i] = (s.charCodeAt(i >> 3) >> (i & 7)) & 1; cache.set(k, b); } return b; };
interface Frame { part: Part; W: number; th: number; k: number; lo: number; s0: number; c0: number; C: number[]; E: number[]; N: number[]; bits: Uint8Array | null; }
function frame(p: Part): Frame {
  const c = p.coast ? COASTS[p.coast] : null, at = c ? c.at : p.at!, W = (c ? c.w : p.w!) * RAD, th = p.th ?? 1.1, on = p.on ?? [0, Math.max(-50, Math.min(50, at[1]))], a = on[0] * RAD, l = on[1] * RAD;
  // East is to the right when north is up and you look at the globe from outside.
  const C = [Math.cos(l) * Math.sin(a), Math.sin(l), Math.cos(l) * Math.cos(a)], E = [Math.cos(a), 0, -Math.sin(a)], N = [-Math.sin(l) * Math.sin(a), Math.cos(l), -Math.sin(l) * Math.cos(a)];
  return { part: p, W, th, k: W / (2 * Math.sin(th / 2)), lo: at[0] * RAD, s0: Math.sin(at[1] * RAD), c0: Math.cos(at[1] * RAD), C, E, N, bits: p.coast ? bitsOf(p.coast) : null };
}
const dot = (a: number[], x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;
/** Where on the flat map a point of the globe lies; null when it is off the map. */
function flat(F: Frame, x: number, y: number, z: number): [number, number] | null { const d = dot(F.C, x, y, z), a = Math.acos(Math.max(-1, Math.min(1, d))); if (a > F.th) return null; const r = 2 * Math.sin(a / 2) * F.k, e = dot(F.E, x, y, z), n = dot(F.N, x, y, z), l = Math.hypot(e, n) || 1; return [(e / l) * r, (n / l) * r]; }
function project(F: Frame, lon: number, lat: number): [number, number] { const l = lon * RAD - F.lo, s = Math.sin(lat * RAD), c = Math.cos(lat * RAD), q = Math.sqrt(2 / (1 + F.s0 * s + F.c0 * c * Math.cos(l))); return [q * c * Math.sin(l), q * (F.c0 * s - F.s0 * c * Math.cos(l))]; }
function unproject(F: Frame, x: number, y: number): [number, number] { const r = Math.hypot(x, y), c = 2 * Math.asin(Math.min(1, r / 2)), s = Math.sin(c), k = Math.cos(c); return [(F.lo + Math.atan2(x * s, r * F.c0 * k - y * F.s0 * s)) / RAD, Math.asin(Math.max(-1, Math.min(1, k * F.s0 + (r ? (y * s * F.c0) / r : 0)))) / RAD]; }
function toGlobe(F: Frame, x: number, y: number): number[] { const r = Math.hypot(x, y), a = 2 * Math.asin(Math.min(1, r / F.k / 2)), s = r ? Math.sin(a) / r : 0, c = Math.cos(a); return [0, 1, 2].map((i) => F.C[i] * c + (F.E[i] * x + F.N[i] * y) * s); }
const seg = (px: number, py: number, a: number[], b: number[]) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / q)) : 0; return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); };
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeAtlas(def: MapDef, seed: number): Atlas {
  const rng = new Rng(def.seed ?? seed), geo: Geo = buildGeo(def.f), { n, R, p, nb } = geo, r = () => rng.next(), n1 = createNoise3D(r), n2 = createNoise3D(r), n3 = createNoise3D(r), n4 = createNoise3D(r);
  const fbm = (f: typeof n1, x: number, y: number, z: number, o: number) => { let a = 1, s = 0, m = 0, q = 1; for (let i = 0; i < o; i++) { s += f(x * q, y * q, z * q) * a; m += a; a *= 0.5; q *= 2; } return s / m; };
  const F = def.parts.map(frame), of = new Int8Array(n).fill(-1), X = new Float32Array(n), Y = new Float32Array(n), isLand = new Uint8Array(n);
  const strokes = F.map((f) => (f.part.draw ?? []).map((b) => ({ k: b[0], w: b[1] * RAD, pts: b[2].map((q) => project(f, q[0], q[1])), b: b[3] ?? 0 })));
  const reach = (s: { pts: number[][] }, x: number, y: number) => { let d = 9; if (s.pts.length === 1) return Math.hypot(x - s.pts[0][0], y - s.pts[0][1]); for (let i = 1; i < s.pts.length; i++) d = Math.min(d, seg(x, y, s.pts[i - 1], s.pts[i])); return d; };
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    for (let k = 0; k < F.length && of[i] < 0; k++) {
      const f = F[k], q = flat(f, x, y, z); if (!q) continue; of[i] = k; X[i] = q[0]; Y[i] = q[1]; let v = 0; const edge = Math.max(Math.abs(q[0]), Math.abs(q[1])) / f.W;
      if (f.bits) { const u = ((q[0] / f.W + 1) / 2) * COAST_N - 0.5, w = ((1 - q[1] / f.W) / 2) * COAST_N - 0.5, a = Math.floor(u), b = Math.floor(w), t = (i2: number, j2: number) => f.bits![Math.max(0, Math.min(COAST_N - 1, j2)) * COAST_N + Math.max(0, Math.min(COAST_N - 1, i2))]; v = (t(a, b) * (1 - u + a) + t(a + 1, b) * (u - a)) * (1 - w + b) + (t(a, b + 1) * (1 - u + a) + t(a + 1, b + 1) * (u - a)) * (w - b); }
      v += fbm(n1, x * 7, y * 7, z * 7, 2) * 0.16; const ang = Math.hypot(q[0], q[1]) / f.W; v -= smooth(0.86, 1, ang + n1(x * 5, y * 5, z * 5) * 0.06) * 1.4; void edge; // the known world ends in open sea
      for (const s of strokes[k]) if (s.k === 'land' || s.k === 'sea') { const d = reach(s, q[0], q[1]) + n1(x * 8, y * 8, z * 8) * s.w * 0.22; if (d < s.w) v = s.k === 'land' ? 1 : 0; }
      isLand[i] = v > 0.5 ? 1 : 0;
    }
  }
  const label = (want: number) => { const id = new Int32Array(n).fill(-1), sizes: number[] = []; for (let i = 0; i < n; i++) if (isLand[i] === want && id[i] < 0) { const q = [i], k = sizes.length; id[i] = k; for (let a = 0; a < q.length; a++) for (let e = 0; e < 6; e++) { const m = nb[q[a] * 6 + e]; if (m >= 0 && isLand[m] === want && id[m] < 0) { id[m] = k; q.push(m); } } sizes.push(q.length); } return { id, sizes }; };
  let L = label(1); for (let i = 0; i < n; i++) if (isLand[i] && L.sizes[L.id[i]] < 7) isLand[i] = 0;
  const Q = label(0); for (let i = 0; i < n; i++) if (!isLand[i] && Q.sizes[Q.id[i]] < 5) isLand[i] = 1;
  L = label(1); const sea = label(0).id;
  const shore = new Int32Array(n).fill(-1), coast = new Uint8Array(n); let q: number[] = [];
  for (let i = 0; i < n; i++) for (let e = 0; e < 6; e++) { const m = nb[i * 6 + e]; if (m >= 0 && isLand[m] !== isLand[i]) { shore[i] = 1; q.push(i); if (isLand[i]) coast[i] = 1; break; } }
  while (q.length) { const nx: number[] = []; for (const c of q) for (let e = 0; e < 6; e++) { const m = nb[c * 6 + e]; if (m >= 0 && shore[m] < 0) { shore[m] = shore[c] + 1; nx.push(m); } } q = nx; }
  const elev = new Float32Array(n), biome = new Uint8Array(n), rough = new Uint8Array(n), moist = new Float32Array(n), feat = new Uint8Array(n), rare = new Int8Array(n).fill(-1), open = new Uint8Array(n), wood = new Uint8Array(n); let landCells = 0; const shelf = def.shelf ?? 3, step = F.map((f) => (f.k * 1.0) / R);
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], s = shore[i];
    if (!isLand[i]) { elev[i] = -Math.min(2.4, 0.25 + (s - 1) * 0.28); biome[i] = s >= 0 && s <= shelf ? SHALLOW : OCEAN; moist[i] = 1; continue; }
    landCells++; const k = of[i], f = F[k]; let mt = (1 - Math.abs(fbm(n3, x * 2.6, y * 2.6, z * 2.6, 3)) * 1.9) > 0.86 ? 0.62 * (def.hills ?? 1) : n1(x * 9, y * 9, z * 9) * 0.1, paint = -1;
    const wob = n2(x * 6, y * 6, z * 6) * 0.35;
    for (const b of strokes[k]) { const d = reach(b, X[i], Y[i]); if (b.k === 'ridge') { const c = d / Math.max(b.w, step[k] * 0.8) + wob; if (c < 1) mt = Math.max(mt, 0.95); else if (c < 1.9) mt = Math.max(mt, 0.66); } else if (b.k === 'hills') { if (d < b.w * (1 + wob)) mt = Math.max(mt, n3(x * 14, y * 14, z * 14) > -0.25 ? 0.66 : 0.2); } else if (d < b.w * (1 + wob * 0.6)) { if (b.k === 'flat') { mt = Math.min(mt, 0.1); open[i] = 1; } else if (b.k === 'woods') wood[i] = 1; else if (b.k === 'paint') paint = b.b; } }
    if (s < 2 && mt > 0.8) mt = 0.66;
    rough[i] = mt > 0.8 ? 2 : mt > 0.6 ? 1 : 0; elev[i] = 0.1 + Math.min(s, 6) * 0.03 + (n4(x * 6, y * 6, z * 6) + 1) * 0.07 + smooth(0.45, 0.75, mt) * 0.55 + smooth(0.75, 1, mt) * 1.3 * (0.8 + n4(x * 12, y * 12, z * 12) * 0.3);
    const m = Math.max(0, Math.min(1, 0.5 + fbm(n4, x * 3.4 + 5, y * 3.4, z * 3.4, 3) * 0.7)), [lon, lat] = unproject(f, X[i], Y[i]); moist[i] = m; biome[i] = paint >= 0 ? paint : f.part.bio(lon, lat, m);
  }
  // Named places: the closest ground that can carry a town.
  const place: Record<string, number> = {}, ground = (c: number) => { if (!isLand[c] || rough[c] === 2) return false; let ok = 0; for (const x of disc(geo, c, 2)) if (isLand[x] && rough[x] < 2) ok++; return ok >= 13; };
  for (const [name, s] of Object.entries(def.places)) { const f = F[s[2] ?? 0], d = toGlobe(f, ...project(f, s[0], s[1])), c = nearest(geo, d[0], d[1], d[2], 0); const wet = name.startsWith('~'); place[name] = wet ? (disc(geo, c, 9).find((x) => !isLand[x]) ?? c) : (disc(geo, c, 9).find((x) => ground(x) && !Object.values(place).some((o) => o === x)) ?? c); }
  const TREES = [0, 0, 0.17, 0.4, 0.45, 0.17, 0.08, 0.015, 0.4, 0.09, 0], tk = def.trees ?? 1, rk = def.rocks ?? 1;
  for (let i = 0; i < n; i++) {
    if (!isLand[i] || rough[i] === 2) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], f = fbm(n2, x * 5, y * 5, z * 5, 2) * 0.5 + 0.5, t = wood[i] ? 0.85 : open[i] ? 0 : TREES[biome[i]] * tk;
    if (t > 0 && f < t * 0.95 + 0.06 && rng.next() < 0.97) feat[i] = F_TREES;
    else if (rough[i] === 1) feat[i] = rng.next() < 0.3 ? F_ORE : rng.next() < 0.5 ? F_ROCK : F_NONE;
    else if (rng.next() < 0.009 * rk) feat[i] = F_ROCK; else if (rng.next() < 0.03 && biome[i] !== DESERT && biome[i] !== ICE) feat[i] = F_GAME;
  }
  const patch = (from: number, a: number, b: number, size: number, f: number) => { const ring = disc(geo, from, b).filter((c) => dist(geo, c, from) >= a && isLand[c] && rough[c] < 2 && disc(geo, c, 1).filter((x) => isLand[x]).length > 4); if (!ring.length) return; const mid = rng.pick(ring); let k = 0; for (const c of disc(geo, mid, 3)) { if (k >= size) break; if (isLand[c] && rough[c] < 2 && dist(geo, c, from) > 2.4 && rare[c] < 0) { feat[c] = f; k++; } } };
  const near = new Uint8Array(n);
  for (const h of def.homes) {
    const s = place[h]; if (s === undefined) throw new Error(`No place called ${h}`);
    for (const c of disc(geo, s, 6)) { if (!isLand[c]) continue; if (biome[c] === DESERT || biome[c] === ICE) biome[c] = SAVANNA; else if (biome[c] === TUNDRA) biome[c] = TAIGA; const d = dist(geo, c, s); if (d < 5 && rough[c]) { rough[c] = 0; elev[c] = 0.28 + rng.next() * 0.08; } if (d < 6) feat[c] = F_NONE; near[c] = 1; }
    patch(s, 4.6, 5.8, 10, F_TREES); patch(s, 4.6, 6, 8, F_TREES); patch(s, 4.4, 5.6, 4, F_ROCK); patch(s, 4.4, 5.8, 4, F_ORE); patch(s, 2.6, 4, 3, F_GAME); patch(s, 3, 5, 2, F_GAME); for (let k = 0; k < (def.oil ?? 0); k++) patch(s, 4.6, 7.5, 2, F_OIL);
  }
  if (def.wildOil) for (let i = 0; i < n; i++) if (isLand[i] && !rough[i] && !near[i] && feat[i] !== F_TREES && rng.next() < (biome[i] === DESERT ? 0.03 : 0.012)) feat[i] = F_OIL;
  for (const [kind, at] of def.rares ?? []) { const k = RARES.findIndex((x) => x.id === kind), c0 = place[at], d = RARES[k]; if (k < 0 || c0 === undefined) throw new Error(`No ${kind} at ${at}`); const c = disc(geo, c0, 8).find((x) => dist(geo, x, c0) > 3 && rare[x] < 0 && (d.sea ? biome[x] === SHALLOW && shore[x] === 2 : isLand[x] && rough[x] < 2 && disc(geo, x, 1).every((o) => rare[o] < 0))); if (c !== undefined) { rare[c] = k; feat[c] = F_NONE; } }
  const homes = def.homes.map((h) => place[h]); let ruins = def.ruins ?? 0; for (const c of rng.shuffle(Array.from({ length: n }, (_, i) => i))) { if (ruins <= 0) break; if (isLand[c] && !rough[c] && rare[c] < 0 && feat[c] === F_NONE && L.sizes[L.id[c]] > 40 && Math.min(99, ...homes.map((s) => dist(geo, s, c))) > 7) { feat[c] = F_RUIN; ruins--; } }
  for (const c of Object.values(place)) if (feat[c] !== F_NONE && isLand[c]) feat[c] = F_NONE;
  const net = new Int32Array(n).fill(-1); let nets = 0; for (let i = 0; i < n; i++) if (net[i] < 0 && (isLand[i] ? rough[i] < 2 : biome[i] === SHALLOW)) { const Q2 = [i]; net[i] = nets; for (let a = 0; a < Q2.length; a++) for (let e = 0; e < 6; e++) { const m = nb[Q2[a] * 6 + e]; if (m >= 0 && net[m] < 0 && (isLand[m] ? rough[m] < 2 : biome[m] === SHALLOW)) { net[m] = nets; Q2.push(m); } } nets++; }
  return { seed, size: 'small', map: 'continents', net, geo, n, R, elev, biome, rough, moist, feat, rare, land: L.id.map((v, i) => (isLand[i] ? v : -1)), sea: sea.map((v, i) => (isLand[i] ? -1 : v)), coast, landSize: L.sizes, starts: [homes[0]], lairs: (def.lairs ?? []).map((x) => place[x]), landCells, place };
}
