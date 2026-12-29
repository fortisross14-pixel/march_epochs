// War without taking the city: riders who plunder and leave, fleets that close a harbour, soldiers who fall from the sky.
import { BLD } from '../data/buildings';
import { RES_DEFS } from '../data/base';
import { LINES, NAVY, TIER_POWER } from '../data/units';
import { CIVS } from '../data/civs';
import { disc, dist } from './geo';
import { raidK } from './turning';
import type { Game } from './game';
import type { Building, City, Unit } from './types';

/** Seconds a plundered place lies idle, and how many blows it takes to empty it. */
export const SACK_REST = 60, SACK_BLOWS = 8;
/** Cells a paratrooper's plane can cover, how close they must be to board, how close warships must be to close a harbour. */
export const JUMP_REACH = 24, BOARD = 3.4, CLOSE_IN = 5.5;
const RAIDERS = ['norse', 'mongols'];

export const sacked = (g: Game, b: Building) => g.t < (b.idle ?? 0);
/** Something riders can carry off: any workplace with goods. */
export const lootable = (g: Game, b: Building) => b.prog >= 1 && BLD[b.type].res !== undefined && !sacked(g, b);
/** One blow of a raid: goods change hands, and once the place is empty nobody works there for a while. */
export function sack(g: Game, u: Unit, b: Building) {
  const r = BLD[b.type].res!, V = g.nations[b.n], N = g.nations[u.n], k = (RAIDERS.includes(CIVS[N.civ].id) ? 1.5 : 1) * (u.n < g.count ? raidK(g, N) : 1);
  const amt = Math.min(V.res[r] * 0.05, ((7 + V.age * 3) * k * LINES[u.line].squad) / 3 / Math.max(0.6, RES_DEFS[r].value)); V.res[r] -= amt; N.res[r] += amt; b.took = (b.took ?? 0) + amt; b.sack = (b.sack ?? 0) + k / SACK_BLOWS;
  if (b.sack >= 1) { b.idle = g.t + SACK_REST; g.ev.push({ k: 'raid', n: u.n, from: b.n, id: b.id, type: b.type, c: b.c, res: r, amt: Math.round(b.took) }); b.sack = 0; b.took = 0; }
}
/** The next place worth plundering close by. */
export function nextLoot(g: Game, u: Unit, r = 7): Building | null {
  let o: Building | null = null, bd = r; for (let n = 0; n < g.count; n++) if (g.hostile(u.n, n)) for (const b of g.bldsOf[n]) if (lootable(g, b)) { const d = dist(g.w.geo, u.c, b.c); if (d < bd) { bd = d; o = b; } } return o;
}

const might = (u: Unit) => LINES[u.line].pop * Math.pow(TIER_POWER, (u.tier - 1) * 1.7) * (0.3 + 0.7 * (u.hp / u.mhp));
export const harbours = (g: Game, c: City) => g.bldsOf[c.n].filter((b) => b.type === 'dock' && b.city === c.id && b.prog >= 1);
/** Once a second: which coastal cities are closed by a hostile fleet stronger than whatever defends them? */
export function blockades(g: Game) {
  const fleet = g.byNation.slice(0, g.count).map((l) => l.filter((u) => NAVY.includes(u.line)));
  for (const c of g.cities.values()) {
    const D = harbours(g, c), at = D.length ? D.map((b) => b.c) : g.w.coast[c.c] ? [c.c] : []; let by = -1;
    if (at.length) { const near = (u: Unit) => at.some((x) => dist(g.w.geo, u.c, x) <= CLOSE_IN); let foe = 0, own = 0, top = 0; for (let n = 0; n < g.count; n++) { if (!fleet[n].length) continue; const s = fleet[n].reduce((k, u) => k + (near(u) ? might(u) : 0), 0); if (!s) continue; if (g.hostile(c.n, n)) { foe += s; if (s > top) { top = s; by = n; } } else if (n === c.n || g.pair(n, c.n).ally) own += s; } if (foe <= own) by = -1; }
    if (by === c.blk - 1) continue; const was = c.blk - 1; c.blk = by + 1; if ((was < 0) !== (by < 0)) g.ev.push({ k: 'blockade', n: by < 0 ? was : by, from: c.n, city: c.id, c: at[0] ?? c.c, on: by >= 0 });
  }
}
/** Can goods sail between these two cities? */
export const openSea = (a: City | undefined, b: City | undefined) => !a?.blk && !b?.blk;

/** Where this squad could board a plane: an airbase or a carrier of its own. */
export function boarding(g: Game, u: Unit): number {
  for (const b of g.bldsOf[u.n]) if (b.type === 'airbase' && b.prog >= 1 && dist(g.w.geo, b.c, u.c) <= BOARD) return b.c;
  for (const s of g.byNation[u.n]) if (s.line === 'carrier' && dist(g.w.geo, s.c, u.c) <= BOARD) return s.c; return -1;
}
export function whyNotJump(g: Game, u: Unit, c: number): string {
  if (u.line !== 'para') return 'Only Paratroopers can jump'; if (u.sky) return 'Already in the air'; if (boarding(g, u) < 0) return 'They board at an airbase or a carrier'; if (u.rout > 0) return 'They are fleeing';
  if (c < 0 || !g.explored[u.n][c]) return 'Nobody has seen that place'; if (!g.canStand(c)) return 'They cannot land there'; if (dist(g.w.geo, u.c, c) > JUMP_REACH) return 'Too far for the plane'; const o = g.owner[c]; return o >= 0 && o !== u.n && !g.hostile(u.n, o) && !g.pair(u.n, o).ally && !g.pair(u.n, o).open ? 'You are at peace with them' : '';
}
/** Several squads jump together, a cell or so apart. Says why not when none can. */
export function jump(g: Game, us: Unit[], c: number): string {
  let why = 'Only Paratroopers can jump', k = 0; const spots = disc(g.w.geo, c, 3).filter((x) => g.canStand(x));
  for (const u of us) { const w = whyNotJump(g, u, c); if (w) { why = w; continue; } const to = spots[k++ % Math.max(1, spots.length)] ?? c; u.sky = 1; u.o = { k: 'jump', c: to, t: 0 }; u.dest = to; u.path = []; u.tgt = 0; u.led = 0; u.base = 0; g.ev.push({ k: 'jump', n: u.n, id: u.id, c: to }); }
  return k ? '' : why;
}
