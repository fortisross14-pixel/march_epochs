// Trenches, wire, tank traps and mines: digging them, what they do to whoever walks in, and how they are cleared.
import { FIELD, FIELDS, FIELD_IX, FIELD_MAX, ENG_REACH, ENGINEER, LINE_MAX, type FieldKind } from '../data/field';
import { AGES, zeros, type Bag } from '../data/base';
import { LINES, FOOT, type Line } from '../data/units';
import { WALL_R } from '../data/heroes';
import { disc, dist } from './geo';
import { ringOf } from './works';
import { isWallKind, WALL_LINE, type WallKind } from '../data/walls';
import { levelAt, putWall, wallCells, wallLineCost, whyNotStep, workOfWall } from './ramparts';
import type { Game } from './game';
import type { City, Dig, Field, Unit } from './types';
import { mastered, water, wetNext } from './mastery';
import { F_GAME, F_NONE, F_OIL, F_ORE, F_ROCK, F_TREES } from './world';

/** Things on wheels, tracks or air cushions. */
export const vehicle = (u: { line: Line; tier: number }) => u.tier >= 7 && (u.line === 'cav' || u.line === 'light' || u.line === 'siege' || u.line === 'supply');
/** People small enough to lie down in a trench. */
export const DUG_IN: Line[] = [...FOOT, 'eng', 'guer', 'para', 'scout', 'general'];
const friend = (g: Game, a: number, b: number) => a === b || (a < g.count && b < g.count && g.pair(a, b).ally);
/** Does this nation know what is buried here? */
export const knowsOf = (g: Game, n: number, F: Field) => F.k !== 'mine' || (n < g.count && (friend(g, n, F.n) || (F.sp & (1 << n)) > 0));

