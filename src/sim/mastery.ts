// What the Masteries let a nation do. Everything goes through whyNotUse and use, for the player and for rivals alike.
import { FOOD, IRON, KNOW, NRES, RES_DEFS, STONE, WOOD, zeros, type Bag } from '../data/base';
import { BLD } from '../data/buildings';
import { BURN_R, CAMP_MAX, CAMP_R, CANAL_REACH, COLONY_MAX, COMPANY, COPY_REST, MASTERIES, MASTERY, TAME_MAX, TEACH_REST, TRIBUTE_CUT, TRIBUTE_TIME, VASSAL_LEVY, type VerbId } from '../data/mastery';
import { TECHS } from '../data/techs';
import { FOOT, LINES, TIER_POWER, type Line } from '../data/units';
import { makePeace } from './diplomacy';
import { disc, dist } from './geo';
import { leaveB } from './hide';
import type { Game } from './game';
import { lateCost, lateTick, useLate, whyNotLate } from './late';
import type { Building, City, Nation, Unit } from './types';
import { F_NONE, F_TREES, FERTILE } from './world';

export const ASHES = 1, WATERED = 2; // bits of g.soil
/** The Ember lets a people move their first town once, without being Wanderers. */
export const embered = (g: Game, n: number) => n < g.count && g.nations[n].gift === 'ember' && !g.nations[n].mastery.includes('pack');
export const mastered = (g: Game, n: number, id: string) => n < g.count && (g.nations[n].mastery.includes(id) || (id === 'pack' && embered(g, n)));
export const masteryAt = (N: Nation, age: number) => N.mastery.find((id) => MASTERY[id]?.age === age);
/** The oldest age whose choice is still open. 0: nothing to choose. */
export function openAge(g: Game, n: number): number { if (g.mission || g.s.field) return 0; const N = g.nations[n]; for (let a = g.s.span?.[0] ?? 1; a <= N.age; a++) if (MASTERIES.some((m) => m.age === a) && !masteryAt(N, a)) return a; return 0; }
export function masteryCost(g: Game, n: number, id: string): Bag { return MASTERY[id].cost.map((v) => Math.round((v * g.costK(n)) / 5) * 5); }
export function whyNotMaster(g: Game, n: number, id: string): string {
  const m = MASTERY[id], N = g.nations[n]; if (g.mission) return 'Not in campaigns'; if (N.age < m.age) return 'Not yet'; const has = masteryAt(N, m.age); if (has) return has === id ? 'Yours' : `You chose ${MASTERY[has].name}`;
  return g.can(n, masteryCost(g, n, id)) ? '' : 'Not enough resources';
}
export function master(g: Game, n: number, id: string, free = false): boolean {
  if (!free) { if (whyNotMaster(g, n, id)) return false; g.pay(n, masteryCost(g, n, id)); } else if (masteryAt(g.nations[n], MASTERY[id].age)) return false;
  g.nations[n].mastery.push(id); g.ev.push({ k: 'mastery', n, id }); return true;
}
export const restOf = (g: Game, n: number, id: string) => Math.max(0, Math.ceil((g.nations[n].rest[id] ?? 0) - g.t));
const tired = (g: Game, n: number, id: string) => { g.nations[n].rest[id] = g.t + MASTERY[id].rest; };
const bagOf = (o: Partial<Record<number, number>>) => { const c = zeros(); for (const k in o) c[+k] = Math.round(o[k]! / 5) * 5; return c; };

