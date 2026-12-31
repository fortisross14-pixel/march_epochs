// The rules of the world. No drawing here: this runs the same in a browser, a test, or a simulated match.
import { dropWall } from './ramparts';
import { ADMIN, AGES, NRES, OIL, RARES, RES, RES_DEFS, FOOD, WOOD, KNOW, zeros, type Bag, type ModKey } from '../data/base';
import { AIR_ROOM, BLD, BUILDINGS, BUILD_K, CARRIER_ROOM, GROW_CREW, LEVELS, SETTLERS, crewOf, workOf, SPACE_FLIGHT, SPACE_PARTS, type BuildingDef } from '../data/buildings';
import { COUNCIL_NEED, DECREE, DECREE_TIME, GOV, GOV_TIME, PROJ, councilCost, decreeCost, govCost, type ProjectDef } from '../data/policy';
import { CIVS } from '../data/civs';
import { TECHS, techsFor } from '../data/techs';
import { libraries, studyTime } from './schools';
import { needs } from './grow';
import { AGED, AIR_REACH, FAMILY, FOOT, LINES, LINE_AGE, MISSILE_REACH, NAVY, TIER_NAMES, TIER_POWER, UPGRADABLE, unitBaseCost, type Line } from '../data/units';
import { aiFate, aiInit, aiThink, findSpot } from './ai';
import { combatTick, beastsTick } from './combat';
const COUNCIL_REST = 300;
import { fallen } from './late';
import { armyOf, heroFell, heroOf, heroTick, hideTreasures, plunder } from './heroes';
import { decide, isWall, linked, roadsTick, townWork, wallLost } from './works';
import { SPY_MAX } from './spies';
import { recharge, shieldAt } from './future';
import { blockades, openSea, sacked } from './raid';
import { canHide, leaveB } from './hide';
import { inherit } from './heirloom';
import { SHORT_PACE, mark, shortTick } from './standing';
import { barrenTime, deepWinter, hunger, openMind, tradeK, workK, leagueTick, shut, turnTick } from './turning';
import { dues, fertile, masteryTick, ruled } from './mastery';
import { digTick, dropField, fieldToll, passFields, vehicle } from './field';
import { DIG_CREW, FIELD } from '../data/field';
import { ITEM, WALLS } from '../data/heroes';
import { Mission, missionWorld } from './mission';
import { ballot, diploTick, meet, canAttack } from './diplomacy';
import { disc, dist, nearest } from './geo';
import { Pathfinder, type Travel } from './path';
import { Rng, hash } from './rng';
import { DIFF, type Building, type City, type Dig, type Ev, type Field, type Hoard, type Road, type Nation, type Offer, type Order, type Pair, type League, type Route, type Storm, type Settings, type Tribute, type UN, type Unit, type Win } from './types';
import { DESERT, F_GAME, F_NONE, F_OIL, F_ORE, F_ROCK, F_RUIN, F_TREES, FERTILE, ICE, makeWorld, type World } from './world';

export const DT = 0.1;
export const CITIZEN_SHARE = 0.68; // the rest of the limit is kept for soldiers
export const POP_MAX = 180;
export const CALL_TIME = 14; // seconds for a citizen you sent for
const rgb = (c: number) => [1, 3, 5].map((i) => parseInt(CIVS[c].color.slice(i, i + 2), 16));
/** Rivals whose colours are easy to tell apart. */
function pickCivs(first: number, rest: number[], n: number): number[] {
  const out = [first], far = (a: number, b: number) => { const x = rgb(a), y = rgb(b); return Math.hypot((x[0] - y[0]) * 0.8, x[1] - y[1], (x[2] - y[2]) * 0.7); };
  for (let lim = 105; out.length < n; lim -= 12) for (const c of rest) if (out.length < n && !out.includes(c) && out.every((o) => far(o, c) >= lim)) out.push(c);
  return out;
}
export const NOBODY = 'Nobody is free';
/** How much more a caravan carries of what its partner has plenty of. */
export const PLENTY = 1.3;
export const YEAR = 240; // seconds per full turn of the seasons

export class Game {
  w: World; R: number; rng: Rng; t = 0; tick = 0; nextId = 1;
  nations: Nation[] = []; units = new Map<number, Unit>(); blds = new Map<number, Building>(); cities = new Map<number, City>();
  byNation: Unit[][] = []; bldsOf: Building[][] = [];
  owner: Int8Array; ownCity: Int32Array; blocked: Uint8Array; bAt: Int32Array; explored: Uint8Array[]; seen: Uint8Array; // seen: what the human sees right now
  pairs: Pair[] = []; op: number[][] = []; grudge: number[][] = [];
  offers: Offer[] = []; un: UN | null = null; win: Win | null = null; ev: Ev[] = []; pf: Pathfinder;
  me: number; terrDirty = true; uniq: Record<string, number> = {}; lairs: { c: number; alive: number; next: number }[] = [];
  borders: number[][] = []; // shared border length
  wall: Uint8Array; road: Uint8Array; roads: Road[] = []; cutAt = new Map<number, number>(); // wall: 1 wall, 2 gate. road: 1 whole, 2 broken
  field = new Map<number, Field>(); fk: Uint8Array; digs: Dig[] = []; // field works by cell, their kind for quick looks, and lines being dug
  /** Short game: when the world is counted. 0: not known yet. */ countAt = 0;
  league: League | null = null; leagueT = 0; cold = false; /* somewhere the long winter bites */ soil: Uint8Array; storms: Storm[] = []; tributes: Tribute[] = []; // burnt or watered ground, and who pays whom
  inside = new Map<number, Set<number>>(); // the ground behind walls people drew, by city
  hoards: Hoard[] = []; choices: { city: number; from: number; t: number }[] = []; // treasures still out there; captured cities waiting for the player's word
  groups: number[][] = Array.from({ length: 10 }, () => []); // the player's numbered groups
  mission: Mission | null = null; // the campaign chapter being played, if any
  headless = false; // true in simulated matches: skips the human's sight

  constructor(public s: Settings) {
    this.rng = new Rng(s.seed * 31 + 7);
    if (s.field) s.civs = [s.civ]; const n = s.civs?.length ?? { small: 5, medium: 8, large: 12 }[s.size];
    s.gen ??= 2; this.w = s.mission ? missionWorld(s) : makeWorld(s.seed, s.size, s.field ? 5 : n, s.map, s.gen); if (s.mission) this.mission = new Mission(this, s.mission);
    this.R = this.w.R;
    const N = this.w.n;
    this.owner = new Int8Array(N).fill(-1); this.ownCity = new Int32Array(N); this.blocked = new Uint8Array(N); this.bAt = new Int32Array(N);
    this.wall = new Uint8Array(N); this.road = new Uint8Array(N); this.fk = new Uint8Array(N); this.soil = new Uint8Array(N);
    this.pf = new Pathfinder(this.w, this.blocked); this.pf.wall = this.wall; this.pf.road = this.road; this.pf.works = this.fk; this.pf.hard = (n, c, v) => fieldToll(this, n, c, v); this.pf.toll = (n, c) => this.toll(n, c); this.pf.quay = (n, c) => { const x = this.cities.get(this.ownCity[c]); return x && x.wl && x.gap < 2 && this.hostile(n, x.n) && dist(this.w.geo, x.c, c) < 4.6 ? 45 : 0; };
    this.me = 0;
    let civs = s.civs;
    if (!civs) { const rest = this.rng.shuffle(CIVS.map((_, i) => i).filter((i) => i !== s.civ)); civs = pickCivs(s.civ, rest, n); }
    this.explored = civs.map(() => new Uint8Array(N)); this.seen = new Uint8Array(N);
    civs.forEach((c, i) => this.nations.push(this.newNation(i, c, i === 0)));
    this.nations.push(this.newNation(n, 0, false)); // the wild
    this.nations[n].alive = false;
    for (let i = 0; i <= n; i++) { this.byNation.push([]); this.bldsOf.push([]); }
    for (let i = 0; i < n * n; i++) this.pairs.push({ met: false, war: false, open: false, trade: false, pact: false, ally: false, truce: 0, since: 0 });
    this.op = civs.map(() => civs!.map(() => 0)); this.grudge = civs.map(() => civs!.map(() => 0)); this.borders = civs.map(() => civs!.map(() => 0));
  }
  get count() { return this.nations.length - 1; }
  get wild() { return this.nations.length - 1; }
  diff() { return DIFF[this.s.diff]; }
  /** How fast rivals work. Chapters keep the pace they were written for. */
  aiRate() { return this.mission ? { easy: 0.62, medium: 0.8, hard: 0.88 }[this.s.diff] : this.diff().aiRate; }

  /** Place the colonies. Separate from the constructor so a save can be loaded instead. */
  begin(): this {
    if (this.mission) { this.mission.begin(); return this; } if (this.s.field) return this.meadow();
    for (let i = 0; i < this.count; i++) {
      const c = this.w.starts[i], city = this.foundCity(i, c, true);
      city.pop = 6; this.nations[i].seat = city.id;
      const ring = disc(this.w.geo, c, 3).filter((x) => this.canStand(x) && dist(this.w.geo, x, c) > 1.5);
      this.spawn(i, 'scout', ring[0]); this.spawn(i, 'inf', ring[5]); this.spawn(i, 'inf', ring[9]);
      if (!this.nations[i].human) aiInit(this, this.nations[i]);
    }
    for (const c of this.w.lairs) this.lairs.push({ c, alive: 0, next: 20 + this.rng.next() * 40 });
    this.territory(); if (this.s.span && this.s.span[0] > 1) for (let i = 0; i < this.count; i++) this.jump(i, this.s.span[0]); hideTreasures(this); if (this.s.heirloom || this.s.carry) inherit(this);
    for (let i = 0; i < this.count; i++) { this.refresh(this.nations[i]); this.assign(this.nations[i]); this.income(this.nations[i], 0); if (this.nations[i].human) this.nations[i].auto = false; this.nations[i].mark = mark(this, this.nations[i]); }
    this.sight();
    return this;
  }
  /** A Short game can open in a later age: a working town, and everything older is known. */
  private jump(i: number, age: number) {
    const n = this.nations[i], c = this.capital(i)!; n.age = age; c.pop = 5 + age * 4; c.lvl = age >= 4 ? 3 : 2; n.res = [180, 170, 100, 60, age > 2 ? 90 : 0, age > 5 ? 200 : 0, 14].map((v) => Math.round(v * (1 + (age - 1) * 0.8)));
    TECHS.forEach((t, x) => { if (t.age < age) { n.techs[x] = true; for (const l of t.tiers ?? []) n.tiers[l] = Math.max(n.tiers[l] ?? 0, t.age); } }); this.refresh(n); this.territory();
    const L = ['farm', 'lumber', 'quarry', ...Array(age).fill('house'), 'farm', 'barracks', 'university', ...(age > 2 ? ['library', 'lumber', 'mine', 'farm', 'market', 'granary', 'house'] : []), ...(age > 3 ? ['university', 'office', 'mine', 'quarry', 'house', 'house'] : [])];
    for (const t of L) { const at = findSpot(this, i, t, c); if (at >= 0) this.place(i, t, at, c.id, true, true); }
    const b = this.blds.get(c.b)!; b.age = age; b.mhp = this.hpOf(b); b.hp = b.mhp; for (const u of this.byNation[i]) { u.tier = Math.max(1, this.tierOf(i, u.line)); u.uq = this.uniqueFor(i, u.line, u.tier); this.stats(u); u.hp = u.mhp; } for (const x of disc(this.w.geo, c.c, 9)) this.explored[i][x] = 1; this.refresh(n);
  }
  /** The city a nation began with. */
  home(n: number) { const s = this.nations[n].seat; if (s) return this.cities.get(s) ?? null; const b = this.w.starts[n]; for (const c of this.cities.values()) if (c.c === b) return c; return null; }
  /** The practice field: one big town, everybody free, everything known, nothing to pay. */
  private meadow(): this {
    const n = this.nations[0], c = this.w.starts[0], city = this.foundCity(0, c, true); city.pop = 24; city.lvl = 3; this.learnAll(3);
    const ring = disc(this.w.geo, c, 4).filter((x) => this.canStand(x) && dist(this.w.geo, x, c) > 2.5); for (const [i, l] of (['inf', 'inf', 'inf', 'ranged'] as Line[]).entries()) this.spawn(0, l, ring[i * 3]);
    this.territory(); this.refresh(n); this.assign(n); this.income(n, 0); n.auto = false; for (const x of disc(this.w.geo, c, 22)) this.explored[0][x] = 1; this.sight(); this.drain(); return this;
  }
  /** Practice only: more people, or empty ground again. */
  settlers(k: number) { const n = this.nations[0], c = this.capital(0)!; c.pop = Math.min(90, c.pop + k); this.refresh(n); this.assign(n); }
  clearField() { for (const b of [...this.bldsOf[0]]) if (b.type !== 'city') { this.ev.push({ k: 'raze', id: b.id, type: b.type, n: 0, c: b.c }); this.removeB(b); }; this.refresh(this.nations[0]); this.assign(this.nations[0]); }
  /** Practice only: jump to an age, knowing everything in it. */
  learnAll(age: number) {
    const n = this.nations[0], b = this.blds.get(this.capital(0)!.b)!; n.age = age; TECHS.forEach((t, i) => { n.techs[i] = t.age <= age; }); n.tiers = { inf: 1, ranged: 1, scout: 1, general: 1, settler: 1, supply: 1 }; TECHS.forEach((t) => { if (t.age <= age) for (const l of t.tiers ?? []) n.tiers[l] = Math.max(n.tiers[l] ?? 0, t.age); });
    for (const x of this.bldsOf[0]) x.age = age; for (const u of this.byNation[0]) { u.tier = Math.max(1, this.tierOf(0, u.line)); this.stats(u); u.hp = u.mhp; } b.age = age; this.refresh(n); this.assign(n);
  }
  newNation(id: number, civ: number, human: boolean): Nation {
    return {
      id, civ, human, alive: true, age: 1, res: [150, 170, 70, 0, 0, 0, 15], rate: zeros(), gross: zeros(), techs: TECHS.map(() => false), tech: -1, techP: 0, techQ: [], ageP: -1,
      builders: 0, proj: {}, gov: 'chiefdom', govT: 0, dec: '', decT: 0, councilT: 0,
      tiers: { inf: 1, ranged: 1, scout: 1, general: 1, settler: 1, supply: 1 }, mods: {}, pop: 0, army: 0, cap: 12, cities: 0, cityLimit: 1, idle: 0,
      weight: [2, 2, 1, 2, 2, 2, 2], auto: true, jobs: zeros(), slots: zeros(), routes: [], wants: {}, tradeV: 0, gdp: 0, power: 0, land: 0, starve: 0, trade: zeros(),
      heroes: [], vault: [], mastery: [], rest: {}, turns: [], ageAt: 0, space: 0, spaceP: -1, flight: -1, ecoT: 0, bad: 0, ai: null, stats: { kills: 0, lost: 0, built: 0, taken: 0, wars: 0 }, hist: [],
    };
  }

