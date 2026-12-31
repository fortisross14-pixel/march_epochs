// Campaign chapters: a map with a starting scene, goals to reach, and a story that reacts. The chapter itself
// (texts, places, triggers) lives in src/data/campaign; a save only holds what has happened so far.
import { AGES, RES, bag, type ResId } from '../data/base';
import { BLD } from '../data/buildings';
import { CIVS, CIV_IX, type CivDef } from '../data/civs';
import { HERO_NAMES, WALLS } from '../data/heroes';
import { TECHS } from '../data/techs';
import { AIR_REACH, LINES, NAVY, type Line } from '../data/units';
import { CHAPTERS } from '../data/campaign';
import { aiInit, findSpot } from './ai';
import { makeAtlas, type Atlas, type MapDef } from './atlas';
import { declareWar, makePeace, meet, setTreaty } from './diplomacy';
import type { Game } from './game';
import { disc, dist } from './geo';
import { enlist, hideTreasures } from './heroes';
import { ruled } from './mastery';
import { raise } from './works';
import type { City, Settings, Treaty, Unit } from './types';
import type { World } from './world';

type Few = Partial<Record<ResId, number>>;
export type Troops = Partial<Record<Line, number>>;
export interface Town { at: string; name?: string; lvl?: 1 | 2 | 3; pop?: number; cap?: boolean; /** Finished buildings, as in "farm*3 lumber house*2". */ b?: string; wall?: 1 | 2 | 3; }
export interface Side {
  civ: string; name?: string; adj?: string; leader?: string; color?: string; face?: [civ: string, commander: string]; cities?: string[];
  age?: number; /** Extra technologies known. All of the ages before are known unless `bare`. */ techs?: string[]; bare?: boolean; res?: Few; towns?: Town[]; units?: [Line, number, string, string?][];
  /** off: sits still and defends. calm: grows, trades, never starts a war. war: comes for you. */
  mode?: 'off' | 'calm' | 'war'; /** A warlike side stays home until then (seconds). */ hold?: number;
  /** Cities it may have. */ limit?: number; /** Extra room for people. */ room?: number; gov?: string; heroes?: [spec: string, place: string, name?: string][]; /** How well it gathers. */ rate?: number; /** Reach of its aircraft, times this. */ wing?: number;
}
export type Task =
  | { k: 'build'; type: string; n?: number; at?: string; r?: number } | { k: 'have'; line: Line | Line[]; n: number } | { k: 'stock'; res: Few; pay?: boolean } | { k: 'people'; n: number } | { k: 'jobs'; res: ResId; n: number } | { k: 'income'; res: ResId; n: number }
  | { k: 'age'; n: number } | { k: 'tech'; know: string[] } | { k: 'techs'; n: number } | { k: 'towns'; n: number; lvl?: number } | { k: 'take'; at: string[]; ally?: boolean } | { k: 'hold'; at: string[]; secs: number } | { k: 'beat'; side: number[] } | { k: 'slay'; tag: string }
  | { k: 'reach'; at: string; n: number; line?: Line[]; tag?: string; r?: number } | { k: 'found'; at: string; r?: number } | { k: 'see'; at: string[] } | { k: 'explore'; n: number } | { k: 'treaty'; with: number[]; pact: Treaty; n?: number } | { k: 'like'; side: number; v: number } | { k: 'survive'; secs: number }
  | { k: 'wall'; at?: string; lvl: number } | { k: 'road'; n: number } | { k: 'routes'; n: number } | { k: 'study'; what: string } | { k: 'kills'; n: number } | { k: 'item'; n: number } | { k: 'hero'; lv?: number; n?: number } | { k: 'dig'; f: string; n: number } | { k: 'parts'; n: number } | { k: 'won'; how: 'space' | 'diplomacy' | 'economy' } | { k: 'wreck'; side: number; type: string } | { k: 'flag'; f: string; n?: number };