/** What one use costs right now. */
export function useCost(g: Game, n: number, id: string): Bag {
  const a = g.nations[n].age, k = g.costK(n), up = 1 + (a - 1) * 0.5;
  switch (id as VerbId) {
    case 'pack': if (embered(g, n)) return bagOf({}); return bagOf({ [FOOD]: 30 * up * k });
    case 'burn': return zeros();
    case 'tame': return bagOf({ [FOOD]: 60 * up * k });
    case 'colony': return bagOf({ [FOOD]: 60 * up * k, [WOOD]: 70 * up * k });
    case 'camp': return bagOf({ [WOOD]: 45 * up * k, [STONE]: 15 * up * k });
    case 'pilgrim': return bagOf({ [FOOD]: 55 * up * k });
    case 'hire': return bagOf({ [FOOD]: 110 * up * k, [IRON]: 70 * up * k });
    default: return lateCost(g, n, id as VerbId);
  }
}
/** Wages of hired squads, per second, in food. */
export const WAGE = 0.35;
export const hired = (g: Game, n: number) => g.byNation[n].filter((u) => u.hired).length;
export const tamed = (g: Game, n: number) => g.byNation[n].filter((u) => u.line === 'beast').length;
export const camps = (g: Game, n: number) => g.bldsOf[n].filter((b) => b.type === 'camp');
export const freeTowns = (g: Game, n: number, kind = '') => g.citiesOf(n).filter((c) => c.free && (!kind || c.free === kind));
/** Cities a nation runs itself: free towns and vassals do not count against its limit. */
export const ruled = (g: Game, n: number) => g.nations[n].cities - freeTowns(g, n).length;

/** The settlement that would move to this place: the closest one that can. */
export function mover(g: Game, n: number, c: number): City | null { return g.citiesOf(n).filter((x) => !whyNotLeave(g, x) && (!embered(g, n) || x.id === g.nations[n].seat) && g.w.land[x.c] === g.w.land[c]).sort((a, b) => dist(g.w.geo, a.c, c) - dist(g.w.geo, b.c, c))[0] ?? null; }
export function whyNotLeave(g: Game, x: City): string { const b = g.blds.get(x.b)!; if (x.free) return 'They rule themselves'; if (x.lvl > 2) return 'A City is too big to move'; if (x.move) return 'Already on the way'; if (b.prog < 1) return 'Still being founded'; if (g.t - b.hit < 10) return 'Not during an attack'; return x.job || x.up >= 0 ? 'Its builders are busy' : ''; }
/** The closest beast to a click that could be won over. */
export function wildAt(g: Game, n: number, c: number): Unit | null { let o: Unit | null = null, d = 3.2; for (const u of g.byNation[g.wild]) if (!u.guard && u.line === 'beast' && g.explored[n][u.c]) { const e = dist(g.w.geo, u.c, c); if (e < d) { d = e; o = u; } } return o; }
const reach = (g: Game, n: number, c: number, r: number) => g.owner[c] === n || g.byNation[n].some((u) => LINES[u.line].domain === 'land' && dist(g.w.geo, u.c, c) <= r);
const builders = (g: Game, n: number, c: number) => g.byNation[n].filter((u) => (FOOT.includes(u.line) || u.line === 'eng') && u.rout <= 0 && !u.in && !u.sky && g.w.land[u.c] === g.w.land[c]);
const temple = (g: Game, n: number) => g.bldsOf[n].filter((b) => b.type === 'temple' && b.prog >= 1 && !g.cities.get(b.city)?.free).sort((a, b) => b.lv - a.lv)[0];
/** Foreign towns that would lose people to this one. */
export function restless(g: Game, n: number): City[] {
  const T = temple(g, n); if (!T) return []; return [...g.cities.values()].filter((x) => x.n !== n && x.pop > 3 && g.pair(n, x.n).met && !g.pair(n, x.n).ally && dist(g.w.geo, x.c, T.c) < 34 && (x.unrest > 0 || g.nations[x.n].starve > 0 || x.ash > g.t || atWar(g, x.n))).sort((a, b) => dist(g.w.geo, a.c, T.c) - dist(g.w.geo, b.c, T.c));
}
const atWar = (g: Game, n: number) => { for (let o = 0; o < g.count; o++) if (o !== n && g.nations[o].alive && g.pair(o, n).war) return true; return false; };