  // ───────────── lookups
  pair(a: number, b: number): Pair { return this.pairs[Math.min(a, b) * this.count + Math.max(a, b)]; }
  hostile(a: number, b: number): boolean { if (a === b) return false; const W = this.wild; if (a === W || b === W) return true; return this.pair(a, b).war; }
  mod(n: number, k: ModKey): number { return this.nations[n].mods[k] ?? 0; }
  civ(n: number) { return this.mission?.civ(n) ?? CIVS[this.nations[n].civ]; }
  /** +1 deep winter in the north, -1 in the south. Every game opens in spring where the player lives. */
  get season() { return -Math.sin((this.t / YEAR) * Math.PI * 2) * (Math.sign(this.w.geo.p[this.w.starts[this.me] * 3 + 1]) || 1); }
  winterAt(c: number): number { // 0..1 how deep winter is at a cell
    if (this.cold && deepWinter(this, c)) return 1;
    if (this.s.field) return 0;
    const lat = this.w.geo.p[c * 3 + 1], ph = this.season * Math.sign(lat);
    return Math.max(0, ph) * Math.min(1, Math.max(0, (Math.abs(lat) - 0.12) * 2.2));
  }
  /** What it costs this nation to walk through a wall cell. Friends use the gates; enemies count on breaking something; everybody else stays out. */
  toll(n: number, c: number): number {
    const b = this.blds.get(this.bAt[c]); if (!b) return 1; const w = this.wall[c]; if (n === this.wild) return 0;
    if (b.n === n || (n < this.count && (this.pair(b.n, n).ally || this.pair(b.n, n).open))) return w === 2 ? 1 : 0;
    return this.hostile(n, b.n) ? (w === 2 ? 12 : 18) + (b.hp / b.mhp) * 8 : 0;
  }
  /** May this nation walk over the cell, as far as walls go? */
  passes(n: number, c: number) { return !this.wall[c] || (this.wall[c] === 2 && this.toll(n, c) === 1); }
  knows(n: number, tech: string) { return this.nations[n].techs[IX[tech]]; }
  techName(id: string) { return TECHS[IX[id]].name; }
  near(c: number, r: number, f: (u: Unit) => boolean) { for (const u of this.units.values()) if (f(u) && dist(this.w.geo, u.c, c) < r) return true; return false; }
  redoRoads() { this.road.fill(0); for (const r of this.roads) { const to = Math.floor(r.k * r.cells.length + 1e-6); for (let i = 0; i < to; i++) this.road[r.cells[i]] = this.cutAt.has(r.cells[i]) ? 2 : 1; } this.ev.push({ k: 'roads' }); }
  canStand(c: number) { return this.w.land[c] >= 0 && this.w.rough[c] < 2 && !this.blocked[c]; }
  capital(n: number): City | null { let best: City | null = null; for (const c of this.cities.values()) if (c.n === n && (!best || (c.cap && !best.cap) || (c.cap === best.cap && c.id < best.id))) best = c; return best; }
  nearestCity(n: number, c: number, ally = false): City | null { let b: City | null = null, d = 1e9; for (const k of this.cities.values()) if (k.n === n || (ally && n < this.count && k.n !== n && this.pair(k.n, n).ally)) { const e = dist(this.w.geo, k.c, c); if (e < d) { d = e; b = k; } } return b; }
  citiesOf(n: number): City[] { const o: City[] = []; for (const c of this.cities.values()) if (c.n === n) o.push(c); return o; }
  bldCount(n: number, type: string): number { let k = 0; for (const b of this.bldsOf[n]) if (b.type === type) k++; return k; }
  has(n: number, type: string): boolean { for (const b of this.bldsOf[n]) if (b.type === type && b.prog >= 1) return true; return false; }
  /** Every people calls one common building by its own name. */
  bName(n: number, type: string): string { const c = CIVS[this.nations[n].civ]; return n < this.count && c.ub.base === type ? c.ub.name : BLD[type].name; }
  lvlOf(b: Building): number { return this.cities.get(b.city)?.lvl ?? 1; }
  topLevel(n: number): number { let k = 0; for (const c of this.cities.values()) if (c.n === n && c.lvl > k) k = c.lvl; return k; }
  slotsOf(b: Building): number { const s = BLD[b.type].slots; return s && !this.cities.get(b.city)?.free ? s + (b.lv - 1) : 0; }
  hasRare(n: number, r: number): boolean { for (const b of this.bldsOf[n]) if (b.type === 'post' && b.prog >= 1 && this.w.rare[b.c] === r) return true; return false; }
  rares(n: number): number[] { const o: number[] = []; for (const b of this.bldsOf[n]) if (b.type === 'post' && b.prog >= 1) { const r = this.w.rare[b.c]; if (!o.includes(r)) o.push(r); } return o; }

  // ───────────── modifiers
  refresh(n: Nation) {
    const m: Partial<Record<ModKey, number>> = {};
    const add = (e?: Partial<Record<ModKey, number>>, k = 1) => { if (e) for (const x in e) m[x as ModKey] = (m[x as ModKey] ?? 0) + e[x as ModKey]! * k; };
    const civ = CIVS[n.civ];
    add(civ.trait.eff); add(civ.war.eff);
    TECHS.forEach((t, i) => { if (n.techs[i]) add(t.eff); });
    for (const r of this.rares(n.id)) add(RARES[r].eff);
    let cap = 0;
    let own = false;
    for (const b of this.bldsOf[n.id]) if (b.prog >= 1 && !this.cities.get(b.city)?.free) {
      const d = BLD[b.type]; add(d.eff, 1 + (b.lv - 1) * 0.4); if (b.type === civ.ub.base) own = true;
      cap += b.type === 'city' ? LEVELS[(this.cities.get(b.id)?.lvl ?? 1) - 1].cap : (d.popCap ?? 0) * (1 + (b.lv - 1) * 0.4);
    }
    if (own) add(civ.ub.eff);
    for (const id in n.proj) add(PROJ[id]?.eff);
    if (n.gov) add(GOV[n.gov].eff); if (n.govT > 0) add({ rate_all: -0.15, morale: -0.1 });
    if (n.dec) add(DECREE[n.dec].eff);
    for (const c of this.cities.values()) if (c.n === n.id && c.show) add(ITEM[c.show]?.eff);
    cap = Math.round(cap);
    n.mods = m;
    n.cap = Math.min(POP_MAX, cap + (m.pop_cap ?? 0) + (n.room ?? 0));
    n.cityLimit = n.lim ?? 1 + (m.city_limit ?? 0);
    for (const u of this.byNation[n.id]) this.stats(u, true);
  }
  unitPower(n: number, line: Line, tier: number, uq: number) {
    const L = LINES[line], g = Math.pow(TIER_POWER, tier - 1) * (line === 'beast' && n < this.count ? 1.3 : 1), m = (k: ModKey) => this.mod(n, k), u = uq >= 0 ? this.civ(n).units[uq] : null, nat = this.nations[n];
    const fam = FAMILY[line] ?? '', mine = fam !== '';
    const ab = line === 'fighter' || line === 'bomber' ? 3.2 : line === 'drone' ? 2.4 : line === 'sub' ? 1.15 : 1;
    const hp = L.hp * g * ab * (1 + m('hp_all') + (mine ? m(`hp_${fam}` as ModKey) : 0) + (u?.hp ?? 0)) * (nat?.human ? this.diff().youHp : 1);
    const atk = L.atk * g * ab * (1 + m('atk_all') + (mine ? m(`atk_${fam}` as ModKey) : 0) + (u?.atk ?? 0));
    const modern = (line === 'cav' || line === 'light') && tier >= 7, gun = tier >= 5 && (line === 'inf' || (line === 'light' && tier < 7)) || (line === 'sword' && tier >= 7);
    const range = (modern ? 2.6 : gun ? 2.1 : line === 'siege' && tier === 2 ? 1 : L.range + (line === 'ranged' ? Math.max(0, tier - 2) * 0.1 : line === 'siege' ? tier * 0.12 : line === 'capital' ? Math.max(0, tier - 5) * 0.4 : 0));
    const rng = u?.range ? (u.range > 1 ? range + u.range : range * (1 + u.range)) : range;
    const speed = L.speed * (1 + m('speed_all') + (fam === 'cav' ? m('speed_cav') : fam === 'ship' ? m('speed_ship') : 0) + (u?.speed ?? 0)) * (tier >= 7 && L.domain === 'land' ? 1.12 : 1);
    return { hp, atk, range: rng, speed, sight: L.sight + m('sight') };
  }
  stats(u: Unit, keep = false) { const s = this.unitPower(u.n, u.line, u.tier, u.uq); const f = keep && u.mhp > 0 ? u.hp / u.mhp : 1; u.mhp = s.hp * (u.hero ? 1.5 * (1 + (heroOf(this, u.n, u.hero)?.lv ?? 1) * 0.12) : 1); u.hp = u.mhp * f; }
  uniqueFor(n: number, line: Line, tier: number): number { return this.civ(n).units.findIndex((u) => u.line === line && u.tiers.includes(tier)); }
  tierOf(n: number, line: Line): number {
    if ((LINE_AGE[line] ?? 0) > this.nations[n].age) return 0;
    if (AGED.includes(line)) return line === 'sub' || line === 'missile' || line === 'nuke' ? (this.nations[n].tiers[line] ? this.nations[n].age : 0) : this.nations[n].age;
    return this.nations[n].tiers[line] ?? 0;
  }
  unitName(n: number, line: Line, tier: number, uq = this.uniqueFor(n, line, tier)): string { return uq >= 0 ? this.civ(n).units[uq].name : (TIER_NAMES[line]?.[tier] ?? LINES[line].name); }

  // ───────────── costs
  costK(n: number) { return this.s.field ? 0 : this.nations[n].human ? 1 : this.diff().aiCost; }
  unitCost(n: number, line: Line): Bag {
    const t = Math.max(1, this.tierOf(n, line)), uq = this.uniqueFor(n, line, t);
    let same = 0; for (const u of this.byNation[n]) if (u.line === line) same++;
    const ramp = line === 'settler' ? 1 + (ruled(this, n) - 1) * 0.45 : line === 'nuke' || line === 'missile' ? 1 : 1 + Math.max(0, same - 3) * 0.025;
    const k = (1 + this.mod(n, 'unit_cost') + (uq >= 0 ? this.civ(n).units[uq].cost ?? 0 : 0)) * ramp * this.costK(n);
    const out = unitBaseCost(line, line === 'settler' || line === 'scout' ? Math.min(t, 4) : t).map((v) => Math.round((v * k) / 5) * 5);
    if (this.dry(n)) out[OIL] = 0;
    if (this.nations[n].age < 3 && out[4]) { out[2] += out[4]; out[4] = 0; } // nobody digs iron yet: a chapter that hands out ships early takes stone
    return out;
  }
  buildCostRaw(n: number, type: string): Bag { return this.buildCost(n, type, true); }
  buildCost(n: number, type: string, flat = false): Bag {
    const d = BLD[type], nat = this.nations[n]; let same = 0;
    for (const b of this.bldsOf[n]) if (b.type === type) same++;
    const ramp = flat || d.cat === 'wonder' ? 1 : 1 + same * (type === 'house' ? 0.05 : d.res !== undefined ? 0.06 : 0.12);
    const g = d.cat === 'wonder' ? 1 : 1 + Math.max(0, nat.age - d.age) * 0.28;
    const k = Math.max(0.4, 1 + this.mod(n, 'build_cost')) * ramp * g * this.costK(n);
    return d.cost.map((v, r) => (r === OIL && this.dry(n) ? 0 : Math.round((v * k) / 5) * 5));
  }
  /** Fusion: nothing you build or train needs oil any more. */
  dry(n: number) { return !this.mission && this.knows(n, 'fusion'); }
  /** Diffusion: every nation you know that already has a tech makes it cheaper. */
  diffusion(n: number, tech: number): { k: number; from: number[] } {
    let k = 0; const from: number[] = [];
    for (let o = 0; o < this.count; o++) {
      if (o === n || !this.nations[o].alive || !this.nations[o].techs[tech] || !this.pair(o, n).met) continue;
      from.push(o); k += this.neighbours(n, o) ? 0.15 : 0.06;
      if (this.pair(o, n).pact) k += 0.08;
    }
    return { k: Math.min(0.6, k), from };
  }
  neighbours(a: number, b: number): boolean { // share a continent
    for (const c of this.cities.values()) if (c.n === a) for (const d of this.cities.values()) if (d.n === b && this.w.land[c.c] === this.w.land[d.c]) return true;
    return false;
  }
  techCost(n: number, tech: number): Bag {
    const k = Math.max(0.3, 1 + this.mod(n, 'research_cost')) * (1 - this.diffusion(n, tech).k) * this.costK(n) * (TECHS[tech].age > this.nations[n].age ? 1.8 : 1); // ahead of its time
    return TECHS[tech].cost.map((v) => Math.round((v * k) / 5) * 5);
  }
  ageDiscount(n: number): number {
    let k = 0; const a = this.nations[n].age;
    for (let o = 0; o < this.count; o++) if (o !== n && this.nations[o].alive && this.nations[o].age > a && this.pair(o, n).met) k += this.neighbours(n, o) ? 0.14 : 0.06;
    return Math.min(0.45, k);
  }
  ageCost(n: number): Bag | null {
    const a = AGES[this.nations[n].age]; if (!a) return null;
    const k = Math.max(0.4, 1 + this.mod(n, 'age_cost')) * (1 - this.ageDiscount(n)) * this.costK(n);
    return a.cost.map((v) => Math.round((v * k) / 10) * 10);
  }
  can(n: number, c: Bag): boolean { const r = this.nations[n].res; for (let i = 0; i < NRES; i++) if (r[i] < c[i]) return false; return true; }
  pay(n: number, c: Bag) { const r = this.nations[n].res; for (let i = 0; i < NRES; i++) r[i] -= c[i]; }
  techsInAge(n: number, age = this.nations[n].age): number { let k = 0; TECHS.forEach((t, i) => { if (t.age === age && this.nations[n].techs[i]) k++; }); return k; }

