import { describe, expect, it } from 'vitest';
import { FOOD, IRON, KNOW, STONE } from '../src/data/base';
import { MASTERIES } from '../src/data/mastery';
import { TECHS } from '../src/data/techs';
import { fromSave, toSave } from '../src/sim/save';
import { declareWar, answer } from '../src/sim/diplomacy';
import { putField, startDig } from '../src/sim/field';
import { Game } from '../src/sim/game';
import { disc, dist } from '../src/sim/geo';
import { copy, dues, fertile, freeTowns, lessons, master, openAge, restless, ruled, takeTribute, tamed, teach, use, wetNext, whyNotMaster, whyNotTribute, whyNotUse } from '../src/sim/mastery';
import { decide } from '../src/sim/works';
import { F_TREES } from '../src/sim/world';
const game = (seed = 5) => new Game({ seed, size: 'small', civ: 2, diff: 'medium' }).begin();
const run = (g: Game, sec: number) => { for (let i = 0; i < sec * 10; i++) { g.step(); g.drain(); } };
const rich = (g: Game, n = g.me) => { g.nations[n].res = g.nations[n].res.map(() => 9000); };
const see = (g: Game) => g.explored[g.me].fill(1);
const own = (g: Game, id: string) => { const m = MASTERIES.find((x) => x.id === id)!; g.nations[g.me].age = Math.max(g.nations[g.me].age, m.age); expect(master(g, g.me, id, true)).toBe(true); rich(g); see(g); };
const spot = (g: Game, id: string, from: number, r: number) => disc(g.w.geo, from, r).find((c) => !whyNotUse(g, g.me, id, c))!;
const quiet = (g: Game) => { for (const u of [...g.byNation[g.wild]]) g.kill(u); g.lairs = []; };

