import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { fromSave, toSave } from '../src/sim/save';
import { dist } from '../src/sim/geo';
import { MAPS, makeWorld, type MapId, type SizeId } from '../src/sim/world';
import { declareWar } from '../src/sim/diplomacy';
import { canHit, spotted } from '../src/sim/combat';
import { BLD, BUILDINGS } from '../src/data/buildings';
import { GOVS, PROJ, PROJECTS } from '../src/data/policy';
import { CIVS } from '../src/data/civs';
import { TECHS } from '../src/data/techs';
import { LINES, matchups, type Line } from '../src/data/units';

const game = (map: MapId = 'continents', seed = 5) => { const g = new Game({ seed, size: 'small', civ: 2, diff: 'medium', map }).begin(); for (const n of g.nations) n.ai = null; return g; };
const run = (g: Game, sec: number) => { for (let i = 0; i < Math.round(sec * 10); i++) { g.step(); g.drain(); } };
const rich = (g: Game, n = 0) => { g.nations[n].res = Array(7).fill(9e5); };
/** A finished building at the first legal-looking free cell near the capital. */
const put = (g: Game, n: number, type: string) => { const cap = g.capital(n)!; let best = -1, bd = 1e9; for (let c = 0; c < g.w.geo.n; c++) { const d = dist(g.w.geo, c, cap.c); if (d > 2.5 && d < bd && g.w.land[c] >= 0 && !g.bAt[c] && !g.blocked[c]) { bd = d; best = c; } } const b = g.place(n, type, best, cap.id, true); g.refresh(g.nations[n]); return b; };
const water = (g: Game, from: number) => { let best = -1, bd = 1e9; for (let c = 0; c < g.w.geo.n; c++) if (g.w.land[c] < 0) { const d = dist(g.w.geo, c, from); if (d < bd) { bd = d; best = c; } } return best; };

