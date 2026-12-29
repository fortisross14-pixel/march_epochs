// The Masteries of the later ages, and the four Future technologies that change a rule instead of a number.
import { ADMIN, FOOD, IRON, KNOW, NRES, OIL, RES_DEFS, STONE, WOOD, zeros, type Bag } from '../data/base';
import { BLD } from '../data/buildings';
import { AID_REST, AID_TRUCE, CALLUP, DROP, EXPLORE_R, HELP_R, PIRATE_CUT, PIRATE_REST, PIRATE_TIME, PRINTED, RADIO_R, STORM_R, STORM_TIME, TRAIN_MAX, TRAIN_R, type VerbId } from '../data/mastery';
import { AIR_REACH, FOOT, LINES, RIDERS, type Line } from '../data/units';
import { meet } from './diplomacy';
import { disc, dist } from './geo';
import type { Game } from './game';
import { mastered, ruled } from './mastery';
import type { Building, City, Unit } from './types';

const five = (o: Partial<Record<number, number>>, k: number): Bag => { const c = zeros(); for (const r in o) c[+r] = Math.round((o[r]! * k) / 5) * 5; return c; };
const land = (u: Unit) => LINES[u.line].domain === 'land' && !u.in && !u.sky && !AIR_REACH[u.line];
export function lateCost(g: Game, n: number, id: VerbId): Bag {
  const a = g.nations[n].age, k = g.costK(n) * (1 + (a - 1) * 0.5);
  switch (id) {
    case 'finish': { const c = zeros(); c[ADMIN] = 20 + a * 8; return c; }
    case 'explore': return five({ [FOOD]: 60, [WOOD]: 50 }, k);
    case 'trains': return five({ [IRON]: 35 }, k);
    case 'callup': return five({ [FOOD]: 70, [IRON]: 40 }, k);
    case 'airlift': return five({ [FOOD]: 90 }, k);
    case 'radio': return five({ [KNOW]: 130 }, k);
    case 'storm': return five({ [KNOW]: 170 }, k);
    case 'print': return five({ [IRON]: 130, [OIL]: 60 }, k);
    case 'orbit': return five({ [IRON]: 150, [OIL]: 80, [FOOD]: 100 }, k);
    default: return zeros();
  }
}
// ───────────── what is under the pointer
export const siteAt = (g: Game, n: number, c: number): Building | null => { const b = g.blds.get(g.bAt[c]); return b && b.n === n && (b.prog < 1 || b.up >= 0) ? b : null; };
export function cityAt(g: Game, c: number, ok: (x: City) => boolean): City | null { let o: City | null = null, d = 4.5; for (const x of g.cities.values()) if (ok(x)) { const e = dist(g.w.geo, x.c, c); if (e < d) { d = e; o = x; } } return o; }
/** Squads that could board a train to this town. The chosen ones first; without a choice, whoever waits in another town. */
export function boarders(g: Game, n: number, to: City, ids: number[] = []): Unit[] {
  const near = g.byNation[n].filter((u) => land(u) && u.line !== 'settler' && u.rout <= 0 && g.w.land[u.c] === g.w.land[to.c] && dist(g.w.geo, u.c, to.c) > 7 && g.citiesOf(n).some((x) => x !== to && dist(g.w.geo, x.c, u.c) <= TRAIN_R)), pick = near.filter((u) => ids.includes(u.id));
  return (ids.length ? pick : near.filter((u) => u.o.k === 'idle' && !LINES[u.line].civilian)).slice(0, TRAIN_MAX);
}
export function landPrice(g: Game, n: number, x: City): Bag { const k = (12 + x.pop * 5) * (1 + (g.nations[n].age - 1) * 0.7) * (1 + (x.lvl - 1) * 0.5) * g.costK(n); return five({ [FOOD]: 4, [WOOD]: 3, [STONE]: 2, [IRON]: 1.4 }, k); }
export function whyNotBuy(g: Game, n: number, x: City): string {
  const o = x.n, p = g.pair(n, o); if (!p.met) return 'You have not met'; if (p.war) return 'Not during a war'; if (x.cap) return 'Nobody sells a capital'; if (g.nations[o].cities < 2) return 'It is all they have'; if (x.free || x.move) return 'They rule themselves'; if (g.t < (g.nations[n].rest[`buy${o}`] ?? 0)) return 'They sold you land not long ago';
  if (ruled(g, n) >= g.nations[n].cityLimit) return 'You cannot rule another city'; if (g.op[o][n] < 0) return `${g.civ(o).leader} does not like you enough`; if (x.pop > 18) return 'Too big to be sold'; return g.can(n, landPrice(g, n, x)) ? '' : 'Not enough resources';
}
export const listeners = (g: Game, n: number, c: number) => [...g.units.values()].filter((u) => land(u) && u.n !== n && u.n < g.count && g.pair(n, u.n).war && dist(g.w.geo, u.c, c) <= RADIO_R);
const room = (g: Game, n: number, k: number) => g.nations[n].pop + g.nations[n].army + k <= g.nations[n].cap;
const biggest = (g: Game, n: number) => g.citiesOf(n).filter((x) => !x.free && !x.move && x.unrest <= 0).sort((a, b) => b.pop - a.pop)[0];
const mine = (g: Game, n: number, u: { n: number }) => u.n === n || (u.n < g.count && g.pair(n, u.n).ally);

