// How rivals choose their Masteries and put them to use.
import { FOOD } from '../data/base';
import { MASTERIES, MASTERY, type VerbId } from '../data/mastery';
import { FOOT, LINES } from '../data/units';
import { disc, dist } from './geo';
import type { Game } from './game';
import { digCells, startDig } from './field';
import { copy, feeOf, fertile, freeTowns, lessons, master, mastered, masteryAt, openAge, restless, ruled, takeTribute, tamed, teach, use, useCost, wetNext, whyNotCopy, whyNotLeave, whyNotMaster, whyNotTeach, whyNotTribute, whyNotUse } from './mastery';
import { aid, aidCost, boarders, cityAt, landPrice, listeners, pirates, whyNotAid, whyNotPirate } from './late';
import { makePeace } from './diplomacy';
import type { City, Nation } from './types';
import { F_TREES, FERTILE } from './world';

/** Personality, the land around the capital, and a good deal of chance. */
export function wish(g: Game, n: Nation, age: number): string {
  const a = n.ai!, c = g.capital(n.id)!, D = disc(g.w.geo, c.c, 9), land = D.filter((x) => g.w.land[x] >= 0), trees = land.filter((x) => g.w.feat[x] === F_TREES).length / Math.max(1, land.length), rich = land.reduce((s, x) => s + FERTILE[g.w.biome[x]], 0) / Math.max(1, land.length), wet = land.length < D.length, beasts = g.lairs.some((l) => l.next < 1e8 && dist(g.w.geo, l.c, c.c) < 26);
  const like: Record<VerbId, number> = {
    pack: 0.68 + a.exp * 0.5, burn: 0.88 + a.aggr * 0.35 + (trees > 0.2 ? 0.35 : 0), tame: 0.55 + a.aggr * 0.6 + (beasts ? 0.25 : -0.7),
    canal: 0.85 + (rich < 0.8 ? 0.6 : 0.15) + (wet ? 0 : -0.8), tribute: 0.52 + a.aggr * 0.8, selltech: 0.62 + a.tradeK * 0.35 + a.sci * 0.3,
    colony: 0.75 + a.exp * 0.6, camp: 0.66 + a.aggr * 0.8, school: 0.68 + a.sci * 0.6,
    vassal: 0.6 + a.aggr * 0.8, pilgrim: 0.85 + a.loyal * 0.4, hire: 0.8 + a.aggr * 0.3 + a.tradeK * 0.35,
    finish: 0.95 + a.sci * 0.3, pirate: 0.75 + a.aggr * 0.4 + a.tradeK * 0.2, explore: 0.8 + a.exp * 0.45,
    trains: 0.7 + a.aggr * 0.5, buy: 0.7 + a.tradeK * 0.4 + a.loyal * 0.2, callup: 0.7 + a.aggr * 0.55,
    airlift: 0.75 + a.aggr * 0.4, radio: 0.75 + a.aggr * 0.45, aid: 0.75 + a.loyal * 0.5,
    storm: 0.75 + a.aggr * 0.5, print: 0.9 + a.sci * 0.3, orbit: 0.65 + a.aggr * 0.65,
  };
  let b = '', v = -1; for (const m of MASTERIES) if (m.age === age) { const s = (like[m.id as VerbId] ?? 0.9) + g.rng.next() * 0.95; if (s > v) { v = s; b = m.id; } } return b;
}
const P = { easy: 0.35, medium: 0.7, hard: 1 };
export function aiMastery(g: Game, n: Nation, cities: City[]) {
  if (g.mission || g.s.field) return; const id = n.id, ai = n.ai!, age = openAge(g, id), foes: number[] = []; for (let o = 0; o < g.count; o++) if (o !== id && g.nations[o].alive && g.pair(id, o).war) foes.push(o);
  if (age && g.t > 40) { if (!ai.wish || MASTERY[ai.wish]?.age !== age) ai.wish = wish(g, n, age); if (!whyNotMaster(g, id, ai.wish)) { master(g, id, ai.wish); ai.wish = ''; } }
  if (!n.mastery.length || g.rng.next() > P[g.s.diff]) return; const has = (v: VerbId) => mastered(g, id, v), spare = (v: string, k = 1.6) => useCost(g, id, v).every((x, r) => x === 0 || n.res[r] > x * k), roll = (p: number) => g.rng.next() < p, w = g.w;
  if (has('tame') && tamed(g, id) < 3 && roll(0.3) && !whyNotUse(g, id, 'tame') && spare('tame')) for (const u of g.byNation[g.wild]) if (!u.guard && !whyNotUse(g, id, 'tame', u.c)) { use(g, id, 'tame', u.c); break; }
  if (has('burn') && !whyNotUse(g, id, 'burn')) {
    let at = -1; for (const f of foes) for (const u of g.byNation[f]) if (w.feat[u.c] === F_TREES && g.explored[id][u.c] && !whyNotUse(g, id, 'burn', u.c)) { at = u.c; break; } // smoke them out
    if (at < 0 && roll(0.08) && n.weight[1] < 3) { const c = g.rng.pick(cities), T = disc(w.geo, c.c, 6).filter((x) => w.feat[x] === F_TREES && g.owner[x] === id), camp = g.bldsOf[id].filter((b) => b.type === 'lumber'); at = T.find((x) => !camp.some((b) => dist(w.geo, b.c, x) < 5)) ?? -1; }
    if (at >= 0) use(g, id, 'burn', at);
  }
  if (has('pack') && roll(0.05) && !foes.length && n.age <= 4 && !whyNotUse(g, id, 'pack') && spare('pack', 2)) { // a poor place, and a much better one in sight
    const x = cities.filter((c) => !whyNotLeave(g, c) && c.lvl === 1 && !c.cap)[0]; if (x) { const v = (c: number) => { let s = 0; for (const q of disc(w.geo, c, 5)) s += w.land[q] < 0 ? -0.3 : (g.owner[q] >= 0 && g.owner[q] !== id ? -1 : 0) + FERTILE[w.biome[q]] + (w.rare[q] >= 0 ? 12 : 0) + (w.feat[q] ? 0.4 : 0) - (w.rough[q] === 2 ? 1 : 0); return s; }, here = v(x.c); let b = -1, bv = here + 14; const D = disc(w.geo, x.c, 13); for (let t = 0; t < 30; t++) { const c = g.rng.pick(D); if (g.explored[id][c] && w.land[c] === w.land[x.c] && !g.whyNotCity(id, c, x)) { const s = v(c); if (s > bv) { bv = s; b = c; } } } if (b >= 0) use(g, id, 'pack', b); }
  }
  if (has('canal') && roll(0.12) && !g.digs.some((d) => d.n === id) && [...g.field.values()].filter((f) => f.n === id && f.k === 'canal').length < cities.length * 10) for (const c of cities) { const L = ditch(g, id, c); if (L.length > 2 && n.res[2] > 60 + L.length * 14) { startDig(g, id, 'canal', L); break; } }
  if (has('tribute')) for (const f of foes) if (!whyNotTribute(g, id, f) && roll(ai.aggr > 0.65 ? 0.05 : 0.2) && !g.nations[f].human) { takeTribute(g, id, f); break; }
  if (has('selltech') && roll(0.25)) for (const o of g.rng.shuffle(Array.from({ length: g.count }, (_, i) => i))) if (o !== id && g.nations[o].alive && g.pair(id, o).met && !g.pair(id, o).war && g.op[id][o] > -30) {
    const L = lessons(g, id, o).filter((i) => !whyNotTeach(g, id, o, i)); if (!L.length) continue; const i = g.rng.pick(L), f = feeOf(g, o, i);
    if (!g.nations[o].human) { if (g.nations[o].res[f.res] > f.amt * 1.5) teach(g, id, o, i); else continue; } else if (!g.offers.some((x) => x.kind === 'lesson') && g.t > (ai.lessonT ?? 0)) { ai.lessonT = g.t + 240; const offer = { id: g.nextId++, from: id, to: o, kind: 'lesson' as const, t: g.t, tech: i, res: f.res, amt: f.amt }; g.offers.push(offer); g.ev.push({ k: 'offer', offer }); } break;
  }
  if (has('school') && roll(0.3)) for (const o of g.rng.shuffle(Array.from({ length: g.count }, (_, i) => i))) if (o !== id && g.nations[o].alive && g.pair(id, o).met) { const L = lessons(g, o, id).filter((i) => !whyNotCopy(g, id, o, i)); if (L.length) { copy(g, id, o, g.rng.pick(L)); break; } }
  if (has('colony') && !foes.length && roll(0.1) && !whyNotUse(g, id, 'colony') && spare('colony', 2) && ruled(g, id) >= 1 && freeTowns(g, id, 'colony').length < 2) { const D = disc(w.geo, g.rng.pick(cities).c, 17); for (let t = 0; t < 30; t++) { const c = g.rng.pick(D); if (dist(w.geo, c, cities[0].c) > 9 && !whyNotUse(g, id, 'colony', c)) { use(g, id, 'colony', c); break; } } }
  if (has('camp') && foes.length && roll(0.3) && !whyNotUse(g, id, 'camp') && spare('camp')) { const us = g.byNation[id].filter((u) => FOOT.includes(u.line) && g.owner[u.c] !== id && u.rout <= 0 && (g.owner[u.c] < 0 ? n.ai!.mode === 'attack' : g.hostile(id, g.owner[u.c]))); if (us.length > 1) { const c = disc(w.geo, us[0].c, 3).find((x) => !whyNotUse(g, id, 'camp', x)); if (c !== undefined) use(g, id, 'camp', c, us.slice(0, 3).map((u) => u.id)); } }
  if (has('pilgrim') && roll(0.25) && !whyNotUse(g, id, 'pilgrim') && spare('pilgrim') && restless(g, id).length) use(g, id, 'pilgrim');
  if (n.age >= 5) later(g, n, cities, foes, has, spare, roll);
  if (has('hire') && foes.length && !whyNotUse(g, id, 'hire') && spare('hire', 1.8) && n.rate[FOOD] > 0.4 && roll(g.t - ai.threat < 40 ? 0.6 : 0.1)) use(g, id, 'hire');
}
/** What the last four ages brought. Every choice here is one a player could make. */
function later(g: Game, n: Nation, cities: City[], foes: number[], has: (v: VerbId) => boolean, spare: (v: string, k?: number) => boolean, roll: (p: number) => boolean) {
  const id = n.id, ai = n.ai!, w = g.w, can = (v: VerbId) => has(v) && !whyNotUse(g, id, v) && spare(v), pal = (o: number) => g.op[o][id];
  if (can('finish') && roll(0.35)) { const L = g.bldsOf[id].filter((b) => (b.prog < 0.7 || (b.up >= 0 && b.up < 0.6)) && !whyNotUse(g, id, 'finish', b.c)).sort((a, b) => b.mhp - a.mhp); if (L.length) use(g, id, 'finish', L[0].c); }
  if (has('pirate') && roll(0.12)) { const L = Array.from({ length: g.count }, (_, o) => o).filter((o) => o !== id && g.nations[o].alive && !whyNotPirate(g, id, o) && (foes.includes(o) || pal(o) < 5)).sort((a, b) => g.nations[b].tradeV - g.nations[a].tradeV); if (L.length) pirates(g, id, L[0]); }
  if (can('explore') && roll(0.12)) for (let t = 0; t < 14; t++) { const c = g.rng.int(w.land.length); if (!g.explored[id][c]) { use(g, id, 'explore', c); break; } }
  if (can('buy') && roll(0.15)) for (const x of g.cities.values()) if (x.n !== id && x.n < g.count && !g.nations[x.n].human && g.explored[id][x.c] && !whyNotUse(g, id, 'buy', x.c) && cityAt(g, x.c, (y) => y.n !== id) === x && landPrice(g, id, x).every((v, r) => n.res[r] > v * 1.4)) { use(g, id, 'buy', x.c); break; }
  if (can('print') && roll(0.3) && n.rate[FOOD] > 1) use(g, id, 'print');
  if (can('callup') && foes.length && g.t - ai.threat < 40 && roll(0.4)) use(g, id, 'callup');
  if (!foes.length) return; const men = g.byNation[id].filter((u) => LINES[u.line].domain === 'land' && !LINES[u.line].civilian && !u.in && !u.sky), hot = men.filter((u) => u.tgt || g.t - u.hit < 6);
  if (can('trains') && g.t - ai.threat < 30 && roll(0.5)) { const x = cities.find((c) => g.t - g.blds.get(c.b)!.hit < 15); if (x && boarders(g, id, x).length > 1) use(g, id, 'trains', x.c); }
  if (can('airlift') && roll(0.5)) { const u = hot.find((a) => hot.filter((b) => dist(w.geo, a.c, b.c) < 4 && b.hp < b.mhp * 0.6).length > 2); if (u) use(g, id, 'airlift', u.c); }
  if (can('radio') && roll(0.5)) { const u = hot.find((a) => listeners(g, id, a.c).length > 2); if (u) use(g, id, 'radio', u.c); }
  if (can('storm') && roll(0.35)) { const T = foes.flatMap((f) => g.citiesOf(f)).filter((c) => g.explored[id][c.c] && (men.some((u) => dist(w.geo, u.c, c.c) < 14) || g.byNation[c.n].filter((u) => dist(w.geo, u.c, c.c) < 4).length > 4)); if (T.length) use(g, id, 'storm', g.rng.pick(T).c); }
  if (can('orbit') && ai.mode === 'attack' && roll(0.3)) { const T = foes.flatMap((f) => g.citiesOf(f)).filter((c) => g.explored[id][c.c]).sort((a, b) => a.pop - b.pop)[0]; const c = T && disc(w.geo, T.c, 6).find((x) => dist(w.geo, x, T.c) > 4 && !whyNotUse(g, id, 'orbit', x)); if (c !== undefined) use(g, id, 'orbit', c); }
  if (has('aid') && roll(0.05) && ai.mode !== 'attack') { const o = foes.filter((f) => g.nations[f].power > n.power * 0.8 && !whyNotAid(g, id, f) && !(g.nations[f].human && ai.aggr > 0.5))[0]; if (o !== undefined && aidCost(g, id).every((v, r) => n.res[r] > v * 1.5)) aid(g, id, o, () => makePeace(g, id, o)); }
}
/** A ditch from the closest water toward the dry side of a town. */
export function ditch(g: Game, n: number, c: City): number[] {
  const w = g.w, D = disc(w.geo, c.c, 8).filter((x) => g.owner[x] === n && g.canStand(x)), start = D.filter((x) => wetNext(g, x) && !g.fk[x]).sort((a, b) => dist(w.geo, a, c.c) - dist(w.geo, b, c.c))[0]; if (start === undefined) return [];
  const thirsty = (x: number) => { let s = 0; for (const q of disc(w.geo, x, 2)) if (w.land[q] >= 0 && !w.rough[q]) s += Math.max(0, 1 - fertile(g, q)); return s; };
  const L = [start]; let at = start; for (let k = 0; k < 9; k++) { let b = -1, bv = 0.6; for (let i = 0; i < 6; i++) { const m = w.geo.nb[at * 6 + i]; if (m < 0 || L.includes(m) || g.owner[m] !== n || !g.canStand(m) || g.fk[m] || wetNext(g, m) || dist(w.geo, m, c.c) < 2.4) continue; const v = thirsty(m) - dist(w.geo, m, c.c) * 0.1; if (v > bv) { bv = v; b = m; } } if (b < 0) break; L.push(b); at = b; } return digCells(g, n, 'canal', L);
}
/** What to do with a city just taken, if a Mastery offers something better. */
export function aiFateMore(g: Game, n: Nation, from: number, cap: boolean): '' | 'vassal' | 'tribute' {
  const a = n.ai!; if (mastered(g, n.id, 'vassal') && !cap && g.rng.next() < 0.55) return 'vassal'; if (mastered(g, n.id, 'tribute') && g.nations[from].alive && !cap && a.aggr < 0.7 && g.rng.next() < 0.45) return 'tribute'; return '';
}
export const masteryShare = (g: Game) => g.nations.slice(0, g.count).map((n) => [1, 2, 3, 4, 5, 6, 7, 8].map((a) => masteryAt(n, a) ?? '-'));
