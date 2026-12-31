// What a whole town builds together: walls with gates, and roads to its neighbours. Also what a victor does with a city.
import { AGES, NRES, zeros, type Bag } from '../data/base';
import { LEVELS } from '../data/buildings';
import { WALLS, WALL_R } from '../data/heroes';
import { LINES } from '../data/units';
import { dropField } from './field';
import { mastered, takeTribute } from './mastery';
import { makePeace } from './diplomacy';
import type { Game } from './game';
import { enclose } from './ramparts';
import { disc, dist } from './geo';
import type { Building, City, Road } from './types';
import { F_NONE, F_ROCK, F_TREES } from './world';

/** The closed ring of cells a set number of steps from a city. Nobody can cross it without stepping on it. */
export function ringOf(g: Game, c: number, r = WALL_R): number[] {
  const nb = g.w.geo.nb; let cur = [c]; const seen = new Set([c]);
  for (let k = 0; k < r; k++) { const next: number[] = []; for (const x of cur) for (let e = 0; e < 6; e++) { const m = nb[x * 6 + e]; if (m >= 0 && !seen.has(m)) { seen.add(m); next.push(m); } } cur = next; }
  return cur;
}
/** Where a wall is still missing around this city. Mountains, water and houses already close the ring. */
export const wallGaps = (g: Game, city: City) => city.own ? [] : ringOf(g, city.c).filter((x) => g.w.land[x] >= 0 && g.w.rough[x] < 2 && !g.bAt[x] && g.owner[x] === city.n);
export const wallsOf = (g: Game, city: City): Building[] => g.bldsOf[city.n].filter((b) => b.city === city.id && isWall(b.type));
export const isWall = (t: string) => t === 'wall' || t === 'gate' || t === 'wtower';
/** Inside the walls of its own side: 0, or how good those walls are. */
export function shelter(g: Game, n: number, c: number): number { const x = g.cities.get(g.ownCity[c]); return x && x.wl && x.job !== 'wall' && (x.n === n || (n < g.count && g.pair(x.n, n).ally)) && (x.own ? g.inside.get(x.id)?.has(c) : dist(g.w.geo, x.c, c) < WALL_R + 0.6) ? x.wl : 0; }