  // ───────────── commands (used by the interface and by rivals alike)
  whyNotTech(n: number, i: number): string {
    const N = this.nations[n], t = TECHS[i];
    if (N.techs[i]) return 'Known'; if (this.mission && t.age > this.mission.maxAge) return 'Not in this chapter'; if (t.age > N.age + 1) return `Needs the ${AGES[t.age - 2].name}`;
    return '';
  }
  research(n: number, i: number, queue = false): boolean {
    const N = this.nations[n]; if (this.whyNotTech(n, i) || N.tech === i) return false;
    if (N.tech >= 0) { if (queue && !N.techQ.includes(i) && N.techQ.length < 6) { N.techQ.push(i); return true; } return false; }
    const c = this.techCost(n, i); if (!this.can(n, c)) { if (queue && !N.techQ.includes(i)) { N.techQ.push(i); return true; } return false; }
    this.pay(n, c); N.tech = i; N.techP = 0; N.techQ = N.techQ.filter((x) => x !== i);
    return true;
  }
  whyNotAge(n: number): string {
    const N = this.nations[n]; if (N.age >= 8) return 'This is the last age'; if (this.mission && N.age >= this.mission.maxAge) return 'This chapter stays in its age'; if (N.ageP >= 0) return 'Already under way';
    const k = techsFor(N.age) - this.techsInAge(n); if (k > 0) return `Learn ${k} more ${AGES[N.age - 1].name} ${k === 1 ? 'technology' : 'technologies'}`;
    const c = this.ageCost(n)!; if (N.res[KNOW] < c[KNOW] && !N.slots[KNOW]) return N.techs[IX.writing] ? 'Needs knowledge. Build a University' : 'Needs knowledge. Learn Writing, then build a University'; return this.can(n, c) ? '' : 'Not enough resources';
  }
  advance(n: number): boolean { if (this.whyNotAge(n)) return false; this.pay(n, this.ageCost(n)!); this.nations[n].ageP = 0; return true; }

  unlocked(n: number, d: BuildingDef): boolean {
    const N = this.nations[n]; if (d.id === 'city' || d.id === 'camp' || N.age < d.age || (N.human && this.mission?.banned(d.id))) return false;
    return (!d.tech || N.techs[IX[d.tech]]) && (!d.proj || !!N.proj[d.proj]);
  }
  richness(n: number, d: BuildingDef, c: number): number {
    const w = this.w; let k = 0;
    const near = (f: number, full: number) => { for (const x of disc(w.geo, c, 2)) if (w.feat[x] === f) k++; return Math.min(1.15, k / full); };
    switch (d.need) {
      case 'farm': { let f = 0, m = 0; for (const x of disc(w.geo, c, 1)) { m++; f += this.soil[x] ? fertile(this, x) : w.land[x] >= 0 && w.rough[x] === 0 ? FERTILE[w.biome[x]] : 0; } return Math.max(0.3, f / m); }
      case 'forest': return near(F_TREES, 7); case 'rock': return near(F_ROCK, 3); case 'ore': return near(F_ORE, 3);
      case 'game': { let t = 0, g = 0; for (const x of disc(w.geo, c, 2)) { if (w.feat[x] === F_TREES) t++; if (w.feat[x] === F_GAME) g++; } return Math.min(1.25, g * 0.42 + t * 0.055); }
      case 'coast': return 1; case 'oil': return 1;
    }
    return 1;
  }
  whyNotBuild(n: number, type: string, c: number): string {
    const d = BLD[type], w = this.w;
    if (w.land[c] < 0 && !(d.need === 'rare' && w.rare[c] >= 0)) return 'Needs dry land';
    if (w.rough[c] === 2) return 'Too steep';
    if (d.cat === 'wonder' && !this.mission) { let wet = 0; for (let k = 0; k < 6; k++) { const m = w.geo.nb[c * 6 + k]; if (m >= 0 && w.land[m] < 0) wet++; } if (wet > 2) return 'Too close to the water for a wonder'; }
    if (this.owner[c] !== n) return 'Outside your borders';
    const wallB = this.wall[c] && (d.need === 'rare' || d.need === 'oil'); if (this.bAt[c] && !wallB) return this.wall[c] ? 'The wall stands here' : 'Occupied';
    if (this.fk[c]) return `${FIELD[this.field.get(c)!.k].name} in the way`; if (this.road[c]) return 'A road runs here'; if (type !== 'city' && this.cities.get(this.ownCity[c])?.job === 'road' && this.roads.some((r) => r.k < 1 && r.cells.includes(c))) return 'A road will run here';
    for (let k = 0; k < 6; k++) { const m = w.geo.nb[c * 6 + k]; if (m >= 0 && this.bAt[m]) { if (this.wall[m] === 2) return 'Keep the gate clear'; if (!this.wall[m]) return 'Too close to another building'; } }
    const home = this.cities.get(this.ownCity[c]); if (home?.free) return `${home.name} rules its own land`;
    if (type !== 'city' && home && (d.lvl ?? 1) > home.lvl) return d.lvl === 3 ? `Needs a City. ${home.name} is a ${LEVELS[home.lvl - 1].name}` : `Needs a Town. ${home.name} is a Post`;
    if (d.capital && !home?.cap) return 'Only in your capital';
    if (type !== 'city') for (const x of this.cities.values()) if (dist(w.geo, x.c, c) < 2.2) return 'Too close to the city center';
    if (d.need === 'rare') { if (w.rare[c] < 0) return 'Place it on a rare resource'; if (RARES[w.rare[c]].age > this.nations[n].age) return `Useful from the ${AGES[RARES[w.rare[c]].age - 1].name}`; }
    else if (w.rare[c] >= 0) return 'Keep this for a Trading House';
    if (d.need === 'oil' ? w.feat[c] !== F_OIL : false) return 'Place it on an oil seep';
    if (d.need === 'coast' && !w.coast[c]) return 'Needs the shore';
    if (d.need === 'farm' && (this.richness(n, d, c) < 0.35 || w.biome[c] === ICE)) return 'Nothing would grow here';
    if ((d.need === 'forest' || d.need === 'rock' || d.need === 'ore' || d.need === 'game') && this.richness(n, d, c) < 0.3) return { forest: 'Needs forest nearby', rock: 'Needs rocks nearby', ore: 'Needs ore nearby', game: 'Needs game or woods nearby' }[d.need];
    const city = this.ownCity[c];
    if (d.perCity) { let k = 0; for (const b of this.bldsOf[n]) if (b.type === type && b.city === city) k++; if (k >= d.perCity) return d.perCity === 1 ? 'One per city' : `${d.perCity} per city`; }
    if (d.perNation && this.bldCount(n, type) >= d.perNation) return d.perNation === 1 ? 'You already have one' : `Limit of ${d.perNation}`;
    if (d.unique && this.uniq[type] !== undefined) return 'Already built somewhere';
    return '';
  }
  build(n: number, type: string, c: number, free = false): Building | null {
    if (!this.unlocked(n, BLD[type]) || this.whyNotBuild(n, type, c)) return null;
    const cost = this.buildCost(n, type); if (!free) { if (!this.can(n, cost)) return null; this.pay(n, cost); }
    const b = this.place(n, type, c, this.ownCity[c], false); this.assign(this.nations[n]); return b;
  }
  place(n: number, type: string, c: number, city: number, done: boolean, quiet = false): Building {
    if (this.wall[c]) this.removeB(this.blds.get(this.bAt[c])!); if (this.fk[c]) dropField(this, c);
    const d = BLD[type], id = this.nextId++;
    const mhp = this.bldHp(n, type);
    const b: Building = { id, n, type, city: city || id, c, hp: done ? mhp : mhp * 0.15, mhp, prog: done ? 1 : 0, workers: 0, crew: 0, rich: this.richness(n, d, c), q: [], rally: -1, cd: 0, tgt: 0, hit: -99, age: this.nations[n].age, loop: false, born: this.t, lv: 1, up: -1, pj: '', pp: 0, ms: 0 };
    this.blds.set(id, b); this.bldsOf[n].push(b); this.bAt[c] = id; if (this.w.land[c] >= 0) this.blocked[c] = 1; if (isWall(type)) this.wall[c] = type === 'gate' ? 2 : 1;
    if (this.w.feat[c] === F_TREES || this.w.feat[c] === F_ROCK || this.w.feat[c] === F_GAME) this.w.feat[c] = F_NONE;
    if (d.unique) this.uniq[type] = id;
    // anyone standing here steps aside
    for (const u of this.units.values()) if (u.c === c && LINES[u.line].domain === 'land') { for (let k = 0; k < 6; k++) { const m = this.w.geo.nb[c * 6 + k]; if (m >= 0 && this.canStand(m)) { this.setPos(u, m); break; } } }
    if (!quiet) this.ev.push({ k: 'placed', id, n, type, c });
    return b;
  }
  bldHp(n: number, type: string, lv = 1) { if (isWall(type)) { const W = WALLS[lv - 1]; return BLD[type].hp * W.hp * Math.pow(1.22, Math.min(this.nations[n].age, W.till) - 1) * (1 + this.mod(n, 'city_hp')); } const a = Math.pow(1.22, this.nations[n].age - 1), strong = type === 'city' || type === 'fort' || type === 'tower' || type === 'bunker'; return BLD[type].hp * a * (type === 'city' ? LEVELS[lv - 1].hp : 1 + (lv - 1) * 0.25) * (1 + (strong ? this.mod(n, 'city_hp') : 0)); }
  hpOf(b: Building) { return this.bldHp(b.n, b.type, b.type === 'city' ? this.cities.get(b.id)?.lvl ?? 1 : b.lv); }
  rehp(b: Building) { const f = b.hp / b.mhp; b.mhp = this.hpOf(b); b.hp = b.mhp * f; }
  demolish(id: number) { const b = this.blds.get(id); if (!b || b.type === 'city') return; if (isWall(b.type)) { dropWall(this, b.n, b.c); return; } const c = this.buildCost(b.n, b.type); c.forEach((v, i) => (this.nations[b.n].res[i] += v * (b.prog < 1 ? 0.8 : 0.35))); this.removeB(b); this.refresh(this.nations[b.n]); this.assign(this.nations[b.n]); }
  removeB(b: Building) {
    this.blds.delete(b.id); this.bldsOf[b.n] = this.bldsOf[b.n].filter((x) => x !== b); this.bAt[b.c] = 0; this.blocked[b.c] = 0; if (this.wall[b.c]) { this.wall[b.c] = 0; wallLost(this, b); }
    if (this.uniq[b.type] === b.id) delete this.uniq[b.type];
    if (this.un?.b === b.id) this.un = null;
    if (BLD[b.type].border) this.terrDirty = true;
  }
  trainable(n: number, line: Line): string {
    const t = this.tierOf(n, line); if (this.nations[n].human && this.mission?.banned(line)) return 'Not in this chapter';
    if (!t && LINE_AGE[line]) return `Needs the ${AGES[LINE_AGE[line]! - 1].name}`;
    if (!t) return line === 'sub' || line === 'missile' || line === 'nuke' ? 'Your Laboratory must develop this' : 'Needs a new technology';
    if (line === 'settler' && ruled(this, n) + this.byNation[n].filter((u) => u.line === 'settler').length + this.queued(n, 'settler') >= this.nations[n].cityLimit) return `City limit reached (${this.nations[n].cityLimit})`;
    if (line === 'spy' && this.byNation[n].filter((u) => u.line === 'spy').length + this.queued(n, 'spy') >= SPY_MAX) return `${SPY_MAX} spies are all you can trust`;
    if (line === 'general') return 'Commanders are chosen, not trained';
    return '';
  }
  queued(n: number, line: Line): number { let k = 0; for (const b of this.bldsOf[n]) for (const q of b.q) if (q.line === line) k++; return k; }
  train(b: Building, line: Line): string {
    const d = BLD[b.type]; if (b.prog < 1 || !d.trains?.includes(line)) return 'Not here';
    const why = this.trainable(b.n, line); if (why) return why; if (this.cities.get(b.city)?.free) return 'They rule themselves';
    if (LINES[line].domain === 'air' && AIR_REACH[line] && this.basedAt(b.id) + b.q.length >= this.roomAt(b.id)) return 'This airbase is full';
    if ((line === 'nuke' || line === 'missile') && b.workers + b.ms + b.q.length >= 2 + b.lv * 2) return 'No more room';
    if (b.q.length >= 6) return 'Queue is full';
    const cost = this.unitCost(b.n, line); if (!this.can(b.n, cost)) return 'Not enough resources';
    this.pay(b.n, cost);
    const t = LINES[line].time * (1 + (Math.max(1, this.tierOf(b.n, line)) - 1) * 0.1) / (1 + this.mod(b.n, 'train_speed') + (b.lv - 1) * 0.25);
    b.q.push({ line, p: 0, time: t, cost });
    return '';
  }
  /** Citizens come by themselves; food on the table brings them sooner. */
  callCost(city: City): Bag { const c = zeros(); c[FOOD] = Math.round((36 + city.pop * 2.4) / 5) * 5; return c; }
  whyNotCall(city: City): string { if (city.free) return 'They rule themselves'; const n = this.nations[city.n]; if (this.blds.get(city.b)!.prog < 1) return 'Still being founded'; if ((city.call ?? 0) >= 5) return 'Five are on their way already'; if (n.pop + n.army + (city.call ?? 0) >= n.cap) return 'No room. Build Homes'; return this.can(city.n, this.callCost(city)) ? '' : 'Not enough food'; }
  callCitizen(city: City): string { const w = this.whyNotCall(city); if (w) return w; this.pay(city.n, this.callCost(city)); city.call = (city.call ?? 0) + 1; return ''; }
  /** Seconds until the next citizen, or why nobody comes. */
  nextCitizen(city: City): number | string { const n = this.nations[city.n], b = this.blds.get(city.b)!, own = n.pop < Math.floor(n.cap * CITIZEN_SHARE); if (city.unrest > 0) return 'Nobody comes during unrest'; if (n.starve || barrenTime(this, n)) return 'Nobody comes to a hungry town'; if (n.pop + n.army >= n.cap) return 'No room. Build Homes'; if (!own && !city.call) return 'Spare room is kept for soldiers. Build Homes or send for one'; if (!city.call && n.res[FOOD] < 12) return 'Not enough food'; const v = (city.call ? 1 / CALL_TIME : 0) + (own ? (0.055 / (1 + city.pop * 0.055)) * (1 + this.mod(city.n, 'pop_growth')) * (this.t - b.hit < 10 ? 0.2 : 1) : 0); return Math.max(1, Math.ceil((1 - city.grow) / v)); }
  cancelTrain(b: Building, i: number) { const q = b.q[i]; if (!q) return; q.cost.forEach((v, r) => (this.nations[b.n].res[r] += v)); b.q.splice(i, 1); }

