// The last age, and the drill of the gunpowder years: pike squares, volleys, shields, jammed machines.
import { LINES, RIDERS } from '../data/units';
import { dist } from './geo';
import type { Game } from './game';
import type { Building, Unit } from './types';

/** Drill of the gunpowder years. */
export const canSquare = (u: Unit) => u.line === 'inf' && u.tier >= 4 && u.tier <= 6, canVolley = (u: Unit) => u.line === 'ranged' && u.tier >= 5 && u.tier <= 6;
export const square = (u: Unit) => u.form === 3 && canSquare(u), volley = (u: Unit) => u.form === 3 && canVolley(u);
/** A volley is worth this many shots, and takes this much longer to load. */
export const VOLLEY = 2.35, LOAD = 2.15;

export const DOME = 4.2;
export const charge = (b: Building) => b.ch ?? 1;
export const jammed = (g: Game, x: { jam?: number }) => (x.jam ?? 0) > g.t;
/** The working shield over this spot, if a friend keeps one there. */
export function shieldAt(g: Game, n: number, c: number): Building | null {
  for (let o = 0; o < g.count; o++) if ((o === n || (n < g.count && g.pair(o, n).ally)) && g.nations[o].age >= 8) for (const b of g.bldsOf[o]) if (b.type === 'shield' && b.prog >= 1 && charge(b) > 0.02 && !jammed(g, b) && dist(g.w.geo, b.c, c) <= DOME) return b; return null;
}
/** What gets through a shield of a shot fired from outside it. */
export function soak(g: Game, n: number, c: number, from: number, dmg: number): number {
  const b = shieldAt(g, n, c); if (!b || dist(g.w.geo, b.c, from) <= DOME) return dmg; const cap = b.mhp * 1.4, eat = Math.min(dmg * 0.75, charge(b) * cap); b.ch = Math.max(0, charge(b) - eat / cap); b.chT = g.t; if (b.ch <= 0.02) g.ev.push({ k: 'shield', id: b.id, n: b.n, c: b.c, on: false }); else if (g.rng.next() < 0.25) g.ev.push({ k: 'shield', id: b.id, n: b.n, c, on: true }); return dmg - eat;
}
/** Once a second: shields fill up again when nobody has shot at them for a while. */
export function recharge(g: Game) { for (let n = 0; n < g.count; n++) if (g.nations[n].age >= 8) for (const b of g.bldsOf[n]) if (b.type === 'shield' && b.prog >= 1 && charge(b) < 1 && g.t - (b.chT ?? -99) > 5 && !jammed(g, b)) b.ch = Math.min(1, charge(b) + 1 / 35); }
/** Hackers stop machines, not people. */
export const hackable = (e: Unit) => e.line === 'drone' || LINES[e.line].domain !== 'land' || ((RIDERS.includes(e.line) || e.line === 'siege' || e.line === 'supply') && e.tier >= 7);
