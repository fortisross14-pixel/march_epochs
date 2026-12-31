// Walls people draw: lines, gates, towers, closing the ring, and what happens when a piece goes.
import { describe, expect, it } from 'vitest';
import { BLD } from '../src/data/buildings';
import { declareWar, meet } from '../src/sim/diplomacy';
import { startLine, stopDig } from '../src/sim/field';
import { Game } from '../src/sim/game';
import { disc, dist } from '../src/sim/geo';
import { bestWall, dropWall, ground, levelAt, towerSpot, wallCells, wallLineCost, wallStep, wayOut, whyNotStep, whyNotTool } from '../src/sim/ramparts';
import { fromSave, toSave } from '../src/sim/save';
import type { City } from '../src/sim/types';
import { ringOf, shelter, wallGaps, wallsOf, whyNotWall } from '../src/sim/works';

const game = (seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map: 'pangaea' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.byNation[g.wild]]) if (!u.guard) g.kill(u); g.lairs = []; g.nations[0].res = Array(7).fill(9e5); return g; };
const run = (g: Game, sec: number, stop?: () => boolean) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); g.drain(); if (stop?.()) return i / 10; } return sec; };
const age = (g: Game, n: number, a: number) => { g.nations[n].age = a; g.nations[n].techs.fill(true); g.refresh(g.nations[n]); };
/** A hand-drawn ring, one gate in it. */
const ring = (g: Game, c: City) => { const R = ringOf(g, c.c).filter((x) => !whyNotStep(g, 0, 'w1', x)); const at = R.find((x) => !whyNotStep(g, 0, 'wgate', x))!; expect(typeof startLine(g, 0, 'wgate', [at])).toBe('object'); for (let i = 0; i < 4 && wallCells(g, 0, 'w1', R).length; i++) expect(typeof startLine(g, 0, 'w1', R)).toBe('object'); run(g, 400, () => !g.digs.length); return at; };