  spawn(n: number, line: Line, c: number): Unit {
    const id = this.nextId++, tier = line === 'beast' ? 1 : Math.max(1, this.tierOf(n, line)), p = this.w.geo.p;
    const u: Unit = { id, n, line, tier, uq: line === 'beast' ? -1 : this.uniqueFor(n, line, tier), x: p[c * 3], y: p[c * 3 + 1], z: p[c * 3 + 2], c, hx: 0, hy: 0, hz: 0, hp: 1, mhp: 0, mor: 100, xp: 0, o: { k: 'idle', c, t: 0 }, path: [], pi: 0, dest: c, stance: LINES[line].civilian || line === 'scout' ? 1 : 0, form: 0, cd: 0, tgt: 0, hit: -99, rout: 0, still: 0, buff: 0, march: 0, ab: 0, base: 0, mv: false, dmgBy: -1, repath: 0, home: 0, fuel: 0, down: false, led: 0, hero: 0, near: false, fort: 0, guard: 0, dug: 0, dig: -99, in: 0, hid: false, loud: -99, amb: 0, sky: 0, jam: 0 };
    const a = -1.57 + (hash(id) - 0.5) * 1.1, t = Math.abs(u.y) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let ex = t[1] * u.z - t[2] * u.y, ey = t[2] * u.x - t[0] * u.z, ez = t[0] * u.y - t[1] * u.x; const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
    const nx = u.y * ez - u.z * ey, ny = u.z * ex - u.x * ez, nz = u.x * ey - u.y * ex;
    u.hx = ex * Math.cos(a) + nx * Math.sin(a); u.hy = ey * Math.cos(a) + ny * Math.sin(a); u.hz = ez * Math.cos(a) + nz * Math.sin(a);
    this.stats(u); u.hp = u.mhp;
    this.units.set(id, u); this.byNation[n].push(u);
    return u;
  }
  setPos(u: Unit, c: number) { const p = this.w.geo.p; u.x = p[c * 3]; u.y = p[c * 3 + 1]; u.z = p[c * 3 + 2]; u.c = c; }
  /** Soldiers go home for good. It makes room for others, and nobody counts it as a loss. */
  dismiss(ids: number[]): number { let k = 0; for (const i of ids) { const u = this.units.get(i); if (!u || u.hero || u.load || u.in || u.sky) continue; this.units.delete(i); const l = this.byNation[u.n]; l.splice(l.indexOf(u), 1); k++; } if (k) { this.refresh(this.nations[this.me]); } return k; }
  kill(u: Unit, by = -1) {
    if (!this.units.delete(u.id)) return;
    const l = this.byNation[u.n], i = l.indexOf(u); if (i >= 0) l.splice(i, 1);
    if (u.n < this.count) this.nations[u.n].stats.lost++;
    if (by >= 0 && by < this.count) this.nations[by].stats.kills++;
    if (u.load && u.load > 0) { const x = this.cities.get(u.load); if (x) { x.move = 0; x.pop = Math.max(2, Math.floor(x.pop * 0.7)); } }
    this.ev.push({ k: 'die', id: u.id, line: u.line, n: u.n, x: u.x, y: u.y, z: u.z }); if (u.hero) heroFell(this, u, by); else fallen(this, u);
  }
  travel(u: Unit): Travel {
    const n = this.nations[u.n], ocean = n?.techs[IX.navigation], coast = n?.techs[IX.sailing];
    if (LINES[u.line].domain === 'sea') return ocean ? 'ship2' : 'ship1';
    const v = vehicle(u); return u.n === this.wild ? 'land0' : ocean ? (v ? 'land2v' : 'land2') : coast ? (v ? 'land1v' : 'land1') : v ? 'land0v' : 'land0';
  }
  /** Send units somewhere together; each gets its own spot around the target. */
  order(ids: number[], k: Order['k'], c: number, t = 0) {
    const set = new Set(ids); for (const i of ids) { const u = this.units.get(i); if (u?.hero) for (const a of armyOf(this, u.n, u.hero)) set.add(a.id); } // an army goes where its commander goes
    const all = [...set].map((i) => this.units.get(i)).filter((u): u is Unit => !!u && u.rout <= 0 && !u.sky);
    const wing = all.filter((u) => AIR_REACH[u.line]); if (wing.length) this.fly(wing, k, c, t);
    let us = all.filter((u) => !AIR_REACH[u.line]);
    if (k === 'hide') { const b = this.blds.get(t); if (!b) return; for (const u of us) if (u.line === 'guer' && u.in !== t && !canHide(this, u.n, b)) { leaveB(this, u); u.base = 0; this.go(u, { k, c: b.c, t }, b.c); } return; }
    if (k === 'idle') us = us.filter((u) => !u.in); else for (const u of us) leaveB(this, u);
    if (!us.length) return;
    const land = us.filter((u) => LINES[u.line].domain !== 'air');
    const slow = us.length > 1 ? Math.min(...land.map((u) => this.speedOf(u))) : 0;
    if (k === 'move' || k === 'amove') {
      const rank = (u: Unit) => ({ inf: 0, sword: 1, cav: 1, light: 2, general: 2, ranged: 3, siege: 4, supply: 5, ship: 0, sub: 1, capital: 2, carrier: 4 } as Record<string, number>)[u.line] ?? 3;
      const sorted = [...us].sort((a, b) => rank(a) - rank(b));
      const step = us[0].form === 1 ? 2 : 1; // loose order spreads out
      const spots = disc(this.w.geo, c, 3 + Math.ceil(Math.sqrt(us.length)) * step), row = this.ranks(us, c, step);
      const used = new Set<number>(), holes = spots.filter((s) => this.fk[s] === 1 && dist(this.w.geo, s, c) < 3.6); // foot soldiers climb into the trench
      // closest spots to the front rank, along the direction of travel
      const lead = sorted[0]; const P = this.w.geo.p;
      const wild = this.w.feat[c] === F_TREES, woods = (s: number) => (s !== c && !(wild && this.w.feat[s] === F_TREES) && [F_TREES, F_ROCK, F_ORE].includes(this.w.feat[s]) ? 0.7 : 0); // rather stand in the open
      const score = (s: number) => woods(s) + dist(this.w.geo, s, c) + 0.35 * (P[s * 3] * lead.x + P[s * 3 + 1] * lead.y + P[s * 3 + 2] * lead.z) * 0;
      const list = spots.map((s) => ({ s, v: score(s) })).sort((a, b) => a.v - b.v);
      for (const u of sorted) {
        const air = LINES[u.line].domain === 'air', sea = LINES[u.line].domain === 'sea';
        let spot = c; const h = holes.length && FOOT.includes(u.line) ? holes.findIndex((s) => !used.has(s)) : -1; if (h >= 0) { spot = holes[h]; holes.splice(h, 1); used.add(spot); this.go(u, { k, c: spot, t: 0 }, spot); u.base = slow; continue; }
        for (const { s } of row ? [...list].sort((a, b) => row(u, a.s) - row(u, b.s)) : list) {
          if (used.has(s)) continue;
          if (step === 2 && this.w.geo.nb.subarray(s * 6, s * 6 + 6).some((m) => used.has(m))) continue;
          if (air || (sea ? this.w.land[s] < 0 : this.w.land[s] === this.w.land[c] && (this.w.land[s] < 0 || this.canStand(s)))) { spot = s; break; }
        }
        used.add(spot);
        this.go(u, { k, c: spot, t: 0 }, spot);
        u.base = slow && LINES[u.line].domain !== 'air' ? slow : 0;
      }
    } else for (const u of us) {
      if (k === 'attack') { const e = this.units.get(t) ?? this.blds.get(t); if (!e) continue; u.base = 0; u.o = { k, c: e.c, t }; u.tgt = t; u.path = []; u.repath = 0; }
      else { u.base = 0; this.go(u, { k, c, t }, c); }
    }
  }
  go(u: Unit, o: Order, dest: number) {
    u.o = o; u.dest = dest; u.tgt = 0; u.pi = 0;
    u.path = LINES[u.line].domain === 'air' ? [dest] : u.c === dest ? [] : this.pf.find(this.travel(u), u.c, dest, 1e9, u.n);
    if (LINES[u.line].domain !== 'air' && u.path.length) u.dest = u.path[u.path.length - 1];
  }
  /** Line of battle: the front row faces the way the troops are going, bows behind it, engines at the back. Gives the fit of a spot for a unit. */
  private ranks(us: Unit[], c: number, step: number): ((u: Unit, s: number) => number) | null {
    const land = us.filter((u) => LINES[u.line].domain === 'land'); if (land.length < 4) return null; const P = this.w.geo.p, cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
    let x = 0, y = 0, z = 0; for (const u of land) { x += u.x; y += u.y; z += u.z; } let fx = cx * land.length - x, fy = cy * land.length - y, fz = cz * land.length - z; const d = fx * cx + fy * cy + fz * cz; fx -= cx * d; fy -= cy * d; fz -= cz * d; const l = Math.hypot(fx, fy, fz); if (l * this.R < land.length * 1.5) return null; fx /= l; fy /= l; fz /= l;
    const sx = cy * fz - cz * fy, sy = cz * fx - cx * fz, sz = cx * fy - cy * fx, wide = Math.max(2, Math.sqrt(land.length) * 1.1) * step;
    const at = (u: Unit) => (({ inf: 1.7, sword: 1.7, cav: 0.9, light: 0.9, general: 0.1, ranged: 0, siege: -1.5, supply: -2.2 }) as Record<string, number>)[u.line] ?? 0;
    return (u, s) => { const dx = (P[s * 3] - cx) * this.R, dy = (P[s * 3 + 1] - cy) * this.R, dz = (P[s * 3 + 2] - cz) * this.R, f = dx * fx + dy * fy + dz * fz, a = dx * sx + dy * sy + dz * sz, rider = u.line === 'cav' || u.line === 'light'; return Math.abs(f - at(u) * step) * 1.7 + (rider ? Math.abs(Math.abs(a) - wide) : Math.abs(a)) * 0.75 + (this.w.feat[s] === F_TREES || this.w.feat[s] === F_ROCK ? 0.8 : 0); };
  }
  stop(ids: number[]) { for (const i of ids) { const u = this.units.get(i); if (u && !u.sky) { u.o = { k: 'idle', c: u.c, t: 0 }; u.path = []; u.pi = 0; u.tgt = 0; u.dest = u.c; } } }
  speedOf(u: Unit): number { return this.unitPower(u.n, u.line, u.tier, u.uq).speed; }