describe('maps', () => {
  const lands = (map: MapId, size: SizeId, n: number) => { const w = makeWorld(7, size, n, map); return { w, homes: new Set(w.starts.map((c) => w.land[c])).size }; };
  it('starts everyone on one land in Pangaea and splits them on continents', () => { expect(lands('pangaea', 'small', 5).homes).toBe(1); expect(lands('continents', 'small', 5).homes).toBe(2); expect(lands('continents', 'medium', 8).homes).toBe(3); expect(lands('continents', 'large', 12).homes).toBe(4); });
  it('builds every map type the same way twice', () => { for (const m of Object.keys(MAPS) as MapId[]) { const a = lands(m, 'small', 5).w, b = lands(m, 'small', 5).w; expect(a.starts.length, m).toBe(5); expect([...a.land], m).toEqual([...b.land]); } });
});
describe('settlements', () => {
  it('starts colonies small and keeps big buildings for big places', () => {
    const g = game(), cap = g.capital(0)!; expect(cap.lvl).toBe(2); g.nations[0].techs.fill(true); g.nations[0].age = 6; rich(g); g.refresh(g.nations[0]);
    const spots = [...Array(g.w.geo.n).keys()].filter((c) => g.ownCity[c] === cap.id && g.owner[c] === 0), why = (t: string) => new Set(spots.map((c) => g.whyNotBuild(0, t, c)));
    expect([...why('university')]).toContain(''); expect([...why('palace')]).not.toContain(''); expect([...why('lab')]).not.toContain(''); cap.lvl = 1; expect([...why('university')]).not.toContain(''); cap.lvl = 3; expect([...why('palace')]).toContain('');
  });
  it('grows a Town into a City for a price', () => { const g = game(), cap = g.capital(0)!; expect(g.whyNotLevel(cap)).not.toBe(''); cap.pop = 20; rich(g); expect(g.whyNotLevel(cap)).toContain('Town building'); put(g, 0, 'barracks'); put(g, 0, 'stable'); if (g.nations[0].age > 1) { put(g, 0, 'market'); put(g, 0, 'temple'); } rich(g); const was = g.nations[0].res[6]; expect(g.levelUp(cap)).toBe(true); expect(g.nations[0].res[6]).toBeLessThan(was); run(g, 90); expect(cap.lvl).toBe(3); });
  it('improves a workplace', () => { const g = game(); rich(g); g.nations[0].age = 3; const b = put(g, 0, 'lumber'), s = g.slotsOf(b); expect(g.upgrade(b)).toBe(true); run(g, 90); expect(b.lv).toBe(2); expect(g.slotsOf(b)).toBe(s + 1); });
});
describe('administration', () => {
  it('needs a Palace to change government, and governments differ', () => { const g = game(); rich(g); g.nations[0].age = 3; expect(g.setGov(0, 'monarchy')).toBe(false); put(g, 0, 'palace'); expect(g.setGov(0, 'monarchy')).toBe(true); expect(g.nations[0].gov).toBe('monarchy'); expect(g.setGov(0, 'republic')).toBe(false); expect(new Set(GOVS.map((x) => JSON.stringify(x.eff))).size).toBe(GOVS.length); });
  it('runs one decree at a time', () => { const g = game(); rich(g); put(g, 0, 'palace'); expect(g.decree(0, 'festival')).toBe(true); expect(g.decree(0, 'works')).toBe(false); run(g, 80); expect(g.nations[0].dec).toBe(''); });
  it('will not seat a council of strangers', () => { const g = game(); rich(g); put(g, 0, 'palace'); expect(g.whyNotCouncil(0)).toMatch(/not met/); for (const o of [1, 2, 3, 4]) g.pair(0, o).met = true; expect(g.whyNotCouncil(0)).toBe(''); g.council(0); expect(g.win).toBeNull(); run(g, 70); expect(g.win).toBeNull(); });
});
describe('studies', () => {
  it('opens submarines, atomic missiles and space from a laboratory', () => {
    const g = game(), n = g.nations[0]; n.age = 7; n.techs.fill(true); rich(g); const lab = put(g, 0, 'lab'), dock = put(g, 0, 'dock'); expect(g.train(dock, 'sub')).not.toBe(''); expect(g.whyNotProject(0, PROJ.bomb)).not.toBe('');
    expect(g.study(lab, 'subs')).toBe(true); expect(g.study(lab, 'rockets')).toBe(false); run(g, 200); expect(n.proj.subs).toBe(true); rich(g); expect(g.train(dock, 'sub')).toBe('');
  });
  it('points every study at a real building', () => { for (const p of PROJECTS) expect(BLD[p.at], p.id).toBeTruthy(); });
});
describe('forces', () => {
  it('gives every line a story: riders fear spears', () => { expect(matchups('inf').good).toContain('cav'); expect(matchups('cav').bad).toContain('inf'); for (const b of BUILDINGS) for (const l of b.trains ?? []) expect(LINES[l as Line], b.id).toBeTruthy(); });
  it('bases aircraft and brings them home', () => {
    const g = game(), n = g.nations[0]; n.age = 7; TECHS.forEach((_, i) => g.gainTech(n, i)); rich(g); const ab = put(g, 0, 'airbase'); expect(g.train(ab, 'fighter')).toBe(''); run(g, 90); const f = g.byNation[0].find((u) => u.line === 'fighter')!; expect(f).toBeTruthy(); expect(f.home).toBe(ab.id); expect(f.down).toBe(true);
    f.down = false; f.o = { k: 'move', c: g.w.geo.nb[ab.c * 6] } as never; run(g, 90); expect(f.down).toBe(true); expect(dist(g.w.geo, f.c, ab.c)).toBeLessThan(2);
  });
  it('hides submarines from those who are not near', () => { const g = game(); declareWar(g, 0, 1); const c = water(g, g.capital(1)!.c), s = g.spawn(0, 'sub', c); for (const u of [...g.byNation[1]]) g.kill(u); expect(spotted(g, s, 0)).toBe(true); expect(spotted(g, s, 1)).toBe(false); const foot = g.spawn(1, 'inf', g.capital(1)!.c); expect(canHit(foot, s)).toBe(false); });
  it('keeps guided missiles for wartime', () => { const g = game('pangaea'); g.nations[0].age = 7; const silo = put(g, 0, 'silo'), t = g.capital(1)!.c; silo.ms = 1; const w = g.missileAt(0, silo, t); expect(w).not.toBe(''); expect(silo.ms).toBe(1); });
});
describe('peoples', () => { it('gives each of the twenty its own building', () => { expect(new Set(CIVS.map((c) => c.ub.name)).size).toBe(20); for (const c of CIVS) { expect(BLD[c.ub.base], c.id).toBeTruthy(); expect(Object.keys(c.ub.eff).length, c.id).toBeGreaterThan(0); } }); });
describe('saves', () => {
  it('opens a match saved before the expansion and plays on', () => { const g = fromSave(readFileSync(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8')); expect([...g.units.values()].filter((u) => !u.guard).length).toBe(101); expect(g.hoards.length).toBe(12); expect(g.blds.size).toBe(276); run(g, 60); for (const n of g.nations) { expect(n.res.length).toBe(7); for (const r of n.res) expect(Number.isFinite(r)).toBe(true); } const h = fromSave(toSave(g)); expect(h.blds.size).toBe(g.blds.size); }, 30000);
});
