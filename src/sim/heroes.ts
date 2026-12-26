// Commanders: hiring, armies, experience, objects, and the treasures hidden around the planet.
import { zeros, type Bag, ADMIN } from '../data/base';
import { CIVS } from '../data/civs';
import { ARMY_MAX, HERO_BACK, HERO_COST, HERO_MAX, HERO_NAMES, HERO_XP, ITEM, SHOWCASE, SPEC, SPECS, TREASURES, isTreasure, itemSlots, lvlEff, specK, type ArmyEff, type ArmyKey } from '../data/heroes';
import { LINES } from '../data/units';
import type { Game } from './game';
import { disc, dist } from './geo';
import type { Building, City, Hero, Nation, Unit } from './types';
import { F_NONE } from './world';

export function heroCost(g: Game, n: number): Bag { const c = zeros(), k = g.nations[n].heroes.length; c[ADMIN] = Math.round(((HERO_COST[k] ?? 0) * g.costK(n)) / 5) * 5; return c; }
export function whyNotHire(g: Game, n: number): string { const N = g.nations[n]; if (N.heroes.length >= HERO_MAX) return 'Three is the most a nation can have'; if (!g.capital(n)) return 'Needs a city'; return g.can(n, heroCost(g, n)) ? '' : 'Not enough administration'; }
export function hire(g: Game, n: number, spec: string): Hero | null {
  if (whyNotHire(g, n) || !SPEC[spec]) return null; g.pay(n, heroCost(g, n)); return enlist(g, n, spec, g.capital(n)!.c);
}
/** Create a commander at a place, free of charge. Also used for generals in old saves. */
export function enlist(g: Game, n: number, spec: string, c: number, unit?: Unit): Hero {
  const N = g.nations[n], names = HERO_NAMES[CIVS[N.civ].id], h: Hero = { id: g.nextId++, name: names.find((x) => !N.heroes.some((o) => o.name === x)) ?? names[0], spec, xp: 0, lv: 1, items: [], u: 0, back: 0, wins: 0, s: {} };
  N.heroes.push(h); if (unit) { unit.hero = h.id; h.u = unit.id; tally(h); } else arrive(g, n, h, c); g.ev.push({ k: 'hero', n, id: h.id, what: 'hired', by: -1, c }); return h;
}
function arrive(g: Game, n: number, h: Hero, c: number) { const at = disc(g.w.geo, c, 3.2).find((x) => g.canStand(x)) ?? c, u = g.spawn(n, 'general', at); u.hero = h.id; h.u = u.id; h.back = 0; tally(h); g.stats(u); u.hp = u.mhp; }
export const heroOf = (g: Game, n: number, id: number): Hero | undefined => (id ? g.nations[n]?.heroes.find((h) => h.id === id) : undefined);
export const heroUnit = (g: Game, h: Hero): Unit | undefined => (h.u ? g.units.get(h.u) : undefined);
export const armyOf = (g: Game, n: number, id: number): Unit[] => (id ? g.byNation[n].filter((u) => u.led === id) : []);
/** Everything a commander adds, in one sum. */
export function tally(h: Hero) {
  const s: ArmyEff = {}, add = (e: ArmyEff, k = 1) => { for (const x in e) s[x as ArmyKey] = (s[x as ArmyKey] ?? 0) + e[x as ArmyKey]! * k; };
  add(SPEC[h.spec].eff, specK(h.lv)); add(lvlEff(h.lv)); for (const i of h.items) if (ITEM[i]) add(ITEM[i].army); h.s = s;
}
export const canJoin = (u: Unit) => LINES[u.line].domain === 'land' && !u.hero && u.line !== 'scout' && u.line !== 'settler' && u.line !== 'beast' && u.line !== 'general';
/** Put squads under a commander. Returns how many found a place. */
export function join(g: Game, h: Hero, n: number, ids: number[]): number {
  let room = ARMY_MAX - armyOf(g, n, h.id).length, k = 0;
  for (const i of ids) { const u = g.units.get(i); if (!u || u.n !== n || !canJoin(u) || u.led === h.id || room <= 0) continue; u.led = h.id; room--; k++; }
  return k;
}
export function leave(g: Game, ids: number[]) { for (const i of ids) { const u = g.units.get(i); if (u) { u.led = 0; u.near = false; } } }
/** The effects a squad feels from its commander right now. */
export function lead(g: Game, u: Unit): ArmyEff | null { if (u.hero) return heroOf(g, u.n, u.hero)?.s ?? null; return u.led && u.near ? heroOf(g, u.n, u.led)?.s ?? null : null; }

