import { createNoise3D } from 'simplex-noise';
import { RARES } from '../data/base';
import { buildGeo, disc, dist, type Geo } from './geo';
import { Rng } from './rng';

export type SizeId = 'small' | 'medium' | 'large';
export type MapId = 'pangaea' | 'continents' | 'islands' | 'ring' | 'lakes';
export const MAPS: Record<MapId, { name: string; line: string; land: number }> = {
  pangaea: { name: 'Pangaea', line: 'One great land. Everyone is a neighbour, and early conquest is possible.', land: 0.42 },
  continents: { name: 'Continents', line: 'Two, three or four lands, depending on the planet. Oceans keep rivals apart.', land: 0 },
  islands: { name: 'Archipelago', line: 'An island each. Ships decide everything.', land: 0.35 },
  ring: { name: 'Inland Sea', line: 'A ring of land around one shared sea.', land: 0.45 },
  lakes: { name: 'Lakes', line: 'Land nearly everywhere, broken by lakes and passes.', land: 0.7 },
};
export const SIZES: Record<SizeId, { name: string; f: number; nations: number; conts: number; land: number; line: string }> = {
  small: { name: 'Small', f: 42, nations: 5, conts: 2, land: 0.43, line: '5 nations, close together.' },
  medium: { name: 'Medium', f: 54, nations: 8, conts: 3, land: 0.41, line: '8 nations, room to breathe.' },
  large: { name: 'Large', f: 68, nations: 12, conts: 4, land: 0.39, line: '12 nations and long voyages.' },
};
export const OCEAN = 0, SHALLOW = 1, GRASS = 2, WOODS = 3, JUNGLE = 4, SAVANNA = 5, STEPPE = 6, DESERT = 7, TAIGA = 8, TUNDRA = 9, ICE = 10;
export const BIOME_NAME = ['Ocean', 'Coastal waters', 'Grassland', 'Woodland', 'Jungle', 'Savanna', 'Steppe', 'Desert', 'Taiga', 'Tundra', 'Ice'];
export const FERTILE = [0, 0, 1.1, 1, 0.9, 0.9, 0.85, 0.5, 0.65, 0.45, 0.2];
const LETTER = 'oogfjvsdtni';
export const F_NONE = 0, F_TREES = 1, F_ROCK = 2, F_ORE = 3, F_OIL = 4, F_GAME = 5, F_RUIN = 6;