  /** `leave`: a town that would move here. `free`: a town that rules itself, outside the limit. */
  whyNotCity(n: number, c: number, leave: City | null = null, free = false): string {
    const w = this.w;
    if (!this.canStand(c) || w.rough[c]) return 'Needs flat, open ground';
    if (this.owner[c] >= 0 && this.owner[c] !== n) return 'This land is taken';
    if (leave && dist(w.geo, leave.c, c) < 3) return 'It stands there already';
    for (const x of this.cities.values()) if (x !== leave && dist(w.geo, x.c, c) < 9) return 'Too close to another city';
    let ok = 0; const d = disc(w.geo, c, 2); for (const x of d) if (w.land[x] >= 0 && w.rough[x] < 2) ok++;
    if (ok < 12) return 'Not enough open land';
    if (w.rare[c] >= 0) return 'Leave the rare resource clear';
    if (!leave && !free && ruled(this, n) >= this.nations[n].cityLimit) return `City limit reached (${this.nations[n].cityLimit})`;
    if (!leave && !free && n === this.me && this.mission?.lastPlace(c)) return 'Keep your last town for the marked place';
    return '';
  }
  foundCity(n: number, c: number, capital: boolean): City { // a colony starts as a Post, a capital as a Town
    const used = new Set([...this.cities.values()].map((x) => x.name)), id = this.nextId;
    const names = this.civ(n).cities, name = names.find((x) => !used.has(x)) ?? `New ${names[this.rng.int(names.length)]}`;
    for (const x of disc(this.w.geo, c, 1)) if (this.w.feat[x] !== F_OIL) this.w.feat[x] = F_NONE;
    const b = this.place(n, 'city', c, id, capital);
    if (!capital) b.prog = 0.35;
    const city: City = { wl: 0, gap: 0, job: '', jp: 0, jl: 0, show: '', lvl: capital ? 2 : 1, up: -1, id: b.id, b: b.id, n, name, c, pop: 3, grow: 0, first: n, cap: capital, capBy: -1, capT: 0, blk: 0, ash: 0, ashBy: -1, unrest: 0 };
    this.cities.set(city.id, city); this.nations[n].cities++; b.mhp = this.hpOf(b); b.hp = capital ? b.mhp : b.mhp * 0.4; this.terrDirty = true;
    this.ev.push({ k: 'found', n, city: city.id });
    return city;
  }
  capture(city: City, by: number, gift = false) {
    const from = city.n, A = this.nations[from], B = this.nations[by]; passFields(this, city, by); city.free = undefined; if (city.move) { const u = this.units.get(city.move); if (u) u.load = 0; city.move = 0; }
    for (const b of [...this.bldsOf[from]]) if (b.city === city.id) {
      if (b.type === 'camp') { const o = this.citiesOf(from).find((x) => x !== city); if (o) b.city = o.id; else this.removeB(b); continue; }
      b.q = []; b.up = -1; b.pj = ''; b.workers = b.type === 'silo' ? b.workers : 0;
      const d = BLD[b.type];
      if (isWall(b.type) && (b.prog < 1)) { this.removeB(b); continue; } if (!gift && !isWall(b.type) && b.type !== 'city' && (b.prog < 1 || b.type === 'palace' || (d.perNation && this.bldCount(by, b.type) >= d.perNation) || (d.cat === 'military' && this.rng.next() < 0.5) || this.rng.next() < 0.18)) { this.ev.push({ k: 'raze', id: b.id, type: b.type, n: from, c: b.c }); this.removeB(b); continue; }
      this.bldsOf[from].splice(this.bldsOf[from].indexOf(b), 1); this.bldsOf[by].push(b); b.n = by; b.mhp = this.hpOf(b); b.hp = Math.min(b.hp, b.mhp); if (b.type === 'city') b.hp = b.mhp * 0.35;
    }
    city.was = from; city.n = by; city.call = 0; if (!gift) city.pop = Math.max(2, Math.floor(city.pop * 0.65)); city.capBy = -1; city.capT = 0; city.unrest = 75; city.up = -1; city.job = ''; city.jp = 0;
    A.cities--; B.cities++; this.terrDirty = true; if (gift) { for (const n of [A, B]) if (n.alive) { this.refresh(n); this.assign(n); } return; } B.stats.taken++;
    if (city.show) this.ev.push({ k: 'item', n: by, item: city.show, how: 'taken', c: city.c, from });
    this.ev.push({ k: 'capture', n: by, from, city: city.id });
    B.bad = Math.min(60, B.bad + (city.first === by ? 0 : 7));
    this.grudge[from][by] -= city.first === from ? 30 : 12; const own = city.first === by;
    if (A.cities <= 0) this.eliminate(from, by);
    for (const n of [A, B]) if (n.alive) { this.refresh(n); this.assign(n); }
    if (!own && B.alive) { const ch = { city: city.id, from, t: this.t }; if (B.human && !this.headless && !B.ai) { this.choices = this.choices.filter((x) => x.city !== city.id); this.choices.push(ch); } else aiFate(this, B, ch); }
  }
  eliminate(n: number, by: number) {
    const N = this.nations[n]; if (!N.alive) return; for (const h of N.heroes) { const u = this.units.get(h.u); if (u) u.hero = 0; }
    N.alive = false; plunder(this, n, by); for (const u of [...this.byNation[n]]) this.kill(u);
    for (const b of [...this.bldsOf[n]]) { this.ev.push({ k: 'raze', id: b.id, type: b.type, n, c: b.c }); this.removeB(b); }
    for (const f of [...this.field.values()]) if (f.n === n) dropField(this, f.c); this.digs = this.digs.filter((d) => d.n !== n); this.tributes = this.tributes.filter((t) => t.from !== n && t.to !== n);
    for (let o = 0; o < this.count; o++) if (o !== n) { const p = this.pair(n, o); p.war = p.ally = p.trade = p.open = p.pact = false; }
    this.offers = this.offers.filter((o) => o.from !== n && o.to !== n); this.terrDirty = true;
    this.ev.push({ k: 'out', n, by });
  }

  // ───────────── territory
  territory() {
    this.terrDirty = false;
    const { geo } = this.w, inf = new Float32Array(this.w.n).fill(-1); this.owner.fill(-1); this.ownCity.fill(0);
    for (const n of this.nations) n.land = 0;
    const claim = (n: number, city: number, c: number, r: number) => { if (this.mission) r = Math.min(r, 11); for (const x of disc(geo, c, Math.ceil(r * 1.15))) { const d = dist(geo, x, c), v = r - d + (this.mission && d < 4.6 ? 50 : 0); if (v > inf[x] && v >= 0) { inf[x] = v; this.owner[x] = n; this.ownCity[x] = city; } } };
    for (const b of this.blds.values()) {
      const d = BLD[b.type]; if (!d.border || b.prog < (b.type === 'city' ? 0.3 : 1)) continue;
      const N = this.nations[b.n];
      if (b.type === 'city') claim(b.n, b.id, b.c, 7 + N.age * 0.5 + LEVELS[(this.cities.get(b.id)?.lvl ?? 1) - 1].border + this.mod(b.n, 'border') + this.bldsOf[b.n].reduce((s, x) => s + (x.city === b.id && x.type !== 'city' && x.type !== 'fort' && x.prog >= 1 ? BLD[x.type].border ?? 0 : 0), 0));
      else if (b.type === 'fort') claim(b.n, b.city, b.c, 6 + N.age * 0.2);
    }
    for (const r of this.borders) r.fill(0);
    for (let c = 0; c < this.w.n; c++) {
      const o = this.owner[c]; if (o < 0) continue;
      if (this.w.land[c] >= 0) this.nations[o].land++;
      for (let k = 0; k < 3; k++) { const m = geo.nb[c * 6 + k]; if (m >= 0 && this.owner[m] >= 0 && this.owner[m] !== o) { this.borders[o][this.owner[m]]++; this.borders[this.owner[m]][o]++; } }
    }
    this.ev.push({ k: 'territory' });
  }