export function whyNotUse(g: Game, n: number, id: string, c = -1): string {
  if (!mastered(g, n, id)) return 'Not one of your Masteries'; const r = restOf(g, n, id); if (r) return `Again in ${r} s`; const w = g.w, ex = c < 0 || g.explored[n][c] === 1; if (c >= 0 && !ex && id !== 'explore') return 'Nobody has been there';
  const poor = () => (g.can(n, useCost(g, n, id)) ? '' : 'Not enough resources');
  switch (id as VerbId) {
    case 'pack': {
      if (!g.citiesOf(n).some((x) => !whyNotLeave(g, x))) return whyNotLeave(g, g.citiesOf(n)[0]) || 'No Post or Town can move'; if (c < 0) return poor(); if (w.land[c] < 0) return 'Needs dry land'; const x = mover(g, n, c); if (!x) return 'Nobody can walk there'; return g.whyNotCity(n, c, x) || poor();
    }
    case 'burn': return c < 0 ? '' : w.feat[c] !== F_TREES ? 'Nothing to burn here' : !reach(g, n, c, 6) ? 'Too far from your people' : g.owner[c] >= 0 && g.owner[c] !== n && !g.hostile(n, g.owner[c]) ? 'You are at peace with them' : '';
    case 'tame': { if (tamed(g, n) >= TAME_MAX) return `${TAME_MAX} are all you can handle`; if (c < 0) return poor(); const u = wildAt(g, n, c); return !u ? 'No beast here' : !reach(g, n, u.c, 6) ? 'Too far from your people' : poor(); }
    case 'colony': { if (freeTowns(g, n, 'colony').length + g.byNation[n].filter((u) => u.load === -1).length >= COLONY_MAX) return `${COLONY_MAX} free towns at most`; if (c < 0) return poor(); if (w.land[c] < 0) return 'Needs dry land'; const cap = g.capital(n); if (!cap || (w.land[cap.c] !== w.land[c] && !g.knows(n, 'sailing'))) return 'No way there'; return g.whyNotCity(n, c, null, true) || poor(); }
    case 'camp': { if (camps(g, n).length >= CAMP_MAX) return `${CAMP_MAX} camps at most`; if (c < 0) return !builders(g, n, g.capital(n)?.c ?? 0).length ? 'Needs soldiers on foot' : poor(); if (!g.canStand(c) || g.fk[c] || g.road[c] || w.rare[c] >= 0) return 'Needs open ground'; const o = g.owner[c]; if (o >= 0 && o !== n && !g.hostile(n, o) && !g.pair(n, o).ally) return 'You are at peace with them'; for (const b of g.blds.values()) if (dist(w.geo, b.c, c) < (b.type === 'city' ? 5 : 1.6)) return 'Too close to a building'; return !builders(g, n, c).some((u) => dist(w.geo, u.c, c) < 12) ? 'Needs soldiers on foot close by' : poor(); }
    case 'pilgrim': return !temple(g, n) ? 'Needs a Temple' : !restless(g, n).length ? 'No unhappy town close enough' : g.nations[n].pop + g.nations[n].army >= g.nations[n].cap ? 'No room. Build Homes' : poor();
    case 'hire': return !g.bldsOf[n].some((b) => b.type === 'barracks' && b.prog >= 1) ? 'Needs Barracks' : hired(g, n) >= COMPANY * 2 ? 'Two companies at most' : poor();
    default: return whyNotLate(g, n, id as VerbId, c);
  }
}
/** Do it. Says why not. */
export function use(g: Game, n: number, id: string, c = -1, ids: number[] = []): string {
  const why = whyNotUse(g, n, id, c); if (why) return why; if (c < 0 && MASTERY[id].use === 'cell') return 'Pick a place'; const cost = useCost(g, n, id), N = g.nations[n], w = g.w; const did = (at: number, m = 0) => { g.pay(n, cost); if (id === 'pack' && embered(g, n)) N.gift = ''; else tired(g, n, id); g.ev.push({ k: 'verb', n, id, c: at, m }); return ''; };
  switch (id as VerbId) {
    case 'pack': { const x = mover(g, n, c)!, u = caravan(g, n, x.c, x.id); x.move = u.id; g.go(u, { k: 'found', c, t: 0 }, c); return did(x.c); }
    case 'burn': return did(c, burnWoods(g, n, c));
    case 'tame': { const u = wildAt(g, n, c)!; g.byNation[g.wild].splice(g.byNation[g.wild].indexOf(u), 1); u.n = n; g.byNation[n].push(u); u.tier = N.age; g.stats(u); u.hp = u.mhp; u.mor = 100; u.tgt = 0; g.stop([u.id]); for (const o of g.units.values()) if (o.tgt === u.id && o.n === n) { o.tgt = 0; if (o.o.k === 'attack') g.stop([o.id]); } return did(u.c); }
    case 'colony': { const from = g.nearestCity(n, c)!, u = caravan(g, n, from.c, -1); g.go(u, { k: 'found', c, t: 0 }, c); return did(from.c); }
    case 'camp': {
      const near = builders(g, n, c).filter((u) => dist(w.geo, u.c, c) < 12), pick = near.filter((u) => ids.includes(u.id)), crew = (pick.length ? pick : near.sort((a, b) => dist(w.geo, a.c, c) - dist(w.geo, b.c, c))).slice(0, 4);
      const home = g.nearestCity(n, c)!, b = g.place(n, 'camp', c, home.id, false); for (const u of crew) if (dist(w.geo, u.c, c) > 1.8) { leaveB(g, u); g.go(u, { k: 'move', c, t: 0 }, disc(w.geo, c, 1.6).find((x) => g.canStand(x)) ?? c); } void b; return did(c);
    }
    case 'pilgrim': {
      const T = temple(g, n), to = g.cities.get(T.city)!; let k = 0; const most = 3 + T.lv; for (const x of restless(g, n)) { if (k >= most || N.pop + N.army + k >= N.cap) break; const m = Math.min(2, most - k, x.pop - 3); if (m <= 0) continue; x.pop -= m; k += m; g.grudge[x.n][n] -= 5; if (g.nations[x.n].human) g.ev.push({ k: 'lured', n: x.n, by: n, city: x.id, m }); }
      to.pop += k; did(T.c, k); g.refresh(N); g.assign(N); return '';
    }
    case 'hire': {
      const b = g.bldsOf[n].filter((x) => x.type === 'barracks' && x.prog >= 1).sort((a, z) => (ids.includes(z.id) ? 1 : 0) - (ids.includes(a.id) ? 1 : 0))[0], mix: Line[] = ['sword', 'inf', 'ranged'];
      const at = disc(w.geo, b.c, 3).filter((x) => g.canStand(x)); for (let i = 0; i < COMPANY; i++) { const l = g.tierOf(n, mix[i]) ? mix[i] : 'inf', u = g.spawn(n, l, at[i] ?? b.c); u.tier = Math.max(u.tier, N.age); g.stats(u); u.hp = u.mhp; u.hired = true; u.xp = 1; if (b.rally >= 0) g.go(u, { k: 'move', c: b.rally, t: 0 }, b.rally); } return did(b.c, COMPANY);
    }
  }
  const r = useLate(g, n, id as VerbId, c, ids); return typeof r === 'string' ? r : did(r.at, r.m);
}
function caravan(g: Game, n: number, from: number, load: number): Unit { const u = g.spawn(n, 'settler', disc(g.w.geo, from, 3).find((x) => g.canStand(x)) ?? from); u.load = load; u.stance = 1; return u; }
/** The walkers reached their new home. Returns true if this unit was carrying somebody. */
export function arrive(g: Game, u: Unit): boolean {
  if (!u.load) return false; const n = u.n, N = g.nations[n], gone = () => { g.units.delete(u.id); g.byNation[n].splice(g.byNation[n].indexOf(u), 1); };
  if (u.load === -1) { const why = g.whyNotCity(n, u.c, null, true); if (why) { u.o = { k: 'idle', c: u.c, t: 0 }; return true; } const c = u.c; gone(); const x = g.foundCity(n, c, false); x.free = 'colony'; const b = g.blds.get(x.b)!; b.prog = 1; b.hp = b.mhp; g.refresh(N); g.assign(N); return true; }
  const x = g.cities.get(u.load); if (!x || x.n !== n) { u.load = 0; g.kill(u); return true; } if (g.whyNotCity(n, u.c, x)) { u.o = { k: 'idle', c: u.c, t: 0 }; return true; }
  const c = u.c; gone(); const y = resettle(g, x, c); g.ev.push({ k: 'moved', n, city: y.id, c }); return true;
}
/** Put a settlement down somewhere else, with everybody in it. What stood in the old place is paid back. */
export function resettle(g: Game, x: City, c: number): City {
  const n = x.n, N = g.nations[n], seat = N.seat === x.id, { pop, lvl, name, first, cap, show, was, grow } = x;
  for (const b of [...g.bldsOf[n]]) if (b.city === x.id && b.id !== x.b && b.type !== 'camp') { if (!BLD[b.type].unique && b.type !== 'wall' && b.type !== 'gate') g.buildCost(n, b.type, true).forEach((v, i) => (N.res[i] += v * (b.prog < 1 ? 1 : 0.8))); b.q.forEach((q) => q.cost.forEach((v, i) => (N.res[i] += v))); g.ev.push({ k: 'raze', id: b.id, type: b.type, n, c: b.c }); g.removeB(b); }
  g.roads = g.roads.filter((r) => { if (r.a !== x.id && r.b !== x.id) return true; r.cells.forEach((q) => (g.road[q] = 0)); return false; }); g.redoRoads();
  const old = g.blds.get(x.b)!; old.q.forEach((q) => q.cost.forEach((v, i) => (N.res[i] += v))); g.ev.push({ k: 'raze', id: old.id, type: 'city', n, c: old.c }); g.removeB(old); g.cities.delete(x.id); N.cities--;
  const y = g.foundCity(n, c, cap); if (seat) N.seat = y.id; Object.assign(y, { pop, lvl, name, first, show, was, grow }); for (const k of g.bldsOf[n]) if (k.city === x.id) k.city = y.id; const b = g.blds.get(y.b)!; b.prog = 1; b.mhp = g.hpOf(b); b.hp = b.mhp; g.territory(); g.refresh(N); g.assign(N); return y;
}
/** Trees go, whoever stood among them is hurt and seen, and the ground is richer afterwards. Returns how many cells burnt. */
export function burnWoods(g: Game, n: number, c: number): number {
  const w = g.w; let k = 0; const D = disc(w.geo, c, BURN_R); for (const x of D) if (w.feat[x] === F_TREES) { w.feat[x] = F_NONE; g.soil[x] |= ASHES; k++; }
  for (const u of [...g.units.values()]) if (!u.in && !u.sky && LINES[u.line].domain === 'land' && dist(w.geo, u.c, c) <= BURN_R + 0.4 && u.n !== n && g.hostile(n, u.n)) { u.hp -= u.mhp * 0.4; u.mor -= 45; u.loud = g.t; u.still = 0; u.hit = g.t; if (u.hp <= 0) g.kill(u, n); }
  for (const b of [...g.blds.values()]) if (b.n !== n && g.hostile(n, b.n) && dist(w.geo, b.c, c) <= BURN_R + 0.6 && b.type !== 'city') { b.hp -= b.mhp * 0.3; b.hit = g.t; b.sus = b.sus ?? -999; if (b.hp <= 0) { g.ev.push({ k: 'raze', id: b.id, type: b.type, n: b.n, c: b.c }); g.removeB(b); } }
  reRich(g, D); return k;
}
/** The land changed: count again what the workplaces around it can bring in. */
export function reRich(g: Game, cells: number[]) { const S = new Set<number>(); for (const c of cells) for (const x of disc(g.w.geo, c, 2)) if (g.bAt[x]) S.add(g.bAt[x]); for (const id of S) { const b = g.blds.get(id); if (b && BLD[b.type].res !== undefined) b.rich = g.richness(b.n, BLD[b.type], b.c); } }
/** How good one cell is for fields. */
export const fertile = (g: Game, c: number) => { const s = g.soil[c], w = g.w; if (w.land[c] < 0 || w.rough[c]) return 0; let f = FERTILE[w.biome[c]]; if (s & WATERED) f = Math.max(f, 1); if (s & ASHES) f = Math.max(f, 0.45) + 0.25; return f; };