export interface World {
  seed: number; size: SizeId; map: MapId; geo: Geo; n: number; R: number;
  elev: Float32Array;     // height above the sea in units; negative under water
  biome: Uint8Array; rough: Uint8Array; // 0 flat, 1 hills, 2 mountains (impassable)
  moist: Float32Array; feat: Uint8Array; rare: Int8Array;
  land: Int32Array;       // continent id, -1 in water
  sea: Int32Array;        // body of water id, -1 on land
  coast: Uint8Array;      // land cell next to water
  landSize: number[];
  net: Int32Array;        // places joined by land and coastal waters share a number
  starts: number[];
  lairs: number[];
  landCells: number;
}
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** map undefined: a planet from before maps could be chosen. */
export function makeWorld(seed: number, size: SizeId, nations: number, map?: MapId, gen: 1 | 2 = 2): World {
  for (let k = 0; k < 24; k++) { const w = tryWorld(seed + k * 7919, size, nations, map ?? 'continents', !map, gen); if (w) { w.seed = seed; return w; } }
  throw new Error('No fair planet found for this seed');
}
function tryWorld(seed: number, size: SizeId, nations: number, map: MapId, old: boolean, gen: 1 | 2): World | null {
  const S = { ...SIZES[size] }; if (old && size === 'large') S.conts = 5; if (map === 'pangaea' || map === 'ring') S.conts = 1; if (map === 'islands') S.conts = Math.round(nations * 1.5) + 2; if (map === 'lakes') S.conts = 3; if (MAPS[map].land) S.land = MAPS[map].land;
  const airy = gen === 2, rng = new Rng(seed), geo = buildGeo(S.f), { n, R, p, nb } = geo;
  const r = () => rng.next();
  const n1 = createNoise3D(r), n2 = createNoise3D(r), n3 = createNoise3D(r), n4 = createNoise3D(r);
  const fbm = (f: typeof n1, x: number, y: number, z: number, o: number) => { let a = 1, s = 0, m = 0, q = 1; for (let i = 0; i < o; i++) { s += f(x * q, y * q, z * q) * a; m += a; a *= 0.5; q *= 2; } return s / m; };

  // Continent centres: well apart and away from the poles.
  const C: number[][] = [];
  for (let i = 0; i < S.conts; i++) {
    let best: number[] = [], bd = -1;
    for (let t = 0; t < 40; t++) {
      const y = map === 'ring' ? rng.range(-0.25, 0.25) : map === 'islands' ? rng.range(-0.78, 0.78) : rng.range(-0.62, 0.62), a = rng.range(0, Math.PI * 2), q = Math.sqrt(1 - y * y), c = [Math.cos(a) * q, y, Math.sin(a) * q];
      let d = 9; for (const o of C) d = Math.min(d, Math.acos(clamp(o[0] * c[0] + o[1] * c[1] + o[2] * c[2], -1, 1)));
      if (d > bd) { bd = d; best = c; }
    }
    C.push(best);
  }
  const reach = Math.sqrt((4 * S.land * 1.25) / S.conts); // angular radius of a continent
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const wx = x + n2(x * 1.6, y * 1.6, z * 1.6) * 0.22, wy = y + n2(x * 1.6 + 9, y * 1.6, z * 1.6) * 0.22, wz = z + n2(x * 1.6, y * 1.6 + 9, z * 1.6) * 0.22;
    const l = Math.hypot(wx, wy, wz);
    let d1 = 9, d2 = 9;
    for (const c of C) { const d = Math.acos(clamp((c[0] * wx + c[1] * wy + c[2] * wz) / l, -1, 1)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    let h = map === 'ring' ? 1.1 - Math.pow(Math.abs(d1 - 1.2) / 0.5, 1.6) : map === 'lakes' ? 0.3 : 1 - Math.pow(d1 / reach, 1.7);
    h = Math.max(h, -0.9) + fbm(n1, x * 2.1 * (map === 'lakes' ? 1.5 : 1), y * 2.1 * (map === 'lakes' ? 1.5 : 1), z * 2.1 * (map === 'lakes' ? 1.5 : 1), 5) * (map === 'ring' ? 0.42 : map === 'islands' ? 0.45 : 0.62);
    if (map === 'continents') h -= (1 - smooth(0.04, 0.34, d2 - d1)) * 0.85;   // channels between continents
    if (map === 'islands') h -= (1 - smooth(0.02, 0.16, d2 - d1)) * 0.7;
    h -= smooth(0.86, 1, Math.abs(y)) * 0.6;
    raw[i] = h;
  }
  const thr = Array.from(raw).sort((a, b) => a - b)[Math.floor((1 - S.land) * n)];
  const isLand = new Uint8Array(n);
  for (let i = 0; i < n; i++) isLand[i] = raw[i] > thr ? 1 : 0;
  // Remove specks and fill puddles.
  const label = (want: number) => {
    const id = new Int32Array(n).fill(-1), sizes: number[] = [];
    for (let i = 0; i < n; i++) if (isLand[i] === want && id[i] < 0) {
      const q = [i], k = sizes.length; id[i] = k;
      for (let a = 0; a < q.length; a++) for (let e = 0; e < 6; e++) { const m = nb[q[a] * 6 + e]; if (m >= 0 && isLand[m] === want && id[m] < 0) { id[m] = k; q.push(m); } }
      sizes.push(q.length);
    }
    return { id, sizes };
  };
  let L = label(1);
  for (let i = 0; i < n; i++) if (isLand[i] && L.sizes[L.id[i]] < 14) isLand[i] = 0;
  const Q = label(0);
  for (let i = 0; i < n; i++) if (!isLand[i] && Q.sizes[Q.id[i]] < 60) isLand[i] = 1;
  L = label(1);
  const sea = label(0).id;

  // Distance to shore, both ways.
  const shore = new Int32Array(n).fill(-1);
  let q: number[] = [];
  const coast = new Uint8Array(n);
  for (let i = 0; i < n; i++) for (let e = 0; e < 6; e++) { const m = nb[i * 6 + e]; if (m >= 0 && isLand[m] !== isLand[i]) { shore[i] = 1; q.push(i); if (isLand[i]) coast[i] = 1; break; } }
  while (q.length) { const nx: number[] = []; for (const c of q) for (let e = 0; e < 6; e++) { const m = nb[c * 6 + e]; if (m >= 0 && shore[m] < 0) { shore[m] = shore[c] + 1; nx.push(m); } } q = nx; }

  const elev = new Float32Array(n), biome = new Uint8Array(n), rough = new Uint8Array(n), moist = new Float32Array(n);
  const feat = new Uint8Array(n), rare = new Int8Array(n).fill(-1);
  let landCells = 0;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], s = shore[i];
    if (!isLand[i]) {
      elev[i] = -Math.min(2.4, 0.25 + (s - 1) * 0.28);
      biome[i] = s <= 3 ? SHALLOW : OCEAN; moist[i] = 1;
      if (Math.abs(y) > 0.955) { biome[i] = SHALLOW; }
      continue;
    }
    landCells++;
    const ridge = 1 - Math.abs(fbm(n3, x * 2.4, y * 2.4, z * 2.4, 3)) * 1.9;
    const mt = Math.pow(clamp(ridge, 0, 1), 3) * smooth(2, 7, s) + n1(x * 9, y * 9, z * 9) * 0.1;
    rough[i] = mt > (airy ? 0.82 : 0.78) ? 2 : mt > (airy ? 0.6 : 0.55) ? 1 : 0;
    elev[i] = 0.1 + Math.min(s, 6) * 0.03 + (n4(x * 6, y * 6, z * 6) + 1) * 0.07 + smooth(0.45, 0.75, mt) * 0.55 + smooth(0.75, 1, mt) * 1.3;
    const lat = Math.abs(y), temp = 1 - Math.pow(lat, 1.6) * 1.12 + n4(x * 2.5, y * 2.5, z * 2.5) * 0.08 - mt * 0.1;
    const m = clamp(0.7 - s * 0.018 + fbm(n4, x * 2.8 + 5, y * 2.8, z * 2.8, 3) * 0.55, 0, 1);
    moist[i] = m;
    biome[i] = temp < 0.13 ? ICE : temp < 0.27 ? TUNDRA : temp < 0.45 ? (m > 0.32 ? TAIGA : STEPPE)
      : temp < 0.74 ? (m > 0.64 ? WOODS : m > 0.36 ? GRASS : m > 0.2 ? STEPPE : DESERT)
        : m > 0.66 ? JUNGLE : m > 0.36 ? SAVANNA : m > 0.24 ? STEPPE : DESERT;
  }

  // Forests, rocks, ore, game.
  const TREES = airy ? [0, 0, 0.17, 0.4, 0.45, 0.17, 0.08, 0.015, 0.4, 0.09, 0] : [0, 0, 0.18, 0.62, 0.7, 0.16, 0.05, 0.015, 0.6, 0.07, 0], q7 = airy ? 5 : 7;
  for (let i = 0; i < n; i++) {
    if (!isLand[i] || rough[i] === 2) continue;
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const f = fbm(n2, x * q7, y * q7, z * q7, 2) * 0.5 + 0.5;
    const t = TREES[biome[i]];
    if (t > 0 && f < t * 0.95 + 0.06 && rng.next() < (airy ? 0.97 : 0.9)) feat[i] = F_TREES;
    else if (rough[i] === 1) feat[i] = rng.next() < 0.3 ? F_ORE : rng.next() < 0.5 ? F_ROCK : F_NONE;
    else if (rng.next() < (airy ? 0.009 : 0.018)) feat[i] = F_ROCK;
    else if (rng.next() < 0.03 && biome[i] !== DESERT && biome[i] !== ICE) feat[i] = F_GAME;
  }

  // Starting places. Share colonies between continents by size, then spread them out.
  const big = L.sizes.map((s, id) => ({ s, id })).filter((c) => c.s > landCells / (nations * 3)).sort((a, b) => b.s - a.s);
  const apart = map === 'continents' || map === 'islands'; if (big.length < (apart ? 2 : 1)) return null;
  const quota = big.map(() => 0);
  for (let k = 0; k < nations; k++) { let b = 0; big.forEach((c, i) => { if (c.s / (quota[i] + 1) > big[b].s / (quota[b] + 1)) b = i; }); quota[b]++; }
  if (apart && quota.filter((v) => v > 0).length < 2) return null;
  const starts: number[] = [];
  for (let bi = 0; bi < big.length; bi++) {
    if (!quota[bi]) continue;
    const ok: number[] = [];
    for (let i = 0; i < n; i++) {
      if (L.id[i] !== big[bi].id || rough[i] || biome[i] === ICE || biome[i] === TUNDRA || shore[i] < 2 || Math.abs(p[i * 3 + 1]) > 0.86) continue;
      const d = disc(geo, i, 5); let good = 0;
      for (const c of d) if (isLand[c] && rough[c] < 2) good++;
      if (good > d.length * 0.78) ok.push(i);
    }
    if (ok.length < quota[bi] * 4) return null;
    let bestSet: number[] = [], bestScore = -1;
    for (let t = 0; t < 26; t++) {
      const set = [rng.pick(ok)];
      while (set.length < quota[bi]) { let b = ok[0], bd = -1; for (let e = 0; e < 90; e++) { const c = rng.pick(ok); let d = 1e9; for (const o of set) d = Math.min(d, dist(geo, c, o)); if (d > bd) { bd = d; b = c; } } set.push(b); }
      let md = 60; for (let a = 0; a < set.length; a++) for (let b = 0; b < a; b++) md = Math.min(md, dist(geo, set[a], set[b]));
      if (md > bestScore) { bestScore = md; bestSet = set; }
    }
    if (bestScore < 14) return null;
    starts.push(...bestSet);
  }

  // Make every start fair: flat green ground with wood, stone, iron and game close by.
  const patch = (from: number, rMin: number, rMax: number, size: number, f: number, keep: (c: number) => boolean) => {
    const ring = disc(geo, from, rMax).filter((c) => dist(geo, c, from) >= rMin && keep(c));
    if (!ring.length) return;
    const mid = rng.pick(ring);
    let k = 0;
    for (const c of disc(geo, mid, 3)) { if (k >= size) break; if (isLand[c] && rough[c] < 2 && dist(geo, c, from) > 2.4 && rare[c] < 0) { feat[c] = f; k++; } }
  };
  const nearStart = new Uint8Array(n);
  for (const s of starts) {
    const area = disc(geo, s, 6);
    for (const c of area) {
      if (!isLand[c]) continue;
      if (biome[c] === DESERT || biome[c] === ICE) biome[c] = SAVANNA; else if (biome[c] === TUNDRA) biome[c] = TAIGA;
      if (dist(geo, c, s) < (airy ? 6.5 : 5) && rough[c]) { rough[c] = 0; elev[c] = 0.28 + rng.next() * 0.08; if (feat[c] === F_ORE) feat[c] = F_ROCK; }
      if (dist(geo, c, s) < (airy ? 6.5 : 2.5)) feat[c] = F_NONE;
      nearStart[c] = 1;
    }
    const flat = (c: number) => !!isLand[c] && rough[c] < 2;
    if (airy) { patch(s, 5, 6.2, 10, F_TREES, flat); patch(s, 5.2, 6.6, 8, F_TREES, flat); patch(s, 4.6, 5.8, 4, F_ROCK, flat); patch(s, 5, 6.4, 4, F_ORE, flat); }
    else { patch(s, 3, 4.6, 11, F_TREES, flat); patch(s, 3.4, 5.4, 9, F_TREES, flat);
    patch(s, 3, 4.6, 5, F_ROCK, flat); patch(s, 4, 6, 5, F_ORE, flat); }
    patch(s, 2.6, 4, 3, F_GAME, flat); patch(s, 3, 5, 2, F_GAME, flat);
    patch(s, 7, 11, 2, F_OIL, flat);
  }
  // Oil in the wilds.
  for (let i = 0; i < n; i++) if (isLand[i] && !rough[i] && !nearStart[i] && feat[i] !== F_TREES && rng.next() < (biome[i] === DESERT || biome[i] === TUNDRA ? 0.022 : 0.006)) feat[i] = F_OIL;

  // Rare goods: each kind a few times, never crowded.
  const placed: number[] = [];
  const cells = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  const put = (kind: number, filter: (c: number) => boolean, gap: number) => {
    for (const c of cells) {
      if (rare[c] >= 0 || !filter(c) || placed.some((o) => dist(geo, o, c) < gap)) continue;
      rare[c] = kind; feat[c] = F_NONE; placed.push(c); return true;
    }
    return false;
  };
  const fits = (k: number) => (c: number) => {
    const d = RARES[k];
    if (d.sea) return biome[c] === SHALLOW && shore[c] === 2 && Math.abs(p[c * 3 + 1]) < 0.93;
    if (!isLand[c] || rough[c] === 2 || starts.some((s) => dist(geo, s, c) < 4)) return false;
    return (d.biomes.includes('h') && rough[c] === 1) || d.biomes.includes(LETTER[biome[c]]);
  };
  const per = Math.max(2, Math.round(nations * 0.5));
  for (const s of starts) { const k = rng.pick([0, 1, 2, 3, 4, 6]); put(k, (c) => !!isLand[c] && rough[c] < 2 && dist(geo, c, s) < 7.5 && dist(geo, c, s) > 4, 3); }
  RARES.forEach((_, k) => { for (let t = 0; t < per; t++) put(k, fits(k), 5) || put(k, fits(k), 3); });

  // Ruins and lairs, away from starts.
  const lairs: number[] = [];
  let ruins = Math.round(landCells / 150);
  for (const c of cells) {
    if (!isLand[c] || rough[c] || rare[c] >= 0 || L.sizes[L.id[c]] < 40) continue;
    const d = Math.min(...starts.map((s) => dist(geo, s, c)));
    if (ruins > 0 && d > 8 && feat[c] === F_NONE) { feat[c] = F_RUIN; ruins--; }
    else if (lairs.length < nations * 2 && d > 9 && d < 16 && lairs.every((o) => dist(geo, o, c) > 7)) lairs.push(c);
    else if (ruins <= 0 && lairs.length >= nations * 2) break;
  }
  rng.shuffle(starts);
  const net = new Int32Array(n).fill(-1); let nets = 0;
  for (let i = 0; i < n; i++) if (net[i] < 0 && (isLand[i] ? rough[i] < 2 : biome[i] === SHALLOW)) { const Q2 = [i]; net[i] = nets; for (let a = 0; a < Q2.length; a++) for (let e = 0; e < 6; e++) { const m = nb[Q2[a] * 6 + e]; if (m >= 0 && net[m] < 0 && (isLand[m] ? rough[m] < 2 : biome[m] === SHALLOW)) { net[m] = nets; Q2.push(m); } } nets++; }
  return { seed, size, map, net, geo, n, R, elev, biome, rough, moist, feat, rare, land: L.id.map((v, i) => (isLand[i] ? v : -1)), sea: sea.map((v, i) => (isLand[i] ? -1 : v)), coast, landSize: L.sizes, starts, lairs, landCells };
}
