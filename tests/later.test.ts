import { describe, expect, it } from 'vitest';
import { ADMIN, FOOD, IRON, OIL } from '../src/data/base';
import { MASTERIES, MASTERY, type VerbId } from '../src/data/mastery';
import { PROJECTS } from '../src/data/policy';
import { TECHS } from '../src/data/techs';
import { TURNINGS, type AnswerId } from '../src/data/turning';
import { disc, dist } from '../src/sim/geo';
import { Game, IX } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
import { declareWar, meet, setTreaty } from '../src/sim/diplomacy';
import { aid, landPrice, pirates, whyNotPirate } from '../src/sim/late';
import { use, whyNotUse } from '../src/sim/mastery';
import { answerTurn, learnK, tradeK, turnOf, workK } from '../src/sim/turning';
const rich = (g: Game, n: number) => g.nations[n].res.forEach((_, r) => (g.nations[n].res[r] = 90000));
const make = (age: number, ...m: VerbId[]) => { const g = new Game({ seed: 5, size: 'small', civ: 2, diff: 'medium', span: [4, 6] }).begin(); g.s.span = undefined; for (let i = 1; i < g.count; i++) g.nations[i].ai = null; g.nations[g.me].age = age; g.nations[g.me].mastery.push(...m); rich(g, g.me); for (let i = 1; i < g.count; i++) { g.pair(0, i).truce = 0; g.pair(0, i).war = false; } return g; };
const run = (g: Game, sec: number) => { for (let i = 0; i < sec * 10; i++) { g.step(); g.drain(); g.offers = []; } };
const me = 0;
const foe = (g: Game) => { meet(g, me, 1); declareWar(g, me, 1); g.explored[me].fill(1); return g.capital(1)!; };