// ───────────── canals
/** A canal cell needs the sea, a lake, or another canal cell next to it. */
export function wetNext(g: Game, c: number, line: number[] = []): boolean { for (let k = 0; k < 6; k++) { const m = g.w.geo.nb[c * 6 + k]; if (m >= 0 && (g.w.land[m] < 0 || g.fk[m] === 5 || line.includes(m))) return true; } return false; }
export function water(g: Game) { const was = g.soil.slice(); for (let c = 0; c < g.soil.length; c++) g.soil[c] &= ~WATERED; for (const F of g.field.values()) if (F.k === 'canal') for (const x of disc(g.w.geo, F.c, CANAL_REACH)) g.soil[x] |= WATERED; const ch: number[] = []; for (let c = 0; c < was.length; c++) if (was[c] !== g.soil[c]) ch.push(c); if (ch.length) reRich(g, ch); }

// ───────────── between nations
/** Would this enemy pay to be left alone? */
export function whyNotTribute(g: Game, n: number, o: number): string {
  if (!mastered(g, n, 'tribute')) return 'Not one of your Masteries'; if (g.tributes.some((t) => !t.pirate && t.from === o && t.to === n)) return 'They pay you already'; if (!g.pair(n, o).war) return 'Only from an enemy'; if (g.t - g.pair(n, o).since < 60) return 'The war has barely begun';
  const A = g.nations[n], B = g.nations[o], hurt = g.citiesOf(o).some((c) => { const b = g.blds.get(c.b)!; return b.hp < b.mhp * 0.35; }); return hurt || B.power < A.power * 0.6 || g.citiesOf(n).some((c) => c.was === o) ? '' : 'They are not beaten yet';
}
export function takeTribute(g: Game, n: number, o: number, force = false): boolean {
  if (!force && whyNotTribute(g, n, o)) return false; g.tributes = g.tributes.filter((t) => !(t.from === o && t.to === n)); g.tributes.push({ from: o, to: n, until: g.t + TRIBUTE_TIME }); makePeace(g, n, o); const p = g.pair(n, o); p.truce = Math.max(p.truce, g.t + TRIBUTE_TIME); g.grudge[o][n] -= 6; g.ev.push({ k: 'tribute', from: o, to: n, on: true }); return true;
}
/** Technologies one side could learn from the other. */
export const lessons = (g: Game, from: number, to: number): number[] => { const o: number[] = []; TECHS.forEach((t, i) => { if (g.nations[from].techs[i] && !g.nations[to].techs[i] && t.age <= g.nations[to].age) o.push(i); }); return o; };
/** What a pupil pays for a lesson: the good it has most of. */
export function feeOf(g: Game, to: number, i: number): { res: number; amt: number } { const N = g.nations[to]; let r = FOOD, v = -1; for (let k = 0; k < NRES - 1; k++) { if (k === KNOW || RES_DEFS[k].age > N.age) continue; const x = N.res[k] * RES_DEFS[k].value; if (x > v) { v = x; r = k; } } const worth = TECHS[i].cost.reduce((s, x, k) => s + x * RES_DEFS[k].value, 0) * 0.7; return { res: r, amt: Math.round(worth / RES_DEFS[r].value / 5) * 5 }; }
export function whyNotTeach(g: Game, n: number, o: number, i: number): string {
  if (!mastered(g, n, 'selltech')) return 'Not one of your Masteries'; const p = g.pair(n, o); if (!p.met) return 'You have not met'; if (p.war) return 'Not during a war'; const r = Math.ceil((g.nations[n].rest[`teach${o}`] ?? 0) - g.t); if (r > 0) return `They are still learning. Again in ${r} s`; if (!lessons(g, n, o).includes(i)) return 'They know that'; const f = feeOf(g, o, i); return g.nations[o].res[f.res] >= f.amt ? '' : 'They cannot pay for it'; }
