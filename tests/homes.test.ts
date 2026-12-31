import { expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { beds, lodging, newHome, nextAnywhere } from '../src/sim/homes';
const start = () => { const g = new Game({ seed: 5, size: 'small', civ: 2, diff: 'medium' }).begin(); g.nations[0].auto = true; g.nations[0].res = g.nations[0].res.map(() => 4000); return g; };
const home = (g: Game) => { const c = g.capital(0)!; for (let i = 0; i < g.w.geo.n; i++) if (!g.whyNotBuild(0, 'house', i)) { const b = g.build(0, 'house', i); if (b) return { c, i }; } throw new Error('no room'); };
it('new Homes fill by themselves', () => {
  const g = start(), { c, i } = home(g); let b = [...g.blds.values()].find((x) => x.c === i)!; for (let k = 0; k < 1200 && b.prog < 1; k++) g.step(); b = g.blds.get(b.id)!; expect(b.prog).toBe(1); expect(beds(g, b)).toBe(8);
  const before = c.pop, was = lodging(g, 0).get(b.id)!; expect(typeof nextAnywhere(g, 0)).toBe('number'); let came = 0; for (let k = 0; k < 4000; k++) { g.step(); came += g.ev.filter((e) => e.k === 'grow' && e.n === 0).length; g.ev.length = 0; }
  expect(c.pop).toBeGreaterThan(before); expect(came).toBeGreaterThan(0); expect(lodging(g, 0).get(b.id)!).toBeGreaterThan(was); expect(g.bAt[newHome(g, c)]).toBeGreaterThan(0);
});
it('counts everyone once and never overfills a home', () => {
  const g = start(); home(g); for (let k = 0; k < 3000; k++) g.step(); for (const n of g.nations.slice(0, g.count)) { const m = lodging(g, n.id); let sum = 0; for (const [id, k] of m) { sum += k; expect(k).toBeLessThanOrEqual(beds(g, g.blds.get(id)!)); expect(k).toBeGreaterThanOrEqual(0); } expect(sum).toBeLessThanOrEqual(n.pop + n.army); if (n.pop + n.army <= [...m.keys()].reduce((a, id) => a + beds(g, g.blds.get(id)!), 0)) expect(sum).toBe(n.pop + n.army); }
});
it('says why nobody comes', () => { const g = start(); g.nations[0].cap = 0; expect(nextAnywhere(g, 0)).toBe('No room. Build Homes'); });
it('a new home never stands empty while others are crowded', () => {
  const g = start(); for (let k = 0; k < 2; k++) { const { i } = home(g); const b = [...g.blds.values()].find((x) => x.c === i)!; for (let q = 0; q < 1500 && b.prog < 1; q++) g.step(); expect(b.prog).toBe(1); } for (let k = 0; k < 900; k++) g.step();
  const c = g.capital(0)!, m = lodging(g, 0), full = g.bldsOf[0].filter((b) => b.type === 'house' && b.city === c.id && b.prog >= 1).map((b) => m.get(b.id)!); expect(full.length).toBeGreaterThan(1); expect(Math.min(...full)).toBeGreaterThan(0); expect(Math.max(...full) - Math.min(...full)).toBeLessThanOrEqual(1);
});
