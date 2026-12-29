// Standing: one number for how well a nation is doing, and the rules of the Short game.
import { BLD } from '../data/buildings';
import { TECHS } from '../data/techs';
import type { Game } from './game';
import type { Nation } from './types';
/** The three ages a Short game can cover. */
export const SPANS: [number, number][] = [[1, 3], [2, 4], [4, 6]];
/** A Short game never runs longer than this many seconds. */
export const SHORT_MAX = 2100;
/** Rivals grow a little faster here, because there is less time for a lead to turn around. */
export const SHORT_PACE = { easy: 1, medium: 1.19, hard: 1.22 };
export interface Point { id: string; name: string; v: number; }
export function points(g: Game, n: number): Point[] {
  const N = g.nations[n], a0 = g.s.span?.[0] ?? 1; let know = 0, towns = 0, crowns = 0; TECHS.forEach((t, i) => { if (N.techs[i] && t.age >= a0) know++; });
  for (const c of g.cities.values()) if (c.n === n) { towns += c.free ? 2 : 4 + c.lvl; if (c.cap && c !== g.home(n)) crowns++; }
  const won = g.bldsOf[n].filter((b) => b.prog >= 1 && BLD[b.type].cat === 'wonder').length;
  return [{ id: 'age', name: 'New ages', v: (N.age - a0) * 10 }, { id: 'know', name: 'New technologies', v: know * 2 }, { id: 'towns', name: 'Towns', v: towns }, { id: 'people', name: 'People', v: Math.round((N.pop + N.army) / 4) }, { id: 'wonder', name: 'Wonders', v: won * 10 }, { id: 'crowns', name: 'Capitals taken', v: crowns * 20 }];
}
export const standing = (g: Game, n: number) => (g.nations[n].alive ? points(g, n).reduce((s, p) => s + p.v, 0) : 0);
export const ranking = (g: Game) => g.nations.slice(0, g.count).filter((n) => n.alive).map((n) => ({ n: n.id, v: standing(g, n.id) })).sort((a, b) => b.v - a.v || g.nations[b.n].gdp - g.nations[a.n].gdp);
/** The count is never earlier than this, and there are always a few minutes left for a last push. */
export const SHORT_MIN = 1500, LAST_PUSH = 180;
/** Once a second in a Short game: when somebody leaves the last age, the world will soon be counted. */
export function shortTick(g: Game) {
  const by = g.countAt ? null : g.nations.find((n) => n.id < g.count && n.alive && n.age > g.s.span![1]);
  if (by) { g.countAt = Math.min(SHORT_MAX, Math.max(SHORT_MIN, g.t + LAST_PUSH)); g.ev.push({ k: 'count', n: by.id, at: g.countAt }); }
  else if (!g.countAt && g.t >= SHORT_MAX - LAST_PUSH) { g.countAt = SHORT_MAX; g.ev.push({ k: 'count', n: -1, at: SHORT_MAX }); }
  if (g.countAt && g.t >= g.countAt) g.finish(ranking(g)[0].n, 'short');
}
/** What a nation had when its present age began. */
export const mark = (g: Game, N: Nation) => ({ t: g.t, pop: N.pop + N.army, cities: N.cities, tech: N.techs.filter(Boolean).length, ...N.stats });