export function gainXp(g: Game, n: number, id: number, amt: number) {
  const h = heroOf(g, n, id); if (!h) return; h.xp += amt;
  while (h.lv < HERO_XP.length && h.xp >= HERO_XP[h.lv]) { h.lv++; tally(h); const u = heroUnit(g, h); if (u) { const f = u.hp / u.mhp; g.stats(u); u.hp = u.mhp * Math.min(1, f + 0.3); } g.ev.push({ k: 'hero', n, id: h.id, what: 'level', by: -1, c: u?.c ?? -1 }); }
}
/** Experience for whoever led the squad that did it. */
export function credit(g: Game, src: Unit | undefined, amt: number, win = false) { if (!src || src.n >= g.count) return; const id = src.hero || (src.near ? src.led : 0); if (!id) return; gainXp(g, src.n, id, amt); if (win) { const h = heroOf(g, src.n, id); if (h) h.wins++; } }

export function heroFell(g: Game, u: Unit, by: number) {
  const N = g.nations[u.n], h = heroOf(g, u.n, u.hero); if (!h) return; h.u = 0; h.back = HERO_BACK;
  for (const o of g.byNation[u.n]) if (o.led === h.id) { if (o.near) o.mor = Math.max(3, o.mor - 38); o.near = false; }
  if (by >= 0 && by < g.count) { const prize = h.items.find(isTreasure); if (prize) { h.items.splice(h.items.indexOf(prize), 1); tally(h); g.nations[by].vault.push(prize); g.ev.push({ k: 'item', n: by, item: prize, how: 'taken', c: u.c, from: N.id }); } }
  g.ev.push({ k: 'hero', n: u.n, id: h.id, what: 'fell', by, c: u.c });
}
/** A fallen nation's treasures go to whoever ended it. */
export function plunder(g: Game, from: number, by: number) {
  const N = g.nations[from], T = [...N.vault, ...N.heroes.flatMap((h) => h.items)].filter(isTreasure); N.vault = []; N.heroes = []; if (by < 0 || by >= g.count) return; for (const i of T) { g.nations[by].vault.push(i); g.ev.push({ k: 'item', n: by, item: i, how: 'taken', c: -1, from }); }
}

// ───────────── objects
export type Place = { hero?: number; city?: number };
export function whyNotGive(g: Game, n: number, item: string, to: Place): string {
  const N = g.nations[n]; if (to.hero) { const h = heroOf(g, n, to.hero); if (!h) return 'Nobody there'; if (h.items.length >= itemSlots(h.lv)) return `Carries all ${h.name} can. Level ${h.lv < 2 ? 2 : 4} adds a place`; if (h.items.includes(item)) return 'Already carries one'; }
  if (to.city) { const c = g.cities.get(to.city); if (!c || c.n !== n) return 'Not your city'; if (!isTreasure(item)) return 'Only treasures are worth showing'; if (c.show) return `${c.name} already shows a treasure`; if (!g.bldsOf[n].some((b) => b.city === c.id && b.prog >= 1 && SHOWCASE.includes(b.type))) return 'Needs a temple or a university'; }
  return N.vault.includes(item) ? '' : 'Not in your treasury';
}
export function give(g: Game, n: number, item: string, to: Place): boolean {
  if (whyNotGive(g, n, item, to)) return false; const N = g.nations[n]; N.vault.splice(N.vault.indexOf(item), 1);
  if (to.hero) { const h = heroOf(g, n, to.hero)!; h.items.push(item); tally(h); } else { g.cities.get(to.city!)!.show = item; g.refresh(N); } return true;
}
/** Back to the treasury. */
export function takeBack(g: Game, n: number, from: Place, item: string): boolean {
  const N = g.nations[n]; if (from.hero) { const h = heroOf(g, n, from.hero), i = h?.items.indexOf(item) ?? -1; if (i < 0) return false; h!.items.splice(i, 1); tally(h!); } else { const c = g.cities.get(from.city!); if (!c || c.n !== n || c.show !== item) return false; c.show = ''; g.refresh(N); }
  N.vault.push(item); return true;
}
export function itemCost(g: Game, n: number, id: string): Bag { const d = ITEM[id], k = (1 + Math.max(0, g.nations[n].age - (d.age ?? 1)) * 0.2) * g.costK(n); return (d.cost ?? zeros()).map((v, i) => Math.round((v * (i === ADMIN ? 1 : k)) / 5) * 5); }
export function whyNotCraft(g: Game, b: Building, id: string): string { const d = ITEM[id]; if (!d?.at || d.at !== b.type) return 'Not made here'; if (b.prog < 1) return 'Not finished'; if (g.nations[b.n].age < d.age!) return `Needs age ${d.age}`; if (b.pj) return 'Busy with something else'; return g.can(b.n, itemCost(g, b.n, id)) ? '' : 'Not enough resources'; }
export function craft(g: Game, b: Building, id: string): boolean { if (whyNotCraft(g, b, id)) return false; g.pay(b.n, itemCost(g, b.n, id)); b.pj = `item:${id}`; b.pp = 0; return true; }