/** The next wall: a better one, or the same one repaired. */
export function wallNext(g: Game, city: City): { lvl: number; repair: boolean } | null {
  if (city.wl && city.gap > 0 && wallGaps(g, city).length) return { lvl: city.wl, repair: true };
  return city.wl < WALLS.length ? { lvl: city.wl + 1, repair: false } : null;
}
export function wallCost(g: Game, city: City): Bag {
  const w = wallNext(g, city); if (!w) return zeros(); const d = WALLS[w.lvl - 1], share = w.repair ? Math.min(0.8, wallGaps(g, city).length / 24 + 0.05) : 1, k = share * g.costK(city.n) * Math.max(0.5, 1 + g.mod(city.n, 'build_cost'));
  return d.cost.map((v) => Math.round((v * k) / 5) * 5);
}
export function whyNotWall(g: Game, city: City): string {
  const w = wallNext(g, city); if (!w) return 'The best walls there are'; const d = WALLS[w.lvl - 1], N = g.nations[city.n];
  if (g.mission && !N.human && !w.repair) return 'Not in this chapter'; // rival walls stand only where the story puts them
  if (city.lvl < 2) return 'Needs a Town'; if (N.age < d.age) return `Needs the ${AGES[d.age - 1].name}`; if (d.tech && !g.knows(city.n, d.tech)) return `Needs ${g.techName(d.tech)}`;
  if (busy(g, city)) return busy(g, city); if (city.unrest > 0) return 'Unrest'; if (g.t - g.blds.get(city.b)!.hit < 6) return 'Not during an attack';
  return g.can(city.n, wallCost(g, city)) ? '' : 'Not enough resources';
}
export const busy = (g: Game, city: City): string => (city.free ? 'They rule themselves' : city.move ? 'The town is moving' : g.blds.get(city.b)!.prog < 1 ? 'Still being founded' : city.up >= 0 ? 'The town is growing first' : city.job === 'wall' ? 'Builders are on the walls' : city.job === 'road' ? 'Builders are on the road' : '');
export function startWall(g: Game, city: City): boolean {
  if (whyNotWall(g, city)) return false; const w = wallNext(g, city)!; g.pay(city.n, wallCost(g, city)); raise(g, city, 0.03); city.job = 'wall'; city.jp = 0; city.jl = w.lvl; g.assign(g.nations[city.n]); return true;
}
/** Put wall and gates on every open cell of the ring. */
export function raise(g: Game, city: City, prog: number) {
  const { nb } = g.w.geo, ring = wallGaps(g, city), inR = new Set(ring), all = ringOf(g, city.c), open = (x: number, out: boolean) => { for (let e = 0; e < 6; e++) { const m = nb[x * 6 + e]; if (m < 0 || inR.has(m) || !g.canStand(m)) continue; const d = dist(g.w.geo, m, city.c) - dist(g.w.geo, x, city.c); if (out ? d > 0.3 : d < -0.3) return true; } return false; };
  const gates = new Set(all.filter((x) => g.bAt[x] && g.blds.get(g.bAt[x])?.type === 'gate')); for (const x of ring) if (g.road[x]) gates.add(x);
  const cand = ring.filter((x) => !gates.has(x) && g.w.rare[x] < 0 && open(x, true) && open(x, false));
  while (cand.length && gates.size < 5) { let b = -1, bv = -1; for (const x of cand) { const v = gates.size ? Math.min(...[...gates].map((y) => dist(g.w.geo, x, y))) : 9; if (v > bv + 1e-6) { bv = v; b = x; } } if (bv < 2.4) break; gates.add(b); }
  for (const x of ring) { if (g.w.feat[x] === F_TREES || g.w.feat[x] === F_ROCK) g.w.feat[x] = F_NONE; const b = g.place(city.n, gates.has(x) ? 'gate' : 'wall', x, city.id, prog >= 1, true); if (city.wl) { b.lv = city.wl; g.rehp(b); } if (prog < 1) { b.prog = prog; b.hp = b.mhp * 0.1; } }
}
/** Builders at work on the town's walls or road. Called every tick. */
export function townWork(g: Game, city: City, crewPace: number, dt: number) {
  if (city.job === 'wall') {
    const d = WALLS[city.jl - 1], up = city.jl > city.wl && city.wl > 0; city.jp += (crewPace * dt) / (d.work * (city.jl === city.wl ? 0.6 : 1)); const done = city.jp >= 1;
    if (g.tick % 5 === 0 || done) for (const b of wallsOf(g, city)) if (b.prog < 1) { const was = b.prog; b.prog = done ? 1 : Math.max(b.prog, Math.min(0.99, city.jp)); b.hp = Math.min(b.mhp, b.hp + b.mhp * (b.prog - was) * 0.9); }
    if (done) { const fresh = city.jl !== city.wl; city.wl = city.jl; city.job = ''; city.jp = 0; for (const b of wallsOf(g, city)) { b.prog = 1; if (b.lv !== city.wl) { b.lv = city.wl; const f = up ? b.hp / b.mhp : 1; b.mhp = g.hpOf(b); b.hp = b.mhp * Math.max(0.6, f); } } if (wallGaps(g, city).length) raise(g, city, 1); city.gap = 0; g.ev.push({ k: 'walls', n: city.n, city: city.id, lvl: city.wl, fresh }); g.assign(g.nations[city.n]); }
  } else if (city.job === 'road') {
    const r = g.roads.find((x) => x.a === city.id && x.k < 1); if (!r) { city.job = ''; return; }
    r.k = Math.min(1, r.k + (crewPace * dt) / (12 + r.cells.length * 3.2)); city.jp = r.k; const to = Math.floor(r.k * r.cells.length + 1e-6); let any = false; for (let i = 0; i < to; i++) if (!g.road[r.cells[i]]) { const x = r.cells[i]; g.road[x] = 1; if (g.fk[x]) dropField(g, x); if (g.w.feat[x] === F_TREES || g.w.feat[x] === F_ROCK) g.w.feat[x] = F_NONE; any = true; }
    if (r.k >= 1) { city.job = ''; city.jp = 0; g.ev.push({ k: 'road', n: city.n, a: r.a, b: r.b, on: true }); g.assign(g.nations[city.n]); } else if (any) g.ev.push({ k: 'roads' });
  }
}
/** A piece of wall is gone. */
export function wallLost(g: Game, b: Building) { const c = g.cities.get(b.city); if (c) { if (c.own) return enclose(g, c); c.gap++; if (!wallsOf(g, c).length) { c.wl = 0; c.gap = 0; if (c.job === 'wall') { c.job = ''; c.jp = 0; } } } }

