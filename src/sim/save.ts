// The whole match as plain JSON. The planet itself is rebuilt from its seed.
import { CIVS } from '../data/civs';
import { Game } from './game';
import type { Settings } from './types';

export const SAVE_VERSION = 2;
const rle = (a: ArrayLike<number>): number[] => { const o: number[] = []; let p = a[0], k = 0; for (let i = 0; i < a.length; i++) { if (a[i] === p) k++; else { o.push(p, k); p = a[i]; k = 1; } } o.push(p, k); return o; };
const unrle = (o: number[], into: Uint8Array) => { let i = 0; for (let k = 0; k < o.length; k += 2) { into.fill(o[k], i, i + o[k + 1]); i += o[k + 1]; } };
const r4 = (_: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);

export interface SaveMeta { name: string; civ: string; age: number; t: number; at: number; diff: string; size: string; }
export function toSave(g: Game): string {
  return JSON.stringify({
    v: SAVE_VERSION, s: { ...g.s, civs: g.nations.slice(0, g.count).map((n) => n.civ) }, t: g.t, tick: g.tick, id: g.nextId, rng: g.rng.s, n: g.nations, u: [...g.units.values()], b: [...g.blds.values()], c: [...g.cities.values()],
    p: g.pairs, op: g.op, gr: g.grudge, of: g.offers, un: g.un, win: g.win, uq: g.uniq, l: g.lairs, ex: g.explored.map(rle), f: rle(g.w.feat),
  }, r4);
}
export function meta(g: Game): SaveMeta { const n = g.nations[g.me]; return { name: CIVS[n.civ].name, civ: CIVS[n.civ].id, age: n.age, t: g.t, at: Date.now(), diff: g.s.diff, size: g.s.size }; }
/** Matches from before settlements had levels and administration existed. */
interface Old { n: Record<string, unknown>[]; b: { type: string; n: number }[]; u: { line: string }[]; c: { pop: number; cap: boolean }[]; }
function old1(d: Old) {
  for (const n of d.n) { for (const k of ['res', 'rate', 'gross', 'jobs', 'slots', 'trade', 'weight'] as const) (n[k] as number[]).push(k === 'res' ? 80 : k === 'weight' ? 2 : 0); Object.assign(n, { builders: 0, proj: {}, gov: 'chiefdom', govT: 0, dec: '', decT: 0, councilT: 0 }); const t = n.tiers as Record<string, number>; if (t.inf > 1) t.sword = t.inf; if (t.cav >= 3) t.light = t.cav; if (t.ship >= 5) t.capital = t.ship; if (t.fighter) t.carrier = t.fighter; if ((n.space as number) > 0 || d.b.some((b) => b.type === 'space' && b.n === n.id)) (n.proj as Record<string, boolean>).spaceflight = true; }
  for (const b of d.b) Object.assign(b, { lv: 1, up: -1, pj: '', pp: 0, ms: 0 }); for (const c of d.c) Object.assign(c, { lvl: c.pop >= 16 || (c.cap && c.pop >= 12) ? 3 : 2, up: -1 }); for (const u of d.u) Object.assign(u, { home: 0, fuel: 0, down: false });
}
export function fromSave(text: string): Game {
  const d = JSON.parse(text); if (d.v === 1) old1(d); else if (d.v !== SAVE_VERSION) throw new Error('This save is from another version.');
  const g = new Game(d.s as Settings);
  g.t = d.t; g.tick = d.tick; g.nextId = d.id; g.rng.s = d.rng; g.nations = d.n; g.pairs = d.p; g.op = d.op; g.grudge = d.gr; g.offers = d.of; g.un = d.un; g.win = d.win; g.uniq = d.uq; g.lairs = d.l;
  for (const l of g.lairs) if (l.next === null) l.next = 1e9;
  unrle(d.f, g.w.feat); d.ex.forEach((e: number[], i: number) => unrle(e, g.explored[i]));
  for (const u of d.u) { g.units.set(u.id, u); g.byNation[u.n].push(u); }
  for (const b of d.b) { b.crew ??= 0; g.blds.set(b.id, b); g.bldsOf[b.n].push(b); g.bAt[b.c] = b.id; if (g.w.land[b.c] >= 0) g.blocked[b.c] = 1; }
  for (const c of d.c) g.cities.set(c.id, c);
  g.territory(); g.sight(); g.drain();
  return g;
}
