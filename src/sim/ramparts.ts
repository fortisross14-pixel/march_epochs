// Walls people draw themselves, step by step, with gates and towers in them. A drawn line that closes around a town protects it like the wall the town builds as a whole.
import { AGES, zeros, type Bag } from '../data/base';
import { FIELD } from '../data/field';
import { WALL_MAX, WALL_TOOL, type WallKind } from '../data/walls';
import type { Game } from './game';
import { dist } from './geo';
import type { Building, City } from './types';
import { isWall, wallGaps, wallsOf } from './works';

const piece = (g: Game, c: number): Building | null => { const b = g.bAt[c] ? g.blds.get(g.bAt[c]) : null; return b && isWall(b.type) ? b : null; };
const around = (g: Game, c: number) => [0, 1, 2, 3, 4, 5].map((k) => g.w.geo.nb[c * 6 + k]).filter((m) => m >= 0);
/** The best wall this nation can raise now. */
export function bestWall(g: Game, n: number): number { let l = 0; for (const k of ['w1', 'w2', 'w3'] as const) { const d = WALL_TOOL[k]; if (g.nations[n].age >= d.age && (!d.tech || g.knows(n, d.tech))) l = d.lv; } return l; }
/** What level a step will have: the line's own, or that of the wall a gate or tower goes into. */
export function levelAt(g: Game, n: number, k: WallKind, c: number): number { const d = WALL_TOOL[k]; if (d.lv) return d.lv; const b = piece(g, c); if (b) return b.lv; const near = around(g, c).map((m) => piece(g, m)).filter((x) => x && x.n === n).map((x) => x!.lv); return near.length ? Math.max(...near) : bestWall(g, n); }
export function wallBag(g: Game, n: number, k: WallKind, lv: number): Bag { const d = WALL_TOOL[k], m = Math.max(0.5, 1 + g.mod(n, 'build_cost')) * g.costK(n); return (d.more?.[lv - 1] ?? d.cost).map((v) => Math.round(v * m)); }
export const wallStep = (g: Game, n: number, k: WallKind, c: number): Bag => wallBag(g, n, k, levelAt(g, n, k, c));
export function wallLineCost(g: Game, n: number, k: WallKind, cells: number[]): Bag { const o = zeros(); for (const c of cells) wallStep(g, n, k, c).forEach((v, i) => (o[i] += v)); return o; }
export function whyNotTool(g: Game, n: number, k: WallKind): string { const d = WALL_TOOL[k]; return g.nations[n].age < d.age ? `Needs the ${AGES[d.age - 1].name}` : d.tech && !g.knows(n, d.tech) ? `Needs ${g.techName(d.tech)}` : ''; }
export function whyNotStep(g: Game, n: number, k: WallKind, c: number): string {
  const w = g.w, no = whyNotTool(g, n, k); if (no) return no; if (w.land[c] < 0) return 'Needs dry land'; if (w.rough[c] === 2) return 'The mountain is wall enough'; if (g.owner[c] !== n) return 'Outside your borders';
  const home = g.cities.get(g.ownCity[c]); if (!home) return 'Outside your borders'; if (home.free) return `${home.name} rules its own land`;
  if (g.digs.some((d) => d.n === n && d.cells.indexOf(c) >= d.at)) return 'Already marked'; const b = piece(g, c);
  if (g.bAt[c] && !b) return 'Occupied'; if (b && (b.n !== n || b.prog < 1)) return 'Not finished yet';
  if (k === 'wtower') return !b ? 'Place it on your own wall' : b.type === 'gate' ? 'Not on a gate' : b.type === 'wtower' ? 'A tower stands here' : '';
  if (k === 'wgate') { if (b?.type === 'gate') return 'A gate stands here'; if (b?.type === 'wtower') return 'A tower stands here'; const d = dist(w.geo, home.c, c), open = around(g, c).filter((m) => g.canStand(m) && !g.wall[m]).map((m) => dist(w.geo, home.c, m) - d); if (!open.some((x) => x > 0.35) || !open.some((x) => x < -0.35)) return 'Nobody could walk through here'; }
  if (b && k !== 'wgate') return b.lv < WALL_TOOL[k].lv ? '' : b.lv === WALL_TOOL[k].lv && b.hp < b.mhp * 0.95 ? '' : 'A wall stands here';
  if (!b) { if (g.fk[c]) return `${FIELD[g.field.get(c)!.k].name} in the way`; if (dist(w.geo, home.c, c) < 2.2) return 'Too close to the city center'; if (wallsOf(g, home).length >= WALL_MAX) return `${home.name} can look after ${WALL_MAX} pieces of wall`; }
  return '';
}
/** The steps of a drawn line that can really be built. */
export const wallCells = (g: Game, n: number, k: WallKind, line: number[]) => line.filter((c, i) => line.indexOf(c) === i && !whyNotStep(g, n, k, c));
export const workOfWall = (k: WallKind) => WALL_TOOL[k].work;
/** One step is finished. */
export function putWall(g: Game, n: number, k: WallKind, c: number) {
  const home = g.cities.get(g.ownCity[c]), old = piece(g, c); if (!home || home.n !== n || (g.bAt[c] && !old) || g.w.land[c] < 0) return; const lv = levelAt(g, n, k, c); let b = old;
  if (k === 'wtower') { if (!b) return; b.type = 'wtower'; b.cd = 1; }
  else if (k === 'wgate') { if (b) { b.type = 'gate'; g.wall[c] = 2; } else b = g.place(n, 'gate', c, home.id, true, true); }
  else if (!b) b = g.place(n, g.road[c] ? 'gate' : 'wall', c, home.id, true, true); // a road always gets its gate
  b.lv = Math.max(b.lv, lv); b.mhp = g.hpOf(b); b.hp = b.mhp; g.ev.push({ k: 'wallbit', c, n }); if (home.wl && !home.own) home.gap = Math.min(home.gap, wallGaps(g, home).length); enclose(g, home);
}
/** Take a piece down: a third comes back. */
export function dropWall(g: Game, n: number, c: number): boolean {
  const b = piece(g, c); if (!b || b.n !== n) return false; const d = WALL_TOOL[(['w1', 'w2', 'w3'] as const)[b.lv - 1]], x = b.type === 'gate' ? WALL_TOOL.wgate.more![b.lv - 1] : b.type === 'wtower' ? WALL_TOOL.wtower.more![b.lv - 1] : zeros(); d.cost.forEach((v, i) => (g.nations[n].res[i] += Math.round((v + x[i]) * 0.35))); g.removeB(b); return true;
}

