import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { disc, dist } from '../src/sim/geo';
import { declareWar, meet } from '../src/sim/diplomacy';
import { spotted } from '../src/sim/combat';
import { SPY_MAX, jobAt, loot, scorch, sniff, whyNotScorch, whyNotSpy } from '../src/sim/spies';
import { charge, jammed, shieldAt } from '../src/sim/future';
import { sacked } from '../src/sim/raid';
import { enter } from '../src/sim/hide';
import { fromSave, toSave } from '../src/sim/save';
import type { Line } from '../src/data/units';
import type { Unit } from '../src/sim/types';

const game = (age: number, war = true, seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.units.values()]) g.kill(u); g.lairs = []; for (const n of [0, 1]) { g.nations[n].age = age; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); g.nations[n].res = Array(7).fill(5000); } meet(g, 0, 1); if (war) declareWar(g, 0, 1); g.explored[0].fill(1); g.drain(); return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); if (stop?.()) return i / 10; } return sec; };
const put = (g: Game, n: number, line: Line, c: number, tier: number): Unit => { const u = g.spawn(n, line, c); u.tier = tier; u.uq = -1; g.stats(u); u.hp = u.mhp; return u; };
const raise = (g: Game, n: number, type: string, far = 0) => { const c = g.capital(n)!; c.lvl = 3; const at = disc(g.w.geo, c.c, 9).find((x) => dist(g.w.geo, x, c.c) > far && !g.whyNotBuild(n, type, x))!; g.build(n, type, at); const b = g.blds.get(g.bAt[at])!; b.prog = 1; b.hp = b.mhp; g.refresh(g.nations[n]); return b; };
const by = (g: Game, c: number, a: number, b: number) => disc(g.w.geo, c, b).filter((x) => g.canStand(x) && dist(g.w.geo, x, c) >= a);
const open = (g: Game) => { for (let c = 0; c < g.w.land.length; c++) if (g.owner[c] < 0 && disc(g.w.geo, c, 6).every((x) => g.canStand(x) && g.owner[x] < 0 && !g.w.rough[x])) return c; for (let c = 0; c < g.w.land.length; c++) if (g.owner[c] < 0 && disc(g.w.geo, c, 4).every((x) => g.canStand(x))) return c; return -1; };

