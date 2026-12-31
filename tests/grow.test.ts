import { expect, it } from 'vitest';
import { Game, IX } from '../src/sim/game';
import { cityNeeds, civic, ideas, needs } from '../src/sim/grow';
import { findSpot } from '../src/sim/ai';
import { BLD, BUILDINGS } from '../src/data/buildings';
const start = () => { const g = new Game({ seed: 5, size: 'small', civ: 2, diff: 'medium' }).begin(), n = g.nations[0], c = g.capital(0)!; n.res = n.res.map(() => 9000); n.age = 3; c.pop = 20; return { g, n, c }; };
const put = (g: Game, t: string, up = true) => { const c = g.capital(0)!, at = findSpot(g, 0, t, c); expect(at, t).toBeGreaterThanOrEqual(0); return g.place(0, t, at, c.id, up, true); };
it('a Post needs two buildings that gather nothing', () => {
  const { g, c } = start(); c.lvl = 1; put(g, 'farm'); put(g, 'lumber'); expect(needs(g, c).have).toBe(0); expect(g.levelUp(c)).toBe(false); put(g, 'house'); expect(g.whyNotLevel(c)).toContain('1 more building'); put(g, 'house'); expect(g.whyNotLevel(c)).toBe('');
});
it('a Town needs four different Town buildings, and copies or Homes do not help', () => {
  const { g, c } = start(); c.lvl = 2; for (const t of ['house', 'house', 'farm', 'barracks', 'barracks', 'temple']) put(g, t); expect(needs(g, c)).toMatchObject({ have: 2, need: 4 }); put(g, 'market'); put(g, 'granary', false); expect(g.whyNotLevel(c)).toContain('1 more kind'); const u = put(g, 'university'); expect(g.whyNotLevel(c)).toBe(''); u.city = 999; expect(needs(g, c).have).toBe(3);
});
it('every age offers enough kinds, without anything only a City may build', () => {
  for (let a = 1; a <= 8; a++) expect(BUILDINGS.filter((b) => b.age <= a && civic(b.id)).length, `age ${a}`).toBeGreaterThanOrEqual(cityNeeds(a)); expect(civic('lab')).toBe(false); expect(civic('farm')).toBe(false);
  const { g, n, c } = start(); n.age = 1; c.lvl = 2; n.techs[IX.taming] = false; expect(ideas(g, c)).toEqual(['barracks']); n.techs[IX.taming] = true; expect(ideas(g, c).sort()).toEqual(['barracks', 'stable']); expect(BLD.stable.lvl).toBe(2);
});