export function teach(g: Game, n: number, o: number, i: number): boolean {
  if (whyNotTeach(g, n, o, i)) return false; const f = feeOf(g, o, i), A = g.nations[n], B = g.nations[o]; B.res[f.res] -= f.amt; A.res[f.res] += f.amt; A.rest[`teach${o}`] = g.t + TEACH_REST; g.gainTech(B, i); g.grudge[o][n] = Math.min(45, g.grudge[o][n] + 14); g.op[o][n] = Math.min(100, g.op[o][n] + 6); g.ev.push({ k: 'lesson', from: n, to: o, tech: i, res: f.res, amt: f.amt }); return true;
}
export const copyCost = (g: Game, n: number, i: number) => { const c = zeros(); c[KNOW] = Math.round((TECHS[i].cost.reduce((s, x, k) => s + x * RES_DEFS[k].value, 0) * 0.3 * g.costK(n)) / 5) * 5; return c; };
export function whyNotCopy(g: Game, n: number, o: number, i: number): string {
  if (!mastered(g, n, 'school')) return 'Not one of your Masteries'; const p = g.pair(n, o); if (!p.met) return 'You have not met'; if (p.war) return 'Not during a war'; const r = Math.ceil((g.nations[n].rest.copy ?? 0) - g.t); if (r > 0) return `Again in ${r} s`; if (!lessons(g, o, n).includes(i)) return 'Nothing to copy'; return g.can(n, copyCost(g, n, i)) ? '' : 'Not enough knowledge'; }