export type Goal = Task & { id: string; t: string; /** How to do it, in a sentence. */ hint?: string; /** Places to point at. */ mark?: string | string[]; /** Shown once this goal is done. */ after?: string; bonus?: boolean; /** Seconds to do it in, from when it appears. */ by?: number; /** Part of the screen to point at: a CSS selector. */ point?: string | string[]; tab?: string };
export interface Beat { when: (m: Mission) => boolean; do: (m: Mission) => void; }
/** Attackers that keep coming. */
export interface Wave { /** -1: wild animals. */ side: number; from: string; to: string; at: number; every?: number; times?: number; u: Troops; /** Growth each time. */ up?: number; /** Only after this goal, counted from then. */ after?: string; /** Not once this goal is done. */ until?: string; warn?: string; }
export interface Chapter {
  id: string; title: string; when: string; where: string; map: MapDef; /** You first. */ sides: Side[]; war?: [number, number][]; ally?: [number, number][]; met?: number[]; like?: [side: number, v: number][];
  story: string[]; end: string; goals: Goal[]; beats?: Beat[]; /** Once a second, for things that build up. */ each?: (m: Mission) => void; waves?: Wave[]; fail?: { when: (m: Mission) => boolean; t: string }[];
  cast: Record<string, [name: string, civ: string, commander?: string]>;
  maxAge?: number; /** Buildings and units not offered here. */ ban?: string[]; /** Only these buildings, until a beat allows more. */ only?: string[]; see?: [string, number][]; treasures?: boolean | [item: string, at: string, guard: number][]; /** The deep sea is open from the start. */ deep?: boolean; /** No towns needed to go on: an expedition. */ roam?: boolean; look?: string; mins: number; rev?: number; hand?: boolean;
}
export interface Campaign { id: string; age: number; civ: string; name: string; who: string; line: string; kind: string; art: [string, number]; chapters: Chapter[]; }
export interface MState { id: string; rev: number; done: Record<string, number>; shown: Record<string, number>; missed: string[]; fired: number[]; tags: Record<string, number[]>; v: Record<string, number>; allow: string[]; waves: number[]; free: boolean; why: string; }

export const chapterOf = (id: string): { c: Campaign; ch: Chapter; i: number } | null => { for (const c of CHAPTERS()) { const i = c.chapters.findIndex((x) => x.id === id); if (i >= 0) return { c, ch: c.chapters[i], i }; } return null; };
export function missionSettings(id: string, diff: Settings['diff']): Settings { const f = chapterOf(id); if (!f) throw new Error(`No chapter ${id}`); return { seed: 1000 + f.c.age * 100 + f.i, size: 'small', civ: CIV_IX[f.ch.sides[0].civ], civs: f.ch.sides.map((s) => CIV_IX[s.civ]), diff, map: 'continents', gen: 2, mission: id }; }
export const missionWorld = (s: Settings): World => makeAtlas(chapterOf(s.mission!)!.ch.map, s.seed);

export class Mission {
  def: Chapter; camp: Campaign; index: number; s: MState; private alias: (CivDef | null)[];
  constructor(public g: Game, id: string, s?: MState) {
    const f = chapterOf(id)!; this.def = f.ch; this.camp = f.c; this.index = f.i;
    this.s = s ?? { id, rev: f.ch.rev ?? 0, done: {}, shown: {}, missed: [], fired: [], tags: {}, v: {}, allow: [], waves: [], free: false, why: '' };
    this.alias = this.def.sides.map((x) => { const c = CIVS[CIV_IX[x.civ]]; return x.name || x.color || x.leader || x.cities ? { ...c, name: x.name ?? c.name, adj: x.adj ?? x.name?.replace(/^The /, '') ?? c.adj, leader: x.leader ?? c.leader, color: x.color ?? c.color, cities: x.cities ?? c.cities } : null; });
  }
  civ(n: number) { return this.alias[n]; }
  get t() { return this.g.t; }
  get me() { return this.g.me; }
  /** How heavy the enemy comes at this difficulty. */
  get k() { return { easy: 0.65, medium: 1, hard: 1.4 }[this.g.s.diff]; }

