import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
import { disc, dist } from '../src/sim/geo';
import { declareWar, meet } from '../src/sim/diplomacy';
import { arc, digCells, dugIn, putField, startDig, whyNotField } from '../src/sim/field';
import { aiInit } from '../src/sim/ai';
import type { Line } from '../src/data/units';
import type { Unit } from '../src/sim/types';

export const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.units.values()]) g.kill(u); g.lairs = []; g.drain(); return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); g.drain(); if (stop?.()) return i / 10; } return sec; };
const learn = (g: Game, n: number, age: number) => { g.nations[n].age = age; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); g.nations[n].res = Array(7).fill(9e5); };
const war = (g: Game) => { meet(g, 0, 1); declareWar(g, 1, 0); g.drain(); };
/** A bare field far from every town, and the cells around it. */
const plain = (g: Game, r = 5) => { let at = -1, bv = -1; for (let c = 0; c < g.w.land.length; c += 3) { if (!g.canStand(c)) continue; const D = disc(g.w.geo, c, r); if (Math.min(...[...g.cities.values()].map((y) => dist(g.w.geo, y.c, c))) < 12) continue; const k = D.filter((x) => g.canStand(x) && !g.w.rough[x] && !g.w.feat[x]).length / D.length; if (k > bv) { bv = k; at = c; } } return at; };
const put = (g: Game, n: number, line: Line, tier: number, c: number): Unit => { const u = g.spawn(n, line, c); u.tier = tier; u.uq = -1; g.stats(u); u.hp = u.mhp; return u; };

