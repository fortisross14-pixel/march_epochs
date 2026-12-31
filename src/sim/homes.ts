// Who lives where. Room is shared by the whole nation; this only tells the story of it, home by home.
import { BLD, LEVELS } from '../data/buildings';
import type { Game } from './game';
import type { Building, City } from './types';

/** How many people a building has beds for. */
export const beds = (g: Game, b: Building) => (b.prog < 1 ? 0 : b.type === 'city' ? LEVELS[(g.cities.get(b.id)?.lvl ?? 1) - 1].cap : Math.round((BLD[b.type].popCap ?? 0) * (1 + (b.lv - 1) * 0.4)));
/** The first few always sleep by the town fire. Everyone after them wants a home, and only then crowds the centre. */
const FOUNDERS = 3;
/** Puts k people into these homes, always the emptiest first. Says how many found no bed, and who took the last one in. */
function settle(g: Game, m: Map<number, number>, list: Building[], k: number): [left: number, last: Building | null] {
  const room = list.map((b) => beds(g, b)); let last: Building | null = null;
  for (; k > 0; k--) { let at = -1, low = 1; list.forEach((b, i) => { const f = (m.get(b.id) ?? 0) / room[i]; if (f < low - 1e-9) { low = f; at = i; } }); if (at < 0) break; last = list[at]; m.set(last.id, (m.get(last.id) ?? 0) + 1); } return [k, last];
}
const homesOf = (g: Game, c: City) => g.bldsOf[c.n].filter((b) => b.type !== 'city' && b.city === c.id && beds(g, b) > 0).sort((a, b) => a.id - b.id);
/** People in every home of a nation: citizens in their own town first, then soldiers wherever a bed is left. */
export function lodging(g: Game, n: number): Map<number, number> {
  const m = new Map<number, number>(), hubs: Building[] = [], homes: Building[] = []; let left = g.nations[n].army;
  for (const c of g.cities.values()) if (c.n === n && !c.free && g.blds.get(c.b)!.prog >= 1) { const hub = g.blds.get(c.b)!, own = homesOf(g, c), k = Math.min(FOUNDERS, c.pop); hubs.push(hub); homes.push(...own); for (const b of [hub, ...own]) m.set(b.id, 0); settle(g, m, [hub], k); left += settle(g, m, [hub], settle(g, m, own, c.pop - k)[0])[0]; }
  settle(g, m, homes, settle(g, m, hubs, left)[0]); return m;
}
/** The home the newest citizen of this town moved into, or the town itself once they are all full. */
export function newHome(g: Game, city: City): number { const [left, last] = settle(g, new Map(), homesOf(g, city), city.pop - FOUNDERS); return left > 0 || !last ? city.c : last.c; }
/** The next arrival anywhere in the nation: seconds, or why nobody is coming. */
export function nextAnywhere(g: Game, n: number): number | string {
  let best: number | string = 'Nobody is coming'; for (const c of g.cities.values()) if (c.n === n && !c.free && g.blds.get(c.b)!.prog >= 1) { const x = g.nextCitizen(c); if (typeof x === 'number' ? typeof best !== 'number' || x < best : typeof best !== 'number') best = x; } return best;
}
