import { describe, expect, it } from 'vitest';
import { FOOD } from '../src/data/base';
import { NEWS, TURNINGS, WARNING } from '../src/data/turning';
import { setTreaty } from '../src/sim/diplomacy';
import { Game } from '../src/sim/game';
import { disc } from '../src/sim/geo';
import { fromSave, toSave } from '../src/sim/save';
import { answerTurn, biting, hunger, inLeague, joinLeague, leagueTick, shut, turnOf, whyNotAnswer } from '../src/sim/turning';
import type { Ev } from '../src/sim/types';
const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium' }).begin(); for (let o = 1; o < g.count; o++) g.nations[o].ai = null; return g; };
const run = (g: Game, sec: number) => { const E: Ev[] = []; for (let i = 0; i < sec * 10; i++) { g.step(); E.push(...g.drain()); g.offers = []; } return E; };
const me = (g: Game) => g.nations[g.me];
/** Stand right before the event of an age, with everything one could need. */
const before = (g: Game, id: string) => { const N = me(g), d = TURNINGS.find((x) => x.id === id)!; N.age = d.age; N.turns = [{ id, at: g.t + 3 }]; N.res = N.res.map(() => 5000); N.cap = 120; return d; };
const squads = (g: Game, k: number) => { const c = g.capital(g.me)!; return Array.from({ length: k }, (_, i) => g.spawn(g.me, 'inf', disc(g.w.geo, c.c, 4).filter((x) => g.canStand(x))[i])); };

describe('turning points', () => {
  it('brings one per age, with two minutes of warning', () => { const g = game(), E = run(g, NEWS + 3); expect(E.some((e) => e.k === 'turning' && e.what === 'news' && e.n === g.me)).toBe(true); const t = turnOf(me(g))!; expect(t.id).toBe('winter'); expect(t.at - g.t).toBeGreaterThan(WARNING - 6); expect(TURNINGS.map((x) => x.answers.map((a) => a.id).join())).toEqual(TURNINGS.map(() => 'pay,fight,share')); });
  it('bites whoever does nothing, and spares whoever paid', () => { const g = game(); before(g, 'winter'); run(g, 5); expect(biting(g, me(g), 'winter')).toBeTruthy(); expect(hunger(g, me(g))).toBeLessThan(0.5); expect(g.winterAt(g.capital(g.me)!.c)).toBe(1); const h = game(); before(h, 'winter'); const f = me(h).res[FOOD]; expect(answerTurn(h, h.me, 'pay')).toBe(''); expect(me(h).res[FOOD]).toBeLessThan(f); expect(whyNotAnswer(h, h.me, 'share')).toBeTruthy(); run(h, 5); expect(hunger(h, me(h))).toBe(1); run(h, 95); expect(turnOf(me(h))).toBeNull(); expect(hunger(h, me(h))).toBe(-1); });
  it('sends giants to hunt, or a clan to feed', () => { const g = game(); before(g, 'winter'); squads(g, 2); expect(answerTurn(g, g.me, 'fight')).toBe(''); run(g, 5); const t = turnOf(me(g))!; expect(t.foes!.length).toBeGreaterThan(0); g.kill(g.units.get(t.foes![0])!, g.me); const E = run(g, 2); expect(E.some((e) => e.k === 'turning' && e.what === 'kill')).toBe(true); const h = game(); before(h, 'winter'); const p = me(h).pop; expect(answerTurn(h, h.me, 'share')).toBe(''); expect(h.capital(h.me)!.pop).toBeGreaterThanOrEqual(p + 4); });
  it('shares the water with a neighbour, or takes it', () => { const g = game(); before(g, 'drought'); expect(whyNotAnswer(g, g.me, 'share')).toContain('Nobody'); g.pair(g.me, 1).met = true; g.op[1][g.me] = 10; expect(answerTurn(g, g.me, 'share')).toBe(''); expect(g.pair(g.me, 1).trade).toBe(true); expect(g.tributes).toHaveLength(1); const h = game(); before(h, 'drought'); for (let o = 1; o < h.count; o++) h.pair(h.me, o).met = true; squads(h, 3); const bad = me(h).bad; expect(answerTurn(h, h.me, 'fight')).toBe(''); expect(h.pair(h.me, turnOf(me(h))!.who!).war).toBe(true); expect(me(h).bad).toBe(bad); });
  it('turns a wandering people into a town, a fight, or a rival’s problem', () => {
    const g = game(); before(g, 'people'); expect(answerTurn(g, g.me, 'share')).toBe(''); run(g, 5); expect(g.citiesOf(g.me).some((c) => c.free === 'colony')).toBe(true);
    const h = game(); before(h, 'people'); squads(h, 3); expect(answerTurn(h, h.me, 'fight')).toBe(''); run(h, 5); const F = turnOf(me(h))!.foes!; expect(F.length).toBeGreaterThan(2); for (const i of F) h.kill(h.units.get(i)!, h.me); run(h, 2); expect(turnOf(me(h))).toBeNull(); expect(me(h).res[FOOD]).toBeGreaterThan(5000);
    const k = game(); before(k, 'people'); expect(answerTurn(k, k.me, 'pay')).toBe(''); run(k, 5); expect(turnOf(me(k))!.who).toBeGreaterThan(0);
  });
  it('kills in the plague unless the gates are shut', () => { const g = game(); before(g, 'plague'); g.capital(g.me)!.pop = 20; run(g, 70); expect(g.capital(g.me)!.pop).toBeLessThan(17); const h = game(); before(h, 'plague'); h.capital(h.me)!.pop = 20; answerTurn(h, h.me, 'fight'); run(h, 70); expect(h.capital(h.me)!.pop).toBe(20); expect(shut(h, me(h))).toBe(true); const d = fromSave(JSON.parse(JSON.stringify(toSave(h)))); expect(shut(d, me(d))).toBe(true); });
  it('forms a league against a runaway leader, who can break it with treaties', () => {
    const g = game(); for (let a = 0; a < g.count; a++) for (let b = a + 1; b < g.count; b++) g.pair(a, b).met = true; g.t = 1000; for (const N of g.nations) { N.gdp = 50; N.power = 20; } me(g).gdp = 900; me(g).age = 4; for (let o = 1; o < g.count; o++) g.op[o][g.me] = -5; leagueTick(g); expect(g.league?.against).toBe(g.me); const m = [...g.league!.members]; expect(m.length).toBeGreaterThan(1); expect(g.pair(m[0], m[1]).open).toBe(true); for (const o of m) setTreaty(g, g.me, o, 'trade', true); leagueTick(g); expect(g.league).toBeNull();
    g.leagueT = 0; me(g).gdp = 50; g.nations[1].gdp = 900; g.nations[1].age = 4; for (let o = 0; o < g.count; o++) g.op[o][1] = -5; for (let o = 0; o < g.count; o++) if (o !== 1) for (const t of ['trade', 'ally', 'pact'] as const) g.pair(o, 1)[t] = false; leagueTick(g); expect(g.league?.against).toBe(1); expect(joinLeague(g, g.me)).toBe(true); expect(inLeague(g, g.me)).toBe(true);
  });
});