describe('later masteries', () => {
  it('has three for each of eight ages', () => { for (let a = 1; a <= 8; a++) expect(MASTERIES.filter((m) => m.age === a)).toHaveLength(3); });
  it('finishes a building site for administration', () => { const g = make(5, 'finish'), c = g.capital(me)!, at = disc(g.w.geo, c.c, 8).find((x) => !g.whyNotBuild(me, 'house', x))!; const b = g.build(me, 'house', at)!; const was = g.nations[me].res[ADMIN]; expect(use(g, me, 'finish', at)).toBe(''); expect(b.prog).toBe(1); expect(g.nations[me].res[ADMIN]).toBeLessThan(was); expect(use(g, me, 'finish', at)).toContain('Again'); });
  it('sends an expedition into the dark', () => { const g = make(5, 'explore'), far = g.capital(2)!.c; g.explored[me].fill(0); expect(use(g, me, 'explore', far)).toBe(''); expect(g.explored[me][far]).toBe(1); expect(g.pair(me, 2).met).toBe(true); });
  it('robs traders without a war', () => { const g = make(5, 'pirate'); meet(g, me, 1); meet(g, 1, 2); expect(whyNotPirate(g, me, 1)).toContain('no trade'); setTreaty(g, 1, 2, 'trade', true); const N = g.nations[1]; N.routes = [{ a: g.capital(1)!.id, b: g.capital(2)!.id, r: FOOD, p: FOOD, v: 3 }]; expect(pirates(g, me, 1)).toBe(true); expect(g.pair(me, 1).war).toBe(false); run(g, 110); expect(g.tributes.some((t) => t.pirate)).toBe(false); });
  it('moves squads between towns by train', () => { const g = make(6, 'trains'), c = g.capital(me)!; g.nations[me].lim = 6; g.refresh(g.nations[me]); const at = disc(g.w.geo, c.c, 24).filter((x) => g.w.land[x] === g.w.land[c.c] && dist(g.w.geo, x, c.c) > 11).find((x) => !g.whyNotCity(me, x, null, true)); expect(at).toBeDefined(); const y = g.foundCity(me, at!, false); g.blds.get(y.b)!.prog = 1; const u = g.spawn(me, 'inf', disc(g.w.geo, c.c, 3).find((x) => g.canStand(x))!); expect(use(g, me, 'trains', y.c, [u.id])).toBe(''); expect(dist(g.w.geo, u.c, y.c)).toBeLessThan(5); });
  it('buys a town only from a friend, and pays them', () => { const g = make(6, 'buy'), c = g.capital(1)!; meet(g, me, 1); g.explored[me].fill(1); g.nations[me].cityLimit = 5; const at = disc(g.w.geo, c.c, 30).filter((x) => dist(g.w.geo, x, c.c) > 11).find((x) => !g.whyNotCity(1, x, null, true))!; const y = g.foundCity(1, at, false); g.blds.get(y.b)!.prog = 1; g.op[1][me] = -20; expect(whyNotUse(g, me, 'buy', y.c)).toContain('like you'); g.op[1][me] = 30; const had = g.nations[1].res[FOOD], p = landPrice(g, me, y); expect(use(g, me, 'buy', y.c)).toBe(''); expect(y.n).toBe(me); expect(g.nations[1].res[FOOD]).toBeCloseTo(had + p[FOOD], 3); expect(whyNotUse(g, me, 'buy', c.c)).not.toBe(''); });
  it('calls up citizens, makes workers and drops marines', () => { const g = make(8, 'callup', 'print', 'orbit'), N = g.nations[me], c = g.capital(me)!; c.pop = 20; N.pop = 20; N.cap = 200; const k = g.byNation[me].length; expect(use(g, me, 'callup')).toBe(''); expect(c.pop).toBe(16); expect(g.byNation[me].length).toBe(k + 4); N.cap = 200; expect(use(g, me, 'print')).toBe(''); expect(c.pop).toBe(20); N.cap = 200; const e = foe(g), at = disc(g.w.geo, e.c, 7).find((x) => dist(g.w.geo, x, e.c) > 4 && !whyNotUse(g, me, 'orbit', x))!; expect(use(g, me, 'orbit', at)).toBe(''); expect(g.byNation[me].filter((u) => dist(g.w.geo, u.c, at) < 4).length).toBe(3); });
  it('heals from the air, turns an enemy squad and calls a storm', () => { const g = make(8, 'airlift', 'radio', 'storm'), e = foe(g), at = disc(g.w.geo, e.c, 9).find((x) => dist(g.w.geo, x, e.c) > 6 && g.canStand(x))!; for (const u of [...g.byNation[1]]) g.kill(u); const mine = g.spawn(me, 'inf', at); mine.hp = 5; expect(use(g, me, 'airlift', at)).toBe(''); expect(mine.hp).toBeGreaterThan(mine.mhp * 0.5); const a = g.spawn(1, 'inf', at), b = g.spawn(1, 'inf', at); a.hp *= 0.4; expect(use(g, me, 'radio', at)).toBe(''); expect(a.n).toBe(me); expect(b.n).toBe(1); expect(b.mor).toBeLessThan(60); g.kill(a); g.kill(mine); b.hp = b.mhp; expect(use(g, me, 'storm', at)).toBe(''); expect(fromSave(toSave(g)).storms).toHaveLength(1); run(g, 6); expect(b.hp).toBeLessThan(b.mhp); run(g, 40); expect(g.storms).toHaveLength(0); });
  it('ends a war with aid', () => { const g = make(7, 'aid'); foe(g); expect(aid(g, me, 1, () => { g.pair(me, 1).war = false; })).toBe(true); expect(g.pair(me, 1).war).toBe(false); expect(g.op[1][me]).toBeGreaterThan(20); });
});
describe('later turning points', () => {
  const at = (id: string, ans?: AnswerId) => { const d = TURNINGS.find((t) => t.id === id)!, g = make(d.age), N = g.nations[me]; meet(g, me, 1); g.op[1][me] = 20; N.turns.push({ id, at: g.t + 5 }); if (ans) expect(answerTurn(g, me, ans)).toBe(''); rich(g, me); run(g, 8); return g; };
  it('has one for every age, each with three answers', () => { for (let a = 1; a <= 8; a++) expect(TURNINGS.filter((t) => t.age === a).map((t) => t.answers.map((x) => x.id))).toEqual([['pay', 'fight', 'share']]); });
  it('the strike slows work unless somebody answers', () => { expect(workK(at('strike'), at('strike').nations[me])).toBe(0.5); for (const a of ['pay', 'fight', 'share'] as const) { const g = at('strike', a); expect(workK(g, g.nations[me])).toBeGreaterThan(0.8); } });
  it('the crash stops trade, and a saved neighbour becomes a partner', () => { const g = at('crash'); expect(tradeK(g, g.nations[me])).toBe(0); expect(g.nations[me].res[IRON]).toBeLessThan(80000); const h = at('crash', 'share'); expect(tradeK(h, h.nations[me])).toBe(0.5); expect(h.pair(me, 1).trade).toBe(true); });
  it('the new faith brings revolt, or costs thought', () => { const g = at('faith'); run(g, 45); expect(g.citiesOf(me).some((c) => c.unrest > 0)).toBe(true); const h = at('faith', 'fight'); expect(learnK(h, h.nations[me])).toBe(0.5); run(h, 45); expect(h.citiesOf(me).some((c) => c.unrest > 0)).toBe(false); });
  it('the machines attack, or settle down', () => { const g = at('machines'); expect(turnOf(g.nations[me])?.foes?.length).toBeGreaterThan(2); const h = at('machines', 'share'); expect(h.citiesOf(me).some((c) => c.free)).toBe(true); });
});
describe('future technologies change rules', () => {
  it('fusion ends the need for oil, thinking machines know the past', () => { const g = make(8), N = g.nations[me]; g.gainTech(N, IX.antigrav); expect(g.unitCost(me, 'cav')[OIL]).toBeGreaterThan(0); g.gainTech(N, IX.fusion); expect(g.unitCost(me, 'cav')[OIL]).toBe(0); g.gainTech(N, IX.minds); expect(TECHS.every((t, i) => t.age > 7 || N.techs[i])).toBe(true); });
  it('gene therapy brings some squads back', () => { const g = make(8); g.gainTech(g.nations[me], IX.genes); const c = g.capital(me)!.c; for (let i = 0; i < 40; i++) g.kill(g.spawn(me, 'inf', c)); expect(g.nations[me].back!.length).toBeGreaterThan(4); const k = g.byNation[me].length; run(g, 3); expect(g.byNation[me].length).toBeGreaterThan(k); });
});
it('keeps the studies few and their pictures right', () => { expect(PROJECTS.length).toBeLessThan(26); expect(new Set(PROJECTS.map((p) => p.art)).size).toBe(PROJECTS.length); expect(MASTERY.finish.age).toBe(5); });