export function fieldCost(g: Game, n: number, k: FieldKind, cells = 1): Bag {
  const d = FIELD[k], N = g.nations[n], m = Math.max(0.4, 1 + g.mod(n, 'build_cost')) * g.costK(n) * (1 + Math.max(0, N.age - d.age) * 0.28); return d.cost.map((v) => Math.round(v * m * cells));
}
export const fieldHp = (g: Game, n: number, k: FieldKind) => FIELD[k].hp * Math.pow(1.22, Math.max(0, g.nations[n].age - FIELD[k].age)) * (1 + g.mod(n, 'city_hp') * 0.5);
const engineer = (g: Game, n: number, c: number, r: number) => g.byNation[n].some((u) => u.line === 'eng' && u.rout <= 0 && dist(g.w.geo, u.c, c) <= r);
export function whyNotField(g: Game, n: number, k: FieldKind, c: number): string {
  const w = g.w, d = FIELD[k]; if (k === 'canal' && !mastered(g, n, 'canal')) return 'Not one of your Masteries'; if (g.nations[n].age < d.age) return `Needs the ${AGES[d.age - 1].name}`;
  if (w.land[c] < 0) return 'Needs dry land'; if (w.rough[c] === 2) return 'Too steep'; if (g.bAt[c]) return 'Occupied'; if (g.road[c]) return 'Keep the road clear'; if (w.rare[c] >= 0) return 'Keep this for a Trading House'; if (w.feat[c] === F_ORE || w.feat[c] === F_OIL) return 'Keep this for a mine or well';
  if (g.field.has(c) || g.digs.some((x) => x.cells.includes(c))) return 'Already dug here';
  for (let i = 0; i < 6; i++) { const m = w.geo.nb[c * 6 + i]; if (m >= 0 && g.wall[m] === 2) return 'Keep the gate clear'; }
  const o = g.owner[c]; if (o !== n) { if (o >= 0 && !g.hostile(n, o) && !friend(g, n, o)) return 'Not your land'; if (k === 'canal') return 'Outside your borders'; if (!engineer(g, n, c, ENG_REACH)) return 'Outside your borders. Bring Engineers'; }
  return '';
}
export const fieldsOf = (g: Game, n: number) => { let k = 0; for (const f of g.field.values()) if (f.n === n) k++; for (const d of g.digs) if (d.n === n && !isWallKind(d.k)) k += d.cells.length - d.at; return k; };
/** The part of a drawn line that can really be dug. */
export const digCells = (g: Game, n: number, k: FieldKind, cells: number[]) => { let o = cells.filter((c, i) => cells.indexOf(c) === i && !whyNotField(g, n, k, c)); if (k === 'canal') { const wet: number[] = []; for (const c of o) if (wetNext(g, c, wet)) wet.push(c); o = wet; } return o.slice(0, Math.min(LINE_MAX, Math.max(0, FIELD_MAX - fieldsOf(g, n)))); };
export function startDig(g: Game, n: number, k: FieldKind, line: number[]): Dig | string {
  const cells = digCells(g, n, k, line); if (!cells.length) return (line.length && whyNotField(g, n, k, line[0])) || (k === 'canal' && fieldsOf(g, n) < FIELD_MAX ? 'Start at the water or at another canal' : '') || `Your people look after ${FIELD_MAX} at most`;
  const cost = fieldCost(g, n, k, cells.length); if (!g.can(n, cost)) return 'Not enough resources'; g.pay(n, cost);
  const d: Dig = { id: g.nextId++, n, k, cells, at: 0, p: 0, crew: 0 }; g.digs.push(d); g.assign(g.nations[n]); return d;
}
/** Mark a line of wall, a gate or a tower. Citizens do the rest. */
export function startLine(g: Game, n: number, k: WallKind, line: number[]): Dig | string {
  let cells = wallCells(g, n, k, line).slice(0, WALL_LINE); if (!cells.length) return line.length ? whyNotStep(g, n, k, line[line.length - 1]) || whyNotStep(g, n, k, line[0]) : 'Nothing to build'; if (k === 'wgate' || k === 'wtower') cells = cells.slice(-1);
  const cost = wallLineCost(g, n, k, cells); if (!g.can(n, cost)) return 'Not enough resources'; g.pay(n, cost);
  const d: Dig = { id: g.nextId++, n, k, cells, at: 0, p: 0, crew: 0 }; g.digs.push(d); g.assign(g.nations[n]); return d;
}
export function stopDig(g: Game, d: Dig) { const c = isWallKind(d.k) ? wallLineCost(g, d.n, d.k, d.cells.slice(d.at)) : fieldCost(g, d.n, d.k, d.cells.length - d.at); c.forEach((v, i) => (g.nations[d.n].res[i] += v * 0.8)); g.digs = g.digs.filter((x) => x !== d); g.assign(g.nations[d.n]); }
export function putField(g: Game, n: number, k: FieldKind, c: number): Field {
  const hp = fieldHp(g, n, k), F: Field = { c, n, k, hp, mhp: hp, sp: 0 }; g.field.set(c, F); g.fk[c] = FIELD_IX[k]; if ([F_TREES, F_ROCK, F_GAME].includes(g.w.feat[c])) g.w.feat[c] = F_NONE; g.ev.push({ k: 'field', c, n, f: k, on: true, boom: false }); if (k === 'canal') water(g); return F;
}
export function dropField(g: Game, c: number, boom = false) { const F = g.field.get(c); if (!F) return; g.field.delete(c); g.fk[c] = 0; if (F.k === 'canal') water(g); g.ev.push({ k: 'field', c, n: F.n, f: F.k, on: false, boom }); }
/** Shells, tracks and spades wear a work down. */
export function hurtField(g: Game, c: number, dmg: number) { const F = g.field.get(c); if (!F || F.k === 'mine') return; F.hp -= dmg; if (F.hp <= 0) dropField(g, c, true); }

