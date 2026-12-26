import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { disc, dist } from '../src/sim/geo';
import { declareWar, meet } from '../src/sim/diplomacy';
import { canHide, enter, hideout, lying } from '../src/sim/hide';
import { spotted } from '../src/sim/combat';
import { fromSave, toSave } from '../src/sim/save';
import { F_TREES } from '../src/sim/world';
import type { Line } from '../src/data/units';
import type { Unit } from '../src/sim/types';

const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.units.values()]) g.kill(u); g.lairs = []; for (const n of [0, 1]) { g.nations[n].age = 6; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); g.nations[n].res = Array(7).fill(9e5); } g.drain(); return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); g.drain(); if (stop?.()) return i / 10; } return sec; };
const put = (g: Game, n: number, line: Line, c: number): Unit => { const u = g.spawn(n, line, c); u.tier = 6; u.uq = -1; g.stats(u); u.hp = u.mhp; return u; };
const house = (g: Game, n: number) => { const c = g.capital(n)!, at = disc(g.w.geo, c.c, 7).find((x) => dist(g.w.geo, x, c.c) > 5 && !g.whyNotBuild(n, 'house', x))!; g.build(n, 'house', at); const b = g.blds.get(g.bAt[at])!; b.prog = 1; b.hp = b.mhp; return b; };
const beside = (g: Game, c: number, r = 1.3) => disc(g.w.geo, c, r).filter((x) => x !== c && g.canStand(x));

describe('guerrillas', () => {
  it('vanish into a building, strike from it, and are driven out only when it falls', () => {
    const g = game(), b = house(g, 0); meet(g, 0, 1); declareWar(g, 1, 0); const u = put(g, 0, 'guer', disc(g.w.geo, b.c, 3).filter((x) => g.canStand(x)).at(-1)!); g.order([u.id], 'hide', b.c, b.id); run(g, 20, () => u.in === b.id); expect(u.in).toBe(b.id);
    const f = put(g, 1, 'inf', disc(g.w.geo, b.c, 1.7).filter((x) => g.canStand(x)).at(-1)!); f.stance = 2; f.mhp = f.hp = 1e5; run(g, 12); expect(f.hp).toBeLessThan(f.mhp); expect(u.hp).toBe(u.mhp); expect(spotted(g, u, 1)).toBe(false); expect(b.sus).toBeGreaterThan(0);
    const h = fromSave(JSON.parse(JSON.stringify(toSave(g)))); expect(h.units.get(u.id)!.in).toBe(b.id); u.stance = 2; const was = u.loud; run(g, 8); expect(u.loud).toBe(was);
    g.demolish(b.id); run(g, 0.3); expect(u.in).toBe(0); expect(u.hp).toBeLessThan(u.mhp * 0.7); expect(spotted(g, u, 1)).toBe(true);
  });
  it('hide in a city taken from them, not in any other foreign one', () => {
    const g = game(), b = house(g, 0), c = g.capital(0)!, o = house(g, 1); meet(g, 0, 1); declareWar(g, 1, 0); g.capture(c, 1, true); const u = put(g, 0, 'guer', beside(g, b.c)[0]); expect(b.n).toBe(1); expect(canHide(g, 0, b)).toBe(''); expect(canHide(g, 0, o)).toMatch(/taken/); expect(hideout(g, u)?.city).toBe(c.id); enter(g, u, b); const v = put(g, 0, 'guer', beside(g, b.c)[0]); enter(g, v, b); expect(canHide(g, 0, b)).toMatch(/room/);
    run(g, 2); expect(u.in).toBe(b.id); g.pair(0, 1).war = false; run(g, 0.5); expect(u.in).toBe(0);
  });
  it('lose in the open', () => {
    const g = game(); meet(g, 0, 1); declareWar(g, 1, 0); const c = g.capital(0)!.c, at = disc(g.w.geo, c, 20).filter((x) => dist(g.w.geo, x, c) > 15 && g.canStand(x) && !g.w.feat[x])[0], a = put(g, 0, 'guer', at), b = put(g, 1, 'inf', beside(g, at)[0]); run(g, 60, () => !g.units.has(a.id) || !g.units.has(b.id) || a.rout > 0 || b.rout > 0); expect(b.hp / b.mhp).toBeGreaterThan(g.units.has(a.id) ? a.hp / a.mhp : 0);
  });
});
describe('ambush', () => {
  it('troops standing still in the woods are unseen until someone comes close, and strike hard', () => {
    const g = game(); meet(g, 0, 1); declareWar(g, 1, 0); let at = -1; for (let c = 0; c < g.w.land.length && at < 0; c++) if (g.w.feat[c] === F_TREES && g.canStand(c) && Math.min(...[...g.cities.values()].map((y) => dist(g.w.geo, y.c, c))) > 9 && disc(g.w.geo, c, 5).filter((x) => g.canStand(x)).length > 50) at = c; expect(at).toBeGreaterThan(0);
    const u = put(g, 0, 'sword', at); run(g, 7); expect(lying(u)).toBe(true); const far = disc(g.w.geo, at, 4.6).filter((x) => g.canStand(x)).at(-1)!, e = put(g, 1, 'ranged', far); e.stance = 2; run(g, 3); expect(spotted(g, u, 1)).toBe(false); expect(u.tgt).toBe(0);
    let hit = false; e.stance = 0; g.order([e.id], 'move', at); for (let i = 0; i < 200 && !hit; i++) { g.step(); hit = g.drain().some((x) => x.k === 'ambush'); } expect(hit).toBe(true); run(g, 0.5); expect(spotted(g, u, 1)).toBe(true);
  });
});
