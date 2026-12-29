// War by other means: spies who steal, wreck and stir up trouble, and fields burnt so that an invader finds nothing.
import { TECHS } from '../data/techs';
import { KNOW } from '../data/base';
import { BLD } from '../data/buildings';
import { LINES } from '../data/units';
import { dist } from './geo';
import { SACK_REST } from './raid';
import { isWall } from './works';
import type { Game } from './game';
import type { Building, City, Unit } from './types';

/** How many a nation may keep, seconds of work inside, seconds of lying low afterwards, seconds a burnt land stays bare. */
export const SPY_MAX = 3, SPY_WORK = 10, SPY_REST = 25, ASH = 240;
const SCHOOLS = ['university', 'library', 'lab', 'palace'];
export const loot = (g: Game, n: number, o: number) => { const l: number[] = []; TECHS.forEach((t, i) => { if (g.nations[o].techs[i] && !g.nations[n].techs[i] && t.age <= g.nations[n].age) l.push(i); }); return l; };
export type Job = 'tech' | 'know' | 'sabotage' | 'unrest';
export function jobAt(g: Game, n: number, b: Building): Job { return b.type === 'city' ? 'unrest' : SCHOOLS.includes(b.type) ? (loot(g, n, b.n).length ? 'tech' : 'know') : 'sabotage'; }
export function whyNotSpy(g: Game, n: number, b: Building): string {
  if (b.n === n) return 'That is your own'; if (b.prog < 1 || isWall(b.type)) return 'Nothing for a spy there'; return g.pair(n, b.n).ally ? 'They are your allies' : '';
}
/** Chance of being caught, before the dice. Their own spies make it much harder; practice helps. */
export function risk(g: Game, u: Unit, b: Building): number {
  let k = 0.26 + (b.type === 'lab' || b.type === 'palace' || b.type === 'silo' ? 0.12 : 0) + g.mod(b.n, 'city_hp') * 0; for (const e of g.byNation[b.n]) if (e.line === 'spy' && dist(g.w.geo, e.c, b.c) < 9) { k += 0.28; break; } return Math.max(0.06, Math.min(0.85, k - u.xp * 0.07));
}
export function doJob(g: Game, u: Unit, b: Building) {
  const o = b.n, job = jobAt(g, u.n, b), N = g.nations[u.n], V = g.nations[o], say = (what: Job | 'caught', tech = -1, amt = 0) => g.ev.push({ k: 'spy', n: u.n, from: o, id: b.id, type: b.type, c: b.c, what, tech, amt });
  u.o = { k: 'idle', c: u.c, t: 0 }; u.path = []; u.dest = u.c; u.ab = g.t + SPY_REST;
  if (g.rng.next() < risk(g, u, b)) { say('caught'); g.grudge[o][u.n] -= 14; g.kill(u, o); return; }
  u.xp = Math.min(3, u.xp + 0.6);
  if (job === 'tech') { const l = loot(g, u.n, o), i = g.rng.pick(l); g.gainTech(N, i); say(job, i); }
  else if (job === 'know') { const a = Math.min(V.res[KNOW] * 0.12, 60 + V.age * 45); V.res[KNOW] -= a; N.res[KNOW] += a; say(job, -1, Math.round(a)); }
  else if (job === 'unrest') { const c = g.cities.get(b.city) ?? [...g.cities.values()].find((x) => x.b === b.id); if (c) c.unrest = Math.max(c.unrest, c.cap ? 25 : 40); say(job); }
  else { b.idle = g.t + SACK_REST; b.hp = Math.max(b.mhp * 0.12, b.hp - b.mhp * 0.35); b.q.shift(); if (b.type === 'silo' && b.ms > 0) b.ms--; say(job); }
}
/** Once a second: a good nose finds guerrillas behind closed doors. */
export function sniff(g: Game, u: Unit) {
  for (let n = 0; n < g.count; n++) if (g.hostile(u.n, n)) for (const e of g.byNation[n]) if (e.in && dist(g.w.geo, e.c, u.c) < 5) { const b = g.blds.get(e.in); if (!b) continue; if (g.t - (b.sus ?? -999) > 45) g.ev.push({ k: 'sniffed', n: u.n, id: b.id, c: b.c }); b.sus = g.t; }
}

// ───────────── scorched earth
export function whyNotScorch(g: Game, c: City): string {
  if (c.free) return 'They rule themselves'; if (c.ash > g.t) return 'Already burnt'; const b = g.blds.get(c.b)!; let foe = false; for (let n = 0; n < g.count && !foe; n++) if (g.hostile(c.n, n)) foe = g.byNation[n].some((u) => !LINES[u.line].civilian && dist(g.w.geo, u.c, c.c) < 11);
  if (!foe && b.hp > b.mhp * 0.9) return 'Only when an enemy army is close'; return g.bldsOf[c.n].some((x) => x.city === c.id && burns(x)) ? '' : 'Nothing left to burn';
}
const burns = (b: Building) => BLD[b.type].res !== undefined && !BLD[b.type].perNation && b.type !== 'city';
/** Burn every workplace of the town. Whoever marches in starves. */
export function scorch(g: Game, c: City): boolean {
  if (whyNotScorch(g, c)) return false; const n = c.n; for (const b of [...g.bldsOf[n]]) if (b.city === c.id && burns(b)) { g.ev.push({ k: 'raze', id: b.id, type: b.type, n, c: b.c }); g.removeB(b); }
  c.ash = g.t + ASH; c.ashBy = n; g.ev.push({ k: 'scorch', n, city: c.id, c: c.c }); g.refresh(g.nations[n]); g.assign(g.nations[n]); return true;
}
/** Is this unit marching through land burnt against it? */
export function barren(g: Game, u: Unit): boolean { const c = g.ownCity[u.c] ? g.cities.get(g.ownCity[u.c]) : undefined; return !!c && c.ash > g.t && u.n !== c.ashBy && g.hostile(u.n, c.ashBy); }