  // ───────────── economy, once a second per nation
  /** Hand out jobs. Automatic mode keeps people fed, then follows the player's priorities. */
  assign(n: Nation) {
    const B = this.bldsOf[n.id].filter((b) => b.prog >= 1 && BLD[b.type].res !== undefined);
    const slots = zeros(); for (const b of B) slots[BLD[b.type].res!] += this.slotsOf(b);
    n.slots = slots;
    let pop = 0; for (const c of this.cities.values()) if (c.n === n.id && !c.free) pop += c.pop;
    n.pop = pop;
    // whoever has no job builds: that is the whole rule. In automatic mode the advisor keeps enough people free.
    const sites = this.sites(n.id);
    if (n.auto) {
      const want = sites.reduce((k, x) => k + Math.min(x.max, x.max >= 10 ? 6 : 3), 0);
      this.spread(n, B, slots, Math.max(0, pop - (sites.length ? Math.max(1, Math.min(want, Math.round(pop * 0.3))) : 0)));
    } else {
      let used = 0; for (const b of B) { b.workers = Math.min(b.workers, this.slotsOf(b)); used += b.workers; }
      for (const b of this.bldsOf[n.id]) if (b.prog < 1 && b.type !== 'silo') b.workers = 0;
      const J = zeros(); for (const b of B) J[BLD[b.type].res!] += b.workers;
      while (used > pop) { let r = -1; for (let i = 0; i < NRES; i++) if (J[i] && (r < 0 || (r === FOOD) || (i !== FOOD && J[i] > J[r]))) r = i; const b = this.worst(n.id, r); if (!b) break; b.workers--; J[r]--; used--; }
    }
    const jobs = zeros(); for (const b of B) jobs[BLD[b.type].res!] += b.workers;
    n.jobs = jobs; let free = pop - jobs.reduce((x, y) => x + y, 0); n.builders = 0;
    for (const b of this.bldsOf[n.id]) b.crew = 0; for (const d of this.digs) if (d.n === n.id) d.crew = 0;
    // places the player pointed at come first, then everybody else in turn
    for (const x of sites) if (x.b.ask) while (free > 0 && x.b.crew < Math.min(x.max, x.b.ask)) { x.b.crew++; n.builders++; free--; }
    for (let go = true; go && free > 0;) { go = false; for (const x of sites) if (free > 0 && x.b.crew < x.max) { x.b.crew++; n.builders++; free--; go = true; } }
    n.idle = free;
  }
  eats(n: Nation) { return this.s.field ? 0 : n.pop * 0.14 + n.army * 0.12 * Math.max(0.35, 1 + (n.mods.upkeep ?? 0)); }
  /** Everything that needs builders, oldest first. Settlers raise their own new city. */
  sites(id: number): { b: { crew: number; ask?: number }; max: number }[] {
    const o: { b: { crew: number; ask?: number }; max: number }[] = [];
    for (const b of this.bldsOf[id]) { if (b.type === 'camp' || this.cities.get(b.city)?.free) continue; if (b.type === 'city') { const c = this.cities.get(b.id); if (c && (c.up >= 0 || c.job)) o.push({ b, max: GROW_CREW }); } else if (!isWall(b.type) && (b.prog < 1 || b.up >= 0)) o.push({ b, max: crewOf(BLD[b.type]) }); else if (b.ask) b.ask = 0; }
    for (const d of this.digs) if (d.n === id && this.owner[d.cells[d.at]] === id) o.push({ b: d, max: DIG_CREW });
    return o;
  }
  /** Citizens without a job: they build, or wait for something to build. */
  free(n: Nation) { return n.builders + n.idle; }
  private spread(n: Nation, B: Building[], slots: number[], work: number) {
    const jobs = zeros(), need = (this.eats(n) + 0.35) * (n.res[FOOD] < 60 ? 1.35 : n.res[FOOD] > 600 + n.age * 250 ? 0.7 : 1.08), per = 0.62 * (1 + this.mod(n.id, 'rate_food') + this.mod(n.id, 'rate_all'));
    jobs[FOOD] = Math.min(slots[FOOD], work, Math.ceil(need / per));
    let left = work - jobs[FOOD];
    const w = n.weight.map((x, r) => (slots[r] ? [0.15, 1, 2, 3.4][x] / (1 + n.res[r] / (r === ADMIN ? 50 + n.age * 40 : 220 + n.age * 260)) : 0));
    while (left > 0) { let b = -1, v = 0; for (let r = 0; r < NRES; r++) if (jobs[r] < slots[r]) { const s = w[r] / (1 + jobs[r] - (r === FOOD ? Math.ceil(need / per) * 0.6 : 0)); if (s > v) { v = s; b = r; } } if (b < 0) break; jobs[b]++; left--; }
    B.sort((a, b) => b.rich - a.rich); for (const b of B) { const r = BLD[b.type].res!, k = Math.min(this.slotsOf(b), jobs[r]); b.workers = k; jobs[r] -= k; }
  }
  /** Share everybody out sensibly once, keeping some free to build. The player stays in charge afterwards. */
  suggest(n: Nation, keep: number) { n.auto = false; const B = this.bldsOf[n.id].filter((b) => b.prog >= 1 && BLD[b.type].res !== undefined); this.spread(n, B, n.slots, Math.max(0, n.pop - keep)); this.assign(n); this.income(n, 0); }
  private worst(id: number, r: number) { let o: Building | null = null; for (const b of this.bldsOf[id]) if (BLD[b.type].res === r && b.prog >= 1 && b.workers > 0 && (!o || b.rich < o.rich)) o = b; return o; }
  private best(id: number, r: number) { let o: Building | null = null; for (const b of this.bldsOf[id]) if (BLD[b.type].res === r && b.prog >= 1 && b.workers < this.slotsOf(b) && (!o || b.rich > o.rich)) o = b; return o; }
  /** The one gesture: people go to a place of yours. A site gets a builder, a workplace a worker. Says why nobody went. */
  sendTo(b: Building): string {
    const n = this.nations[b.n], city = b.type === 'city' ? this.cities.get(b.id) : null, site = !isWall(b.type) && ((b.prog < 1 && b.type !== 'city') || b.up >= 0 || !!(city && (city.up >= 0 || city.job)));
    if (!site) return BLD[b.type].res === undefined ? 'Nothing to do here' : this.setWork(b, 1);
    if (b.crew >= this.crewMax(b)) return 'No room for more builders here'; const was = b.crew; if (this.free(n) < 1) return NOBODY;
    b.ask = was + 1; this.assign(n); return b.crew > was ? '' : NOBODY;
  }
  /** Send free citizens to a workplace, or take them off it. Says why not. */
  setWork(b: Building, d: number): string {
    const n = this.nations[b.n]; if (BLD[b.type].res === undefined || b.prog < 1) return 'Nobody works here'; n.auto = false;
    if (d > 0) { if (b.workers >= this.slotsOf(b)) return 'Every place here is taken'; if (this.free(n) < 1) return NOBODY; b.workers++; } else if (b.workers > 0) b.workers--;
    this.assign(n); this.income(n, 0); return '';
  }
  setJobs(n: Nation, r: number, d: number): string {
    const b = d > 0 ? this.best(n.id, r) : this.worst(n.id, r); if (!b) return d < 0 ? 'Nobody does this' : n.slots[r] ? 'Every place is taken. Build another workplace' : 'Build a workplace for this first';
    return this.setWork(b, d);
  }
  /** Free one citizen, from the most crowded job that isn't food. */
  callUp(n: Nation): string { let r = -1; for (let i = 0; i < NRES; i++) if (n.jobs[i] && (r < 0 || r === FOOD || (i !== FOOD && n.jobs[i] > n.jobs[r]))) r = i; return r < 0 ? 'Everyone is free already' : this.setJobs(n, r, -1); }
  /** What is left to do on a site, in builder-seconds. */
  workLeft(b: Building): number {
    const d = BLD[b.type], city = b.type === 'city' ? this.cities.get(b.id) : null;
    if (b.prog < 1) return workOf(d) * (1 - b.prog); if (city && city.up >= 0) return LEVELS[city.lvl].time * BUILD_K * (1 - city.up);
    if (city?.job === 'wall') return WALLS[city.jl - 1].work * (city.jl === city.wl ? 0.6 : 1) * (1 - city.jp); if (city?.job === 'road') return (12 + (this.roads.find((r) => r.a === city.id && r.k < 1)?.cells.length ?? 8) * 3.2) * (1 - city.jp);
    return b.up >= 0 ? workOf(d) * (b.lv === 1 ? 1.1 : 1.5) * (1 - b.up) : 0;
  }
  crewMax(b: Building) { return b.type === 'city' ? GROW_CREW : crewOf(BLD[b.type]); }
  buildK(n: Nation) { return (1 + (n.mods.build_speed ?? 0)) * (n.human || !n.ai ? 1 : Math.sqrt(this.aiRate())); }
  income(n: Nation, dt: number) {
    const id = n.id, rate = zeros(), m = (k: ModKey) => n.mods[k] ?? 0, D = this.diff();
    const k = (n.human ? D.youRate : this.aiRate() * (1 + (n.age - 1) * (this.s.diff === 'hard' ? (this.mission ? 0.03 : 0.025) : 0))) * (n.pace ?? 1) * (this.s.span && !n.human ? SHORT_PACE[this.s.diff] : 1);
    const hard = hunger(this, n), closed = shut(this, n), wk = workK(this, n), tk = tradeK(this, n), books = libraries(this, id);
    for (const b of this.bldsOf[id]) {
      if (!b.workers || b.prog < 1) continue;
      const d = BLD[b.type], r = d.res!, city = this.cities.get(b.city);
      let v = b.workers * d.rate! * (1 + (b.lv - 1) * 0.18) * b.rich * wk * Math.max(0.2, 1 + m('rate_all') + m(`rate_${RES[r]}` as ModKey));
      if (r === FOOD && b.type !== 'dock') v *= hard >= 0 ? hard : 1 - this.winterAt(b.c) * 0.45 * Math.max(0, 1 - m('winter'));
      if (r === KNOW) v *= openMind(this, n) * (b.type === 'university' ? 1 + (books.get(b.city) ?? 0) : 1); if (city && city.unrest > 0) v *= 0.4;
      if (sacked(this, b) || (b.type === 'dock' && city?.blk)) continue; if (this.t - b.hit < 8) v *= 0.5;
      rate[r] += v * k;
    }
    // every city's own foragers: small, but nobody is ever stuck
    for (const c of this.cities.values()) if (c.n === id && c.free) { const d = dues(this, c); for (let r = 0; r < NRES; r++) rate[r] += d[r] * k; } else if (c.n === id && c.unrest <= 0 && c.ash <= this.t) { rate[FOOD] += 0.45 * k; rate[WOOD] += 0.4 * k; rate[2] += 0.1 * k; rate[ADMIN] += (c.cap ? 0.11 : 0.02) * (1 + m('rate_admin')) * k; }
    n.gross = rate.slice();
    // every caravan brings one good, and more of it where there is plenty
    let trade = 0; if (!closed) for (const r of n.routes) { const v = this.routeV(n, r) * k * tk; trade += v; rate[r.r] += v / RES_DEFS[r.r].value; } n.tradeV = trade;
    rate[FOOD] -= this.eats(n);
    n.rate = rate;
    n.gdp = n.gross.reduce((s, v, i) => s + v * RES_DEFS[i].value, 0) * 6 + trade * 26 + this.rares(id).length * 4;
    if (dt) for (let i = 0; i < NRES; i++) { n.res[i] = Math.max(0, n.res[i] + rate[i] * dt); if (n.trade[i]) n.trade[i] *= 0.994; }
  }
  tradeRoutes(n: Nation) {
    const mk = this.bldsOf[n.id].filter((b) => b.type === 'market' && b.prog >= 1), was = new Set(n.routes.map((r) => r.b)); n.routes = [];
    if (!mk.length) return;
    const max = this.mod(n.id, 'routes'), used = new Set<number>(), cand: Route[] = [];
    const canSail = n.techs[IX.sailing], orbit = !this.mission && n.techs[IX.orbital];
    for (const m of mk) for (const c of this.cities.values()) {
      if (c.id === m.city) continue;
      const own = c.n === n.id, p = own ? null : this.pair(c.n, n.id);
      if (!own && ((!p!.trade && !(orbit && p!.met)) || p!.war)) continue;
      if (this.w.land[c.c] !== this.w.land[m.c] && !canSail) continue;
      if (!orbit && this.w.land[c.c] !== this.w.land[m.c] && !openSea(this.cities.get(m.city), c)) continue;
      const d = dist(this.w.geo, m.c, c.c);
      cand.push({ a: m.city, b: c.id, r: 0, p: 0, v: (own ? (c.free ? 1.05 : this.linkedTo(m.city, c.id) ? 0.95 : 0.5) : 1.15) * (0.1 * Math.sqrt(d)) * (0.6 + c.pop / 34) * (0.8 + n.age * 0.1) });
    }
    cand.sort((a, b) => b.v - a.v);
    for (const c of cand) { if (n.routes.length >= max) break; if (used.has(c.b)) continue; used.add(c.b); n.routes.push(c); }
    const got = zeros(), open = this.goods(n), lead = !!n.ai || n.auto || !!this.mission; // campaigns keep the rules they were made with
    for (const r of n.routes) {
      r.p = this.plenty(this.cities.get(r.b)!, open); const w = n.wants[r.b];
      if (w !== undefined && open.includes(w)) r.r = w; else if (!lead) r.r = r.p;
      else { let v = 1e9; for (const i of open) { const s = (n.res[i] / RES_DEFS[i].value + 40 + got[i]) / (i === r.p ? PLENTY : 1); if (s < v) { v = s; r.r = i; } } }
      got[r.r] += 60 + n.age * 60; if (n.id === this.me && !n.ai && !was.has(r.b) && this.t > 2) this.ev.push({ k: 'route', n: n.id, b: r.b, r: r.r });
    }
  }
  /** What caravans can carry in this age. */
  goods(n: Nation): number[] { return RES_DEFS.map((_, i) => i).filter((i) => i !== ADMIN && RES_DEFS[i].age <= n.age); }
  /** The good a city has more of than it needs. Food only counts where there is little else. */
  plenty(c: City, open: number[]): number { const k = zeros(); for (const b of this.bldsOf[c.n]) { const d = BLD[b.type]; if (b.city === c.id && d.res !== undefined && b.prog >= 1) k[d.res] += b.workers * d.rate! * b.rich * RES_DEFS[d.res].value * (d.res === FOOD ? 0.45 : 1); } let o = FOOD; for (const i of open) if (k[i] > k[o]) o = i; return o; }
  routeV(n: Nation, r: Route) { return r.v * (r.r === r.p ? PLENTY : 1) * (1 + (n.mods.trade ?? 0)); }
  /** Ask a partner for one good, or -1 to leave it to them. */
  want(n: Nation, city: number, r: number) { if (r < 0) delete n.wants[city]; else n.wants[city] = r; this.tradeRoutes(n); this.income(n, 0); }
  linkedTo(a: number, b: number) { if (!this.roads.length) return false; return linked(this, a).has(b); }
  exchangeRate(n: number, from: number, to: number): number {
    const N = this.nations[n], base = (RES_DEFS[from].value / RES_DEFS[to].value) * (0.55 + this.mod(n, 'exchange'));
    return base * Math.max(0.25, 1 - N.trade[from] * 0.0009) / Math.max(1, 1 + -N.trade[to] * 0.0009);
  }
  exchange(n: number, from: number, to: number, amt: number): boolean {
    const N = this.nations[n]; if (from === to || from === ADMIN || to === ADMIN || (from === KNOW && !this.mission) || N.res[from] < amt || !this.bldsOf[n].some((b) => b.type === 'market' && b.prog >= 1)) return false;
    const r = this.exchangeRate(n, from, to); N.res[from] -= amt; N.res[to] += amt * r; N.trade[from] += amt / (1 + N.age * 0.4); N.trade[to] -= (amt * r) / (1 + N.age * 0.4);
    return true;
  }
  private second(n: Nation) {
    const id = n.id;
    this.assign(n); this.income(n, 1);
    // army upkeep and limits
    let army = 0; for (const u of this.byNation[id]) if (!u.hired) army += LINES[u.line].pop; n.army = army;
    const total = n.pop + army, room = n.cap - total, G = 1 + this.mod(id, 'pop_growth');
    if (n.res[FOOD] <= 0.5 && n.rate[FOOD] < 0) {
      n.starve++;
      if (n.starve === 3) this.ev.push({ k: 'alert', n: id, kind: 'starve', c: this.capital(id)?.c ?? 0 });
      if (n.starve % 9 === 0) { const cs = this.citiesOf(id).filter((c) => c.pop > 2).sort((a, b) => b.pop - a.pop); if (cs[0]) cs[0].pop--; for (const u of this.byNation[id]) u.mor = Math.max(20, u.mor - 12); }
    } else n.starve = 0;
    for (const c of this.cities.values()) if (c.n === id && !c.free) {
      if (c.unrest > 0) c.unrest--;
      const b = this.blds.get(c.b)!;
      if (b.prog < 1 || n.starve || c.unrest > 0 || barrenTime(this, n)) continue;
      const born = n.pop < Math.floor(n.cap * CITIZEN_SHARE);
      if (room > 0 && (born || c.call)) {
        c.grow += (c.call ? 1 / CALL_TIME : 0) + (!born ? 0 : 0.055 / (1 + c.pop * 0.055)) * G * (this.t - b.hit < 10 ? 0.2 : 1) * (n.human ? 1 : Math.sqrt(this.aiRate()));
        if (c.grow >= 1 && (c.call || n.res[FOOD] >= 12)) { c.grow = 0; c.pop++; if (c.call) c.call--; else n.res[FOOD] -= 12; this.ev.push({ k: 'grow', n: id, c: c.c }); }
      }
    }
    if (n.human && room <= 0 && this.tick % 600 < 10) this.ev.push({ k: 'alert', n: id, kind: 'pop', c: this.capital(id)?.c ?? 0 });
    // government, decrees, studies and upgrades
    if (n.govT > 0 && --n.govT <= 0) this.refresh(n);
    if (n.dec && --n.decT <= 0) { n.dec = ''; this.refresh(n); }
    if (n.councilT > 0 && --n.councilT === COUNCIL_REST) this.sit(n);
    for (const b of this.bldsOf[id]) if (b.pj) { b.pp += (1 + this.mod(id, 'research_speed') * 0.5 + (b.lv - 1) * 0.25) / this.pjTime(b.pj); if (b.pp >= 1) this.gainProject(n, b); }
    // research
    if (n.tech >= 0) {
      n.techP += 1 / studyTime(this, id, n.tech);
      if (n.techP >= 1) this.gainTech(n, n.tech);
    }
    if (n.tech < 0 && n.techQ.length) { const q = n.techQ[0]; if (this.whyNotTech(id, q)) n.techQ.shift(); else this.research(id, q); }
    if (n.ageP >= 0) {
      n.ageP += 1 / AGES[n.age].time;
      if (n.ageP >= 1) { n.age++; n.ageAt = this.t; n.ageP = -1; this.terrDirty = true; for (const b of this.bldsOf[id]) this.rehp(b); for (const u of this.byNation[id]) if (AGED.includes(u.line) || u.line === 'beast') { u.tier = n.age; u.uq = this.uniqueFor(id, u.line, u.tier); } this.refresh(n); this.ev.push({ k: 'age', n: id, age: n.age }); }
    }
    // space program
    if (n.spaceP >= 0) { n.spaceP += 1 / SPACE_PARTS[n.space].time; if (n.spaceP >= 1) { n.spaceP = -1; n.space++; this.ev.push({ k: 'spacepart', n: id, part: n.space - 1 }); } if (!this.bldCount(id, 'space')) n.spaceP = -1; }
    if (n.flight >= 0) { n.flight++; if (n.flight >= SPACE_FLIGHT) this.finish(id, 'space'); }
    n.power = this.byNation[id].reduce((s, u) => s + (LINES[u.line].civilian ? 0 : LINES[u.line].pop * Math.pow(TIER_POWER, (u.tier - 1) * 1.7) * (0.4 + 0.6 * (u.hp / u.mhp))), 0) + n.cities * 1.5 * Math.pow(TIER_POWER, (n.age - 1) * 1.4);
    n.bad = Math.max(0, n.bad - 0.02);
  }
  gainTech(n: Nation, i: number) {
    n.techs[i] = true; if (n.tech === i) { n.tech = -1; n.techP = 0; }
    n.techQ = n.techQ.filter((x) => x !== i);
    const t = TECHS[i]; if (t.id === 'minds' && !this.mission) TECHS.forEach((x, k) => { if (x.age < 8 && !n.techs[k]) this.gainTech(n, k); });
    for (const l of t.tiers ?? []) {
      n.tiers[l] = Math.max(n.tiers[l] ?? 0, t.age);
      if (UPGRADABLE.includes(l)) for (const u of this.byNation[n.id]) if (u.line === l && u.tier < t.age) { u.tier = t.age; u.uq = this.uniqueFor(n.id, l, t.age); }
    }
    if (t.eff?.border) this.terrDirty = true;
    this.refresh(n);
    this.ev.push({ k: 'tech', n: n.id, tech: i });
  }
  spaceStart(n: number): string {
    const N = this.nations[n]; if (!this.bldsOf[n].some((b) => b.type === 'space' && b.prog >= 1)) return 'Build a Space Center first';
    if (N.space >= 4) return 'All parts are ready'; if (N.spaceP >= 0) return 'Already building';
    const c = this.spaceCost(n); if (!this.can(n, c)) return 'Not enough resources'; this.pay(n, c); N.spaceP = 0; return '';
  }
  spaceCost(n: number): Bag { return SPACE_PARTS[Math.min(3, this.nations[n].space)].cost.map((v) => Math.round((v * (1 + this.mod(n, 'space_cost')) * this.costK(n)) / 10) * 10); }
  launch(n: number): boolean { const N = this.nations[n]; if (N.space < 4 || N.flight >= 0 || !this.bldCount(n, 'space')) return false; N.flight = 0; this.ev.push({ k: 'launch', n }); return true; }
  ability(ids: number[], kind: 'rally' | 'march') {
    for (const id of ids) { const g = this.units.get(id); if (!g || g.line !== 'general' || g.ab > this.t) continue; const s = heroOf(this, g.n, g.hero)?.s; g.ab = this.t + 45 * Math.max(0.35, 1 - (s?.horn ?? 0));
      for (const u of this.byNation[g.n]) if (dist(this.w.geo, u.c, g.c) < 6) { if (kind === 'rally') { u.mor = 100; u.rout = 0; u.buff = this.t + 14; } else u.march = this.t + 14; } }
  }
  /** One guided missile: a building or a squad or two. */
  missileAt(n: number, silo: Building, c: number): string {
    if (silo.ms < 1) return 'No missile is ready'; if (dist(this.w.geo, silo.c, c) > this.missileReach(n)) return 'Out of reach';
    const at = [...this.units.values()].filter((u) => u.n !== n && dist(this.w.geo, u.c, c) < 2), bs = [...this.blds.values()].filter((b) => b.n !== n && dist(this.w.geo, b.c, c) < 2), T = new Set([...at.map((u) => u.n), ...bs.map((b) => b.n)]);
    for (const o of T) if (o < this.count && !this.hostile(n, o)) return `You are at peace with ${this.civ(o).name.replace(/^The /, 'the ')}`;
    silo.ms--; this.ev.push({ k: 'missile', n, c, from: silo.c }); const pow = 900 * Math.pow(1.2, this.nations[n].age - 7) * Math.pow(TIER_POWER, 3);
    for (const o of T) { const s = o < this.count ? shieldAt(this, o, c) : null; if (s) { s.ch = 0; s.chT = this.t; this.ev.push({ k: 'shield', id: s.id, n: s.n, c: s.c, on: false }); for (const q of T) if (q < this.count) this.grudge[q][n] -= 6; return ''; } } // one missile, one shield
    for (const u of at) { u.hp -= pow * 0.55; u.hit = this.t; u.mor -= 30; if (u.hp <= 0) this.kill(u, n); }
    for (const b of bs) { b.hp -= pow * (dist(this.w.geo, b.c, c) < 0.8 ? 1 : 0.4); b.hit = this.t; if (b.hp <= 0) { if (b.type === 'city') b.hp = 1; else { this.ev.push({ k: 'raze', id: b.id, type: b.type, n: b.n, c: b.c }); this.removeB(b); this.refresh(this.nations[b.n]); this.assign(this.nations[b.n]); } } }
    for (const o of T) if (o < this.count) this.grudge[o][n] -= 6;
    return '';
  }
  missileReach(n: number) { return MISSILE_REACH[Math.min(8, Math.max(7, this.nations[n].age))]; }
  nukeAt(n: number, silo: Building, c: number): boolean {
    if (silo.workers < 1) return false; silo.workers--;
    const own = this.owner[c], stop = own >= 0 && own !== n ? 1 - this.mod(own, 'nuke_shield') : 1;
    this.ev.push({ k: 'nuke', n, c, from: silo.c });
    const hitN = new Set<number>();
    for (const u of [...this.units.values()]) { const d = dist(this.w.geo, u.c, c); if (d < 6) { if (u.n !== n && u.n < this.count) hitN.add(u.n); u.hp -= u.mhp * (1.25 - d / 6) * stop; if (u.hp <= 0) this.kill(u, n); } }
    for (const b of [...this.blds.values()]) { const d = dist(this.w.geo, b.c, c); if (d < 6) { if (b.n !== n) hitN.add(b.n); b.hp -= b.mhp * (1.1 - d / 7) * stop; b.hit = this.t; if (b.hp <= 0) { if (b.type === 'city') b.hp = 1; else { this.ev.push({ k: 'raze', id: b.id, type: b.type, n: b.n, c: b.c }); this.removeB(b); } } } }
    for (const x of this.cities.values()) if (dist(this.w.geo, x.c, c) < 6) { x.pop = Math.max(1, Math.floor(x.pop * (1 - 0.65 * stop))); x.unrest = 90 * stop; }
    for (let o = 0; o < this.count; o++) if (o !== n) { this.grudge[o][n] -= hitN.has(o) ? 80 : 45; }
    this.nations[n].bad = 60;
    for (const o of hitN) { if (!this.pair(n, o).war) { this.pair(n, o).war = true; this.ev.push({ k: 'war', a: n, b: o }); } this.refresh(this.nations[o]); this.assign(this.nations[o]); }
    return true;
  }