// ───────────── roads
export const roadOpen = (g: Game, r: Road) => r.k >= 1 && !r.cells.some((c) => g.road[c] === 2) && !!g.cities.get(r.a) && !!g.cities.get(r.b);
/** Cities tied together by finished roads. */
export function linked(g: Game, from: number, broken = false): Set<number> { const s = new Set([from]); for (let go = true; go;) { go = false; for (const r of g.roads) if ((broken || roadOpen(g, r)) && s.has(r.a) !== s.has(r.b)) { s.add(r.a); s.add(r.b); go = true; } } return s; }
/** The nearest city of the same nation, by land, that no road reaches yet. */
export function roadTo(g: Game, city: City): City | null { const has = linked(g, city.id, true); return g.citiesOf(city.n).filter((c) => !has.has(c.id) && g.w.land[c.c] === g.w.land[city.c]).sort((a, b) => dist(g.w.geo, a.c, city.c) - dist(g.w.geo, b.c, city.c))[0] ?? null; }
export function roadCost(g: Game, city: City, to: City): Bag { const L = dist(g.w.geo, city.c, to.c), k = (1 + (g.nations[city.n].age - 1) * 0.25) * g.costK(city.n), c = zeros(); c[1] = Math.round((L * 6 * k) / 5) * 5; c[2] = Math.round((L * 5 * k) / 5) * 5; return c; }
export function whyNotRoad(g: Game, city: City): string {
  if (!g.knows(city.n, 'wheel')) return `Needs ${g.techName('wheel')}`; const to = roadTo(g, city); if (!to) return g.citiesOf(city.n).length < 2 ? 'Needs a second city' : 'Every city by land is connected'; if (dist(g.w.geo, city.c, to.c) > 34) return 'Too far for a road';
  return busy(g, city) || (g.can(city.n, roadCost(g, city, to)) ? '' : 'Not enough resources');
}
export function startRoad(g: Game, city: City): boolean {
  if (whyNotRoad(g, city)) return false; const to = roadTo(g, city)!, cells = g.pf.find('land0', city.c, to.c, 1e9, city.n), last = cells[cells.length - 1]; if (!cells.length || dist(g.w.geo, last, to.c) > 1.8 || cells.some((c) => g.wall[c] === 1)) return false;
  g.pay(city.n, roadCost(g, city, to)); g.roads.push({ a: city.id, b: to.id, cells, k: 0 }); city.job = 'road'; city.jp = 0; city.jl = 0; g.assign(g.nations[city.n]); return true;
}
/** Once a second: enemies tear roads up, peace mends them. */
export function roadsTick(g: Game) {
  for (const r of [...g.roads]) {
    const A = g.cities.get(r.a), B = g.cities.get(r.b); if (!A || !B) { g.roads.splice(g.roads.indexOf(r), 1); continue; }
    if (r.k < 1 && A.job !== 'road') { r.cells.forEach((c) => (g.road[c] = 0)); g.roads.splice(g.roads.indexOf(r), 1); g.redoRoads(); continue; }
    if (r.k < 1) continue; const n = A.n; let cut = false;
    for (const c of r.cells) if (g.road[c] === 2 && g.t - (g.cutAt.get(c) ?? -99) > 30 && !g.near(c, 5, (u) => g.hostile(u.n, n) && !LINES[u.line].civilian)) { g.road[c] = 1; g.cutAt.delete(c); g.ev.push({ k: 'roads' }); if (roadOpen(g, r)) g.ev.push({ k: 'road', n, a: r.a, b: r.b, on: true }); break; } else if (g.road[c] === 2) cut = true;
    void cut;
  }
}
/** A hostile soldier standing on a road breaks it. */
export function cutRoad(g: Game, by: number, c: number) {
  const o = g.owner[c]; if (g.road[c] !== 1 || o < 0 || !g.hostile(by, o)) return; const rs = g.roads.filter((r) => r.k >= 1 && r.cells.includes(c)); if (!rs.length) return;
  const open = rs.filter((r) => roadOpen(g, r)); g.road[c] = 2; g.cutAt.set(c, g.t); g.ev.push({ k: 'roads' }); for (const r of open) g.ev.push({ k: 'road', n: g.cities.get(r.a)!.n, a: r.a, b: r.b, on: false });
}