const REACH = 11;
/** Does the wall around this town close? Water, mountains and houses help. Returns the ground inside and the weakest wall, or null when there is a way out. */
export function ground(g: Game, city: City): { in: Set<number>; lv: number } | null {
  const seen = new Set([city.c]), q = [city.c]; let lv = 9;
  for (let i = 0; i < q.length; i++) for (const m of around(g, q[i])) {
    if (seen.has(m)) continue; const b = piece(g, m); if (b && b.n === city.n && b.prog >= 1) { seen.add(m); lv = Math.min(lv, b.lv); continue; }
    if (g.w.land[m] < 0 || g.w.rough[m] === 2) continue; if (dist(g.w.geo, city.c, m) > REACH) return null; seen.add(m); q.push(m);
  }
  return lv > 3 ? null : { in: seen, lv };
}
/** Can people walk from the town to the open country, through the gates (or, for comparison, as if no wall stood)? */
export function wayOut(g: Game, city: City, ghost = false): boolean {
  const seen = new Set([city.c]), q = [city.c]; for (let i = 0; i < q.length; i++) for (const m of around(g, q[i])) { if (seen.has(m) || g.w.land[m] < 0 || g.w.rough[m] === 2) continue; seen.add(m); const b = piece(g, m); if (b ? b.type !== 'gate' && !ghost : g.bAt[m]) continue; if (dist(g.w.geo, city.c, m) > REACH) return true; q.push(m); } return false;
}
/** After a piece came or went: is the town safe behind its own lines now? */
export function enclose(g: Game, city: City) {
  if (city.job === 'wall' || (city.wl && !city.own)) return; const r = ground(g, city), was = city.wl; g.inside.delete(city.id);
  if (!r) { if (city.own) { city.wl = 0; city.own = false; } return; }
  g.inside.set(city.id, r.in); city.wl = r.lv; city.own = true; city.gap = 0; if (!was) g.ev.push({ k: 'walls', n: city.n, city: city.id, lvl: r.lv, fresh: true }); if (!was && !wayOut(g, city) && wayOut(g, city, true)) g.ev.push({ k: 'nogate', n: city.n, city: city.id });
}
/** Where a tower would help most: on the wall beside a gate, away from the other towers. */
export function towerSpot(g: Game, city: City): number {
  const W = wallsOf(g, city), T = W.filter((b) => b.type === 'wtower'), G = W.filter((b) => b.type === 'gate'); let o = -1, v = -1e9;
  for (const b of W) { if (b.type !== 'wall' || whyNotStep(g, city.n, 'wtower', b.c)) continue; const s = Math.min(6, ...T.map((x) => dist(g.w.geo, x.c, b.c))) - 0.6 * Math.min(6, ...G.map((x) => dist(g.w.geo, x.c, b.c))); if (s > v) { v = s; o = b.c; } } return o;
}
