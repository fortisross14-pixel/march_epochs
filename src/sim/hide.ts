// The hidden war: guerrillas inside buildings, and troops lying in wait among the trees.
import { BLD } from '../data/buildings';
import { AIR_REACH, LINES, type Line } from '../data/units';
import { disc, dist } from './geo';
import { vehicle } from './field';
import { isWall } from './works';
import type { Game } from './game';
import type { Building, Unit } from './types';
import { F_TREES } from './world';

/** Squads that fit in one building, seconds of standing still before the woods hide you, how close an enemy must come to notice. */
export const ROOM = 2, STILL = 4, NOTICE = 2.2;
const WOODS: Line[] = ['inf', 'sword', 'ranged', 'cav', 'light', 'scout', 'general', 'eng', 'guer', 'para'];
export const insideOf = (g: Game, b: Building) => { const l: Unit[] = []; for (const n of g.byNation) for (const u of n) if (u.in === b.id) l.push(u); return l; };
/** A building guerrillas of this nation can vanish into: at home, or in a city taken from them. */
export function canHide(g: Game, n: number, b: Building): string {
  if (b.prog < 1 || b.type === 'city' || isWall(b.type) || BLD[b.type].attack || b.type === 'dock') return 'No place to hide in there'; const c = g.cities.get(b.city);
  if (b.n !== n) { if (!g.hostile(n, b.n)) return 'You are at peace with them'; if (!c || (c.first !== n && c.was !== n)) return 'Only in your own land, or land taken from you'; }
  let k = 0; for (const u of g.byNation[n]) if (u.in === b.id) k++; return k >= ROOM ? 'No more room in there' : '';
}
/** The best hiding place within reach. Land under an enemy comes first. */
export function hideout(g: Game, u: Unit, r = 14): Building | null {
  let best: Building | null = null, bv = 1e9; for (const b of g.blds.values()) { const d = dist(g.w.geo, u.c, b.c); if (d > r || canHide(g, u.n, b)) continue; const taken = g.byNation[u.n].some((o) => o !== u && o.o.k === 'hide' && o.o.t === b.id); const v = d - (b.n !== u.n ? 9 : 0) + (taken ? 5 : 0); if (v < bv) { bv = v; best = b; } } return best;
}
export function enter(g: Game, u: Unit, b: Building) { u.in = b.id; u.o = { k: 'idle', c: b.c, t: 0 }; u.path = []; u.tgt = 0; u.dest = b.c; u.base = 0; const p = g.w.geo.p; u.x = p[b.c * 3]; u.y = p[b.c * 3 + 1]; u.z = p[b.c * 3 + 2]; u.c = b.c; u.loud = Math.min(u.loud, g.t - 3); g.ev.push({ k: 'hid', id: u.id, n: u.n, c: b.c, on: true }); }
/** Back into the street. */
export function leaveB(g: Game, u: Unit, hurt = false) {
  if (!u.in) return; u.in = 0; const c = disc(g.w.geo, u.c, 3).find((x) => g.canStand(x) && x !== u.c) ?? u.c, p = g.w.geo.p; u.x = p[c * 3]; u.y = p[c * 3 + 1]; u.z = p[c * 3 + 2]; u.c = c; u.dest = c; u.path = []; u.tgt = 0; u.still = 0;
  if (hurt) { u.hp -= u.mhp * 0.4; u.mor = Math.min(u.mor, 45); u.hit = g.t; if (u.hp <= 0) { g.kill(u); return; } } g.ev.push({ k: 'hid', id: u.id, n: u.n, c, on: false });
}
/** Is this building known to shelter someone? */
export const suspect = (g: Game, b: Building) => g.t - (b.sus ?? -999) < 45;
/** After a strike from inside: whoever owns the place knows something is wrong there, and work stops for a while. */
export function giveAway(g: Game, u: Unit) { const b = g.blds.get(u.in); if (!b) return; const fresh = !suspect(g, b); b.sus = g.t; if (b.n !== u.n) b.hit = g.t; if (fresh) g.ev.push({ k: 'hint', id: b.id, n: b.n, by: u.n, c: b.c }); }
/** Once a second: can this squad melt into the woods where it stands? */
export function lurk(g: Game, u: Unit): boolean {
  return u.n < g.count && g.w.feat[u.c] === F_TREES && WOODS.includes(u.line) && !vehicle(u) && !AIR_REACH[u.line] && u.still > STILL && g.t - u.hit > 5 && g.t - u.loud > 5 && u.rout <= 0 && LINES[u.line].domain === 'land';
}
export const lying = (u: Unit) => u.hid && u.still > 1;