// ───────────── treasures on the map
/** Twelve places, away from everybody's home. The closer ones are free to take; the rest are guarded. */
export function hideTreasures(g: Game) {
  const w = g.w, big = (c: number) => w.landSize[w.land[c]] >= 60, homes = [...g.cities.values()].map((c) => c.c), at: number[] = [];
  const cells = g.rng.shuffle(Array.from({ length: w.n }, (_, i) => i).filter((c) => g.canStand(c) && !w.rough[c] && w.rare[c] < 0 && big(c) && g.owner[c] < 0)), far = (c: number) => Math.min(99, ...homes.map((h) => dist(w.geo, h, c)));
  for (const gap of [9, 6, 4]) for (const c of cells) { if (at.length >= TREASURES.length) break; const d = far(c); if (d < 9 || (gap > 4 && at.some((o) => dist(w.geo, o, c) < gap)) || at.includes(c)) continue; at.push(c); }
  at.sort((a, b) => far(a) - far(b)); const items = g.rng.shuffle([...TREASURES]);
  g.hoards = at.map((c, i) => { w.feat[c] = F_NONE; const guard = i < 4 ? 0 : i < 9 ? 2 : 3; for (let k = 0; k < guard; k++) { const s = disc(w.geo, c, 1.8).filter((x) => g.canStand(x)), u = g.spawn(g.wild, 'beast', s[(k * 2 + 1) % s.length] ?? c); u.guard = c + 1; u.tier = i < 9 ? 2 : 3; u.stance = 0; g.stats(u); u.mhp *= i < 9 ? 1.7 : 2.3; u.hp = u.mhp; } return { c, item: items[i], guard }; });
}
export const guards = (g: Game, c: number) => g.byNation[g.wild].filter((u) => u.guard === c + 1);
/** Once a second: recoveries, who is near their commander, and who reached a treasure. */
export function heroTick(g: Game) {
  for (const N of g.nations) if (N.alive) for (const h of N.heroes) {
    if (!h.u) { if (--h.back <= 0) { const c = g.capital(N.id); if (c) { arrive(g, N.id, h, c.c); g.ev.push({ k: 'hero', n: N.id, id: h.id, what: 'back', by: -1, c: c.c }); } } }
  }
  for (const H of [...g.hoards]) {
    let who: Unit | null = null; for (let n = 0; n < g.count && !who; n++) for (const u of g.byNation[n]) if (LINES[u.line].domain === 'land' && !LINES[u.line].civilian && u.rout <= 0 && dist(g.w.geo, u.c, H.c) < 1.05) { if (!who || u.hero) who = u; }
    if (!who || guards(g, H.c).length) continue; g.hoards.splice(g.hoards.indexOf(H), 1); const h = heroOf(g, who.n, who.hero || who.led); g.nations[who.n].vault.push(H.item);
    if (h) { gainXp(g, who.n, h.id, 20); if (h.items.length < itemSlots(h.lv)) give(g, who.n, H.item, { hero: h.id }); } g.ev.push({ k: 'item', n: who.n, item: H.item, how: 'found', c: H.c, from: -1 });
  }
}
export function bestSpec(g: Game, n: Nation): string { const used = n.heroes.map((h) => h.spec), us = g.byNation[n.id], cav = us.filter((u) => u.line === 'cav' || u.line === 'light').length, rng = us.filter((u) => u.line === 'ranged').length; const v = SPECS.map((s) => ({ s, v: g.rng.next() + (used.includes(s.id) ? -3 : 0) + (s.id === 'siege' ? 0.6 : s.id === 'riders' ? (cav / Math.max(1, us.length)) * 3 : s.id === 'archer' ? (rng / Math.max(1, us.length)) * 2 : s.id === 'shield' ? 0.4 : 0) })); return v.sort((a, b) => b.v - a.v)[0].s.id; }
export type { City };
