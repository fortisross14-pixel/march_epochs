// What an Heirloom, or a Mastery brought from another planet, changes at the start of a match.
import { WOOD } from '../data/base';
import { SPECS } from '../data/heroes';
import { TECHS } from '../data/techs';
import { meet, setTreaty } from './diplomacy';
import { disc, dist } from './geo';
import { enlist } from './heroes';
import type { Game } from './game';
export function inherit(g: Game) {
  const n = g.me, N = g.nations[n], c = g.capital(n); if (!c) return; if (g.s.carry && !N.mastery.includes(g.s.carry)) N.mastery.push(g.s.carry);
  const near = Array.from({ length: g.count }, (_, o) => o).filter((o) => o !== n && g.capital(o)).sort((a, b) => dist(g.w.geo, g.capital(a)!.c, c.c) - dist(g.w.geo, g.capital(b)!.c, c.c)), o = near.find((x) => g.w.land[g.capital(x)!.c] === g.w.land[c.c]) ?? near[0];
  switch (g.s.heirloom) {
    case 'ember': for (const u of [...g.byNation[n]]) if (u.line === 'scout') g.kill(u); N.gift = 'ember'; break;
    case 'map': { g.gainTech(N, TECHS.findIndex((t) => t.id === 'sailing')); N.res[WOOD] = Math.round(N.res[WOOD] / 2); const at = disc(g.w.geo, c.c, 22).filter((x) => g.w.land[x] < 0).sort((a, b) => dist(g.w.geo, a, c.c) - dist(g.w.geo, b, c.c)).find((x) => g.w.coast[x] !== undefined); if (at !== undefined) { g.spawn(n, 'ship', at); for (const x of disc(g.w.geo, at, 6)) g.explored[n][x] = 1; } break; }
    case 'treaty': { if (o === undefined) break; meet(g, n, o); setTreaty(g, n, o, 'open', true); setTreaty(g, n, o, 'trade', true); g.op[o][n] = Math.max(g.op[o][n], 18); g.grudge[o][n] = 10; const i = TECHS.findIndex((t, k) => t.age === g.nations[o].age && !g.nations[o].techs[k]); if (i >= 0) g.gainTech(g.nations[o], i); break; }
    case 'crown': { enlist(g, n, SPECS[g.rng.int(SPECS.length)].id, c.c); const r = near[Math.min(near.length - 1, g.rng.int(2))]; if (r !== undefined) { meet(g, n, r); g.op[r][n] = -30; g.grudge[r][n] = -35; } break; }
  }
}