  // ───────────── the opening scene
  begin() {
    const g = this.g, D = this.def;
    D.sides.forEach((S, i) => {
      const n = g.nations[i]; n.age = S.age ?? 1; n.lim = S.limit; n.room = S.room; n.wing = S.wing; n.pace = S.mode === 'war' ? (S.rate ?? 1) * { easy: 0.42, medium: 0.58, hard: 0.82 }[g.s.diff] : S.rate; /* enemies start strong and grow slowly: time is on your side */ n.res = [150, 170, 70, 0, 0, 0, 15].map((v) => v * (1 + (n.age - 1) * 1.1)); if (n.age > 1) n.res[3] = 60 * n.age; if (n.age > 2) n.res[4] = 60 * n.age; if (n.age > 5) n.res[5] = 200;
      for (const r in S.res) n.res[RES.indexOf(r as ResId)] = S.res[r as ResId]!;
      TECHS.forEach((t, x) => { if ((!S.bare && t.age < n.age) || S.techs?.includes(t.id)) this.know(i, x); }); if (S.gov) n.gov = S.gov;
      if (i === 0 && D.deep) this.know(0, TECHS.findIndex((t) => t.id === 'navigation'), false);
      if (n.id !== g.me && S.mode !== 'off') { aiInit(g, n); n.role = S.mode ?? 'calm'; n.hold = S.hold; }
      else if (n.id !== g.me) n.role = 'off';
    });
    for (const [a, b] of D.war ?? []) { const p = g.pair(a, b); p.met = p.war = true; }
    for (const [a, b] of D.ally ?? []) { const p = g.pair(a, b); p.met = p.ally = p.open = true; }
    for (const o of D.met ?? []) g.pair(0, o).met = true;
    for (const [o, v] of D.like ?? []) { g.op[o][0] = v; g.grudge[o][0] = v; }
    D.sides.forEach((S, i) => (S.towns ?? []).forEach((T, k) => this.town(i, T, T.cap ?? k === 0)));
    D.sides.forEach((S, i) => { for (const [line, k, at, tag] of S.units ?? []) this.put(i, line, S.mode === 'war' && k > 1 ? Math.round(k * { easy: 0.75, medium: 1, hard: 1.25 }[g.s.diff]) : k, at, tag); for (const [spec, at, name] of S.heroes ?? []) this.hero(i, spec, at, name); });
    if (D.treasures === true) hideTreasures(g); else for (const [item, at, guard] of D.treasures || []) this.hoard(item, at, guard);
    for (const c of g.w.lairs) g.lairs.push({ c, alive: 0, next: 40 + g.rng.next() * 40 });
    g.territory(); for (const n of g.nations.slice(0, g.count)) { g.refresh(n); for (const u of g.byNation[n.id]) u.hp = u.mhp; g.assign(n); g.income(n, 0); if (n.human && !D.hand) n.auto = false; }
    if (D.hand) g.nations[g.me].auto = false;
    for (const [at, r] of D.see ?? []) this.reveal(at, r);
    g.sight(); this.reveal2(); g.drain(); this.open();
  }
  private know(i: number, x: number, all = true) { const n = this.g.nations[i], t = TECHS[x]; n.techs[x] = true; for (const l of t.tiers ?? []) if (all || l === 'ship') n.tiers[l] = Math.max(n.tiers[l] ?? 0, l === 'ship' ? t.age : Math.min(t.age, n.age)); }
  /** A side knows its own land. */
  private reveal2() { const g = this.g; for (const c of g.cities.values()) for (const x of disc(g.w.geo, c.c, 9)) g.explored[c.n][x] = 1; }

