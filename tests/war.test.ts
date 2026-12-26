import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
import { dist, disc } from '../src/sim/geo';
import { declareWar, meet } from '../src/sim/diplomacy';
import { armyOf, craft, give, guards, heroUnit, hire, join, lead, takeBack, whyNotGive, whyNotHire } from '../src/sim/heroes';
import { decide, freeTo, linked, ringOf, roadOpen, startRoad, startWall, wallsOf, whyNotRoad, whyNotWall } from '../src/sim/works';
import { ARMY_MAX, ITEMS, TREASURES } from '../src/data/heroes';
import { damage } from '../src/sim/combat';
import type { City } from '../src/sim/types';
import type { Line } from '../src/data/units';

const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.byNation[g.wild]]) if (!u.guard) g.kill(u); g.lairs = []; return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); g.drain(); if (stop?.()) return i / 10; } return sec; };
const rich = (g: Game, n = 0) => { g.nations[n].res = Array(7).fill(9e5); };
const learn = (g: Game, n: number, age: number) => { g.nations[n].age = age; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); };
const walls = (g: Game, c: City, lvl = 1) => { rich(g, c.n); while (c.wl < lvl) { expect(whyNotWall(g, c)).toBe(''); expect(startWall(g, c)).toBe(true); run(g, 400, () => !c.job); } };
const outside = (g: Game, c: City, r = 7) => disc(g.w.geo, c.c, r + 2).filter((x) => dist(g.w.geo, x, c.c) > r && g.canStand(x) && !g.w.rough[x] && g.w.land[x] === g.w.land[c.c]);
const second = (g: Game, n = 0): City => { learn(g, n, 3); const cap = g.capital(n)!; g.nations[n].cityLimit = 5; for (let r = 10; r < 24; r++) for (const c of outside(g, cap, r)) if (!g.whyNotCity(n, c) && g.pf.find('land0', cap.c, c).length) { const y = g.foundCity(n, c, false), b = g.blds.get(y.b)!; b.prog = 1; b.hp = b.mhp; g.territory(); return y; } throw new Error('no room'); };