/** Every tick: people dig. Outside the borders only engineers do. */
export function digTick(g: Game, pace: number[], dt: number) {
  for (const d of [...g.digs]) {
    const c = d.cells[d.at]; if (c === undefined || !g.nations[d.n].alive) { g.digs = g.digs.filter((x) => x !== d); continue; }
    let k = g.owner[c] === d.n ? d.crew : 0; if (g.tick % 5 === 0) { let e = 0; for (const u of g.byNation[d.n]) if (u.line === 'eng' && u.rout <= 0 && dist(g.w.geo, u.c, c) <= ENG_REACH) { e++; u.dig = g.t; } d.eng = e; if (e === 0 && g.owner[c] !== d.n) d.lost = (d.lost ?? 0) + dt * 5; else d.lost = 0; if ((d.lost ?? 0) > 60) { stopDig(g, d); continue; } }
    k += (d.eng ?? 0) * ENGINEER; if (!k) continue; d.p += (k * pace[d.n] * dt) / (isWallKind(d.k) ? workOfWall(d.k) * (0.6 + 0.4 * levelAt(g, d.n, d.k, c)) : FIELD[d.k].work); if (d.p < 1) continue;
    d.p = 0; d.at++; if (isWallKind(d.k)) putWall(g, d.n, d.k, c); else if (!g.bAt[c] && !g.field.has(c) && !g.road[c]) putField(g, d.n, d.k, c);
    if (d.at >= d.cells.length) { g.digs = g.digs.filter((x) => x !== d); g.ev.push({ k: 'dug', n: d.n, f: d.k, c, m: d.cells.length }); g.assign(g.nations[d.n]); }
  }
}
/** Extra cost of walking onto a field work, for finding a way. 0: nothing special. */
export function fieldToll(g: Game, n: number, c: number, veh: boolean): number {
  const F = g.field.get(c); if (!F || friend(g, n, F.n) || !g.hostile(n, F.n) || !knowsOf(g, n, F) || F.k === 'canal') return 0;
  return F.k === 'trench' ? 1.2 : F.k === 'wire' ? (veh ? 0.4 : 3) : F.k === 'trap' ? (veh ? 24 : 0.4) : 9;
}
export const barred = (g: Game, u: Unit, c: number) => { if (g.fk[c] !== 3 || !vehicle(u)) return false; const F = g.field.get(c)!; return !friend(g, u.n, F.n) && (u.n >= g.count || g.hostile(u.n, F.n)); };
/** What the ground does to a unit this tick: how fast it goes, and what happens to it. */
export function tread(g: Game, u: Unit, dt: number): number {
  const F = g.field.get(u.c); if (!F || friend(g, u.n, F.n) || !g.hostile(u.n, F.n)) return 1; const veh = vehicle(u), rider = u.line === 'cav' || u.line === 'light';
  if (F.k === 'trench') return veh ? 0.55 : rider ? 0.4 : 0.65; if (F.k === 'trap') return veh ? 0.3 : 0.85;
  if (F.k === 'wire') { if (veh) { hurtField(g, u.c, F.mhp * dt * 0.8); return 0.8; } if (u.mv) u.hp -= u.mhp * dt * (rider ? 0.02 : 0.006); return u.line === 'eng' ? 0.6 : rider ? 0.28 : 0.32; }
  return 1;
}
/** Is a buried mine going off under this unit? */
export const steppedOn = (g: Game, u: Unit): Field | null => { if (g.fk[u.c] !== 4) return null; const F = g.field.get(u.c)!; return !friend(g, u.n, F.n) && g.hostile(u.n, F.n) && u.line !== 'eng' ? F : null; };
/** Once a second for engineers and scouts: find mines, and let engineers take enemy works apart. */
export function survey(g: Game, u: Unit) {
  if (u.n >= g.count || (u.line !== 'eng' && u.line !== 'scout') || !g.field.size) return; const r = 3.6; let best: Field | null = null, bv = 1.9;
  for (const c of disc(g.w.geo, u.c, r)) { if (!g.fk[c]) continue; const F = g.field.get(c)!; if (F.k === 'mine') F.sp |= 1 << u.n; if (u.line === 'eng' && !friend(g, u.n, F.n) && g.hostile(u.n, F.n)) { const d = dist(g.w.geo, u.c, c); if (d < bv && !(F.k === 'trench' && u.o.k !== 'idle')) { bv = d; best = F; } } }
  if (best && u.rout <= 0) { u.dig = g.t; if (best.k === 'mine') { if (g.rng.next() < 0.6) dropField(g, best.c); } else { best.hp -= best.mhp * (best.k === 'trench' ? 0.12 : 0.34); if (best.hp <= 0) dropField(g, best.c); } }
}
/** 1 in a trench, 2 beside a bunker of its own side, 0 in the open. */
export function dugIn(g: Game, u: Unit): number {
  if (!DUG_IN.includes(u.line) || u.hero && u.tier >= 7) return 0; if (g.fk[u.c] === 1) return 1;
  for (let i = 0; i < 6; i++) { const m = g.w.geo.nb[u.c * 6 + i], b = m >= 0 && g.bAt[m] ? g.blds.get(g.bAt[m]) : null; if (b && b.type === 'bunker' && b.prog >= 1 && friend(g, u.n, b.n)) return 2; } return 0;
}
/** The city changed hands: its works change sides, the mines are dug out. */
export function passFields(g: Game, city: City, by: number) { for (const F of [...g.field.values()]) if (g.ownCity[F.c] === city.id && F.n === city.n) { if (F.k === 'mine') dropField(g, F.c); else F.n = by; } for (const d of g.digs.filter((x) => x.n === city.n && g.ownCity[x.cells[x.at]] === city.id)) g.digs = g.digs.filter((x) => x !== d); }