describe('drawn walls', () => {
  it('go up step by step, with people at work, and cost by the step', () => {
    const g = game(), c = g.capital(0)!, L = ringOf(g, c.c).filter((x) => !whyNotStep(g, 0, 'w1', x)).slice(0, 5), was = g.nations[0].res[1]; expect(L.length).toBe(5);
    const cost = wallLineCost(g, 0, 'w1', L), d = startLine(g, 0, 'w1', L); expect(typeof d).toBe('object'); if (typeof d === 'string') return; expect(was - g.nations[0].res[1]).toBe(cost[1]); expect(d.crew).toBeGreaterThan(0); run(g, 0.2); expect(wallsOf(g, c).length).toBe(0);
    const t = run(g, 90, () => wallsOf(g, c).length === 5); expect(t).toBeLessThan(60); expect(g.digs.length).toBe(0); for (const x of L) expect(g.canStand(x)).toBe(false); expect(c.wl).toBe(0);
  });
  it('protect the town once they close, and stop when a piece falls', () => {
    const g = game(), c = g.capital(0)!, gate = ring(g, c); expect(g.wall[gate]).toBe(2); expect([c.wl, c.own]).toEqual([1, true]); expect(wallGaps(g, c)).toEqual([]);
    const inn = disc(g.w.geo, c.c, 3).find((x) => g.canStand(x))!; expect(ground(g, c)!.in.has(inn)).toBe(true); expect(shelter(g, 0, inn)).toBe(1); expect(whyNotWall(g, c)).not.toBe('');
    const out = disc(g.w.geo, c.c, 9).find((x) => dist(g.w.geo, x, c.c) > 7 && g.canStand(x) && !g.w.rough[x] && g.w.land[x] === g.w.land[c.c])!; expect(g.pf.find('land0', out, inn, 1e9, 0).at(-1)).toBe(inn); expect(g.pf.find('land0', out, inn, 1e9, 1).at(-1)).not.toBe(inn);
    expect(dropWall(g, 0, gate)).toBe(true); expect(c.wl).toBe(0); expect(shelter(g, 0, inn)).toBe(0);
  });
  it('are replaced in place by better ones', () => {
    const g = game(), c = g.capital(0)!; ring(g, c); const n = wallsOf(g, c).length; expect(bestWall(g, 0)).toBe(1); expect(whyNotTool(g, 0, 'w2')).not.toBe(''); age(g, 0, 3); expect(bestWall(g, 0)).toBe(2);
    const W = wallsOf(g, c).map((b) => b.c); for (let i = 0; i < 4 && wallCells(g, 0, 'w2', W).length; i++) startLine(g, 0, 'w2', W); run(g, 500, () => !g.digs.length); expect(wallsOf(g, c).length).toBe(n); expect(wallsOf(g, c).every((b) => b.lv === 2)).toBe(true); expect(c.wl).toBe(2); expect(wallsOf(g, c).some((b) => b.type === 'gate')).toBe(true);
  });
  it('take a tower for less than a Watchtower, and it shoots', () => {
    const g = game(), c = g.capital(0)!; ring(g, c); age(g, 0, 2); const at = towerSpot(g, c); expect(at).toBeGreaterThanOrEqual(0); const sum = (b: number[]) => b.reduce((x, y) => x + y, 0); expect(sum(wallStep(g, 0, 'wtower', at))).toBeLessThan(sum(g.buildCost(0, 'tower')) * 0.6); expect(levelAt(g, 0, 'wtower', at)).toBe(1);
    expect(whyNotStep(g, 0, 'wtower', c.c)).not.toBe(''); startLine(g, 0, 'wtower', [at]); run(g, 90, () => !g.digs.length); const t = g.blds.get(g.bAt[at])!; expect(t.type).toBe('wtower'); expect(c.wl).toBe(1); expect(g.canStand(at)).toBe(false); expect(BLD.wtower.attack).toBeGreaterThan(0);
    meet(g, 0, 1); declareWar(g, 1, 0); g.cities.get(c.id)!; const foe = disc(g.w.geo, at, 3).find((x) => g.canStand(x) && dist(g.w.geo, x, c.c) > dist(g.w.geo, at, c.c) + 0.8)!, u = g.spawn(1, 'inf', foe); let shot = false; for (let i = 0; i < 80 && !shot; i++) { g.step(); for (const e of g.drain()) if (e.k === 'shot' && e.from === t.id) shot = true; } expect(shot).toBe(true); void u;
  });
  it('can be cancelled for the money back, and saved', () => {
    const g = game(), c = g.capital(0)!, L = ringOf(g, c.c).filter((x) => !whyNotStep(g, 0, 'w1', x)).slice(0, 6), was = g.nations[0].res[1], d = startLine(g, 0, 'w1', L); if (typeof d === 'string') throw new Error(d); stopDig(g, d); expect(g.nations[0].res[1]).toBeGreaterThan(was - 40); expect(g.digs.length).toBe(0);
    ring(g, c); startLine(g, 0, 'wtower', [towerSpot(g, c)]); run(g, 90, () => !g.digs.length); startLine(g, 0, 'wtower', [towerSpot(g, c)]); const h = fromSave(JSON.parse(JSON.stringify(toSave(g)))), k = h.capital(0)!; expect([k.wl, k.own]).toEqual([1, true]); expect(h.digs.length).toBe(1); expect(ground(h, k)).not.toBeNull(); expect(h.inside.get(k.id)!.size).toBeGreaterThan(10); const n = wallsOf(h, k).filter((b) => b.type === 'wtower').length; run(h, 90, () => !h.digs.length); expect(wallsOf(h, k).filter((b) => b.type === 'wtower').length).toBe(n + 1);
  });
  it('ask for a gate when nobody can get out', () => {
    const g = game(), c = g.capital(0)!, R = ringOf(g, c.c); expect(wayOut(g, c)).toBe(true); for (let i = 0; i < 4 && wallCells(g, 0, 'w1', R).length; i++) startLine(g, 0, 'w1', R); let told = false; for (let i = 0; i < 4000 && g.digs.length; i++) { g.step(); for (const e of g.drain()) if (e.k === 'nogate') told = true; }
    expect([c.wl, told, wayOut(g, c)]).toEqual([1, true, false]); const at = wallsOf(g, c).map((b) => b.c).find((x) => !whyNotStep(g, 0, 'wgate', x))!; startLine(g, 0, 'wgate', [at]); run(g, 60, () => !g.digs.length); expect(g.wall[at]).toBe(2); expect(wayOut(g, c)).toBe(true); expect(c.wl).toBe(1);
  });
  it('go with the city when it falls', () => { const g = game(), c = g.capital(0)!; ring(g, c); const n = wallsOf(g, c).length; g.capture(c, 1); expect(wallsOf(g, c).length).toBe(n); expect(wallsOf(g, c).every((b) => b.n === 1)).toBe(true); expect(c.wl).toBe(1); });
});
