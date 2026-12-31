import { expect, it } from 'vitest';
import { Game } from '../src/sim/game';
import { missionSettings } from '../src/sim/mission';
import { makePeace } from '../src/sim/diplomacy';
import { dist } from '../src/sim/geo';
const play = (id: string) => new Game(missionSettings(id, 'medium')).begin();
it('the last town is kept for the place the story needs', () => {
  const g = play('stone-2'), n = g.nations[0], m = g.mission!; n.cityLimit = 2; const at = m.at('Fayum'), all = [...Array(g.w.geo.n).keys()], far = all.filter((c) => dist(g.w.geo, c, at) > 8), near = all.filter((c) => dist(g.w.geo, c, at) <= 6);
  expect(far.some((c) => !g.whyNotCity(0, c))).toBe(false); expect(far.some((c) => g.whyNotCity(0, c).startsWith('Keep your last town'))).toBe(true); expect(near.some((c) => !g.whyNotCity(0, c))).toBe(true); n.cityLimit = 4; expect(far.some((c) => !g.whyNotCity(0, c))).toBe(true);
});
it('an army you must beat cannot hide behind a peace treaty', () => {
  const g = play('norse-2'), m = g.mission!; m.s.done.camp = 1; m.s.done.york = 1; m.s.shown.stand = 1; m.march(2, { inf: 2 }, 'Winchester', 'Repton', 'alfred'); makePeace(g, 0, 2); expect(g.pair(0, 2).war).toBe(false); for (let i = 0; i < 30; i++) g.step(); expect(g.pair(0, 2).war).toBe(true);
  const h = play('norse-2'), k = h.mission!; k.s.done.camp = 1; k.s.done.york = 1; k.s.shown.stand = 1; for (const c of h.citiesOf(2)) h.capture(c, 0); expect(h.nations[2].alive).toBe(false); k.march(2, { inf: 2 }, 'Winchester', 'Repton', 'alfred'); expect(h.hostile(0, 2)).toBe(false); for (let i = 0; i < 30; i++) h.step(); expect(h.hostile(0, 2)).toBe(true);
});
it('soldiers sent home make room and are not counted as lost', () => {
  const g = play('stone-6'), n = g.nations[0], lost = n.stats.lost, u = g.byNation[0].filter((x) => x.line === 'inf'), army = n.army; expect(g.dismiss(u.map((x) => x.id))).toBe(u.length); g.step(); for (let i = 0; i < 12; i++) g.step(); expect(n.army).toBeLessThan(army); expect(n.stats.lost).toBe(lost); expect(g.units.has(u[0].id)).toBe(false);
});