export function copy(g: Game, n: number, o: number, i: number): boolean {
  if (whyNotCopy(g, n, o, i)) return false; g.pay(n, copyCost(g, n, i)); g.nations[n].rest.copy = g.t + COPY_REST; const back = lessons(g, n, o); g.gainTech(g.nations[n], i); let gave = -1; if (back.length) { gave = g.rng.pick(back); g.gainTech(g.nations[o], gave); } g.ev.push({ k: 'copied', n, from: o, tech: i, gave }); return true;
}

// ───────────── every second
/** Free towns grow and send goods; vassals send squads; camps rise; companies want their wages. */
export function masteryTick(g: Game) {
  lateTick(g);
  for (const t of [...g.tributes]) { if (t.pirate) continue; const A = g.nations[t.from], B = g.nations[t.to]; if (g.t >= t.until || !A.alive || !B.alive || g.pair(t.from, t.to).war) { g.tributes.splice(g.tributes.indexOf(t), 1); if (!t.cut) g.ev.push({ k: 'tribute', from: t.from, to: t.to, on: false }); continue; } for (let r = 0; r < NRES - 1; r++) { const v = Math.min(A.res[r], A.gross[r] * (t.cut ?? TRIBUTE_CUT)); A.res[r] -= v; B.res[r] += v; } }
  for (const c of g.cities.values()) if (c.free) {
    const N = g.nations[c.n], b = g.blds.get(c.b)!; if (g.citiesOf(c.n).every((x) => x.free)) { c.free = undefined; g.refresh(N); g.assign(N); continue; }
    if (b.prog < 1) continue; const cap = [7, 12, 20][c.lvl - 1]; if (c.pop < cap && g.t - b.hit > 12) { c.grow += 0.03; if (c.grow >= 1) { c.grow = 0; c.pop++; if (c.free === 'colony' && c.lvl === 1 && c.pop >= 7) { c.lvl = 2; g.rehp(b); g.terrDirty = true; g.ev.push({ k: 'level', n: c.n, city: c.id, lvl: 2 }); } } }
    if (c.free === 'vassal') { c.levy = (c.levy ?? 0) + 1; if (c.levy >= VASSAL_LEVY && N.pop + N.army < N.cap && g.t - b.hit > 15) { c.levy = 0; const l = (['sword', 'inf', 'ranged'] as Line[]).filter((x) => g.tierOf(c.n, x)), u = g.spawn(c.n, g.rng.pick(l), disc(g.w.geo, c.c, 3).find((x) => g.canStand(x)) ?? c.c); N.army++; g.ev.push({ k: 'levy', n: c.n, city: c.id, id: u.id, c: u.c }); } }
  }
  for (const b of [...g.blds.values()]) if (b.type === 'camp') {
    const near = g.byNation[b.n].filter((u) => (FOOT.includes(u.line) || u.line === 'eng') && u.rout <= 0 && dist(g.w.geo, u.c, b.c) < 2.6);
    if (b.prog < 1) { b.crew = 0; b.prog = Math.min(1, b.prog + near.length * 0.045); b.hp = Math.min(b.mhp, b.hp + b.mhp * near.length * 0.04); if (near.length) b.idle = 0; if (!near.length && g.t - b.born > 60) { g.ev.push({ k: 'raze', id: b.id, type: b.type, n: b.n, c: b.c }); g.removeB(b); continue; } if (b.prog >= 1) g.ev.push({ k: 'built', id: b.id, n: b.n, type: 'camp', c: b.c }); }
    else { const o = g.owner[b.c]; if (o >= 0 && o !== b.n && !g.hostile(b.n, o) && !g.pair(b.n, o).ally) { g.ev.push({ k: 'raze', id: b.id, type: b.type, n: b.n, c: b.c }); g.removeB(b); } } // peace: the camp is struck
  }
  for (const N of g.nations) if (N.alive) { const H = g.byNation[N.id].filter((u) => u.hired); if (!H.length) continue; const w = H.length * WAGE * (1 + (N.age - 4) * 0.25); if (N.res[FOOD] >= w) { N.res[FOOD] -= w; N.owed = 0; } else { N.owed = (N.owed ?? 0) + 1; if (N.owed > 12) { for (const u of H) { g.units.delete(u.id); g.byNation[N.id].splice(g.byNation[N.id].indexOf(u), 1); } N.owed = 0; g.ev.push({ k: 'quit', n: N.id, m: H.length }); } } }
}
/** Goods a free town sends to the nation it belongs to, per second. */
export function dues(g: Game, c: City): number[] { const o = zeros(); if (!c.free || g.blds.get(c.b)!.prog < 1) return o; const k = c.pop * (c.free === 'colony' ? 0.17 : 0.13), a = g.nations[c.n].age, own = [FOOD, WOOD, STONE, KNOW, IRON].filter((r) => RES_DEFS[r].age <= a), one = own[c.id % own.length]; o[FOOD] += k * 0.5; o[WOOD] += k * 0.4; o[one] += (k * 0.7) / RES_DEFS[one].value; return o; }
/** Is there a camp of ours here to eat and rest in? */
export const inCamp = (g: Game, u: Unit) => { if (!mastered(g, u.n, 'camp')) return false; for (const b of g.bldsOf[u.n]) if (b.type === 'camp' && b.prog >= 1 && dist(g.w.geo, b.c, u.c) < CAMP_R) return true; return false; };
export const beastK = (g: Game, n: number) => (n < g.count ? Math.pow(TIER_POWER, g.nations[n].age - 1) * 1.15 : 1);
export type { Building };