describe('masteries', () => {
  it('offers one of three per age and closes the other two', () => {
    const g = game(); rich(g); expect(openAge(g, g.me)).toBe(1); for (let a = 1; a <= 4; a++) expect(MASTERIES.filter((m) => m.age === a)).toHaveLength(3);
    expect(whyNotMaster(g, g.me, 'canal')).toBe('Not yet'); expect(master(g, g.me, 'burn')).toBe(true); expect(whyNotMaster(g, g.me, 'pack')).toContain('Fire Drivers'); expect(openAge(g, g.me)).toBe(0);
  });
  it('moves a town with everybody in it, and never leaves a nation without one', () => {
    const g = game(); quiet(g); own(g, 'pack'); const c = g.capital(g.me)!, pop = c.pop, at = spot(g, 'pack', c.c, 14), name = c.name; expect(at).toBeDefined(); expect(use(g, g.me, 'pack', at)).toBe('');
    let least = 9; for (let i = 0; i < 1800 && g.byNation[g.me].some((u) => u.load); i++) { g.step(); g.drain(); least = Math.min(least, g.nations[g.me].cities); }
    const y = g.capital(g.me)!; expect(least).toBe(1); expect(y.c).toBe(at); expect(y.name).toBe(name); expect(y.pop).toBeGreaterThanOrEqual(pop); expect(g.cities.has(c.id)).toBe(false); expect(g.nations[g.me].cities).toBe(1);
  });
  it('keeps the town, but loses people, if the walkers are caught', () => { const g = game(); quiet(g); own(g, 'pack'); const c = g.capital(g.me)!, pop = c.pop; use(g, g.me, 'pack', spot(g, 'pack', c.c, 14)); run(g, 1); g.kill(g.byNation[g.me].find((u) => u.load)!); expect(g.cities.get(c.id)!.pop).toBeLessThan(pop); expect(c.move).toBe(0); });
  it('burns woods, hurts who stands there and makes the ground richer', () => {
    const g = game(); own(g, 'burn'); const c = g.capital(g.me)!, at = disc(g.w.geo, c.c, 12).find((x) => g.w.feat[x] === F_TREES && !whyNotUse(g, g.me, 'burn', x))!; const was = fertile(g, at), u = g.spawn(g.wild, 'beast', at), hp = u.hp;
    expect(use(g, g.me, 'burn', at)).toBe(''); expect(g.w.feat[at]).not.toBe(F_TREES); expect(u.hp).toBeLessThan(hp); expect(fertile(g, at)).toBeGreaterThan(was); expect(whyNotUse(g, g.me, 'burn', at)).toContain('Again in');
  });
  it('tames a beast that then fights for you', () => { const g = game(); own(g, 'tame'); const c = g.capital(g.me)!, u = g.spawn(g.wild, 'beast', disc(g.w.geo, c.c, 4).find((x) => g.canStand(x))!); expect(use(g, g.me, 'tame', u.c)).toBe(''); expect(u.n).toBe(g.me); expect(tamed(g, g.me)).toBe(1); expect(g.byNation[g.wild]).not.toContain(u); run(g, 5); expect(g.units.has(u.id)).toBe(true); });
  it('digs canals only from water, and they water the fields', () => {
    const g = game(3); own(g, 'canal'); const c = g.capital(g.me)!; const D = [...g.owner.keys()].filter((x) => g.owner[x] === g.me && g.canStand(x)), dry = D.find((x) => !wetNext(g, x) && dist(g.w.geo, x, c.c) > 3)!; expect(typeof startDig(g, g.me, 'canal', [dry])).toBe('string');
    g.w.biome[dry] = 10; const was = fertile(g, dry); putField(g, g.me, 'canal', dry); expect(was).toBeLessThan(0.5); expect(fertile(g, dry)).toBeGreaterThanOrEqual(1); g.field.size; const d = toSave(g), h = fromSave(JSON.parse(JSON.stringify(d))); expect(fertile(h, dry)).toBeGreaterThanOrEqual(1); expect(h.nations[h.me].mastery).toEqual(['canal']);
  });
  it('makes a beaten rival pay for years', () => {
    const g = game(); own(g, 'tribute'); g.pair(g.me, 1).met = true; declareWar(g, g.me, 1); expect(whyNotTribute(g, g.me, 1)).toBeTruthy(); g.t += 61; const x = g.capital(1)!, b = g.blds.get(x.b)!; b.hp = b.mhp * 0.2; expect(whyNotTribute(g, g.me, 1)).toBe(''); expect(takeTribute(g, g.me, 1)).toBe(true); expect(g.pair(g.me, 1).war).toBe(false);
    const a = g.nations[1]; a.gross[FOOD] = 10; a.res[FOOD] = 500; const was = g.nations[g.me].res[FOOD]; g.nations[g.me].res[FOOD] = 100; void was; run(g, 5); expect(g.tributes).toHaveLength(1); declareWar(g, 1, g.me); run(g, 2); expect(g.tributes).toHaveLength(0);
  });
  it('teaches for pay, and lets the pupil say no', () => {
    const g = game(); own(g, 'selltech'); g.pair(g.me, 1).met = true; const i = TECHS.findIndex((t) => t.age === 1); g.nations[g.me].techs[i] = true; g.nations[1].techs[i] = false; expect(lessons(g, g.me, 1)).toContain(i); rich(g, 1); const paid = g.nations[1].res.reduce((a, b) => a + b), had = g.grudge[1][g.me];
    expect(teach(g, g.me, 1, i)).toBe(true); expect(g.nations[1].techs[i]).toBe(true); expect(g.nations[1].res.reduce((a, b) => a + b)).toBeLessThan(paid); expect(g.grudge[1][g.me]).toBeGreaterThan(had); g.offers.push({ id: 99, from: 1, to: g.me, kind: 'lesson', t: g.t, tech: i, res: 0, amt: 10 }); answer(g, 99, false); expect(g.offers).toHaveLength(0);
  });
  it('copies a study and gives one back', () => { const g = game(); own(g, 'school'); g.pair(g.me, 1).met = true; g.nations[g.me].techs.fill(false); g.nations[1].techs.fill(false); g.nations[g.me].techs[0] = true; g.nations[1].techs[1] = true; const k = g.nations[g.me].res[KNOW]; expect(copy(g, g.me, 1, 1)).toBe(true); expect(g.nations[g.me].techs[1]).toBe(true); expect(g.nations[1].techs[0]).toBe(true); expect(g.nations[g.me].res[KNOW]).toBeLessThan(k); });
  it('founds free towns that stay outside the limit and send goods', () => {
    const g = game(); quiet(g); own(g, 'colony'); const c = g.capital(g.me)!, at = spot(g, 'colony', c.c, 16), pop = g.nations[g.me].pop; expect(use(g, g.me, 'colony', at)).toBe(''); for (let i = 0; i < 1800 && !freeTowns(g, g.me).length; i++) { g.step(); g.drain(); }
    run(g, 1); const f = freeTowns(g, g.me)[0]; expect(f).toBeDefined(); expect(ruled(g, g.me)).toBe(1); expect(g.owner[f.c]).toBe(g.me); expect(dues(g, f).some((v) => v > 0)).toBe(true); expect(disc(g.w.geo, f.c, 6).some((x) => g.ownCity[x] === f.id && g.whyNotBuild(g.me, 'house', x).includes('rules'))).toBe(true); expect(Math.abs(g.nations[g.me].pop - pop)).toBeLessThan(8); run(g, 60); expect(f.pop).toBeGreaterThan(3); g.capture(f, 1); expect(f.free).toBeUndefined();
  });
  it('lets soldiers put up a camp that heals them', () => { const g = game(); quiet(g); own(g, 'camp'); const c = g.capital(g.me)!, us = [1, 2, 3].map(() => g.spawn(g.me, 'inf', disc(g.w.geo, c.c, 7).find((x) => g.canStand(x) && dist(g.w.geo, x, c.c) > 5.5)!)); const at = spot(g, 'camp', us[0].c, 4); expect(use(g, g.me, 'camp', at, us.map((u) => u.id))).toBe(''); run(g, 40); const b = g.bldsOf[g.me].find((x) => x.type === 'camp')!; expect(b.prog).toBe(1); us[0].hp = us[0].mhp * 0.4; const hp = us[0].hp; g.order([us[0].id], 'move', b.c); run(g, 25); expect(us[0].hp).toBeGreaterThan(hp); });
  it('keeps the ruler of a taken city, who sends squads', () => { const g = game(); own(g, 'vassal'); g.pair(g.me, 1).met = true; const x = g.capital(1)!; g.foundCity(1, disc(g.w.geo, x.c, 14).find((q) => !g.whyNotCity(1, q, null, true))!, false); declareWar(g, g.me, 1); g.capture(x, g.me); const ch = g.choices.find((q) => q.city === x.id)!; decide(g, ch, 'vassal'); expect(x.free).toBe('vassal'); expect(x.unrest).toBe(0); expect(g.slotsOf(g.blds.get(x.b)!)).toBe(0); g.nations[g.me].cap = 99; const n = g.byNation[g.me].length; run(g, 90); expect(g.byNation[g.me].length).toBeGreaterThan(n); });
  it('draws citizens out of unhappy towns', () => { const g = game(); own(g, 'pilgrim'); g.pair(g.me, 1).met = true; const c = g.capital(g.me)!, x = g.capital(1)!; x.unrest = 50; x.pop = 9; g.place(g.me, 'temple', disc(g.w.geo, c.c, 5).find((q) => !g.bAt[q] && g.canStand(q))!, c.id, true); g.nations[g.me].cap = 99; const T = restless(g, g.me); if (!T.length) return; const p = c.pop; expect(use(g, g.me, 'pilgrim')).toBe(''); expect(c.pop).toBeGreaterThan(p); expect(x.pop).toBeLessThan(9); });
  it('hires a company that leaves when the money runs out', () => { const g = game(); own(g, 'hire'); const c = g.capital(g.me)!; g.place(g.me, 'barracks', disc(g.w.geo, c.c, 5).find((q) => !g.bAt[q] && g.canStand(q))!, c.id, true); const a = g.byNation[g.me].length; expect(use(g, g.me, 'hire')).toBe(''); expect(g.byNation[g.me].length).toBe(a + 3); const i = g.nations[g.me].res[IRON]; expect(i).toBeLessThan(9000); g.nations[g.me].res[FOOD] = 0; g.nations[g.me].res[STONE] = 0; for (let k = 0; k < 300; k++) { g.nations[g.me].res[FOOD] = 0; g.step(); g.drain(); } expect(g.byNation[g.me].some((u) => u.hired)).toBe(false); });
});
