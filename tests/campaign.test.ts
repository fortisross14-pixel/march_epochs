import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/data/campaign';
import { BLD } from '../src/data/buildings';
import { PROJ } from '../src/data/policy';
import { TECH_IX } from '../src/data/techs';
import { Game } from '../src/sim/game';
import { missionSettings } from '../src/sim/mission';
import { dist } from '../src/sim/geo';
import { fromSave as load, toSave as save } from '../src/sim/save';
import type { Atlas } from '../src/sim/atlas';

const all = CHAPTERS().flatMap((c) => c.chapters.map((ch) => ({ c, ch })));
describe('campaigns', () => {
  it('one for each age, six or seven chapters each, every id once', () => {
    expect(CHAPTERS().map((c) => c.age)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const c of CHAPTERS()) { expect(c.chapters.length).toBeGreaterThanOrEqual(6); expect(c.chapters.length).toBeLessThanOrEqual(7); }
    expect(new Set(all.map((x) => x.ch.id)).size).toBe(all.length);
  });
  it('goals name things that exist, and every goal can appear', () => {
    for (const { ch } of all) {
      const ids = new Set(ch.goals.map((g) => g.id)), places = new Set(Object.keys(ch.map.places)); expect(ids.size, ch.id).toBe(ch.goals.length);
      for (const g of ch.goals) {
        const at = `${ch.id}/${g.id}`; if (g.after) expect(ids.has(g.after), at).toBe(true);
        for (const p of [g.mark ?? [], 'at' in g && g.at ? g.at : []].flat()) expect(places.has(p as string), `${at} ${p}`).toBe(true);
        if (g.k === 'build') { expect(BLD[g.type], at).toBeTruthy(); expect(ch.ban?.includes(g.type) ?? false, at).toBe(false); expect(BLD[g.type].age, at).toBeLessThanOrEqual(ch.maxAge ?? 8); }
        if (g.k === 'study') expect(PROJ[g.what], at).toBeTruthy(); if (g.k === 'tech') for (const t of g.know) expect(TECH_IX[t], `${at} ${t}`).toBeDefined();
      }
      for (const w of ch.waves ?? []) { expect(places.has(w.from) && places.has(w.to), `${ch.id} wave`).toBe(true); for (const x of [w.after, w.until]) if (x) expect(ids.has(x), `${ch.id} ${x}`).toBe(true); }
      expect(ch.goals.some((g) => !g.bonus), ch.id).toBe(true); expect(ch.story.length, ch.id).toBeGreaterThan(1); expect(ch.end.length, ch.id).toBeGreaterThan(80);
    }
  });
  for (const c of CHAPTERS()) it(`${c.name}: every chapter opens, survives a quiet minute, and comes back from a save`, () => {
    for (const ch of c.chapters) {
      const g = new Game(missionSettings(ch.id, 'medium')).begin(), m = g.mission!, w = g.w as Atlas;
      for (const [name, x] of Object.entries(w.place)) expect(w.land[x] < 0, `${ch.id} ${name}`).toBe(name.startsWith('~'));
      const towns = [...g.cities.values()]; for (const a of towns) for (const b of towns) if (a !== b) expect(dist(w.geo, a.c, b.c), `${ch.id} ${a.name} ${b.name}`).toBeGreaterThan(6);
      for (let i = 0; i < 600; i++) { g.step(); for (const e of g.drain()) if (e.k === 'say' && e.who !== '!') expect(ch.cast[e.who], `${ch.id} ${e.who}`).toBeTruthy(); }
      expect(g.win, `${ch.id} is over within a minute`).toBeNull(); expect(m.goals.length, ch.id).toBeGreaterThan(0);
      const b = load(save(g)); const tidy = (x: unknown) => JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))); expect(tidy(b.mission!.s), ch.id).toEqual(tidy(m.s)); expect(b.mission!.goals.map((x) => b.mission!.progress(x)), ch.id).toEqual(m.goals.map((x) => m.progress(x)));
      for (let i = 0; i < 50; i++) b.step();
    }
  });
});
