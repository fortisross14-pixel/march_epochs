import { describe, expect, it, vi } from 'vitest';
import { WOOD } from '../src/data/base';
import { disc, dist } from '../src/sim/geo';
import { Game, IX } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
import { LAST_PUSH, SHORT_MIN, SPANS, ranking } from '../src/sim/standing';
import { embered, use, whyNotUse } from '../src/sim/mastery';
import type { Ev, Settings } from '../src/sim/types';
vi.stubGlobal('location', { search: '' });
const make = (o: Partial<Settings> = {}) => { const g = new Game({ seed: 5, size: 'small', civ: 2, diff: 'medium', ...o }).begin(); for (let i = 1; i < g.count; i++) g.nations[i].ai = null; return g; };
const run = (g: Game, sec: number) => { const E: Ev[] = []; for (let i = 0; i < sec * 10 && !g.win; i++) { g.step(); E.push(...g.drain()); g.offers = []; } return E; };
const me = (g: Game) => g.nations[g.me];

describe('short game', () => {
  it.each(SPANS)('opens in age %i with a working town for everybody', (a) => { const g = make({ span: SPANS.find((x) => x[0] === a)! }); for (const N of g.nations.slice(0, g.count)) { expect(N.age).toBe(a); expect(g.citiesOf(N.id)).toHaveLength(1); if (a > 1) { expect(g.bldsOf[N.id].length).toBeGreaterThan(7); expect(N.pop + N.army).toBeLessThanOrEqual(N.cap); } } run(g, 20); expect(me(g).alive).toBe(true); });
  it('counts the world after somebody leaves the last age, never too early', () => { const g = make({ span: [1, 3] }); me(g).age = 4; const E = run(g, 3); expect(E.some((e) => e.k === 'count')).toBe(true); expect(g.countAt).toBe(SHORT_MIN); g.t = g.countAt - 1; run(g, 3); expect(g.win).toMatchObject({ n: g.me, kind: 'short' }); const h = make({ span: [1, 3] }); h.t = 1700; me(h).age = 4; run(h, 2); expect(h.countAt).toBeGreaterThan(1700 + LAST_PUSH - 3); expect(fromSave(toSave(h)).countAt).toBeCloseTo(h.countAt, 3); });
  it('ranks by standing, and a taken capital counts', () => { const g = make({ span: [1, 3] }); const c = g.capital(1)!, v = ranking(g).find((x) => x.n === g.me)!.v; g.capture(c, g.me); expect(ranking(g)[0].n).toBe(g.me); expect(ranking(g)[0].v).toBeGreaterThan(v + 15); });
});
describe('heirlooms', () => {
  it('the Ember moves the first town once and costs some food', () => { const g = make({ heirloom: 'ember' }); expect(me(g).res[0]).toBeLessThan(me(make()).res[0]); run(g, 2); expect(embered(g, g.me)).toBe(true); const c = g.capital(g.me)!, to = disc(g.w.geo, c.c, 9).find((x) => dist(g.w.geo, x, c.c) > 4 && !whyNotUse(g, g.me, 'pack', x))!; expect(to).toBeDefined(); expect(use(g, g.me, 'pack', to)).toBe(''); expect(embered(g, g.me)).toBe(false); run(g, 60); expect(g.capital(g.me)!.c).not.toBe(c.c); expect(g.home(g.me)).toBe(g.capital(g.me)); expect(whyNotUse(g, g.me, 'pack')).toContain('Not one'); });
  it('the Sailor’s Map gives a ship and sailing for a third of the wood', () => { const g = make({ heirloom: 'map' }), h = make(); expect(me(g).techs[IX.sailing]).toBe(true); expect(g.byNation[g.me].some((u) => u.line === 'ship')).toBe(true); expect(me(g).res[WOOD]).toBe(Math.round(me(h).res[WOOD] * 0.67)); run(g, 5); });
  it('the Silver Treaty opens with a friend who is one step ahead', () => { const g = make({ heirloom: 'treaty' }), o = [1, 2, 3, 4].find((x) => g.pair(g.me, x).trade)!; expect(o).toBeDefined(); expect(g.nations[o].techs.filter(Boolean)).toHaveLength(1); });
  it('the Broken Crown brings a commander and an enemy', () => { const g = make({ heirloom: 'crown' }); expect(me(g).heroes).toHaveLength(1); expect([1, 2, 3, 4].some((x) => g.op[x][g.me] < -20)).toBe(true); });
  it('brings one Mastery to the next planet', () => { const g = make({ carry: 'canal' }); expect(me(g).mastery).toEqual(['canal']); });
});
describe('chronicle', () => {
  it('writes one page per match and earns the right Heirlooms', async () => {
    const C = await import('../src/app/chronicle'); const g = make(); g.win = { n: g.me, kind: 'diplomacy', t: 100 }; me(g).mastery = ['tame']; expect(C.record(g, [], undefined, 10)).toEqual(['treaty']); expect(C.record(g, C.owned(), undefined, 11)).toEqual([]); expect(C.chronicle.value.pages).toHaveLength(1); expect(C.chronicle.value.pages[0]).toMatchObject({ won: true, end: 'diplomacy', mastery: ['tame'] });
    const h = make({ seed: 6 }); h.win = { n: 1, kind: 'space', t: 100 }; me(h).age = 3; expect(C.record(h, C.owned(), undefined, 12)).toEqual([]); me(h).age = 5; expect(C.record(h, C.owned(), undefined, 13)).toEqual(['crown']);
    const s = make({ seed: 7 }); s.win = { n: s.me, kind: 'space', t: 100 }; me(s).mastery = ['pack', 'canal']; C.record(s, C.owned(), undefined, 14); expect(C.chronicle.value.world).toMatchObject({ mastery: ['pack', 'canal'] }); expect(C.chronicle.value.pages.map((p) => p.at)).toEqual([14, 13, 11]);
    const m = C.merge({ v: 1, pages: [], heirlooms: ['ember'] }, C.chronicle.value); expect(m.pages).toHaveLength(3); expect(m.heirlooms).toContain('ember');
  });
});

it('strangers who lose heart run, and the game goes on', () => { const g = make(), c = g.capital(g.me)!.c, u = g.spawn(g.wild, 'inf', disc(g.w.geo, c, 9).find((x) => dist(g.w.geo, x, c) > 6 && g.canStand(x))!); u.mor = 0; run(g, 2); expect(g.t).toBeGreaterThan(1.9); });
