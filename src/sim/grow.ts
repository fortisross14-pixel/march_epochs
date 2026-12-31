// What a settlement must have before it can call itself a Town, and then a City. Gathering places do not count.
import { BLD } from '../data/buildings';
import type { Game } from './game';
import type { City } from './types';

/** Any two buildings that gather nothing make a Post a Town. */
export const TOWN_NEEDS = 2;
/** Different kinds of Town buildings that make a City. In the Stone Age there are only two to be had. */
export const cityNeeds = (age: number) => (age < 2 ? 2 : 4);
/** Kinds that count towards a City: everything only a Town can build. */
export const civic = (type: string) => BLD[type].lvl === 2;
const plain = (type: string) => { const d = BLD[type]; return type !== 'city' && d.cat !== 'wall' && d.cat !== 'front' && (d.res === undefined || civic(type)); };
export interface Needs { have: number; need: number; kinds: string[]; }
export function needs(g: Game, city: City): Needs {
  const own = g.bldsOf[city.n].filter((b) => b.city === city.id && b.prog >= 1 && plain(b.type));
  if (city.lvl === 1) return { have: Math.min(TOWN_NEEDS, own.length), need: TOWN_NEEDS, kinds: own.map((b) => b.type) };
  const kinds = [...new Set(own.map((b) => b.type).filter(civic))], need = cityNeeds(g.nations[city.n].age); return { have: Math.min(need, kinds.length), need, kinds };
}
/** What could still be built here to get there, cheapest age first. */
export function ideas(g: Game, city: City): string[] {
  const N = needs(g, city); if (city.lvl === 1) return ['house', 'tower'].filter((t) => g.unlocked(city.n, BLD[t]));
  return Object.keys(BLD).filter((t) => civic(t) && !N.kinds.includes(t) && g.unlocked(city.n, BLD[t])).sort((a, b) => BLD[a].age - BLD[b].age);
}