describe('spies', () => {
  it('steal a technology in peace, unseen', () => {
    const g = game(5, false), b = raise(g, 1, 'library', 4); for (let i = 10; i < 16; i++) g.nations[0].techs[i] = false; const before = loot(g, 0, 1).length; expect(before).toBeGreaterThan(0); expect(jobAt(g, 0, b)).toBe('tech'); const u = put(g, 0, 'spy', by(g, b.c, 2, 4)[0], 5); u.xp = 3; g.rng.next = () => 0.5; g.order([u.id], 'spy', b.c, b.id); run(g, 25, () => loot(g, 0, 1).length < before); expect(loot(g, 0, 1).length).toBe(before - 1); expect(g.drain().some((e) => e.k === 'spy' && e.what === 'tech')).toBe(true); expect(u.ab).toBeGreaterThan(g.t); expect(g.pair(0, 1).war).toBe(false);
    expect(whyNotSpy(g, 1, b)).toMatch(/own/); g.pair(0, 1).ally = true; expect(whyNotSpy(g, 0, b)).toMatch(/allies/);
  });
  it('wreck a workplace, or are caught, and are only three', () => {
    const g = game(6), b = raise(g, 1, 'farm', 5); g.blds.get(g.capital(1)!.b)!.cd = 1e9; const u = put(g, 0, 'spy', by(g, b.c, 1.5, 3)[0], 6), dice = g.rng.next; g.rng.next = () => 0.95; g.order([u.id], 'spy', b.c, b.id); run(g, 25, () => sacked(g, b)); expect(sacked(g, b)).toBe(true); expect(g.blds.has(b.id)).toBe(true); g.rng.next = () => 0; u.ab = 0; g.order([u.id], 'spy', b.c, b.id); run(g, 25, () => !g.units.has(u.id)); expect(g.units.has(u.id)).toBe(false); g.rng.next = dice;
    for (let i = 0; i < SPY_MAX; i++) put(g, 0, 'spy', g.capital(0)!.c, 6); expect(g.trainable(0, 'spy')).toMatch(/trust/);
  });
  it('are hidden from soldiers, seen by other spies, and find guerrillas', () => {
    const g = game(6), h = raise(g, 0, 'house', 4), at = by(g, h.c, 2, 4), s = put(g, 0, 'spy', at[0], 6), e = put(g, 1, 'inf', at.find((x) => dist(g.w.geo, x, at[0]) > 2)!, 6); expect(spotted(g, s, 1)).toBe(false); put(g, 1, 'spy', e.c, 6); expect(spotted(g, s, 1)).toBe(true);
    const q = put(g, 1, 'guer', at[1], 6); enter(g, q, h); sniff(g, s); expect(h.sus).toBe(g.t);
  });
});
describe('scorched earth', () => {
  it('burns the workplaces and starves the invader, wagons or not', () => {
    const g = game(6), f = raise(g, 0, 'farm', 4), h = raise(g, 0, 'house', 4), c = g.capital(0)!; g.blds.get(c.b)!.cd = 1e9; expect(whyNotScorch(g, c)).toMatch(/close/); const spot = by(g, c.c, 5, 8).find((x) => g.owner[x] === 0)!, e = put(g, 1, 'inf', spot, 6); e.stance = 2; put(g, 1, 'supply', spot, 6); run(g, 10); const calm = e.hp / e.mhp; expect(scorch(g, c)).toBe(true); expect(g.blds.has(f.id)).toBe(false); expect(g.blds.has(h.id)).toBe(true); run(g, 20); expect(e.hp / e.mhp).toBeLessThan(calm - 0.03); expect(whyNotScorch(g, c)).toMatch(/Already/); expect(fromSave(JSON.parse(JSON.stringify(toSave(g)))).cities.get(c.id)!.ash).toBeCloseTo(c.ash);
  });
});
describe('drill', () => {
  const duel = (form: 0 | 3, a: Line, b: Line, ta: number, tb: number) => { const g = game(5), o = open(g), u = put(g, 0, a, o, ta), e = put(g, 1, b, by(g, o, 2.5, 4)[0], tb); u.form = form; u.mhp = u.hp = e.mhp = e.hp = 5e4; u.mor = e.mor = 100; let lossU = 0, lossE = 0; g.order([e.id], 'attack', u.c, u.id); for (let i = 0; i < 300; i++) { u.mor = e.mor = 100; g.step(); } lossU = 5e4 - u.hp; lossE = 5e4 - e.hp; return { lossU, lossE }; };
  it('a pike square ruins riders', () => { const a = duel(0, 'inf', 'cav', 5, 5), b = duel(3, 'inf', 'cav', 5, 5); expect(b.lossU).toBeLessThan(a.lossU * 0.65); expect(b.lossE).toBeGreaterThan(a.lossE); });
  it('a volley hits at least as hard over time', () => { const a = duel(0, 'ranged', 'inf', 5, 5), b = duel(3, 'ranged', 'inf', 5, 5); expect(b.lossE).toBeGreaterThan(a.lossE * 0.85); expect(b.lossE).toBeLessThan(a.lossE * 1.5); });
});
describe('the last age', () => {
  it('a shield soaks up shots until it is empty, hackers and drones get past it', () => {
    const g = game(8), s = raise(g, 1, 'shield', 5); g.blds.get(g.capital(1)!.b)!.cd = 1e9; expect(shieldAt(g, 1, s.c)?.id).toBe(s.id); const t = put(g, 1, 'inf', by(g, s.c, 0.8, 1.6)[0], 8); t.stance = 2; t.mhp = t.hp = 1e6; const gun = put(g, 0, 'siege', by(g, s.c, 5, 6.2)[0], 8); gun.mhp = gun.hp = 1e6; g.order([gun.id], 'attack', t.c, t.id); run(g, 12); expect(charge(s)).toBeLessThan(1); g.kill(gun); run(g, 50); expect(charge(s)).toBe(1);
    const h = put(g, 0, 'hack', by(g, s.c, 3.5, 5)[0], 8); h.mhp = h.hp = 1e6; g.order([h.id], 'attack', s.c, s.id); run(g, 15, () => jammed(g, s)); expect(jammed(g, s)).toBe(true); expect(shieldAt(g, 1, s.c)).toBe(null);
  });
  it('hackers freeze tanks', () => { const g = game(8), o = open(g), h = put(g, 0, 'hack', o, 8), e = put(g, 1, 'cav', by(g, o, 3, 4.5)[0], 8); h.mhp = h.hp = 1e6; run(g, 8, () => jammed(g, e)); expect(jammed(g, e)).toBe(true); });
  it('drones fly from an airbase and hunt', () => { const g = game(8), a = raise(g, 0, 'airbase', 4), e = put(g, 1, 'siege', by(g, a.c, 6, 11)[0], 8); const u = put(g, 0, 'drone', a.c, 8); u.home = a.id; u.down = true; u.fuel = 1; g.order([u.id], 'attack', e.c, e.id); run(g, 25, () => e.hp < e.mhp * 0.9 || !g.units.has(e.id)); expect(e.hp).toBeLessThan(e.mhp); });
});