// ───────────── what to do with a city you just took
export type Fate = 'keep' | 'loot' | 'free' | 'vassal' | 'tribute';
/** Who gets the city if you let it go: its founders, or the side you took it from in exchange for peace. */
export function freeTo(g: Game, ch: { city: number; from: number }): number { const c = g.cities.get(ch.city); if (!c) return -1; const by = c.n, f = c.first; if (f !== by && f !== ch.from && g.nations[f].alive && !g.pair(f, by).war) return f; return g.nations[ch.from].alive ? ch.from : -1; }
export function lootOf(g: Game, ch: { city: number; from: number }): Bag {
  const c = g.cities.get(ch.city)!, F = g.nations[ch.from], me = g.nations[c.n], o = zeros(), base = c.pop * (7 + me.age * 7) * (c.cap ? 1.5 : 1);
  for (let r = 0; r < NRES; r++) if ((r < 3 || r === 3 && me.age >= 2 || r === 4 && me.age >= 3 || r === 5 && me.age >= 6)) o[r] = Math.round((base * (r < 2 ? 1 : 0.6) + (F.alive ? F.res[r] * 0.12 : 0)) / 5) * 5; return o;
}
export function decide(g: Game, ch: { city: number; from: number }, f: Fate) {
  g.choices = g.choices.filter((x) => x.city !== ch.city); const c = g.cities.get(ch.city); if (!c) return; const by = c.n, me = g.nations[by]; if (f === 'keep') return; if ((f === 'vassal' || f === 'tribute') && (!mastered(g, by, f) || (f === 'tribute' && !g.nations[ch.from].alive))) return;
  if (f === 'vassal') { c.free = 'vassal'; c.unrest = 0; c.levy = 0; for (const b of g.bldsOf[by]) if (b.city === c.id) { b.workers = 0; b.q = []; } me.bad = Math.max(0, me.bad - 5); g.refresh(me); g.assign(me); }
  else if (f === 'tribute') { g.capture(c, ch.from, true); c.unrest = 20; takeTribute(g, by, ch.from, true); }
  else  if (f === 'loot') {
    const b = lootOf(g, ch); b.forEach((v, i) => { me.res[i] += v; if (g.nations[ch.from].alive) g.nations[ch.from].res[i] *= 0.88; });
    c.pop = Math.max(2, Math.floor(c.pop * 0.5)); if (c.lvl > 1) c.lvl--; c.unrest = 130; me.bad = Math.min(60, me.bad + 6); g.grudge[ch.from][by] -= 15; const cb = g.blds.get(c.b)!; g.rehp(cb); g.terrDirty = true; g.refresh(me); g.assign(me);
  } else {
    const to = freeTo(g, ch); if (to < 0) return; const peace = to === ch.from; g.capture(c, to, true); c.unrest = 20;
    for (let o = 0; o < g.count; o++) if (o !== by && o !== ch.from && g.nations[o].alive && g.pair(o, by).met) g.grudge[o][by] += 8; me.bad = Math.max(0, me.bad - 15);
    if (peace) { makePeace(g, by, to); const T = g.nations[to]; for (let r = 0; r < NRES; r++) { const v = Math.floor(T.res[r] * 0.35); T.res[r] -= v; me.res[r] += v; } g.grudge[to][by] += 45; } else { g.grudge[to][by] += 75; }
  }
  g.ev.push({ k: 'fate', n: by, from: ch.from, city: c.id, f, to: c.n });
}
void LEVELS; void disc;