export function whyNotLate(g: Game, n: number, id: VerbId, c: number): string {
  const poor = () => (g.can(n, lateCost(g, n, id)) ? '' : id === 'finish' ? 'Not enough administration' : 'Not enough resources');
  switch (id) {
    case 'finish': return c < 0 ? poor() : !siteAt(g, n, c) ? 'Pick one of your building sites' : BLD[siteAt(g, n, c)!.type].cat === 'wonder' && siteAt(g, n, c)!.prog < 0.5 ? 'A wonder must be half built first' : poor();
    case 'explore': return c >= 0 && disc(g.w.geo, c, EXPLORE_R).every((x) => g.explored[n][x]) ? 'You know this place already' : poor();
    case 'trains': { if (g.citiesOf(n).length < 2) return 'Needs two towns'; if (c < 0) return poor(); const x = cityAt(g, c, (y) => y.n === n); return !x ? 'Pick one of your towns' : poor(); }
    case 'buy': { if (c < 0) return ruled(g, n) >= g.nations[n].cityLimit ? 'You cannot rule another city' : ''; const x = cityAt(g, c, (y) => y.n !== n); return !x || !g.explored[n][x.c] ? 'Pick a foreign town' : whyNotBuy(g, n, x); }
    case 'callup': { const x = biggest(g, n); return !x || x.pop < CALLUP + 4 ? `Needs a town with ${CALLUP + 4} citizens` : poor(); }
    case 'airlift': return c >= 0 && !g.byNation.some((L) => L.some((u) => mine(g, n, u) && land(u) && dist(g.w.geo, u.c, c) <= HELP_R)) && !g.bldsOf[n].some((b) => b.hp < b.mhp * 0.95 && dist(g.w.geo, b.c, c) <= HELP_R) ? 'Nobody there needs help' : poor();
    case 'radio': return c < 0 ? poor() : !listeners(g, n, c).length ? 'No enemy squad to listen' : poor();
    case 'storm': return c >= 0 && g.owner[c] >= 0 && g.owner[c] !== n && !g.hostile(n, g.owner[c]) ? 'You are at peace with them' : poor();
    case 'print': return !room(g, n, PRINTED) ? 'No room. Build Homes' : poor();
    case 'orbit': { if (!room(g, n, DROP)) return 'No room. Build Homes'; if (c < 0) return poor(); if (!g.canStand(c)) return 'They cannot land there'; const o = g.owner[c]; return o >= 0 && o !== n && !g.hostile(n, o) && !g.pair(n, o).ally ? 'You are at peace with them' : poor(); }
    default: return '';
  }
}
/** Carries it out. Returns where it happened and how much came of it. The caller pays and rests. */
export function useLate(g: Game, n: number, id: VerbId, c: number, ids: number[]): { at: number; m: number } | string {
  const N = g.nations[n], w = g.w;
  switch (id) {
    case 'finish': { const b = siteAt(g, n, c)!; if (b.prog < 1) { b.hp = b.mhp; g.complete(b); } else b.up = 0.999; return { at: b.c, m: b.id }; }
    case 'explore': {
      const ex = g.explored[n]; let k = 0; for (const x of disc(w.geo, c, EXPLORE_R)) { if (!ex[x]) { ex[x] = 1; if (w.land[x] >= 0) k++; } const o = g.owner[x]; if (o >= 0 && o !== n && !g.pair(n, o).met) meet(g, n, o); }
      const v = Math.round((k * 2.2 * (1 + (N.age - 1) * 0.6)) / 5) * 5; N.res[FOOD] += v; N.res[KNOW] += v; return { at: c, m: v };
    }
    case 'trains': { const x = cityAt(g, c, (y) => y.n === n)!, L = boarders(g, n, x, ids); if (!L.length) return 'No squad waits near another town'; const at = disc(w.geo, x.c, 4).filter((q) => g.canStand(q) && dist(w.geo, q, x.c) > 1.5); L.forEach((u, i) => { g.stop([u.id]); g.setPos(u, at[(i * 3) % at.length] ?? x.c); u.o = { k: 'idle', c: u.c, t: 0 }; }); return { at: x.c, m: L.length }; }
    case 'buy': { const x = cityAt(g, c, (y) => y.n !== n)!, o = x.n, p = landPrice(g, n, x); g.pay(n, p); p.forEach((v, r) => (g.nations[o].res[r] += v)); g.capture(x, n, true); x.unrest = 12; N.rest[`buy${o}`] = g.t + 360; g.grudge[o][n] -= 5; return { at: x.c, m: x.id }; }
    case 'callup': { const x = biggest(g, n)!; x.pop -= CALLUP; const at = disc(w.geo, x.c, 3).filter((q) => g.canStand(q)), ls = (['inf', 'inf', 'ranged', 'sword'] as Line[]).map((l) => (g.tierOf(n, l) ? l : 'inf' as Line)); for (let i = 0; i < CALLUP; i++) g.spawn(n, ls[i % 4], at[i * 2] ?? x.c); g.refresh(N); g.assign(N); return { at: x.c, m: CALLUP }; }
    case 'airlift': { let k = 0; for (const u of g.units.values()) if (mine(g, n, u) && land(u) && dist(w.geo, u.c, c) <= HELP_R) { u.hp = Math.min(u.mhp, u.hp + u.mhp * 0.6); u.mor = 100; u.rout = 0; k++; } for (const b of g.bldsOf[n]) if (b.prog >= 1 && dist(w.geo, b.c, c) <= HELP_R) b.hp = Math.min(b.mhp, b.hp + b.mhp * 0.3); return { at: c, m: k }; }
    case 'radio': {
      const L = listeners(g, n, c).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp); for (const u of L) u.mor -= 55; const u = L.find((x) => !x.hero && !x.hired && (FOOT.includes(x.line) || RIDERS.includes(x.line)));
      if (u) { g.byNation[u.n].splice(g.byNation[u.n].indexOf(u), 1); u.n = n; u.led = 0; g.byNation[n].push(u); u.uq = -1; g.stats(u); u.hp = Math.min(u.hp, u.mhp); u.mor = 80; u.rout = 0; u.tgt = 0; g.stop([u.id]); for (const o of g.units.values()) if (o.tgt === u.id && o.n === n) { o.tgt = 0; if (o.o.k === 'attack') g.stop([o.id]); } } return { at: c, m: u ? 1 : 0 };
    }
    case 'storm': g.storms.push({ c, n, until: g.t + STORM_TIME }); return { at: c, m: 0 };
    case 'print': { const x = biggest(g, n) ?? g.capital(n)!; x.pop += PRINTED; g.refresh(N); g.assign(N); return { at: x.c, m: PRINTED }; }
    case 'orbit': { const at = disc(w.geo, c, 3).filter((q) => g.canStand(q)); (['inf', 'sword', 'ranged'] as Line[]).slice(0, DROP).forEach((l, i) => { const u = g.spawn(n, g.tierOf(n, l) ? l : 'inf', at[i * 2] ?? c); u.xp = 1; }); g.refresh(N); return { at: c, m: DROP }; }
    default: return 'Nothing to do';
  }
}
// ───────────── between nations
export function whyNotPirate(g: Game, n: number, o: number): string { if (!mastered(g, n, 'pirate')) return 'Not one of your Masteries'; const N = g.nations[n], p = g.pair(n, o); if (!p.met) return 'You have not met'; if (p.ally) return 'They are your ally'; if (!g.nations[o].routes.length) return 'They have no trade routes'; const r = Math.ceil((N.rest.pirate ?? 0) - g.t); if (r > 0) return `Again in ${r} s`; return g.can(n, pirateCost(g, n)) ? '' : 'Not enough resources'; }
export const pirateCost = (g: Game, n: number) => five({ [WOOD]: 45, [IRON]: 25 }, g.costK(n) * (1 + (g.nations[n].age - 1) * 0.5));
export function pirates(g: Game, n: number, o: number): boolean { if (whyNotPirate(g, n, o)) return false; g.pay(n, pirateCost(g, n)); g.nations[n].rest.pirate = g.t + PIRATE_REST; g.tributes.push({ from: o, to: n, until: g.t + PIRATE_TIME, pirate: true }); g.ev.push({ k: 'verb', n, id: 'pirate', c: g.capital(o)?.c ?? 0, m: o }); return true; }
export const aidCost = (g: Game, n: number) => five({ [FOOD]: 110, [WOOD]: 70, [IRON]: 35 }, g.costK(n) * (1 + (g.nations[n].age - 1) * 0.5));
export function whyNotAid(g: Game, n: number, o: number): string { if (!mastered(g, n, 'aid')) return 'Not one of your Masteries'; const p = g.pair(n, o); if (!p.met) return 'You have not met'; const r = Math.ceil((g.nations[n].rest[`aid${o}`] ?? 0) - g.t); if (r > 0) return `Again in ${r} s`; return g.can(n, aidCost(g, n)) ? '' : 'Not enough resources'; }
export function aid(g: Game, n: number, o: number, peace: () => void): boolean {
  if (whyNotAid(g, n, o)) return false; const c = aidCost(g, n), p = g.pair(n, o); g.pay(n, c); c.forEach((v, r) => (g.nations[o].res[r] += v)); g.nations[n].rest[`aid${o}`] = g.t + AID_REST; if (p.war) peace(); p.truce = Math.max(p.truce, g.t + AID_TRUCE);
  g.grudge[o][n] = Math.min(45, Math.max(g.grudge[o][n], 0) + 26); g.op[o][n] = Math.min(100, Math.max(g.op[o][n], 0) + 22); g.ev.push({ k: 'verb', n, id: 'aid', c: g.capital(o)?.c ?? 0, m: o }); return true;
}
// ───────────── every second
export function lateTick(g: Game) {
  for (const t of [...g.tributes]) if (t.pirate) {
    const A = g.nations[t.from], B = g.nations[t.to]; if (g.t >= t.until || !A.alive || !B.alive || g.pair(t.from, t.to).ally) { g.tributes.splice(g.tributes.indexOf(t), 1); if (A.alive && B.alive && g.rng.next() < 0.5) { g.grudge[t.from][t.to] -= 16; g.ev.push({ k: 'verb', n: t.to, id: 'caught', c: g.capital(t.from)?.c ?? 0, m: t.from }); } continue; }
    for (const r of A.routes) { const v = Math.min(A.res[r.r], (g.routeV(A, r) * PIRATE_CUT) / RES_DEFS[r.r].value); A.res[r.r] -= v; B.res[r.r] += v; }
  }
  g.storms = g.storms.filter((s) => g.t < s.until);
  for (const s of g.storms) {
    for (const u of [...g.units.values()]) if (u.n !== s.n && !u.in && dist(g.w.geo, u.c, s.c) <= STORM_R && g.hostile(s.n, u.n)) { u.hp -= u.mhp * 0.022; u.mor -= 4; if (u.hp <= 0) g.kill(u, s.n); }
    for (const b of [...g.blds.values()]) if (b.n !== s.n && dist(g.w.geo, b.c, s.c) <= STORM_R && g.hostile(s.n, b.n)) { b.hp = Math.max(b.mhp * 0.15, b.hp - b.mhp * 0.014); }
  }
  for (const N of g.nations) if (N.back?.length && N.alive) { const x = g.capital(N.id) ?? g.citiesOf(N.id)[0]; if (!x) { N.back = []; continue; } const l = N.back.shift()!, u = g.spawn(N.id, l, disc(g.w.geo, x.c, 3).find((q) => g.canStand(q)) ?? x.c); u.hp = u.mhp * 0.4; }
}
export const pirated = (g: Game, n: number) => g.tributes.some((t) => t.pirate && t.from === n);
/** Gene Therapy: one fallen squad in three wakes up in the capital. */
export function fallen(g: Game, u: Unit) { const N = g.nations[u.n]; if (u.n >= g.count || g.mission || u.hired || u.hero || !(FOOT.includes(u.line) || RIDERS.includes(u.line)) || !g.knows(u.n, 'genes') || g.rng.next() > 0.33) return; (N.back ??= []).push(u.line); }
void NRES;