  // ───────────── settlements, upgrades, studies, government
  levelCost(n: number, city: City): Bag | null { const L = LEVELS[city.lvl]; if (!L) return null; const k = (1 + (this.nations[n].age - 1) * 0.3) * this.costK(n) * Math.max(0.5, 1 + this.mod(n, 'upgrade_cost')); return L.cost.map((v, i) => Math.round((v * (i === ADMIN ? 1 : k)) / 5) * 5); }
  whyNotLevel(city: City): string {
    const L = LEVELS[city.lvl]; if (city.free) return 'They rule themselves'; if (city.move) return 'The town is moving'; if (!L) return 'Fully grown'; if (city.up >= 0) return 'Already growing'; if (city.job) return city.job === 'wall' ? 'Builders are on the walls' : 'Builders are on the road'; if (this.blds.get(city.b)!.prog < 1) return 'Still being founded'; if (city.unrest > 0) return 'Unrest';
    if (city.pop < L.pop) return `Needs ${L.pop} citizens`; const N = needs(this, city), k = N.need - N.have; if (k > 0) return city.lvl === 1 ? `Needs ${k} more ${k === 1 ? 'building' : 'buildings'} that ${k === 1 ? 'is' : 'are'} not for gathering, like Homes` : `Needs ${k} more ${k === 1 ? 'kind' : 'kinds'} of Town building`; return this.can(city.n, this.levelCost(city.n, city)!) ? '' : 'Not enough resources';
  }
  levelUp(city: City): boolean { if (this.whyNotLevel(city)) return false; this.pay(city.n, this.levelCost(city.n, city)!); city.up = 0; return true; }
  maxLv(b: Building): number { const d = BLD[b.type]; return b.type === 'city' || d.cat === 'wonder' || b.type === 'palace' || b.type === 'post' ? 1 : 3; }
  upCost(b: Building): Bag { const base = this.buildCostRaw(b.n, b.type), k = (b.lv === 1 ? 1.1 : 2) * Math.max(0.5, 1 + this.mod(b.n, 'upgrade_cost')), c = base.map((v) => Math.round((v * k) / 5) * 5); c[ADMIN] += (b.lv === 1 ? 8 : 20) + this.nations[b.n].age * (b.lv === 1 ? 2 : 4); return c; }
  whyNotUp(b: Building): string {
    if (b.lv >= this.maxLv(b)) return 'Fully upgraded'; if (b.prog < 1) return 'Not finished'; if (b.up >= 0) return 'Already under way'; const N = this.nations[b.n], need = Math.min(8, Math.max(2, BLD[b.type].age + b.lv * 2 - 1));
    if (N.age < need) return `Needs the ${AGES[need - 1].name}`; return this.can(b.n, this.upCost(b)) ? '' : 'Not enough resources';
  }
  upgrade(b: Building): boolean { if (this.whyNotUp(b)) return false; this.pay(b.n, this.upCost(b)); b.up = 0; return true; }
  projCost(n: number, p: ProjectDef): Bag { const k = Math.max(0.4, 1 + this.mod(n, 'research_cost')) * this.costK(n); let o = 0; for (let i = 0; i < this.count; i++) if (i !== n && this.nations[i].alive && this.nations[i].proj[p.id] && this.pair(i, n).met) o++; return p.cost.map((v) => Math.round((v * k * (1 - Math.min(0.3, o * 0.08))) / 5) * 5); }
  whyNotProject(n: number, p: ProjectDef): string {
    const N = this.nations[n]; if (N.proj[p.id]) return 'Known'; if (this.bldsOf[n].some((b) => b.pj === p.id)) return 'Under way'; if (N.age < p.age) return `Needs the ${AGES[p.age - 1].name}`;
    if (p.needs && !N.proj[p.needs]) return `Needs ${PROJ[p.needs].name}`; if (p.rare !== undefined && !this.hasRare(n, p.rare)) return `Needs ${RARES[p.rare].name.toLowerCase()}`; return this.can(n, this.projCost(n, p)) ? '' : 'Not enough resources';
  }
  study(b: Building, id: string): boolean { const p = PROJ[id]; if (!p || p.at !== b.type || b.pj || b.prog < 1 || this.whyNotProject(b.n, p)) return false; this.pay(b.n, this.projCost(b.n, p)); b.pj = id; b.pp = 0; return true; }
  pjTime(id: string) { return id.startsWith('item:') ? ITEM[id.slice(5)]?.time ?? 20 : PROJ[id].time; }
  private gainProject(n: Nation, b: Building) {
    if (b.pj.startsWith('item:')) { const item = b.pj.slice(5); b.pj = ''; b.pp = 0; n.vault.push(item); this.ev.push({ k: 'item', n: n.id, item, how: 'made', c: b.c, from: -1 }); return; }
    const p = PROJ[b.pj]; b.pj = ''; b.pp = 0; n.proj[p.id] = true; for (const l of p.units ?? []) n.tiers[l] = Math.max(1, n.age); this.refresh(n); this.ev.push({ k: 'project', n: n.id, id: p.id, c: b.c });
  }
  whyNotGov(n: number, id: string): string { const N = this.nations[n], G = GOV[id]; if (N.gov === id) return 'In power'; if (N.age < G.age) return `Needs the ${AGES[G.age - 1].name}`; if (!this.has(n, 'palace')) return 'Needs a Palace'; if (N.govT > 0) return 'The last change is still settling'; return this.can(n, govCost(N.age)) ? '' : 'Not enough administration'; }
  setGov(n: number, id: string): boolean { if (this.whyNotGov(n, id)) return false; const N = this.nations[n]; this.pay(n, govCost(N.age)); N.gov = id; N.govT = GOV_TIME; this.terrDirty = true; this.refresh(N); this.ev.push({ k: 'gov', n, id }); return true; }
  whyNotDecree(n: number, id: string): string { const N = this.nations[n]; if (!this.has(n, 'palace')) return 'Needs a Palace'; if (N.dec) return `${DECREE[N.dec].name} runs for ${N.decT} s more`; return this.can(n, decreeCost(DECREE[id], N.age)) ? '' : 'Not enough administration'; }
  decree(n: number, id: string): boolean { if (this.whyNotDecree(n, id)) return false; const N = this.nations[n]; this.pay(n, decreeCost(DECREE[id], N.age)); N.dec = id; N.decT = DECREE_TIME; this.refresh(N); this.ev.push({ k: 'decree', n, id }); return true; }
  /** Before there is a United Nations, a Palace may call the whole world together. Only possible once everyone has been met. */
  whyNotCouncil(n: number): string { const N = this.nations[n]; if (this.s.span) return 'Not in a Short game'; if (!this.has(n, 'palace')) return 'Needs a Palace'; if (this.un) return 'The United Nations votes now'; const lost = this.nations.filter((o) => o.id < this.count && o.alive && o.id !== n && !this.pair(n, o.id).met).length; if (lost) return `${lost} ${lost === 1 ? 'nation has' : 'nations have'} not met you yet`; if (N.councilT > COUNCIL_REST) return `Delegates arrive in ${N.councilT - COUNCIL_REST} s`; if (N.councilT > 0) return `Again in ${N.councilT} s`; return this.can(n, councilCost(N.age)) ? '' : 'Not enough administration'; }
  council(n: number): boolean {
    if (this.whyNotCouncil(n)) return false; const N = this.nations[n]; this.pay(n, councilCost(N.age)); N.councilT = COUNCIL_REST + 60; const r = ballot(this, n, COUNCIL_NEED); this.ev.push({ k: 'council', n, ok: false, call: true, yes: r.votes[0], need: r.need }); return true;
  }
  private sit(N: Nation) { if (this.un) return; const r = ballot(this, N.id, COUNCIL_NEED), ok = r.votes[0] >= r.need; this.ev.push({ k: 'council', n: N.id, ok, call: false, yes: r.votes[0], need: r.need }); if (ok) this.finish(N.id, 'diplomacy'); }