// ───────────── lines around a town, facing one way
/** Cells some steps out from a town on the side that looks toward a point, from one flank to the other. */
export function arc(g: Game, city: City, toward: number, r: number, half = 0.85): number[] {
  const P = g.w.geo.p, at = (c: number) => [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], o = at(city.c), t = at(toward), dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], flat = (v: number[]) => { const k = dot(v, o), q = [v[0] - o[0] * k, v[1] - o[1] * k, v[2] - o[2] * k], l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
  const f = flat(t), s = [o[1] * f[2] - o[2] * f[1], o[2] * f[0] - o[0] * f[2], o[0] * f[1] - o[1] * f[0]], ang = (c: number) => { const v = flat(at(c)); return Math.atan2(dot(v, s), dot(v, f)); };
  return ringOf(g, city.c, r).map((c) => ({ c, a: ang(c) })).filter((x) => Math.abs(x.a) <= half).sort((a, b) => a.a - b.a).map((x) => x.c);
}
/** The next line worth digging for this town: trench, then wire in front of it, then traps, then mines. */
export function nextLine(g: Game, city: City, toward: number, half = 0.85): { k: FieldKind; cells: number[] } | null {
  const age = g.nations[city.n].age, plan: [FieldKind, number][] = [['trench', WALL_R + 2], ['wire', WALL_R + 3], ['trap', WALL_R + 4], ['mine', WALL_R + 5]];
  for (const [k, r] of plan) { if (age < FIELD[k].age) continue; const line = arc(g, city, toward, r, half).filter((c, i) => k !== 'mine' || i % 2 === 0), cells = digCells(g, city.n, k, line); if (cells.length >= Math.max(2, line.length * 0.25)) return { k, cells }; } return null;
}
/** Middle of the dug-in front of this town, or -1. */
export function front(g: Game, city: City): number { const t = [...g.field.values()].filter((f) => f.k === 'trench' && f.n === city.n && dist(g.w.geo, f.c, city.c) < WALL_R + 5); if (t.length < 3) return -1; return t[Math.floor(t.length / 2)].c; }
void FIELDS; void zeros; void LINES;
