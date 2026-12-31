// The whole match as plain JSON. The planet itself is rebuilt from its seed.
import { PROJ } from '../data/policy';
import { CIVS } from '../data/civs';
import { FOOD } from '../data/base';
import { FIELD_IX, type FieldKind } from '../data/field';
import { ground } from './ramparts';
import { isWall } from './works';
import { enlist, hideTreasures, tally } from './heroes';
import { Game } from './game';
import { chapterOf } from './mission';
import type { Settings } from './types';

export const SAVE_VERSION = 2;
const rle = (a: ArrayLike<number>): number[] => { const o: number[] = []; let p = a[0], k = 0; for (let i = 0; i < a.length; i++) { if (a[i] === p) k++; else { o.push(p, k); p = a[i]; k = 1; } } o.push(p, k); return o; };
const unrle = (o: number[], into: Uint8Array) => { let i = 0; for (let k = 0; k < o.length; k += 2) { into.fill(o[k], i, i + o[k + 1]); i += o[k + 1]; } };
const r4 = (_: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);

export interface SaveMeta { mission?: string; name: string; civ: string; age: number; t: number; at: number; diff: string; size: string; }
export function toSave(g: Game): string {
  return JSON.stringify({
    v: SAVE_VERSION, sc: 1, s: { ...g.s, civs: g.nations.slice(0, g.count).map((n) => n.civ) }, t: g.t, tick: g.tick, id: g.nextId, rng: g.rng.s, n: g.nations, u: [...g.units.values()], b: [...g.blds.values()], c: [...g.cities.values()],
    p: g.pairs, op: g.op, gr: g.grudge, of: g.offers, un: g.un, win: g.win, uq: g.uniq, l: g.lairs, ex: g.explored.map(rle), f: rle(g.w.feat), rd: g.roads, cut: [...g.cutAt], ho: g.hoards, ch: g.choices, gp: g.groups, fw: [...g.field.values()], dg: g.digs, ms: g.mission?.s, so: rle(g.soil), tr: g.tributes, le: g.league, lt: g.leagueT, ca: g.countAt, st: g.storms,
  }, r4);
}
export function meta(g: Game): SaveMeta { const n = g.nations[g.me]; return { mission: g.s.mission, name: g.mission ? g.mission.def.title : CIVS[n.civ].name, civ: CIVS[n.civ].id, age: n.age, t: g.t, at: Date.now(), diff: g.s.diff, size: g.s.size }; }
/** Matches from before settlements had levels and administration existed. */
interface Old { n: Record<string, unknown>[]; b: { type: string; n: number }[]; u: { line: string }[]; c: { pop: number; cap: boolean }[]; }
function old1(d: Old) {
  for (const n of d.n) { for (const k of ['res', 'rate', 'gross', 'jobs', 'slots', 'trade', 'weight'] as const) (n[k] as number[]).push(k === 'res' ? 80 : k === 'weight' ? 2 : 0); Object.assign(n, { builders: 0, proj: {}, gov: 'chiefdom', govT: 0, dec: '', decT: 0, councilT: 0 }); const t = n.tiers as Record<string, number>; if (t.inf > 1) t.sword = t.inf; if (t.cav >= 3) t.light = t.cav; if (t.ship >= 5) t.capital = t.ship; if (t.fighter) t.carrier = t.fighter; if ((n.space as number) > 0 || d.b.some((b) => b.type === 'space' && b.n === n.id)) (n.proj as Record<string, boolean>).spaceflight = true; }
  for (const b of d.b) Object.assign(b, { lv: 1, up: -1, pj: '', pp: 0, ms: 0 }); for (const c of d.c) Object.assign(c, { lvl: c.pop >= 16 || (c.cap && c.pop >= 12) ? 3 : 2, up: -1 }); for (const u of d.u) Object.assign(u, { home: 0, fuel: 0, down: false });
}
/** Matches from when scholars worked in Libraries: those become Universities, and a city keeps one as its Library where it already had a University. */
function schools(g: Game) {
  for (const c of g.cities.values()) { const own = [...g.blds.values()].filter((b) => b.city === c.id), had = own.some((b) => b.type === 'university'); let kept = false;
    for (const b of own) if (b.type === 'library') { if (b.pj) { b.pj = ''; b.pp = 0; } if (had && !kept && b.prog >= 1) { kept = true; b.workers = 0; } else b.type = 'university'; } }
}
export function fromSave(text: string): Game {
  const d = JSON.parse(text); if (d.v === 1) old1(d); else if (d.v !== SAVE_VERSION) throw new Error('This save is from another version.');
  if (d.s.mission && (!chapterOf(d.s.mission) || (chapterOf(d.s.mission)!.ch.rev ?? 0) !== d.ms?.rev)) throw new Error('This chapter has changed since the save. Please start it again.');
  const g = new Game({ gen: 1, ...d.s } as Settings); if (g.mission) g.mission.s = d.ms;
  g.t = d.t; g.tick = d.tick; g.nextId = d.id; g.rng.s = d.rng; g.nations = d.n; g.pairs = d.p; g.op = d.op; g.grudge = d.gr; g.offers = d.of; g.un = d.un; g.win = d.win; g.uniq = d.uq; g.lairs = d.l;
  for (const l of g.lairs) if (l.next === null) l.next = 1e9;
  unrle(d.f, g.w.feat); d.ex.forEach((e: number[], i: number) => unrle(e, g.explored[i]));
  for (const n of g.nations) { n.heroes ??= []; n.vault ??= []; n.mastery ??= []; n.rest ??= {}; n.turns ??= []; n.ageAt ??= d.t ?? 0; n.wants ??= {}; for (const r of n.routes) { r.r ??= FOOD; r.p ??= FOOD; } }
  for (const u of d.u) { u.led ??= 0; u.hero ??= 0; u.near ??= false; u.fort ??= 0; u.guard ??= 0; u.dug ??= 0; u.dig ??= -99; u.in ??= 0; u.hid ??= false; u.loud ??= -99; u.amb ??= 0; u.sky ??= 0; u.jam ??= 0; g.units.set(u.id, u); g.byNation[u.n].push(u); }
  for (const b of d.b) { b.crew ??= 0; if (b.pj && !b.pj.startsWith('item:') && !PROJ[b.pj]) { b.pj = ''; b.pp = 0; } g.blds.set(b.id, b); g.bldsOf[b.n].push(b); g.bAt[b.c] = b.id; if (g.w.land[b.c] >= 0) g.blocked[b.c] = 1; if (isWall(b.type)) g.wall[b.c] = b.type === 'gate' ? 2 : 1; b.q = b.q.filter((q: { line: string }) => q.line !== 'general'); }
  for (const c of d.c) { c.wl ??= 0; c.gap ??= 0; c.job ??= ''; c.jp ??= 0; c.jl ??= 0; c.show ??= ''; c.blk ??= 0; c.ash ??= 0; c.ashBy ??= -1; g.cities.set(c.id, c); }
  for (const f of d.fw ?? []) { g.field.set(f.c, f); g.fk[f.c] = FIELD_IX[f.k as FieldKind]; } g.digs = d.dg ?? []; if (d.so) unrle(d.so, g.soil); g.tributes = d.tr ?? []; g.league = d.le ?? null; g.leagueT = d.lt ?? 0; g.countAt = d.ca ?? 0; g.storms = d.st ?? [];
  g.roads = d.rd ?? []; g.cutAt = new Map(d.cut ?? []); g.choices = d.ch ?? []; if (d.gp) g.groups = d.gp; if (g.roads.length) g.redoRoads();
  for (const c of g.cities.values()) if (c.own) { const r = ground(g, c); if (r) g.inside.set(c.id, r.in); }
  if (!d.sc) schools(g);
  g.territory();
  // generals from before commanders had names, and a planet that had no treasures yet
  for (const n of g.nations.slice(0, g.count)) { for (const h of n.heroes) tally(h); for (const u of [...g.byNation[n.id]]) if (u.line === 'general' && !u.hero) { if (n.heroes.length < 3) enlist(g, n.id, ['shield', 'siege', 'riders'][n.heroes.length], u.c, u); else g.kill(u); } }
  if (d.ho) g.hoards = d.ho; else if (!g.mission) hideTreasures(g);
  g.sight(); g.drain();
  return g;
}
