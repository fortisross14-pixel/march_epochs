import { expect, it } from 'vitest';
import { Game, IX } from '../src/sim/game';
import { libraries, scholars, studyTime } from '../src/sim/schools';
import { fromSave, toSave } from '../src/sim/save';
import { findSpot } from '../src/sim/ai';
import { BLD } from '../src/data/buildings';
import { TECHS, techsFor } from '../src/data/techs';
const start = () => { const g = new Game({ seed: 5, size: 'small', civ: 2, diff: 'medium' }).begin(), n = g.nations[0]; n.res = n.res.map(() => 9000); const c = g.capital(0)!; c.lvl = 3; c.pop = 20; return { g, n, c }; };
const put = (g: Game, t: string) => { const c = g.capital(0)!, at = findSpot(g, 0, t, c); expect(at, t).toBeGreaterThanOrEqual(0); return g.place(0, t, at, c.id, true, true); };
it('the first technology takes minutes, and then arrives by itself', () => {
  const { g, n } = start(); expect(studyTime(g, 0, IX.fire)).toBeGreaterThan(120); expect(g.research(0, IX.fire)).toBe(true); let t = 0; for (; t < 2400 && !n.techs[IX.fire]; t++) g.step(); expect(t / 10).toBeGreaterThan(110); expect(n.techs[IX.fire]).toBe(true); expect(g.ev.some((e) => e.k === 'tech' && e.n === 0)).toBe(true);
});
it('scholars make research faster', () => {
  const { g, n } = start(); n.age = 2; n.techs[IX.writing] = true; g.refresh(n); const slow = studyTime(g, 0, IX.wheel), u = put(g, 'university'); n.auto = false; g.assign(n); for (let i = 0; i < 5; i++) expect(g.setWork(u, 1)).toBe(''); expect(scholars(g, 0)).toBe(5); expect(studyTime(g, 0, IX.wheel)).toBeLessThan(slow * 0.93);
});
it('a Library helps the Universities of its own city and no other, twice as much once books are printed', () => {
  const { g, n, c } = start(); n.age = 5; n.techs[IX.writing] = n.techs[IX.philosophy] = true; const u = put(g, 'university'); n.auto = false; g.refresh(n); g.assign(n); for (let i = 0; i < 5; i++) g.setWork(u, 1); g.income(n, 0); const bare = n.gross[3]; expect(bare).toBeGreaterThan(0);
  const b = put(g, 'library'); expect(g.slotsOf(b)).toBe(0); g.income(n, 0); expect(n.gross[3] / bare).toBeCloseTo(1.5, 2); n.techs[IX.printing] = true; g.income(n, 0); expect(n.gross[3] / bare).toBeCloseTo(2, 2);
  u.city = 999; g.income(n, 0); expect(n.gross[3]).toBeCloseTo(bare, 2); expect([...libraries(g, 0).keys()]).toEqual([c.id]);
});
it('no age asks for knowledge nobody could have gathered', () => {
  for (const t of TECHS) if (t.age < 3) expect(t.cost[3], t.id).toBe(0); expect(BLD.university.tech).toBe('writing'); expect(BLD.university.cost[3]).toBe(0); expect(techsFor(1)).toBe(3); expect(techsFor(4)).toBe(4);
  const { g, n } = start(); n.age = 2; n.res[3] = 0; for (const k of ['wheel', 'bronze', 'calendar']) n.techs[IX[k]] = true; expect(g.whyNotAge(0)).toContain('Learn Writing');
});
it('turns the working Libraries of an older match into Universities', () => {
  const { g, n } = start(); n.age = 3; const a = put(g, 'university'), b = put(g, 'university'), u = put(g, 'university'); a.type = b.type = 'library'; const d = JSON.parse(toSave(g)); delete d.sc; for (const x of d.b) if (x.type === 'library') x.workers = 3; const h = fromSave(JSON.stringify(d)), of = (id: number) => h.blds.get(id)!.type; expect([of(a.id), of(b.id)].sort()).toEqual(['library', 'university']); expect(of(u.id)).toBe('university'); for (let i = 0; i < 30; i++) h.step();
  expect(fromSave(toSave(g)).blds.get(a.id)!.type).toBe('library');
});
