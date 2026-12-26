import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { disc, dist } from '../src/sim/geo';
import { declareWar, meet } from '../src/sim/diplomacy';
import { blockades, jump, sacked, whyNotJump } from '../src/sim/raid';
import { fromSave, toSave } from '../src/sim/save';
import { FOOD } from '../src/data/base';
import type { Line } from '../src/data/units';
import type { Unit } from '../src/sim/types';

const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.units.values()]) g.kill(u); g.lairs = []; for (const n of [0, 1]) { g.nations[n].age = 7; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); g.nations[n].res = Array(7).fill(5000); g.nations[n].auto = true; } meet(g, 0, 1); declareWar(g, 0, 1); g.drain(); return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); if (stop?.()) return i / 10; } return sec; };
const put = (g: Game, n: number, line: Line, c: number, tier = 7): Unit => { const u = g.spawn(n, line, c); u.tier = tier; u.uq = -1; g.stats(u); u.hp = u.mhp; return u; };
const raise = (g: Game, n: number, type: string, far = 0) => { const c = g.capital(n)!, at = disc(g.w.geo, c.c, 9).find((x) => dist(g.w.geo, x, c.c) > far && !g.whyNotBuild(n, type, x)); if (at === undefined) return null; g.build(n, type, at); const b = g.blds.get(g.bAt[at])!; b.prog = 1; b.hp = b.mhp; g.refresh(g.nations[n]); g.assign(g.nations[n]); return b; };

describe('raids', () => {
  it('light riders carry goods off, the place lies idle, and it still stands', () => {
    const g = game(), b = raise(g, 1, 'farm', 5)!; g.blds.get(g.capital(1)!.b)!.cd = 1e9; const u = put(g, 0, 'light', disc(g.w.geo, b.c, 2).filter((x) => g.canStand(x) && x !== b.c)[0], 6); u.mhp = u.hp = 1e6; g.nations[1].res[FOOD] = 5000; const mine = g.nations[0].res[FOOD];
    g.order([u.id], 'attack', b.c, b.id); run(g, 40, () => sacked(g, b)); expect(sacked(g, b)).toBe(true); expect(g.blds.has(b.id)).toBe(true); expect(b.hp).toBeGreaterThan(b.mhp * 0.3); expect(g.nations[0].res[FOOD]).toBeGreaterThan(mine + 30); const e = g.drain().find((x) => x.k === 'raid'); expect(e).toMatchObject({ n: 0, from: 1, type: 'farm' });
    run(g, 1); expect(u.o.t).not.toBe(b.id); const n = g.nations[1]; for (const x of g.bldsOf[1]) if (x !== b) x.workers = 0; b.workers = 3; g.income(n, 0); const idle = n.gross[FOOD]; b.idle = 0; b.hit = -99; g.income(n, 0); expect(n.gross[FOOD]).toBeGreaterThan(idle + 1);
  });
});
describe('naval blockade', () => {
  it('closes the harbour while the attacker is stronger, and opens it again', () => {
    let g = game(), b = null as ReturnType<typeof raise>; for (let s = 1; s < 40 && !b; s++) { g = game(s); b = raise(g, 1, 'dock'); } expect(b).toBeTruthy(); const c = g.cities.get(b!.city)!, sea = disc(g.w.geo, b!.c, 4).filter((x) => g.w.land[x] < 0); expect(sea.length).toBeGreaterThan(1);
    const s1 = put(g, 0, 'capital', sea[0]); blockades(g); expect(c.blk).toBe(1); expect(g.drain().some((x) => x.k === 'blockade' && x.on)).toBe(true); const n = g.nations[1]; for (const x of g.bldsOf[1]) x.workers = 0; b!.workers = 4; g.income(n, 0); const shut = n.gross[FOOD]; const h = fromSave(JSON.parse(JSON.stringify(toSave(g)))); expect(h.cities.get(c.id)!.blk).toBe(1);
    const d = [put(g, 1, 'capital', sea[1]), put(g, 1, 'capital', sea[1])]; blockades(g); expect(c.blk).toBe(0); g.income(n, 0); expect(n.gross[FOOD]).toBeGreaterThan(shut + 1); for (const u of d) g.kill(u); blockades(g); expect(c.blk).toBe(1); g.kill(s1); blockades(g); expect(c.blk).toBe(0);
  });
});
describe('paratroopers', () => {
  it('fly from an airbase, drop behind the lines and can be shot down on the way', () => {
    const g = game(), a = raise(g, 0, 'airbase')!, at = disc(g.w.geo, a.c, 3).filter((x) => g.canStand(x))[1], u = put(g, 0, 'para', at), far = disc(g.w.geo, a.c, 18).filter((x) => g.canStand(x) && g.owner[x] < 0 && dist(g.w.geo, x, a.c) > 14)[0]; expect(far).toBeDefined();
    expect(whyNotJump(g, u, far)).toMatch(/seen/); g.explored[0].fill(1); expect(jump(g, [u], far)).toBe(''); expect(u.sky).toBe(1); g.order([u.id], 'move', a.c); expect(u.o.k).toBe('jump'); const s = run(g, 25, () => !u.sky); expect(s).toBeLessThan(12); expect(dist(g.w.geo, u.c, far)).toBeLessThan(2); expect(jump(g, [u], far)).toMatch(/airbase/);
    const v = put(g, 0, 'para', at); jump(g, [v], far); const f = put(g, 1, 'fighter', far); f.down = false; f.fuel = 1; g.step(); expect(v.sky).toBe(1); v.hp = 1; let shot = false; const b1 = raise(g, 1, 'airbase'); if (b1) { f.home = b1.id; } for (const n of [1]) for (const x of disc(g.w.geo, v.c, 1)) { const r = put(g, n, 'ranged', g.canStand(x) ? x : at); r.stance = 0; } run(g, 6, () => (shot = !g.units.has(v.id))); expect(shot).toBe(true);
  });
});
