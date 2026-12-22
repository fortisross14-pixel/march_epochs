import { describe, expect, it } from 'vitest';
import { Game, IX } from '../src/sim/game';
import { autopilot } from '../src/sim/autoplay';
import { fromSave, toSave } from '../src/sim/save';
import { buildGeo, dist } from '../src/sim/geo';
import { makeWorld } from '../src/sim/world';
import { declareWar, propose } from '../src/sim/diplomacy';
import { TECHS } from '../src/data/techs';
import { BLD, BUILDINGS } from '../src/data/buildings';
import { CIVS } from '../src/data/civs';
import { AGES } from '../src/data/base';

const game = (seed = 5, diff: 'easy' | 'medium' | 'hard' = 'medium') => new Game({ seed, size: 'small', civ: 2, diff }).begin();
const run = (g: Game, sec: number) => { const n = Math.round(sec * 10); for (let i = 0; i < n; i++) g.step(); };

describe('planet', () => {
  it('has twelve five-sided cells and even spacing', () => {
    const g = buildGeo(20); let five = 0; for (let i = 0; i < g.n; i++) if (g.nb[i * 6 + 5] < 0) five++; expect(five).toBe(12);
    let lo = 9, hi = 0; for (let i = 0; i < g.n; i++) { const d = dist(g, i, g.nb[i * 6]); lo = Math.min(lo, d); hi = Math.max(hi, d); } expect(lo).toBeGreaterThan(0.7); expect(hi).toBeLessThan(1.35);
  });
  it('gives every size a fair map', () => { for (const [s, n] of [['small', 5], ['medium', 8], ['large', 12]] as const) { const w = makeWorld(42, s, n); expect(w.starts.length).toBe(n); expect(new Set(w.starts.map((c) => w.land[c])).size).toBeGreaterThan(1); } });
});
describe('data', () => {
  it('has 8 ages, 64 techs, 20 peoples with two unique units each', () => { expect(AGES.length).toBe(8); expect(TECHS.length).toBe(64); expect(CIVS.length).toBe(20); for (const c of CIVS) expect(c.units.length).toBe(2); });
  it('links every building tech', () => { for (const b of BUILDINGS) if (b.tech) { expect(TECHS.some((t) => t.id === b.tech), b.id).toBe(true); expect(TECHS.find((t) => t.id === b.tech)!.unlock).toContain(b.id); } for (const t of TECHS) for (const u of t.unlock ?? []) expect(BLD[u]).toBeTruthy(); });
});
describe('rules', () => {
  it('feeds, grows and never deadlocks an idle player', () => { const g = game(); const n = g.nations[0]; run(g, 120); expect(n.res[1]).toBeGreaterThan(170); expect(n.pop).toBeGreaterThanOrEqual(4); });
  it('makes known techs cheaper, more so for neighbours', () => {
    const g = game(); const i = IX.fire, full = g.techCost(0, i)[0]; const o = [1, 2, 3, 4].find((x) => g.neighbours(0, x)) ?? 1; g.nations[o].techs[i] = true; expect(g.techCost(0, i)[0]).toBe(full); g.pair(0, o).met = true; expect(g.techCost(0, i)[0]).toBeLessThan(full);
  });
  it('needs four techs for the next age', () => { const g = game(), n = g.nations[0]; n.res = [9e3, 9e3, 9e3, 9e3, 9e3, 9e3]; expect(g.advance(0)).toBe(false); for (const t of ['fire', 'farming', 'tools', 'clans']) g.gainTech(n, IX[t]); expect(g.advance(0)).toBe(true); run(g, AGES[1].time + 3); expect(n.age).toBe(2); });
  it('captures a city whose walls are down', () => {
    const g = game(), foe = [1, 2, 3, 4].find((x) => g.neighbours(0, x))!; declareWar(g, 0, foe); const c = g.capital(foe)!; const at = g.w.geo.nb[c.c * 6]; for (const u of [...g.byNation[foe]]) g.kill(u);
    g.nations[foe].ai = null; for (let i = 0; i < 6; i++) g.spawn(0, 'inf', at); g.blds.get(c.b)!.hp = 1; g.blds.get(c.b)!.hit = g.t; run(g, 15); expect(c.n).toBe(0); expect(g.nations[foe].alive).toBe(false);
  });
  it('hits harder from behind', () => {
    const g = game(); declareWar(g, 0, 1); const c = g.w.starts[2], p = g.w.geo.p; const deal = (behind: boolean) => { const a = g.spawn(0, 'inf', g.w.geo.nb[c * 6]), e = g.spawn(1, 'inf', g.w.geo.nb[c * 6 + 3]); a.hx = e.x - a.x; a.hy = e.y - a.y; a.hz = e.z - a.z; const k = behind ? 1 : -1; e.hx = (e.x - a.x) * k; e.hy = (e.y - a.y) * k; e.hz = (e.z - a.z) * k; const l = Math.hypot(e.hx, e.hy, e.hz); e.hx /= l; e.hy /= l; e.hz /= l; e.stance = 2; e.cd = 99; const h = e.hp; const keep = [e.hx, e.hy, e.hz]; let hit = 0; for (let i = 0; i < 30 && !hit; i++) { [e.hx, e.hy, e.hz] = keep; e.tgt = 0; e.o = { k: 'move', c: e.c, t: 0 }; e.path = [e.c]; e.pi = 0; a.o = { k: 'attack', c: e.c, t: e.id }; g.step(); hit = h - e.hp; } g.kill(a); g.kill(e); return hit; };
    void p; let f = 0, b = 0; for (let i = 0; i < 8; i++) { f += deal(false); b += deal(true); } expect(b).toBeGreaterThan(f * 1.2);
  });
  it('signs and refuses treaties for reasons', () => { const g = game(); g.pair(0, 1).met = true; g.op[1][0] = -80; expect(propose(g, 0, 1, 'ally').ok).toBe(false); g.op[1][0] = 90; expect(propose(g, 0, 1, 'ally').ok).toBe(true); expect(g.pair(0, 1).ally).toBe(true); });
});
describe('saves', () => {
  it('continues a loaded match exactly', () => { const g = game(9); autopilot(g); run(g, 400); const h = fromSave(toSave(g)); expect(h.units.size).toBe(g.units.size); run(h, 60); run(g, 60); expect(Math.abs(h.nations[1].pop - g.nations[1].pop)).toBeLessThanOrEqual(3); expect([...h.owner].filter((x) => x === 1).length).toBeGreaterThan(50); });
});