  // ───────────── what a chapter's story can do
  at(name: string): number { const c = (this.g.w as Atlas).place[name]; if (c === undefined) throw new Error(`${this.def.id}: no place called ${name}`); return c; }
  town(n: number, T: Town, cap = false): City {
    const g = this.g, N = g.nations[n], c = g.foundCity(n, this.at(T.at), cap); c.name = T.name ?? T.at; c.lvl = T.lvl ?? 2; c.pop = T.pop ?? [4, 8, 14][c.lvl - 1]; const b = g.blds.get(c.b)!; b.prog = 1; b.mhp = g.hpOf(b); b.hp = b.mhp; if (N.cities === 1) N.alive = true; g.territory();
    for (const w of (T.b ?? '').split(' ').filter(Boolean)) { const [type, k] = w.split('*'); for (let i = 0; i < +(k ?? 1); i++) { const at = findSpot(g, n, type, c); if (at < 0) { if (g.headless) console.log(`${this.def.id}: no room for ${type} in ${c.name}`); continue; } g.place(n, type, at, c.id, true, true); if (BLD[type].border) g.territory(); } }
    if (T.wall) { raise(g, c, 1); for (const x of g.bldsOf[n]) if (x.city === c.id && (x.type === 'wall' || x.type === 'gate')) { x.lv = T.wall; x.mhp = g.hpOf(x); x.hp = x.mhp; } c.wl = T.wall; c.gap = 0; }
    g.refresh(N); return c;
  }
  put(n: number, line: Line, k: number, at: string | number, tag?: string): Unit[] {
    const g = this.g, c = typeof at === 'string' ? this.at(at) : at, sea = NAVY.includes(line), ok = disc(g.w.geo, c, 5).filter((x) => (sea ? g.w.land[x] < 0 : AIR_REACH[line] || g.canStand(x)) && ![...g.units.values()].some((u) => u.c === x)), out: Unit[] = [];
    if (sea && !g.nations[n]?.tiers[line]) g.nations[n].tiers[line] = Math.max(3, g.nations[n].age);
    for (let i = 0; i < k; i++) { const u = g.spawn(n, line, ok[i % ok.length] ?? c); if (AIR_REACH[line]) { const b = g.bldsOf[n].filter((x) => x.type === 'airbase').sort((x, y) => dist(g.w.geo, x.c, c) - dist(g.w.geo, y.c, c))[0]; if (b) { u.home = b.id; u.down = true; u.fuel = 1; g.setPos(u, b.c); } } out.push(u); if (n < g.count) g.nations[n].army += LINES[line].pop; }
    if (tag) this.s.tags[tag] = [...(this.s.tags[tag] ?? []), ...out.map((u) => u.id)]; return out;
  }
  hero(n: number, spec: string, at: string, name?: string) { const g = this.g, h = enlist(g, n, spec, this.at(at)); if (name && HERO_NAMES[CIVS[g.nations[n].civ].id].includes(name)) h.name = name; return h; }
  hoard(item: string, at: string, guard: number) { const g = this.g, c = this.at(at); for (let k = 0; k < guard; k++) { const u = this.put(g.wild, 'beast', 1, c)[0]; u.guard = c + 1; u.stance = 0; u.tier = 2; g.stats(u); u.mhp *= 1.4; u.hp = u.mhp; } g.hoards.push({ c, item, guard }); }
  say(who: string, text: string) { this.g.ev.push({ k: 'say', who, text }); }
  give(res: Few, n = 0) { bag(res).forEach((v, i) => (this.g.nations[n].res[i] = Math.max(0, this.g.nations[n].res[i] + v))); }
  allow(...what: string[]) { for (const w of what) if (!this.s.allow.includes(w)) this.s.allow.push(w); }
  tech(id: string, n = 0) { const i = TECHS.findIndex((t) => t.id === id); if (!this.g.nations[n].techs[i]) this.g.gainTech(this.g.nations[n], i); }
  war(a: number, b: number) { declareWar(this.g, a, b, true); }
  peace(a: number, b: number) { this.s.free = true; makePeace(this.g, a, b); this.s.free = false; }
  treaty(o: number, t: Treaty, on = true) { meet(this.g, 0, o); setTreaty(this.g, o, 0, t, on); }
  meet(o: number) { meet(this.g, 0, o); }
  like(o: number, v: number) { this.g.op[o][0] = Math.min(100, this.g.op[o][0] + v); this.g.grudge[o][0] += v; }
  /** Troops that march somewhere, fighting on the way. Numbers follow the difficulty unless `flat`. */
  /** An army you are asked to beat is never at peace with you, whatever was signed before it came. */
  private foes(tag: string) { for (const o of new Set(this.tagged(tag).map((u) => u.n))) if (o < this.g.count && o !== this.g.me && !this.g.pair(this.g.me, o).war) { this.war(o, this.g.me); this.g.pair(this.g.me, o).war = true; } } // also when their country is already gone and only this army is left
  /** True where founding would use up the last town while the story still needs one somewhere else. */
  lastPlace(c: number): boolean {
    const g = this.g, open = this.def.goals.filter((G) => G.k === 'found' && !G.bonus && !this.is(G.id)) as (Goal & { at: string; r?: number })[]; if (!open.length) return false;
    return !open.some((G) => dist(g.w.geo, c, this.at(G.at)) <= (G.r ?? 6)) && g.nations[g.me].cityLimit - ruled(g, g.me) <= open.length;
  }
  march(n: number, u: Troops, from: string, to: string, tag?: string, flat = false) { const g = this.g, all: Unit[] = []; for (const l in u) all.push(...this.put(n, l as Line, flat ? u[l as Line]! : Math.max(1, Math.round(u[l as Line]! * this.k)), from, tag)); this.send(all, to); const fly = all.filter((u) => AIR_REACH[u.line]); if (fly.length) this.s.tags[`fly:${to}`] = [...(this.s.tags[`fly:${to}`] ?? []), ...fly.map((u) => u.id)]; return all; }
  send(us: Unit[], to: string, k: 'amove' | 'move' = 'amove') { const g = this.g, sea = us.filter((u) => NAVY.includes(u.line)), land = us.filter((u) => !NAVY.includes(u.line)), c = this.at(to); if (land.length) g.order(land.map((u) => u.id), k, disc(g.w.geo, c, 3).find((x) => g.canStand(x)) ?? c); if (sea.length) g.order(sea.map((u) => u.id), k, disc(g.w.geo, c, 8).find((x) => g.w.land[x] < 0) ?? c); }
  tagged(tag: string): Unit[] { return (this.s.tags[tag] ?? []).map((i) => this.g.units.get(i)).filter((u): u is Unit => !!u); }
  mode(n: number, role: 'calm' | 'war', hold?: number) { const N = this.g.nations[n]; if (!N.ai) aiInit(this.g, N); N.role = role; N.hold = hold; }
  reveal(at: string, r: number) { const g = this.g; for (const x of disc(g.w.geo, this.at(at), r)) g.explored[g.me][x] = 1; }
  city(at: string): City | undefined { const g = this.g, c = this.at(at); return [...g.cities.values()].find((x) => x.c === c || dist(g.w.geo, x.c, c) < 3); }
  owns(n: number, at: string) { return this.city(at)?.n === n; }
  handOver(at: string, to: number) { const c = this.city(at); if (c && c.n !== to) { this.g.capture(c, to, true); c.unrest = 0; } }
  near(at: string, r: number, n = 0, line?: Line[]) { const g = this.g, c = this.at(at); let k = 0; for (const u of g.byNation[n]) if ((!line || line.includes(u.line)) && dist(g.w.geo, u.c, c) <= r) k++; return k; }
  dist(c: number, at: string) { return dist(this.g.w.geo, c, this.at(at)); }
  army(n = 0) { return this.g.byNation[n].filter((u) => !LINES[u.line].civilian && u.line !== 'scout').length; }
  built(type: string, n = 0) { let k = 0; for (const b of this.g.bldsOf[n]) if (b.type === type && b.prog >= 1) k++; return k; }
  is(goal: string) { return this.s.done[goal] !== undefined; }
  since(goal: string) { return this.is(goal) ? this.t - this.s.done[goal] : -1; }
  seen(at: string) { return !!this.g.explored[this.me][this.at(at)]; }
  /** Wind, water or fire: part of what stands at a place is damaged. */
  harm(at: string, r: number, share: number, n = 0) { const g = this.g, c = this.at(at); for (const b of g.bldsOf[n]) if (dist(g.w.geo, b.c, c) <= r && b.type !== 'city') { b.hp = Math.max(b.mhp * 0.12, b.hp - b.mhp * share * (0.6 + g.rng.next() * 0.8)); b.hit = g.t; } }
  count(line: Line | Line[], n = 0) { const L = Array.isArray(line) ? line : [line]; return this.g.byNation[n].filter((u) => L.includes(u.line)).length; }
  flag(f: string, d = 1) { this.s.v[f] = (this.s.v[f] ?? 0) + d; }
  /** A goal reached by the story itself. */
  finish(goal: string) { this.complete(this.def.goals.find((x) => x.id === goal)!); }
  /** You still have to win this people over: other nations cannot wipe them out first. */
  needs(o: number) { return this.def.goals.some((G) => G.k === 'treaty' && !G.bonus && !this.is(G.id) && G.with.includes(o)); }
  lose(text: string) { if (this.g.win) return; this.s.why = text; this.g.finish(this.me, 'defeat'); }