  // ───────────── aircraft live somewhere
  roomAt(id: number): number { const b = this.blds.get(id); if (b) return b.type === 'airbase' && b.prog >= 1 ? AIR_ROOM + (b.lv - 1) * 2 : 0; return this.units.get(id)?.line === 'carrier' ? CARRIER_ROOM : 0; }
  basedAt(id: number): number { let k = 0; const n = this.blds.get(id)?.n ?? this.units.get(id)?.n ?? -1; if (n >= 0) for (const u of this.byNation[n]) if (u.home === id && AIR_REACH[u.line]) k++; return k; }
  homeCell(u: Unit): number { const b = this.blds.get(u.home); if (b) return b.n === u.n && b.type === 'airbase' ? b.c : -1; const s = this.units.get(u.home); return s && s.n === u.n ? s.c : -1; }
  reach(u: Unit): number { return (AIR_REACH[u.line] ?? 0) * (1 + this.mod(u.n, 'air_range') + (u.tier >= 8 ? 0.35 : 0)) * (this.nations[u.n]?.wing ?? 1); }
  /** The closest base with a free place, for aircraft that lost theirs. */
  newHome(u: Unit, lim: number): number { let b = 0, d = lim; const see = (id: number, c: number) => { const e = dist(this.w.geo, u.c, c); if (e < d && this.basedAt(id) < this.roomAt(id)) { d = e; b = id; } }; for (const x of this.bldsOf[u.n]) if (x.type === 'airbase') see(x.id, x.c); for (const x of this.byNation[u.n]) if (x.line === 'carrier') see(x.id, x.c); return b; }
  private fly(us: Unit[], k: Order['k'], c: number, t: number) {
    const bid = this.bAt[c], base = bid && this.blds.get(bid)?.n === us[0].n && this.blds.get(bid)!.type === 'airbase' ? bid : this.byNation[us[0].n].find((s) => s.line === 'carrier' && dist(this.w.geo, s.c, c) < 1.2)?.id ?? 0;
    for (const u of us) {
      if (base && k !== 'attack') { if (base !== u.home && this.basedAt(base) < this.roomAt(base)) { u.home = base; } u.o = { k: 'idle', c: u.c, t: 0 }; u.tgt = 0; continue; }
      const h = this.homeCell(u), e = t ? this.units.get(t) ?? this.blds.get(t) : null, to = e ? e.c : c; if (h < 0 || dist(this.w.geo, h, to) > this.reach(u) || (k !== 'attack' && k !== 'move' && k !== 'amove')) continue;
      u.o = { k: k === 'attack' ? 'attack' : 'amove', c: to, t }; u.tgt = k === 'attack' ? t : 0; u.dest = to; u.path = [];
    }
  }

  // ───────────── construction and training, every tick
  /** The last stone is on. */
  complete(b: Building) { const n = this.nations[b.n]; b.prog = 1; n.stats.built++; if (BLD[b.type].border) this.terrDirty = true; this.refresh(n); this.assign(n); if (b.type === 'un') this.un = { b: b.id, next: this.t + 240, round: 0, last: null }; this.ev.push({ k: 'built', id: b.id, n: b.n, type: b.type, c: b.c }); }
  private buildings() {
    const pace = this.nations.map((n) => this.buildK(n));
    for (const c of this.cities.values()) if (c.up >= 0) {
      const b = this.blds.get(c.b)!, n = this.nations[c.n]; if (this.t - b.hit < 3) continue; c.up += (DT * b.crew * pace[c.n]) / (LEVELS[c.lvl].time * BUILD_K);
      if (c.up >= 1) { c.up = -1; c.lvl++; this.rehp(b); this.terrDirty = true; this.refresh(n); this.assign(n); this.ev.push({ k: 'level', n: c.n, city: c.id, lvl: c.lvl }); }
    }
    for (const c of this.cities.values()) if (c.job) { const b = this.blds.get(c.b)!; if (this.t - b.hit > 3) townWork(this, c, b.crew * pace[c.n], DT); }
    if (this.digs.length) digTick(this, pace, DT);
    for (const b of this.blds.values()) {
      const n = this.nations[b.n];
      if (b.prog < 1) {
        if (this.t - b.hit < 3 || isWall(b.type) || b.type === 'camp') continue;
        const d = (DT * (b.type === 'city' ? SETTLERS : b.crew) * pace[b.n]) / workOf(BLD[b.type]); b.prog += d; b.hp = Math.min(b.mhp, b.hp + b.mhp * d * 0.85);
        if (b.prog >= 1) this.complete(b);
        continue;
      }
      if (b.up >= 0 && this.t - b.hit > 3) { b.up += (DT * b.crew * pace[b.n]) / (workOf(BLD[b.type]) * (b.lv === 1 ? 1.1 : 1.5)); if (b.up >= 1) { b.up = -1; b.lv++; this.rehp(b); this.refresh(n); this.assign(n); this.ev.push({ k: 'upgraded', n: b.n, id: b.id, type: b.type, lv: b.lv, c: b.c }); } }
      if (b.hp < b.mhp && this.t - b.hit > 12) b.hp = Math.min(b.mhp, b.hp + b.mhp * 0.006 * DT * 10 * 0.4);
      const q = b.q[0];
      if (q) {
        const need = LINES[q.line].pop;
        if (q.p < 1) q.p += DT / q.time;
        if (q.p >= 1 && (n.pop + n.army + need <= n.cap || need === 0)) {
          b.q.shift();
          if (q.line === 'nuke' || q.line === 'missile') { if (q.line === 'nuke') b.workers++; else b.ms++; this.ev.push({ k: 'trained', id: b.id, n: b.n, line: q.line, c: b.c }); }
          else if (AIR_REACH[q.line]) { const u = this.spawn(b.n, q.line, b.c); u.home = b.id; u.down = true; u.fuel = 1; n.army += need; this.ev.push({ k: 'trained', id: u.id, n: b.n, line: q.line, c: b.c }); }
          else {
            const sea = NAVY.includes(q.line); let at = -1;
            for (const c of disc(this.w.geo, b.c, 4)) if (sea ? this.w.land[c] < 0 : LINES[q.line].domain === 'air' || this.canStand(c)) { at = c; break; }
            if (at < 0) at = b.c;
            const u = this.spawn(b.n, q.line, at); n.army += need;
            if (b.rally >= 0) this.go(u, { k: n.human ? 'move' : 'amove', c: b.rally, t: 0 }, b.rally);
            this.ev.push({ k: 'trained', id: u.id, n: b.n, line: q.line, c: at });
          }
        }
      }
    }
  }

  // ───────────── sight
  sight() {
    const g = this.w.geo; this.seen.fill(0);
    const eyes: number[][] = this.explored.map(() => []);
    for (const u of this.units.values()) if (u.n < this.count) eyes[u.n].push(u.c, LINES[u.line].sight + this.mod(u.n, 'sight') + (this.w.rough[u.c] ? 1 : 0));
    for (const b of this.blds.values()) if (!isWall(b.type) || b.type === 'wtower') eyes[b.n].push(b.c, b.prog < 1 ? 2 : (b.type === 'city' ? 8 : b.type === 'tower' ? 9 : b.type === 'fort' ? 9 : b.type === 'wtower' ? 7 : 4 + b.lv - 1) + this.mod(b.n, 'sight') * 0.5);
    for (let n = 0; n < this.count; n++) {
      if (!this.nations[n].alive) continue;
      const me = n === this.me && !this.headless, ex = this.explored[n], e = eyes[n];
      if (me) for (let o = 0; o < this.count; o++) if (o !== n && this.pair(n, o).ally) e.push(...eyes[o]);
      for (let i = 0; i < e.length; i += 2) {
        if (!me && ((i / 2 + this.tick / 5) & 3) !== 0) continue; // rivals look around a little lazily
        for (const c of disc(g, e[i], Math.round(e[i + 1]))) { if (me) this.seen[c] = 1; if (!ex[c]) ex[c] = 1; const o = this.owner[c]; if (o >= 0 && o !== n && !this.pair(n, o).met) meet(this, n, o); }
      }
    }
  }

  // ───────────── main step
  step() {
    this.tick++; this.t += DT;
    if (this.win && !this.headless && this.win.n !== this.me) return;
    const n = this.count, s = this.tick % 10;
    for (let i = s; i < n; i += 10) if (this.nations[i].alive) this.second(this.nations[i]);
    this.buildings();
    combatTick(this);
    if (this.tick % 5 === 0) this.sight();
    if (this.tick % 10 === 3) beastsTick(this); if (this.tick % 10 === 4) { heroTick(this); roadsTick(this); for (const c of [...this.choices]) if (this.t - c.t > 90 || this.cities.get(c.city)?.n !== this.me) decide(this, c, 'keep'); }
    if (this.tick % 10 === 5) masteryTick(this); if (this.tick % 10 === 3) turnTick(this); if (this.tick % 200 === 15) leagueTick(this); if (this.tick % 10 === 6) diploTick(this); if (this.tick % 10 === 2) blockades(this); if (this.tick % 10 === 7) recharge(this);
    if (this.tick % 40 === 9) for (const x of this.nations) if (x.alive) this.tradeRoutes(x);
    if (this.tick % 100 === 50) for (const x of this.nations) if (x.alive) { x.hist.push(Math.round(x.gdp)); if (x.hist.length > 400) x.hist = x.hist.filter((_, i) => i % 2 === 0); }
    if (this.terrDirty && this.tick % 5 === 1) this.territory();
    for (let i = 0; i < n; i++) { const N = this.nations[i]; if (N.alive && N.ai && this.t >= N.ai.t) { N.ai.t = this.t + this.diff().aiThink * (0.85 + this.rng.next() * 0.3); aiThink(this, N); } }
    if (this.tick % 10 === 8) this.victory();
  }
  finish(n: number, kind: Win['kind']) { if (this.win) return; if (this.mission && kind !== 'mission' && kind !== 'defeat') { this.mission.s.v[n === this.me ? `won:${kind}` : `lost:${kind}`] = 1; return; } this.win = { n, kind, t: this.t }; this.ev.push({ k: 'win', win: this.win }); }
  capitalsHeld(n: number) { let k = 0; for (const c of this.cities.values()) if (c.cap && c.n === n) k++; return k; }
  capitalsNeeded() { return Math.floor(this.count / 2) + 1; }
  gdpShare(n: number) { let s = 0; for (const x of this.nations) if (x.alive) s += x.gdp; return s ? this.nations[n].gdp / s : 0; }
  /** Without a Stock Exchange the lead must be far bigger, and hold for longer. */
  gdpNeeded(n = this.me) { return { small: 0.38, medium: 0.26, large: 0.2 }[this.s.size] * (this.has(n, 'stock') ? 1 : 1.4); }
  ecoTime(n = this.me) { return this.has(n, 'stock') ? 240 : 420; }
  partners(n: number) { let k = 0; for (let o = 0; o < this.count; o++) if (o !== n && this.nations[o].alive && this.pair(n, o).trade) k++; return k; }
  /** With an exchange a few partners will do. Without one, everybody still standing has to trade with you. */
  partnersNeeded(n = this.me) { let k = 0; for (let o = 0; o < this.count; o++) if (this.nations[o].alive) k++; return this.has(n, 'stock') ? Math.max(1, Math.min(3, Math.floor((k - 1) / 2))) : Math.max(1, k - 1); }
  private victory() {
    if (this.s.field) return;
    if (this.win) return; if (this.mission) return this.mission.tick();
    let alive = 0, last = 0; for (const n of this.nations) if (n.alive) { alive++; last = n.id; }
    if (!this.headless && !this.nations[this.me].alive) return this.finish(this.me, 'defeat');
    if (alive === 1) return this.finish(last, 'conquest');
    for (const n of this.nations) if (n.alive && this.capitalsHeld(n.id) >= this.capitalsNeeded()) return this.finish(n.id, 'conquest');
    if (this.s.span) return shortTick(this);
    for (const n of this.nations) if (n.alive) {
      const eco = this.has(n.id, 'market') && this.partners(n.id) >= this.partnersNeeded(n.id) && this.gdpShare(n.id) >= this.gdpNeeded(n.id);
      if (eco) { if (n.ecoT === 0) this.ev.push({ k: 'ecolead', n: n.id, on: true }); n.ecoT++; if (n.ecoT >= this.ecoTime(n.id)) return this.finish(n.id, 'economy'); }
      else if (n.ecoT > 0) { n.ecoT = 0; this.ev.push({ k: 'ecolead', n: n.id, on: false }); }
    }
  }
  drain(): Ev[] { const e = this.ev; this.ev = []; return e; }
}
export const IX: Record<string, number> = Object.fromEntries(TECHS.map((t, i) => [t.id, i]));
export { BUILDINGS, WOOD, KNOW, nearest, canAttack, DESERT, F_RUIN };
