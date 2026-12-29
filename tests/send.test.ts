import { describe, expect, it } from 'vitest';
import { FOOD, KNOW, STONE, WOOD } from '../src/data/base';
import { disc } from '../src/sim/geo';
import { Game, NOBODY, PLENTY } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
const game = (seed = 5) => new Game({ seed, size: 'small', civ: 2, diff: 'medium' }).begin();
const field = () => new Game({ seed: 21, size: 'small', civ: 0, diff: 'easy', field: true }).begin();
const run = (g: Game, sec: number) => { for (let i = 0; i < sec * 10; i++) { g.step(); g.drain(); } };
const spot = (g: Game, type: string) => disc(g.w.geo, g.capital(0)!.c, 9).find((c) => !g.whyNotBuild(0, type, c))!;
const put = (g: Game, type: string) => g.build(0, type, spot(g, type))!;

describe('sending people', () => {
  it('a building pointed at gets its people before the others', () => {
    const g = field(), n = g.nations[0], a = put(g, 'barracks'), b = put(g, 'barracks'); g.capital(0)!.pop = 4; g.refresh(n); g.assign(n); expect(a.crew + b.crew).toBe(4); expect(b.crew).toBe(2);
    expect(g.sendTo(b)).toBe(''); expect(b.crew).toBe(3); expect(a.crew).toBe(1); run(g, 2); expect(b.crew).toBe(3); run(g, 60); expect(b.prog).toBe(1); expect(b.ask ?? 0).toBe(0); expect(a.prog).toBe(1);
  });
  it('sends workers to a workplace until it is full', () => {
    const g = field(), f = put(g, 'farm'); run(g, 40); expect(f.prog).toBe(1); f.workers = 0; for (let i = 0; i < g.slotsOf(f); i++) expect(g.sendTo(f)).toBe(''); expect(f.workers).toBe(g.slotsOf(f)); expect(g.sendTo(f)).not.toBe('');
  });
  it('says when nobody is free', () => { const g = field(), n = g.nations[0], f = put(g, 'farm'); run(g, 40); g.capital(0)!.pop = 0; f.workers = 0; g.refresh(n); g.assign(n); expect(g.sendTo(f)).toBe(NOBODY); });
});
describe('knowledge and trade', () => {
  it('knowledge can be bought but not sold', () => {
    const g = game(), n = g.nations[0]; n.age = 3; const c = g.capital(0)!; const m = g.place(0, 'market', disc(g.w.geo, c.c, 9).find((x) => g.canStand(x) && !g.bAt[x] && g.owner[x] === 0)!, c.id, true); m.prog = 1; g.refresh(n);
    n.res[KNOW] = 1000; n.res[WOOD] = 1000; expect(g.exchange(0, KNOW, STONE, 100)).toBe(false); expect(n.res[KNOW]).toBe(1000); expect(g.exchange(0, WOOD, KNOW, 100)).toBe(true); expect(n.res[KNOW]).toBeGreaterThan(1000);
  });
  it('a caravan brings what was asked for, and more of what the partner has plenty of', () => {
    const g = game(), n = g.nations[0], b = [...g.cities.values()].find((c) => c.n === 1)!, a = g.capital(0)!; n.age = 2; n.routes = [{ a: a.id, b: b.id, v: 10, r: WOOD, p: WOOD }];
    const rich = g.routeV(n, n.routes[0]), poor = g.routeV(n, { ...n.routes[0], r: STONE }); expect(rich / poor).toBeCloseTo(PLENTY); g.income(n, 0); const wood = n.rate[WOOD], stone = n.rate[STONE]; n.routes[0].r = STONE; g.income(n, 0); expect(n.rate[WOOD]).toBeLessThan(wood); expect(n.rate[STONE]).toBeGreaterThan(stone);
  });
});
describe('the practice field', () => {
  it('costs nothing, has nobody else in it, and never ends', () => {
    const g = field(), n = g.nations[0]; expect(g.nations.filter((x) => x.alive && g.capital(x.id)).length).toBe(1); expect(g.free(n)).toBeGreaterThan(15); const was = n.res[FOOD]; const w = put(g, 'barracks'); expect(w).toBeTruthy(); expect(n.res[FOOD]).toBe(was); run(g, 90); expect(g.win).toBeNull(); expect(w.prog).toBe(1); expect(n.starve).toBeFalsy();
    for (const a of [1, 8, 4]) { g.learnAll(a); run(g, 3); expect(n.age).toBe(a); } g.settlers(6); g.clearField(); expect(g.bldsOf[0].length).toBe(1); run(g, 5); expect(g.win).toBeNull();
  });
});
it('a save from before still opens', () => { const g = game(); run(g, 5); const d = JSON.parse(toSave(g)); const strip = (o: unknown): void => { if (o && typeof o === 'object') { delete (o as Record<string, unknown>).wants; Object.values(o).forEach(strip); } }; strip(d); const h = fromSave(JSON.stringify(d)); expect(h.nations[0].wants).toEqual({}); run(h, 30); });
it('a wonder needs ground around it, not a spit in the sea', () => { const g = field(), w = g.w, wet = (c: number) => [0, 1, 2, 3, 4, 5].filter((k) => { const m = w.geo.nb[c * 6 + k]; return m >= 0 && w.land[m] < 0; }).length, all = [...Array(w.n).keys()]; const ok = all.filter((c) => !g.whyNotBuild(0, 'w_pyramid', c)); expect(ok.length).toBeGreaterThan(50); expect(ok.every((c) => wet(c) <= 2)).toBe(true); expect(all.some((c) => !g.whyNotBuild(0, 'house', c) && wet(c) > 2)).toBe(true); });