  // ───────────── rules a chapter changes
  /** Sides whose war only the story can end. */
  locked(a: number, b: number) { return !this.s.free && (this.g.nations[a].role === 'war' || this.g.nations[b].role === 'war' || this.g.nations[a].role === 'off' || this.g.nations[b].role === 'off'); }
  get maxAge() { return this.def.maxAge ?? Math.min(8, this.camp.age + (this.camp.age === 1 ? 0 : 0)); }
  banned(id: string) { const D = this.def; if (this.s.allow.includes(id)) return false; return !!D.ban?.includes(id) || (!!D.only && !!BLD[id] && !D.only.includes(id)); }

  // ───────────── goals
  progress(G: Goal): [number, number] {
    const g = this.g, me = this.me, n = g.nations[me], yes = (b: boolean): [number, number] => [b ? 1 : 0, 1], mine = g.bldsOf[me], t0 = this.s.shown[G.id] ?? this.t;
    switch (G.k) {
      case 'build': { const c = G.at ? this.at(G.at) : -1; let k = 0; for (const b of mine) if (b.type === G.type && b.prog >= 1 && (c < 0 || dist(g.w.geo, b.c, c) <= (G.r ?? 7))) k++; return [k, G.n ?? 1]; }
      case 'have': { const L = Array.isArray(G.line) ? G.line : [G.line]; return [g.byNation[me].filter((u) => L.includes(u.line)).length, G.n]; }
      case 'stock': { let a = 0, b = 0; for (const r in G.res) { const need = G.res[r as ResId]!; b += need; a += Math.min(need, n.res[RES.indexOf(r as ResId)]); } return [Math.floor(a), b]; }
      case 'people': return [n.pop, G.n]; case 'jobs': return [n.jobs[RES.indexOf(G.res)], G.n]; case 'income': return [Math.floor(n.gross[RES.indexOf(G.res)] * 10) / 10, G.n];
      case 'age': return yes(n.age >= G.n); case 'tech': return [G.know.filter((x) => g.knows(me, x)).length, G.know.length]; case 'techs': return [n.techs.filter(Boolean).length - (this.s.v.techs0 ??= n.techs.filter(Boolean).length), G.n];
      case 'towns': return [g.citiesOf(me).filter((c) => c.lvl >= (G.lvl ?? 1) && g.blds.get(c.b)!.prog >= 1).length, G.n];
      case 'take': return [G.at.filter((x) => { const c = this.city(x); return c && (c.n === me || (G.ally && g.pair(c.n, me).ally)); }).length, G.at.length];
      case 'hold': { const ok = G.at.every((x) => this.owns(me, x)); const v = `hold:${G.id}`; if (!ok) this.s.v[v] = this.t; return [Math.floor(ok ? this.t - (this.s.v[v] ?? t0) : 0), G.secs]; }
      case 'beat': return [G.side.filter((o) => !g.nations[o].alive || (!g.citiesOf(o).length && !g.byNation[o].some((u) => !LINES[u.line].civilian))).length, G.side.length];
      case 'slay': { const all = this.s.tags[G.tag] ?? []; return all.length ? [all.filter((i) => !g.units.has(i)).length, all.length] : [0, 1]; }
      case 'reach': { const c = this.at(G.at), T = G.tag ? this.s.tags[G.tag] ?? [] : null; let k = 0; for (const u of g.byNation[me]) if ((!G.line || G.line.includes(u.line)) && (!T || T.includes(u.id)) && dist(g.w.geo, u.c, c) <= (G.r ?? 4)) k++; return [k, G.n]; }
      case 'found': return yes(g.citiesOf(me).some((c) => dist(g.w.geo, c.c, this.at(G.at)) <= (G.r ?? 6) && g.blds.get(c.b)!.prog >= 1));
      case 'see': return [G.at.filter((x) => this.seen(x)).length, G.at.length]; case 'explore': { const e = g.explored[me]; let k = 0; for (let i = 0; i < e.length; i++) if (e[i] && g.w.land[i] >= 0) k++; return [k, G.n]; }
      case 'treaty': return [G.with.filter((o) => g.pair(me, o)[G.pact]).length, G.n ?? G.with.length]; case 'like': return [Math.max(0, Math.round(g.op[G.side][me])), G.v];
      case 'survive': return [Math.floor(this.t - t0), G.secs]; case 'wall': return yes(g.citiesOf(me).some((c) => c.wl >= G.lvl && (!G.at || this.city(G.at) === c)));
      case 'road': return [g.roads.filter((r) => r.k >= 1 && g.cities.get(r.a)?.n === me && g.cities.get(r.b)?.n === me).length, G.n]; case 'routes': return [n.routes.length, G.n]; case 'study': return yes(!!n.proj[G.what]);
      case 'kills': return [n.stats.kills - (this.s.v[`k:${G.id}`] ??= n.stats.kills), G.n]; case 'item': return [n.vault.length + n.heroes.reduce((a, h) => a + h.items.length, 0) + g.citiesOf(me).filter((c) => c.show).length, G.n];
      case 'hero': return G.lv ? [Math.max(0, ...n.heroes.map((h) => h.lv)), G.lv] : [n.heroes.length, G.n ?? 1]; case 'dig': { const v = `d:${G.id}`; this.s.v[v] = Math.max(this.s.v[v] ?? 0, [...g.field.values()].filter((f) => f.n === me && f.k === G.f).length); return [this.s.v[v], G.n]; } case 'parts': return [n.space, G.n];
      case 'won': return yes(!!this.s.v[`won:${G.how}`]); case 'wreck': { const left = g.bldsOf[G.side].filter((b) => b.type === G.type).length, all = (this.s.v[`w:${G.id}`] = Math.max(left, this.s.v[`w:${G.id}`] ?? 0)); return [all - left, Math.max(1, all)]; }
      case 'flag': return [this.s.v[G.f] ?? 0, G.n ?? 1];
    }
  }
  /** Seconds left, for goals with a clock. */
  left(G: Goal): number { return G.by === undefined || this.is(G.id) ? -1 : Math.max(0, G.by - (this.t - (this.s.shown[G.id] ?? this.t))); }
  get goals(): Goal[] { return this.def.goals.filter((x) => this.s.shown[x.id] !== undefined); }
  private open() { for (const G of this.def.goals) if (this.s.shown[G.id] === undefined && (!G.after || this.is(G.after))) { this.s.shown[G.id] = this.t; if (this.t > 1) this.g.ev.push({ k: 'goal', id: G.id, what: 'new' }); } }
  private complete(G: Goal) { if (this.is(G.id) || this.s.missed.includes(G.id)) return; this.s.done[G.id] = this.t; if (G.k === 'stock' && G.pay) this.give(Object.fromEntries(Object.entries(G.res).map(([a, b]) => [a, -b!]))); this.g.ev.push({ k: 'goal', id: G.id, what: 'done' }); this.open(); }
  /** Once a second. */
  tick() {
    const g = this.g, D = this.def; if (g.win) return;
    for (const G of this.goals) { if (this.is(G.id) || this.s.missed.includes(G.id)) continue; if (G.k === 'slay' && !G.bonus) this.foes(G.tag); const [a, b] = this.progress(G); if (a >= b) this.complete(G); else if (this.left(G) === 0) { if (G.bonus) { this.s.missed.push(G.id); g.ev.push({ k: 'goal', id: G.id, what: 'missed' }); } else return this.lose(`Out of time: ${G.t.charAt(0).toLowerCase()}${G.t.slice(1)}.`); } }
    for (const k in this.s.tags) if (k.startsWith('fly:')) { const us = this.tagged(k).filter((u) => u.down && u.o.k === 'idle' && u.fuel >= 0.95 && u.hp > u.mhp * 0.3); if (us.length) this.send(us, k.slice(4)); } // raiders refuel, then come again
    D.each?.(this); (D.beats ?? []).forEach((b, i) => { if (!this.s.fired.includes(i) && b.when(this)) { this.s.fired.push(i); b.do(this); } });
    (D.waves ?? []).forEach((w, i) => {
      const k = this.s.waves[i] ?? 0, from = w.after ? this.since(w.after) : this.t; if (from < 0 || (w.until && this.is(w.until)) || k >= (w.times ?? (w.every ? 99 : 1)) || from < w.at + k * (w.every ?? 0)) return;
      this.s.waves[i] = k + 1; const u: Troops = {}; for (const l in w.u) u[l as Line] = w.u[l as Line]! * Math.pow(w.up ?? 1, k); if (w.side >= 0 && !g.nations[w.side].alive && g.nations[w.side].cities === 0 && D.sides[w.side].towns?.length) return; this.march(w.side < 0 ? g.wild : w.side, u, w.from, w.to); if (w.warn && k === 0) this.say('!', w.warn);
    });
    if (!g.capital(this.me)?.cap) { const c = g.capital(this.me); if (c) c.cap = true; } // the first town you found is your capital
    for (const G of D.goals) if (G.k === 'treaty' && !G.bonus && !this.is(G.id) && G.with.filter((o) => !D.sides[o].towns?.length || g.citiesOf(o).length).length < (G.n ?? G.with.length)) return this.lose('The people you needed as friends have lost their last town.');
    for (const f of D.fail ?? []) if (f.when(this)) return this.lose(f.t);
    if (!D.roam && !g.citiesOf(this.me).length && !g.byNation[this.me].some((u) => u.line === 'settler')) return this.lose('Your last town has fallen.');
    if (D.roam && !g.citiesOf(this.me).length && !g.byNation[this.me].length) return this.lose('Nobody is left to go on.');
    if (D.goals.every((G) => G.bonus || this.is(G.id))) g.finish(this.me, 'mission');
  }
}
export { AGES, WALLS };