describe('field works', () => {
  it('are dug by free citizens, one step after another', () => {
    const g = game(), c = g.capital(0)!; learn(g, 0, 6); const line = digCells(g, 0, 'trench', arc(g, c, g.capital(1)!.c, 6)); expect(line.length).toBeGreaterThan(4); const wood = g.nations[0].res[1], d = startDig(g, 0, 'trench', line); expect(typeof d).toBe('object'); expect(g.nations[0].res[1]).toBeLessThan(wood);
    run(g, 6); const part = g.field.size; expect(part).toBeGreaterThan(0); expect(part).toBeLessThan(line.length); run(g, 200, () => !g.digs.length); expect(g.field.size).toBe(line.length);
    expect(whyNotField(g, 0, 'trap', arc(g, c, g.capital(1)!.c, 8)[0])).toMatch(/Modern/); const far = plain(g); expect(whyNotField(g, 0, 'trench', far)).toMatch(/Engineers/); put(g, 0, 'eng', 6, far); expect(whyNotField(g, 0, 'trench', disc(g.w.geo, far, 1.2)[1])).toBe('');
    startDig(g, 0, 'trench', [disc(g.w.geo, far, 1.2)[1]]); run(g, 60, () => !g.digs.length); expect(g.field.size).toBe(line.length + 1);
  });
  it('trenches protect from guns, much less from artillery', () => {
    const left = (line: Line, dug: boolean) => { const g = game(); learn(g, 0, 6); learn(g, 1, 6); war(g); const at = plain(g); if (dug) putField(g, 0, 'trench', at); const u = put(g, 0, 'inf', 6, at); u.stance = 2; const far = disc(g.w.geo, at, 2.4).filter((x) => dist(g.w.geo, x, at) > 1.9 && g.canStand(x)); const foes = [0, 1, 2].map((i) => put(g, 1, line, 6, far[i * 2])); for (const f of foes) { f.stance = 2; f.hp = f.mhp = 1e6; } u.mhp = u.hp = 5000; run(g, 14); return 1 - u.hp / u.mhp; };
    const g0 = left('ranged', false), g1 = left('ranged', true), s0 = left('siege', false), s1 = left('siege', true); expect(g0).toBeGreaterThan(0); expect(g1 / g0).toBeLessThan(0.5); expect(s1 / s0).toBeGreaterThan(0.6);
  });
  it('wire slows people, tank traps stop vehicles only, and both leave friends alone', () => {
    const cross = (line: Line, tier: number, kind: 'wire' | 'trap' | null, n = 1) => { const g = game(); learn(g, 0, 7); learn(g, 1, 7); war(g); const at = plain(g, 6), D = disc(g.w.geo, at, 3.4); if (kind) for (const c of D) if (dist(g.w.geo, c, at) > 1.6 && dist(g.w.geo, c, at) < 2.7 && g.canStand(c)) putField(g, 0, kind, c); const u = put(g, n, line, tier, at), to = disc(g.w.geo, at, 6).filter((x) => dist(g.w.geo, x, at) > 5 && g.canStand(x))[0]; g.order([u.id], 'move', to); return run(g, 90, () => dist(g.w.geo, u.c, at) > 3.6); };
    expect(cross('inf', 7, 'wire')).toBeGreaterThan(cross('inf', 7, null) * 1.4); expect(cross('inf', 7, 'wire', 0)).toBeLessThan(cross('inf', 7, null) * 1.15); expect(cross('cav', 7, 'trap')).toBeGreaterThan(cross('cav', 7, null) * 2); expect(cross('cav', 7, 'trap')).toBeLessThan(90); expect(cross('inf', 7, 'trap')).toBeLessThan(cross('inf', 7, null) * 1.5); expect(cross('cav', 7, 'trap', 0)).toBeLessThan(cross('cav', 7, null) * 1.15);
  });
  it('mines go off once; engineers see and lift them', () => {
    const g = game(); learn(g, 0, 7); learn(g, 1, 7); war(g); const at = plain(g), near = disc(g.w.geo, at, 1.3).filter((x) => x !== at && g.canStand(x)); putField(g, 0, 'mine', near[0]); const own = put(g, 0, 'inf', 7, near[0]); run(g, 2); expect(g.field.size).toBe(1); g.kill(own); const u = put(g, 1, 'cav', 7, near[0]); run(g, 0.3); expect(g.field.size).toBe(0); expect(u.hp).toBeLessThan(u.mhp * 0.85); g.kill(u);
    putField(g, 0, 'mine', near[1]); const e = put(g, 1, 'eng', 7, at); run(g, 15, () => !g.field.size); expect(g.field.size).toBe(0); expect(e.hp).toBe(e.mhp);
  });
  it('a bunker covers the soldiers beside it', () => {
    const g = game(), c = g.capital(0)!; learn(g, 0, 7); const at = disc(g.w.geo, c.c, 7).find((x) => dist(g.w.geo, x, c.c) > 4.5 && !g.whyNotBuild(0, 'bunker', x))!; expect(g.build(0, 'bunker', at)).toBeTruthy(); const b = g.blds.get(g.bAt[at])!; b.prog = 1; b.hp = b.mhp; const by = disc(g.w.geo, at, 1.3).find((x) => x !== at && g.canStand(x))!; expect(dugIn(g, put(g, 0, 'ranged', 7, by))).toBe(2); expect(dugIn(g, put(g, 1, 'ranged', 7, by))).toBe(0);
  });
  it('are saved, handed over with the city, and used by rivals', () => {
    const g = game(), c = g.capital(0)!; learn(g, 0, 7); learn(g, 1, 7); const A = arc(g, c, g.capital(1)!.c, 6), t = A.find((x) => !whyNotField(g, 0, 'trench', x))!; putField(g, 0, 'trench', t); const m = A.filter((x) => !whyNotField(g, 0, 'mine', x))[0]; putField(g, 0, 'mine', m); startDig(g, 0, 'wire', A); const h = fromSave(JSON.parse(JSON.stringify(toSave(g)))); expect(h.field.get(t)?.k).toBe('trench'); expect(h.fk[t]).toBe(1); expect(h.digs.length).toBe(1);
    war(g); g.capture(c, 1); expect(g.field.get(t)?.n).toBe(1); expect(g.field.has(m)).toBe(false); expect(g.digs.length).toBe(0);
    const k = game(11); learn(k, 1, 7); learn(k, 0, 7); war(k); aiInit(k, k.nations[1]); run(k, 150, () => [...k.field.values()].filter((f) => f.n === 1).length > 5); expect([...k.field.values()].filter((f) => f.n === 1).length).toBeGreaterThan(3);
  });
});