describe('walls', () => {
  it('close the ring, with gates for friends only', () => {
    const g = game(), c = g.capital(0)!; walls(g, c); expect(c.wl).toBe(1); const W = wallsOf(g, c), gates = W.filter((b) => b.type === 'gate'); expect(gates.length).toBeGreaterThan(1); expect(W.length).toBeGreaterThan(12);
    for (const x of ringOf(g, c.c)) expect(g.canStand(x) && g.owner[x] === 0, `gap at ${x}`).toBe(false);
    const inn = disc(g.w.geo, c.c, 3).find((x) => g.canStand(x))!, out = outside(g, c)[0]; expect(g.pf.find('land0', out, inn, 1e9, 0).at(-1)).toBe(inn); expect(g.pf.find('land0', out, inn, 1e9, 1).at(-1)).not.toBe(inn);
    meet(g, 0, 1); g.pair(0, 1).ally = true; expect(g.pf.find('land0', out, inn, 1e9, 1).at(-1)).toBe(inn); g.pair(0, 1).ally = false; declareWar(g, 1, 0); expect(g.pf.find('land0', out, inn, 1e9, 1).at(-1)).toBe(inn); expect(g.pf.find('land0', out, inn, 1e9, g.wild).at(-1)).not.toBe(inn);
  });
  it('stop swords for a long time and engines for a short one', () => {
    const time = (line: Line, k: number) => { const g = game(), c = g.capital(0)!; learn(g, 0, 3); learn(g, 1, 3); walls(g, c, 2); for (const u of [...g.byNation[0]]) g.kill(u); const b = g.blds.get(c.b)!; meet(g, 0, 1); declareWar(g, 1, 0); const at = outside(g, c, 6); g.nations[1].tiers[line] = 3; const us = Array.from({ length: k }, (_, i) => g.spawn(1, line, at[i])); g.order(us.map((u) => u.id), 'attack', c.c, c.b); return run(g, 300, () => { for (const u of us) u.hp = u.mhp; us.forEach((u) => (u.mor = 100)); b.hp = b.mhp; return c.gap > 0; }); };
    const swords = time('sword', 5), siege = time('siege', 3); expect(siege).toBeLessThan(60); expect(swords).toBeGreaterThan(siege * 1.8); expect(swords).toBeLessThan(300);
  });
  it('fall with the city and can be repaired', () => {
    const g = game(), c = g.capital(0)!; walls(g, c); const n = wallsOf(g, c).length; g.removeB(wallsOf(g, c)[3]); expect(c.gap).toBe(1); expect(startWall(g, c)).toBe(true); run(g, 200, () => !c.job); expect([c.gap, wallsOf(g, c).length, c.wl]).toEqual([0, n, 1]);
    g.capture(c, 1); expect(wallsOf(g, c).length).toBe(n); expect(wallsOf(g, c).every((b) => b.n === 1)).toBe(true);
  });
});
describe('roads', () => {
  it('join towns, speed up trade and break when an enemy walks on them', () => {
    const g = game(), cap = g.capital(0)!, y = second(g); rich(g); expect(whyNotRoad(g, cap)).toBe(''); expect(startRoad(g, cap)).toBe(true); run(g, 300, () => !cap.job); expect(linked(g, cap.id).has(y.id)).toBe(true); expect(whyNotRoad(g, cap)).toMatch(/connected/);
    const r = g.roads[0], mid = r.cells[Math.floor(r.cells.length / 2)]; meet(g, 0, 1); declareWar(g, 1, 0); g.owner[mid] = 0; const u = g.spawn(1, 'inf', mid); run(g, 2, () => !roadOpen(g, r)); expect(roadOpen(g, r)).toBe(false); g.kill(u); run(g, 45, () => roadOpen(g, r)); expect(roadOpen(g, r)).toBe(true);
  });
});
describe('commanders', () => {
  it('cost more administration each time and stop at three', () => {
    const g = game(); const cost: number[] = []; g.nations[0].res[6] = 1000; for (let i = 0; i < 3; i++) { const b = g.nations[0].res[6]; expect(hire(g, 0, ['siege', 'riders', 'shield'][i])).toBeTruthy(); cost.push(b - g.nations[0].res[6]); } expect(cost[0]).toBeLessThan(cost[1]); expect(cost[1]).toBeLessThan(cost[2]); expect(whyNotHire(g, 0)).toMatch(/Three/); expect(hire(g, 0, 'scout')).toBeNull(); expect(new Set(g.nations[0].heroes.map((h) => h.name)).size).toBe(3);
  });
  it('lead at most twelve squads that move with them', () => {
    const g = game(), c = g.capital(0)!; rich(g); const h = hire(g, 0, 'shield')!, hu = heroUnit(g, h)!, at = outside(g, c, 3), us = Array.from({ length: 15 }, (_, i) => g.spawn(0, i % 2 ? 'inf' : 'ranged', at[i])); expect(join(g, h, 0, us.map((u) => u.id))).toBe(ARMY_MAX); run(g, 1.2); expect(lead(g, us[0])).toBeTruthy(); expect(lead(g, us[14])).toBeNull();
    const to = outside(g, c, 8).at(-1)!; g.order([hu.id], 'move', to); expect(armyOf(g, 0, h.id).every((u) => u.o.k === 'move')).toBe(true); expect(us[14].o.k).toBe('idle');
  });
  it('learn from battle, and leave a shaken army behind when they fall', () => {
    const g = game(); rich(g); learn(g, 0, 3); const h = hire(g, 0, 'siege')!, hu = heroUnit(g, h)!, at = disc(g.w.geo, hu.c, 3).filter((x) => g.canStand(x)); const u = g.spawn(0, 'inf', at[1]); join(g, h, 0, [u.id]); meet(g, 0, 1); declareWar(g, 0, 1); run(g, 1.2); for (let i = 0; i < 8; i++) damage(g, g.spawn(1, 'inf', at[2 + i]), 9999, 0, u); expect(h.xp).toBeGreaterThan(40);
    g.nations[0].vault.push('t_aegis'); expect(give(g, 0, 't_aegis', { hero: h.id })).toBe(true); run(g, 1.1); const m = u.mor; g.kill(hu, 1); expect(u.mor).toBeLessThan(m - 20); expect(g.nations[1].vault).toContain('t_aegis'); expect(h.u).toBe(0); run(g, 130, () => h.u > 0); expect(heroUnit(g, h)).toBeTruthy();
  });
  it('carry objects made in buildings', () => {
    const g = game(), c = g.capital(0)!; rich(g); learn(g, 0, 4); const at = disc(g.w.geo, c.c, 6).find((x) => !g.whyNotBuild(0, 'barracks', x))!, b = g.place(0, 'barracks', at, c.id, true), h = hire(g, 0, 'archer')!; expect(craft(g, b, 'sword')).toBe(true); run(g, 40, () => g.nations[0].vault.length > 0); const s = h.s.atk ?? 0; expect(give(g, 0, 'sword', { hero: h.id })).toBe(true); expect(h.s.atk).toBeGreaterThan(s); expect(whyNotGive(g, 0, 'sword', { city: c.id })).not.toBe(''); expect(takeBack(g, 0, { hero: h.id }, 'sword')).toBe(true); expect(h.s.atk).toBe(s);
    for (const i of ITEMS) expect(!!i.at !== !!i.eff, i.id).toBe(true);
  });
});
describe('treasures', () => {
  it('hides twelve, some guarded, and hands them to whoever gets there', () => {
    const g = game(); expect(g.hoards.length).toBe(TREASURES.length); expect(new Set(g.hoards.map((h) => h.item)).size).toBe(12); expect(g.byNation[g.wild].filter((u) => u.guard).length).toBeGreaterThan(8);
    const H = g.hoards.find((h) => h.guard)!; const u = g.spawn(0, 'inf', H.c); u.stance = 2; for (const b of guards(g, H.c)) g.stop([b.id]); heroOff(g, u); expect(g.hoards).toContain(H); for (const b of guards(g, H.c)) g.kill(b); run(g, 1.2); expect(g.hoards).not.toContain(H); expect(g.nations[0].vault).toContain(H.item);
  });
  it('shows a treasure in a temple town and loses it with the town', () => {
    const g = game(), c = g.capital(0)!; learn(g, 0, 3); g.nations[0].vault.push('t_seed'); expect(whyNotGive(g, 0, 't_seed', { city: c.id })).toMatch(/temple/); const at = disc(g.w.geo, c.c, 6).find((x) => !g.whyNotBuild(0, 'temple', x))!; g.place(0, 'temple', at, c.id, true); const f = g.mod(0, 'rate_food'); expect(give(g, 0, 't_seed', { city: c.id })).toBe(true); expect(g.mod(0, 'rate_food')).toBeCloseTo(f + 0.14); second(g); g.capture(c, 1); expect(g.mod(1, 'rate_food')).toBeGreaterThan(0.1);
  });
});
const heroOff = (g: Game, u: { hp: number; mhp: number }) => { for (let i = 0; i < 12; i++) { u.hp = u.mhp; g.step(); } g.drain(); };
describe('after a victory', () => {
  const taken = () => { const g = game(), y = second(g, 1); meet(g, 0, 1); declareWar(g, 0, 1); g.capture(y, 0); return { g, y }; };
  it('asks the player: keep, loot or give back', () => {
    const a = taken(); expect(a.g.choices.length).toBe(1); decide(a.g, a.g.choices[0], 'keep'); expect([a.y.n, a.g.choices.length]).toEqual([0, 0]);
    const b = taken(), r = b.g.nations[0].res[0], p = b.y.pop; decide(b.g, b.g.choices[0], 'loot'); expect(b.g.nations[0].res[0]).toBeGreaterThan(r); expect(b.y.pop).toBeLessThanOrEqual(p); expect(b.y.unrest).toBeGreaterThan(100);
    const c = taken(); expect(freeTo(c.g, c.g.choices[0])).toBe(1); decide(c.g, c.g.choices[0], 'free'); expect(c.y.n).toBe(1); expect(c.g.pair(0, 1).war).toBe(false);
  });
});
describe('saving the new things', () => {
  it('keeps walls, roads, commanders and treasures', () => {
    const g = game(), cap = g.capital(0)!; second(g); walls(g, cap, 2); rich(g); startRoad(g, cap); run(g, 300, () => !cap.job); const h = hire(g, 0, 'healer')!; g.nations[0].vault.push('t_mask'); give(g, 0, 't_mask', { hero: h.id }); g.groups[1] = [h.u]; const k = fromSave(toSave(g)); expect([...k.wall]).toEqual([...g.wall]); expect([...k.road]).toEqual([...g.road]); expect(k.nations[0].heroes[0].items).toEqual(['t_mask']); expect(k.hoards.length).toBe(12); expect(k.groups[1]).toEqual([h.u]); expect(k.byNation[k.wild].filter((u) => u.guard).length).toBe(g.byNation[g.wild].filter((u) => u.guard).length); run(k, 5);
  });
});
