// Rival leaders. They play by the player's rules and commands; difficulty only changes how fast
// they think, how much they gather and how large an army they keep.
import { civic, ideas, needs } from './grow';
import { ADMIN, AGES, FOOD, IRON, KNOW, NRES, OIL, STONE, WOOD, zeros, type Bag } from '../data/base';
import { BLD, BUILDINGS } from '../data/buildings';
import { DECREES, GOVS, PROJECTS } from '../data/policy';
import { CIVS } from '../data/civs';
import { TECHS, techsFor } from '../data/techs';
import { AIR_REACH, LINES, NAVY, counter, type Line } from '../data/units';
import { declareWar, propose, setTreaty, ballot } from './diplomacy';
import { loot, scorch, whyNotScorch, whyNotSpy } from './spies';
import { canSquare, canVolley } from './future';
import { JUMP_REACH, boarding, harbours, jump, lootable } from './raid';
import { hideout, suspect } from './hide';
import { F_TREES } from './world';
import { front, nextLine, startDig, startLine, fieldCost } from './field';
import { towerSpot, wallStep } from './ramparts';
import { armyOf, bestSpec, craft, give, guards, heroUnit, hire, join, whyNotCraft, whyNotGive, whyNotHire } from './heroes';
import { ITEMS, isTreasure, itemSlots } from '../data/heroes';
import { decide, freeTo, isWall, roadCost, roadTo, startRoad, startWall, wallCost, wallNext, wallsOf, whyNotRoad, whyNotWall, type Fate } from './works';
import { aiFateMore, aiMastery } from './aimastery';
import { aiTurn, inLeague } from './turning';
import { ruled } from './mastery';
import { IX, type Game } from './game';
import { disc, dist } from './geo';
import type { AIState, Building, City, Nation, Unit } from './types';

export function aiInit(g: Game, n: Nation) {
  const t = CIVS[n.civ].ai, j = () => (g.rng.next() - 0.5) * 0.2, s = { aggr: t.aggr + j(), tradeK: t.trade + j(), sci: t.sci + j(), exp: t.expand + j(), loyal: t.loyal };
  const rank: [AIState['plan'], number][] = [['war', s.aggr], ['science', s.sci], ['trade', s.tradeK], ['dipl', t.loyal - 0.1 + j()]];
  rank.sort((a, b) => b[1] - a[1]);
  n.ai = { t: g.rng.next() * 3, plan: rank[0][0], target: -1, warT: g.diff().warStart * (1.25 - s.aggr * 0.5), staging: -1, wave: [], mode: 'peace', offerT: 200 + g.rng.next() * 120, threat: -99, noRes: 0, focus: 0, launched: 0, ...s };
}
const total = (b: Bag) => b.reduce((x, y) => x + y, 0);

export function aiThink(g: Game, n: Nation) {
  const ai = n.ai!, id = n.id, all = g.citiesOf(id), cities = all.filter((c) => !c.free); if (!cities.length) return;
  priorities(g, n); aiMastery(g, n, cities); aiTurn(g, n);
  govern(g, n, cities);
  const save = progress(g, n);       // resources being saved for the next age, or null
  economy(g, n, cities, save);
  army(g, n, save);
  roles(g, n, cities);
  if (ai.townsOnly) return;
  command(g, n, cities);
  entrench(g, n, cities, save); smokeOut(g, n); raid(g, n); drill(g, n); burn(g, n, cities);
  war(g, n, cities);
  if (g.t > ai.offerT) { ai.offerT = g.t + 22 + g.rng.next() * 26; talk(g, n); }
  endgame(g, n);
}

/** The knowledge this age still asks for: its technologies, the step to the next, and one study. */
function toLearn(g: Game, n: Nation): number {
  let k = g.ageCost(n.id)?.[KNOW] ?? 0; TECHS.forEach((t, i) => { if (!n.techs[i] && t.age <= n.age) k += g.techCost(n.id, i)[KNOW]; });
  return k * 1.1 + 60 + n.age * n.age * 25;
}
function priorities(g: Game, n: Nation) {
  const w = [2, 2, 1, 2, 2, 2, n.res[ADMIN] < 60 + n.age * 30 ? 3 : n.res[ADMIN] < 200 + n.age * 60 ? 1 : 0];
  if (n.age <= 2) w[WOOD] = 3; for (let r = 0; r < 6; r++) if (n.res[r] > 3000 * n.age) w[r] = 0; else if (n.res[r] > 1200 * n.age) w[r] = 1;
  if (n.age >= 2) w[KNOW] = 3;
  const next = AGES[n.age]; if (next) next.cost.forEach((c, r) => { if (w[r] && c > n.res[r] * 1.6) w[r] = Math.min(3, w[r] + 1); });
  // nobody buys knowledge: study what is still to be learned, and send the rest to the quarries
  if (n.age >= 2 && !g.mission) { const k = n.res[KNOW] / Math.max(1, toLearn(g, n)); w[KNOW] = k > 0.75 ? 0 : k > 0.35 ? 1 : k > 0.18 ? 2 : 3; }
  n.weight = w; n.auto = true;
}
/** Research and ages. Returns the bag being saved up, if any. */
function progress(g: Game, n: Nation): Bag | null {
  const id = n.id, ai = n.ai!;
  if (n.age < 8 && n.ageP < 0 && g.techsInAge(id) >= techsFor(n.age)) { if (g.advance(id)) return null; }
  if (n.tech < 0) {
    let best = -1, bv = -1e9;
    TECHS.forEach((t, i) => {
      if (n.techs[i] || t.age > n.age) return;
      const c = g.techCost(id, i); if (!g.can(id, c)) return;
      let v = { war: 0.8 + ai.aggr, civics: 1 + ai.exp * 0.4, economy: 1.15 + ai.tradeK * 0.3, science: 0.9 + ai.sci * 0.6 }[t.branch] * 10 + g.rng.next() * 3 - total(c) / (40 + n.age * n.age * 22);
      if (t.age === n.age) v += 4; if (t.id === 'farming') v += 30; if (t.id === 'writing') v += 40; if (t.id === 'kingship' || t.unlock?.includes('lab') || t.unlock?.includes('library')) v += 5; if (t.eff?.city_limit) v += 7 * ai.exp + 2; if (t.unlock?.includes('stock') || t.unlock?.includes('un')) v += 14; if (t.tiers?.includes('inf')) v += 4 + (g.t - ai.threat < 60 ? 10 : 0);
      if (t.id === 'sailing' || t.id === 'navigation') v += 3;
      if (v > bv) { bv = v; best = i; }
    });
    const ready = g.techsInAge(id) >= techsFor(n.age) && n.age < 8;
    if (best >= 0 && (!ready || g.rng.next() < 0.25)) g.research(id, best);
  }
  return n.age < 8 && n.ageP < 0 && g.techsInAge(id) >= techsFor(n.age) ? g.ageCost(id) : null;
}
/** Towns, upgrades, studies and the palace: where administration goes. */
function govern(g: Game, n: Nation, cities: City[]) {
  const id = n.id, ai = n.ai!, busy = g.t - ai.threat < 25;
  if (!busy) for (const c of [...cities].sort((a, b) => +b.cap - +a.cap || b.pop - a.pop)) if (!g.whyNotLevel(c)) { g.levelUp(c); return; }
  const grow = cities.some((c) => c.lvl < 3 && c.up < 0 && c.pop >= (c.lvl === 1 ? 5 : 12)), spare = n.res[ADMIN] - (grow ? 60 : 0);
  if (g.has(id, 'palace') && !busy) {
    if (g.t > (ai.polT ?? 0)) {
      ai.polT = g.t + 90 + g.rng.next() * 60;
      const like: Record<string, number> = { chiefdom: 0, monarchy: 1 + ai.loyal * 0.4, republic: 1.2 + ai.sci * 0.5 + ai.tradeK * 0.3, empire: 1.1 + ai.aggr, theocracy: 1.1 + ai.loyal * 0.3, league: 1.1 + ai.tradeK, democracy: 1.6 + ai.sci * 0.5 + (ai.plan === 'dipl' ? 0.8 : 0) - ai.aggr * 0.4, planned: 1.6 + ai.exp * 0.3, junta: 1.2 + ai.aggr, technocracy: 1.8 + ai.sci };
      const best = GOVS.filter((x) => x.age <= n.age).sort((a, b) => like[b.id] - like[a.id])[0]; if (best.id !== n.gov && like[best.id] > like[n.gov] + 0.35 && spare > 0) g.setGov(id, best.id);
      else if (spare > 60 + n.age * 20) { const want = ai.mode !== 'peace' ? 'levy' : ai.plan === 'trade' ? 'fair' : ai.plan === 'science' ? 'grants' : g.rng.pick(DECREES).id; g.decree(id, want); }
      if (ai.plan === 'dipl' && !g.un && n.age >= 4 && g.s.diff !== 'easy' && !g.whyNotCouncil(id)) { const b = ballot(g, id, 0.75); if (b.votes[0] >= b.need) g.council(id); }
    }
  }
  if (g.rng.next() < 0.3 && spare > 0) {
    const b = g.bldsOf[id].filter((x) => x.lv < g.maxLv(x) && x.up < 0 && BLD[x.type].slots).sort((a, c) => a.lv - c.lv || c.rich - a.rich)[0];
    if (b && !g.whyNotUp(b) && g.upCost(b).every((v, r) => n.res[r] > v * 1.8)) g.upgrade(b);
  }
}
function studies(g: Game, n: Nation, save: Bag | null) {
  const ai = n.ai!; if (g.rng.next() > 0.45) return;
  for (const b of g.bldsOf[n.id]) if (b.prog >= 1 && !b.pj) for (const p of PROJECTS) {
    if (p.at !== b.type || g.whyNotProject(n.id, p)) continue;
    if (p.id === 'bomb' && (g.s.diff === 'easy' || ai.aggr < 0.55)) continue; if ((p.id === 'subs' || p.id === 'rockets') && ai.aggr < 0.4 && ai.plan !== 'war') continue;
    if (!affordable(g, n, g.projCost(n.id, p), p.id === 'spaceflight' && ai.plan === 'science' ? null : save, p.big ? 1 : 0.8)) continue;
    g.study(b, p.id); return;
  }
}
const affordable = (g: Game, n: Nation, c: Bag, save: Bag | null, k = 1) => c.every((v, r) => v === 0 || n.res[r] - v >= (save ? save[r] * 0.55 * k : 0));

export function findSpot(g: Game, n: number, type: string, near?: City): number {
  const d = BLD[type], cs = near ? [near] : g.citiesOf(n); let best = -1, bv = -1e9;
  if (d.need === 'rare') { for (const c of cs) for (const x of disc(g.w.geo, c.c, 14)) if (g.w.rare[x] >= 0 && g.owner[x] === n && !g.whyNotBuild(n, type, x)) return x; return -1; }
  for (const c of cs) {
    const area = disc(g.w.geo, c.c, 9);
    for (let i = 7; i < area.length; i++) {
      const x = area[i]; if (g.owner[x] !== n || g.bAt[x] || (d.res === undefined && d.need === 'flat' && g.rng.next() < 0.5)) continue;
      if (g.whyNotBuild(n, type, x)) continue;
      const v = (d.res !== undefined ? g.richness(n, d, x) * 9 : d.border ? 3 : 0) - dist(g.w.geo, x, c.c) * (d.id === 'tower' || d.id === 'fort' ? -0.4 : 0.55) + g.rng.next();
      if (v > bv) { bv = v; best = x; }
    }
  }
  return best;
}
function tryBuild(g: Game, n: Nation, type: string, save: Bag | null, k = 1, city?: City): boolean {
  const d = BLD[type]; if (!g.unlocked(n.id, d)) return false;
  if (!affordable(g, n, g.buildCost(n.id, type), save, k)) return false;
  const s = findSpot(g, n.id, type, city); if (s < 0) return false;
  return !!g.build(n.id, type, s);
}
function economy(g: Game, n: Nation, cities: City[], save: Bag | null) {
  const id = n.id, ai = n.ai!, B = g.bldsOf[id]; let sites = 0; const have: Record<string, number> = {};
  for (const b of B) { have[b.type] = (have[b.type] ?? 0) + 1; if (b.prog < 1 && !isWall(b.type)) sites++; }
  studies(g, n, save);
  if (defend(g, n, cities, save, have)) return;
  if (sites >= 2 + Math.floor(n.pop / 14)) return;
  const pend = (t: string) => B.some((b) => b.type === t && b.prog < 1);
  if (!have.lumber) { if (tryBuild(g, n, 'lumber', null)) return; }
  if (!have.hunt && !have.farm) { if (tryBuild(g, n, 'hunt', null)) return; }
  if ((n.cap * 0.68 - n.pop < 3 || n.cap - n.pop - n.army < 3) && !pend('house') && n.cap < 150) { if (tryBuild(g, n, 'house', null)) return; }
  // what a settlement still lacks to grow
  for (const c of cities) { if (c.lvl > 2 || c.up >= 0 || c.free || c.pop < (c.lvl === 1 ? 4 : 9)) continue; const N = needs(g, c), way = B.filter((b) => b.city === c.id && b.prog < 1 && !isWall(b.type) && (c.lvl === 1 || (civic(b.type) && !N.kinds.includes(b.type)))).length; if (N.have + way < N.need) for (const t of ideas(g, c)) if (tryBuild(g, n, t, c.cap ? null : save, 1, c)) return; }
  // workplaces: enough slots for everybody, in good proportion
  const slots = zeros(); for (const b of B) { const d = BLD[b.type]; if (d.res !== undefined) slots[d.res] += g.slotsOf(b); }
  const want = [n.pop * 0.4 + 2, n.pop * 0.24 + 2, n.pop * 0.13 + (n.age > 1 ? 1 : 0), n.age >= 2 ? n.pop * (n.weight[KNOW] < 2 ? 0.1 : 0.2) + 1 : 0, n.age >= 3 ? n.pop * 0.18 + 1 : 0, n.age >= 6 ? n.pop * 0.14 + 2 : 0, n.techs[IX.writing] ? n.pop * 0.08 + 2 : 0];
  if (n.rate[FOOD] < 0.3 + n.age * 0.1) want[FOOD] += 4;
  if (slots.reduce((a, b) => a + b, 0) < n.pop + 5) {
    const by: string[][] = [['farm', 'hunt', 'dock'], ['lumber'], ['quarry'], ['university'], ['mine'], ['oilwell'], ['office']];
    const order = want.map((w, r) => ({ r, k: w - slots[r] })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k);
    for (const o of order) for (const t of o.r === FOOD && !n.techs[IX.farming] ? ['hunt'] : by[o.r]) if (tryBuild(g, n, t, null)) return;
  } else for (const [r, t] of [[KNOW, 'university'], [IRON, 'mine'], [OIL, 'oilwell'], [STONE, 'quarry'], [ADMIN, 'office']] as const) if (want[r] > 0 && slots[r] === 0 && tryBuild(g, n, t, null)) return;
  if (g.t < 200 && (have.lumber ?? 0) < 1) { tryBuild(g, n, 'lumber', null); return; }
  if (g.t > 60 && !have.barracks && tryBuild(g, n, 'barracks', null)) return;
  if (!have.palace && n.age >= 2 && tryBuild(g, n, 'palace', save, 0.6)) return;
  if (!have.lab && n.age >= 6 && tryBuild(g, n, 'lab', save, 0.8)) return;
  if (tryBuild(g, n, 'post', save, 0.4)) return;
  for (const c of cities) { const loc = (t: string) => B.some((b) => b.type === t && b.city === c.id); for (const t of ['university', 'granary', 'market', 'library', 'temple', 'office', 'foundry', 'refinery']) if (!loc(t) && tryBuild(g, n, t, save, 0.7, c)) return; }
  if (n.weight[KNOW] > 1 && (have.university ?? 0) < cities.length * 2 && n.age >= 3 && tryBuild(g, n, 'university', save, 1)) return;
  if (!have.stable && n.age >= 2 && tryBuild(g, n, 'stable', save)) return;
  if (!have.siegeworks && n.age >= 3 && tryBuild(g, n, 'siegeworks', save)) return;
  if ((have.barracks ?? 0) < Math.min(cities.length, 1 + Math.floor(n.age / 3)) && tryBuild(g, n, 'barracks', save)) return;
  if (!have.dock && n.age >= 3 && tryBuild(g, n, 'dock', save)) return;
  if (!have.airbase && n.age >= 7 && tryBuild(g, n, 'airbase', save)) return;
  if ((have.tower ?? 0) < cities.length * (ai.aggr < 0.5 ? 2 : 1) && n.age >= 2 && tryBuild(g, n, 'tower', save)) return;
  if ((have.fort ?? 0) < cities.length && n.age >= 4 && tryBuild(g, n, 'fort', save)) return;
  if (g.rng.next() < 0.25 * (0.5 + ai.sci) && !save) for (const d of BUILDINGS) if (d.id.startsWith('w_') && g.uniq[d.id] === undefined && d.age >= n.age - 1 && !B.some((b) => b.prog < 1 && b.type.startsWith('w_')) && tryBuild(g, n, d.id, null)) return;
  if (!have.silo && n.proj.rockets && tryBuild(g, n, 'silo', save)) return;
  // swap a big surplus for what is missing
  if (have.market) for (let t = 0; t < 3; t++) { let lo = -1, hi = -1; const need = save ?? n.res.map((_, r) => 120 + n.age * 60 * (r === ADMIN || (r === OIL && n.age < 6) ? 0 : r === IRON && n.age < 3 ? 0 : r === KNOW && n.age < 2 ? 0 : 1)); for (let r = 0; r < NRES; r++) { if (r === ADMIN) continue; const k = need[r] > 0 ? n.res[r] / need[r] : 9; if (need[r] > 0 && (lo < 0 || k < n.res[lo] / Math.max(1, need[lo]))) lo = r; if ((r !== KNOW || g.mission) && (hi < 0 || n.res[r] - need[r] > n.res[hi] - need[hi])) hi = r; } if (lo >= 0 && hi >= 0 && lo !== hi && n.res[lo] < need[lo] && n.res[hi] > need[hi] * 1.5 + 150) g.exchange(id, hi, lo, Math.min(200 * n.age, (n.res[hi] - need[hi]) * 0.35)); }
}
/** Walls first where it is dangerous, then roads when there is plenty. */
function defend(g: Game, n: Nation, cities: City[], save: Bag | null, have: Record<string, number>): boolean {
  if (!have.barracks || g.t < 240) return false; const ai = n.ai!, foes = wars(g, n.id).length > 0, k = ai.aggr < 0.5 || foes ? 0.7 : 1;
  for (const c of [...cities].sort((a, b) => +b.cap - +a.cap)) { const w = wallNext(g, c); if (!w || (w.lvl === 3 && n.age >= 6) || whyNotWall(g, c)) continue; if (affordable(g, n, wallCost(g, c), w.repair || foes ? null : save, k) && (w.repair || g.rng.next() < 0.35)) return startWall(g, c); }
  if (!g.mission && n.age < 7 && g.rng.next() < 0.2 && !g.digs.some((d) => d.n === n.id)) for (const c of cities) { // archers on the wall, beside the gates
    if (!c.wl || c.job || c.gap || wallsOf(g, c).filter((b) => b.type === 'wtower').length >= (n.human ? 2 : g.s.diff === 'easy' ? 1 : g.s.diff === 'medium' ? 2 : 3)) continue; const at = towerSpot(g, c); if (at < 0) continue;
    if (affordable(g, n, wallStep(g, n.id, 'wtower', at), save, k)) return typeof startLine(g, n.id, 'wtower', [at]) !== 'string';
  }
  if (g.rng.next() < 0.12) for (const c of cities) { if (whyNotRoad(g, c)) continue; const to = roadTo(g, c)!; if (roadCost(g, c, to).every((v, r) => n.res[r] > v * 2.2) && affordable(g, n, roadCost(g, c, to), save)) return startRoad(g, c); }
  return false;
}
/** Paratroopers: down onto a workplace far from the enemy's soldiers, then break things until relieved. */
function behind(g: Game, n: Nation, u: Unit, cities: City[]) {
  const foes = wars(g, n.id); if (!foes.length) return; const o = g.owner[u.c];
  if (o >= 0 && g.hostile(n.id, o)) { const b = g.bldsOf[o].filter((x) => !isWall(x.type) && x.type !== 'city' && dist(g.w.geo, x.c, u.c) < 9).sort((a, b) => dist(g.w.geo, a.c, u.c) - dist(g.w.geo, b.c, u.c))[0]; if (b) g.order([u.id], 'attack', b.c, b.id); return; }
  if (boarding(g, u) < 0) { const B = g.bldsOf[n.id].filter((b) => b.type === 'airbase' && b.prog >= 1 && g.w.land[b.c] === g.w.land[u.c])[0]; g.order([u.id], 'move', nearLand(g, B?.c ?? cities[0].c)); return; }
  if (g.rng.next() > { easy: 0.05, medium: 0.15, hard: 0.25 }[g.s.diff]) return; let best = -1, bv = -1e9;
  for (const f of foes) { const men = g.byNation[f].filter(soldier); for (const b of g.bldsOf[f]) { const d = dist(g.w.geo, b.c, u.c); if (isWall(b.type) || b.type === 'city' || d > JUMP_REACH - 2 || !g.explored[n.id][b.c]) continue; const guard = men.reduce((k, e) => k + (dist(g.w.geo, e.c, b.c) < 6 ? 1 : 0), 0), v = (['airbase', 'silo', 'oilwell', 'market', 'siegeworks'].includes(b.type) ? 3 : 1) - guard * 1.5 + g.rng.next(); if (v > bv) { bv = v; best = b.c; } } }
  if (best < 0 || bv < 0) return; const at = disc(g.w.geo, best, 3).find((x) => g.canStand(x)); if (at !== undefined) jump(g, g.byNation[n.id].filter((x) => x.line === 'para' && !x.sky && x.o.k === 'idle' && boarding(g, x) >= 0), at);
}
/** Spies go where there is something to learn, or, in a war, something to break. */
function sneak(g: Game, n: Nation, u: Unit) {
  const id = n.id; let best: Building | null = null, bv = 0; const sail = n.techs[IX.navigation];
  for (let o = 0; o < g.count; o++) { if (o === id || !g.nations[o].alive || !g.pair(id, o).met) continue; const war = g.pair(id, o).war, l = loot(g, id, o).length; if (!war && (l < 2 || g.op[id][o] > 25)) continue;
    for (const b of g.bldsOf[o]) { if (whyNotSpy(g, id, b) || !g.explored[id][b.c] || (g.w.land[b.c] !== g.w.land[u.c] && !sail)) continue; const school = ['university', 'library', 'lab', 'palace'].includes(b.type), v = (school ? Math.min(3, l * 0.8) : war ? ({ silo: 3, airbase: 2.6, siegeworks: 2, bunker: 2, shield: 3, fort: 1.8 }[b.type] ?? 0.9) : 0) - dist(g.w.geo, b.c, u.c) * 0.03 + g.rng.next() * 0.8; if (v > bv) { bv = v; best = b; } } }
  if (best && bv > 0.8) g.order([u.id], 'spy', best.c, best.id);
}
/** Squares when the riders come, volleys whenever there are muskets. */
function drill(g: Game, n: Nation) {
  if (n.age < 4 || n.age > 7) return; for (const u of g.byNation[n.id]) { if (canVolley(u)) { u.form = g.s.diff === 'easy' ? 0 : 3; continue; } if (!canSquare(u)) { if (u.form === 3) u.form = 0; continue; } const e = u.tgt ? g.units.get(u.tgt) : null; u.form = e && (e.line === 'cav' || e.line === 'light') && e.tier < 7 ? 3 : !e && u.form === 3 ? 0 : u.form; }
}
/** A town about to fall leaves nothing behind. */
function burn(g: Game, n: Nation, cities: City[]) {
  if (g.s.diff === 'easy' || cities.length < 2) return; const k = CIVS[n.civ].id === 'russia' ? 0.5 : 0.12; for (const c of cities) { const b = g.blds.get(c.b)!; if (b.hp > b.mhp * 0.3 || g.t - b.hit > 8 || c.cap || whyNotScorch(g, c)) continue; const own = g.byNation[n.id].filter((u) => soldier(u) && dist(g.w.geo, u.c, c.c) < 6).length; if (own < 2 && g.rng.next() < k) scorch(g, c); }
}
/** Fast riders slip past the army and empty the farms. */
function raid(g: Game, n: Nation) {
  const D = g.s.diff; if (g.rng.next() > { easy: 0.05, medium: 0.16, hard: 0.26 }[D]) return; const foes = wars(g, n.id); if (!foes.length) return;
  const R = g.byNation[n.id].filter((u) => u.line === 'light' && u.o.k !== 'attack' && !u.tgt && u.hp > u.mhp * 0.6 && u.rout <= 0).slice(0, 3); if (R.length < (n.ai!.aggr > 0.6 ? 1 : 2)) return; let best: Building | null = null, bv = -1e9;
  for (const f of foes) { if (g.nations[f].human && D === 'easy' && g.rng.next() < 0.5) continue; const men = g.byNation[f].filter(soldier); for (const b of g.bldsOf[f]) { if (!lootable(g, b) || !g.explored[n.id][b.c] || g.w.land[b.c] !== g.w.land[R[0].c]) continue; const v = 3 - dist(g.w.geo, b.c, R[0].c) * 0.12 - men.reduce((k, e) => k + (dist(g.w.geo, e.c, b.c) < 5 ? 0.8 : 0), 0) - (g.cities.get(b.city)!.wl && dist(g.w.geo, b.c, g.cities.get(b.city)!.c) < 4 ? 4 : 0) + g.rng.next(); if (v > bv) { bv = v; best = b; } } }
  if (best && bv > -1) { for (const u of R) u.led = 0; g.order(R.map((u) => u.id), 'attack', best.c, best.id); }
}
/** Someone shoots from inside one of our own houses: pull it down. Cheap houses go first. */
function smokeOut(g: Game, n: Nation) {
  for (const b of g.bldsOf[n.id]) if (suspect(g, b) && BLD[b.type].cat !== 'wonder' && !BLD[b.type].perNation && g.rng.next() < { easy: 0.06, medium: 0.14, hard: 0.22 }[g.s.diff]) { g.demolish(b.id); return; }
}
/** A few squads wait among the trees on the road to town. */
function ambush(g: Game, n: Nation, stage: City, toward: number, mine: Unit[]) {
  if (g.s.diff === 'easy' || g.rng.next() > 0.2) return; const w = g.w, d0 = dist(w.geo, stage.c, toward), W = disc(w.geo, stage.c, 5.8).filter((c) => w.feat[c] === F_TREES && g.canStand(c) && dist(w.geo, c, toward) < d0 - 1.5 && dist(w.geo, c, stage.c) > 3); if (!W.length) return;
  const have = mine.filter((u) => w.feat[u.c] === F_TREES).length; if (have >= Math.min(4, mine.length * 0.3)) return; const u = mine.find((x) => x.o.k === 'idle' && !x.tgt && !x.led && (x.line === 'sword' || x.line === 'ranged' || x.line === 'inf') && w.feat[x.c] !== F_TREES); if (u) g.order([u.id], 'move', g.rng.pick(W));
}
/** From the Industrial Age: trenches, wire, traps and mines on the side the enemy will come from, bunkers behind them. */
function entrench(g: Game, n: Nation, cities: City[], save: Bag | null) {
  if (n.age < 6 || g.digs.some((d) => d.n === n.id)) return; const D = g.s.diff, foes = wars(g, n.id), hot = foes.length > 0; if (g.rng.next() > (hot ? (D === 'easy' ? 0.2 : D === 'medium' ? 0.45 : 0.6) : 0.05)) return;
  let who = foes.length ? foes : g.nations.slice(0, g.count).filter((o) => o.id !== n.id && o.alive && g.pair(n.id, o.id).met && !g.pair(n.id, o.id).ally).map((o) => o.id); if (!who.length) return;
  let best: City | null = null, to = -1, bd = hot ? 80 : 42; for (const c of cities) for (const o of who) for (const e of g.citiesOf(o)) if (g.w.land[e.c] === g.w.land[c.c]) { const d = dist(g.w.geo, e.c, c.c) - (c.cap ? 2 : 0) + (front(g, c) >= 0 ? 5 : 0); if (d < bd) { bd = d; best = c; to = e.c; } } if (!best) return;
  if (n.age >= 7 && g.bldsOf[n.id].filter((b) => b.type === 'bunker').length < (D === 'easy' ? 2 : 4)) { const f = front(g, best); if (f >= 0) for (const c of disc(g.w.geo, f, 2.5)) if (dist(g.w.geo, c, best.c) < dist(g.w.geo, f, best.c) && !g.whyNotBuild(n.id, 'bunker', c) && affordable(g, n, g.buildCost(n.id, 'bunker'), hot ? null : save)) { g.build(n.id, 'bunker', c); return; } }
  if (n.age >= 8 && !g.bldsOf[n.id].some((b) => b.type === 'shield' && b.city === best!.id)) for (const c of disc(g.w.geo, best.c, 3.6)) if (!g.whyNotBuild(n.id, 'shield', c) && affordable(g, n, g.buildCost(n.id, 'shield'), hot ? null : save)) { g.build(n.id, 'shield', c); return; }
  const L = nextLine(g, best, to, D === 'easy' ? 0.5 : 0.8); if (L && affordable(g, n, fieldCost(g, n.id, L.k, L.cells.length), hot ? null : save)) startDig(g, n.id, L.k, L.cells);
}
/** Hire commanders, fill their armies, hand out objects, and go looking for treasure. */
function command(g: Game, n: Nation, cities: City[]) {
  const id = n.id, ai = n.ai!, D = g.s.diff, mine = g.byNation[id].filter((u) => soldier(u) && u.line !== 'general'), growing = cities.some((c) => c.lvl < 3 && c.up < 0 && c.pop >= (c.lvl === 1 ? 5 : 12));
  if (n.age >= 2 && !whyNotHire(g, id) && mine.length >= 4 + n.heroes.length * 6 && (n.heroes.length === 0 || n.res[ADMIN] > 200) && !(growing && n.heroes.length > 0) && g.rng.next() < (D === 'easy' ? 0.2 : 0.5)) hire(g, id, bestSpec(g, n));
  for (const h of n.heroes) { const hu = heroUnit(g, h); if (!hu) continue; const free = mine.filter((u) => !u.led && g.w.land[u.c] === g.w.land[hu.c] && dist(g.w.geo, u.c, hu.c) < 14); if (free.length) join(g, h, id, free.slice(0, 4).map((u) => u.id)); }
  // objects
  for (const it of [...n.vault].sort((a, b) => +isTreasure(b) - +isTreasure(a))) { const h = n.heroes.find((x) => !whyNotGive(g, id, it, { hero: x.id })); if (h) { give(g, id, it, { hero: h.id }); break; } const c = isTreasure(it) ? cities.find((x) => !whyNotGive(g, id, it, { city: x.id })) : null; if (c) { give(g, id, it, { city: c.id }); break; } }
  if (g.rng.next() < 0.15 && n.heroes.some((h) => h.items.length + n.vault.length < itemSlots(h.lv))) for (const it of g.rng.shuffle(ITEMS.filter((x) => x.at))) { const b = g.bldsOf[id].find((x) => x.type === it.at && !whyNotCraft(g, x, it.id)); if (b) { craft(g, b, it.id); break; } }
  // treasure
  if (ai.mode === 'peace' && g.t - ai.threat > 60 && D !== 'easy' && g.rng.next() < 0.25) for (const h of n.heroes) {
    const hu = heroUnit(g, h); if (!hu || hu.o.k !== 'idle' || hu.hp < hu.mhp * 0.7) continue; const A = armyOf(g, id, h.id).filter((u) => u.near && u.hp > u.mhp * 0.6), str = strength(A);
    const H = g.hoards.filter((x) => g.explored[id][x.c] && g.w.land[x.c] === g.w.land[hu.c] && dist(g.w.geo, x.c, hu.c) < 30 && (g.owner[x.c] < 0 || g.owner[x.c] === id) && str > guards(g, x.c).length * 3.5).sort((a, b) => dist(g.w.geo, a.c, hu.c) - dist(g.w.geo, b.c, hu.c))[0]; if (H) { g.order([hu.id], 'amove', H.c); break; }
  }
}
/** What a rival does with a city it has just taken. */
export function aiFate(g: Game, n: Nation, ch: { city: number; from: number }) {
  const ai = n.ai, c = g.cities.get(ch.city); if (!ai || !c) return; let f: Fate = 'keep'; const more = aiFateMore(g, n, ch.from, c.cap); if (more) { decide(g, ch, more); return; } const to = freeTo(g, ch);
  if (to >= 0 && to !== ch.from && (g.pair(to, n.id).ally || ai.loyal > 0.7) && !c.cap) f = 'free'; else if (ai.aggr > 0.6 && !c.cap && g.rng.next() < 0.45) f = 'loot'; if (f !== 'keep') decide(g, ch, f);
}
function army(g: Game, n: Nation, save: Bag | null) {
  const id = n.id, ai = n.ai!, D = g.diff(), mine = g.byNation[id], threat = g.t - ai.threat < 45, atWar = wars(g, id).length > 0;
  const cnt = (l: Line) => mine.reduce((s, u) => s + (u.line === l ? 1 : 0), 0) + g.queued(id, l);
  const goal = Math.max(3, n.cap * 0.3) * D.aiArmy * (0.62 + ai.aggr * 0.5) * (atWar ? 1.3 : 1) * (g.t < 150 ? 0.3 : g.t < 420 ? 0.7 : 1);
  const spend = threat ? null : save;
  const at = (l: Line) => g.bldsOf[id].filter((b) => b.prog >= 1 && BLD[b.type].trains?.includes(l) && b.q.length < 2).sort((a, b) => a.q.length - b.q.length)[0];
  const train = (l: Line, k = 1) => { if (g.trainable(id, l)) return false; const b = at(l); if (!b || !affordable(g, n, g.unitCost(id, l), l === 'settler' ? null : spend, k)) return false; if (n.pop + n.army + LINES[l].pop > n.cap + 1) return false; return !g.train(b, l); };
  if (!cnt('scout') && n.age <= 5) train('scout');
  if (ruled(g, id) < n.cityLimit && !cnt('settler') && !threat && g.t > 90 && site(g, n) >= 0) { if (train('settler')) return; if (n.pop > 7) return; }
  const have = cnt('inf') + cnt('sword') + cnt('ranged') + cnt('cav') * 2 + cnt('light') + cnt('siege') * 2;
  if (have < goal) {
    const mix: [Line, number][] = [['inf', 0.27], ['sword', 0.2], ['ranged', 0.26], ['cav', 0.14], ['light', 0.1], ['siege', atWar || ai.mode !== 'peace' ? (walled(g, n) ? 0.22 : 0.14) : 0.05]];
    // sharper leaders look at what the other side is fielding
    if (g.s.diff !== 'easy' && ai.target >= 0) { const them = g.byNation[ai.target].filter((u) => soldier(u)); if (them.length > 2) for (const m of mix) { let k = 0; for (const u of them) k += counter(m[0], u.line) / counter(u.line, m[0]); m[1] *= Math.pow(k / them.length, g.s.diff === 'hard' ? 0.9 : 0.5); } }
    const can = mix.filter(([l]) => !g.trainable(id, l)); mix.length = 0; mix.push(...can);
    mix.sort((a, b) => cnt(a[0]) / a[1] - cnt(b[0]) / b[1]);
    for (const [l] of mix) if (train(l)) break;
  }
  if (n.age >= 3 && atWar && cnt('supply') < 1) train('supply'); if (n.age >= 6 && atWar && cnt('eng') < 2) train('eng');
  if (n.age >= 5 && atWar && cnt('guer') < (threat || lost(g, id) ? (g.s.diff === 'easy' ? 1 : 3) : 0)) train('guer');
  if (n.age >= 5 && g.s.diff !== 'easy' && n.res[ADMIN] > 130 && cnt('spy') < (g.s.diff === 'hard' ? 2 : 1)) train('spy');
  if (n.age >= 8 && atWar) { if (cnt('hack') < 2) train('hack', 1.1); if (cnt('drone') < 3) train('drone', 1.1); }
  if (n.age >= 7 && atWar && cnt('para') < (g.s.diff === 'easy' ? 1 : 3)) train('para', 1.1);
  const sea = g.w.landSize.length > 1 || g.w.map === 'ring' ? (g.w.map === 'islands' ? 2 : 1) : 0;
  if (n.age >= 3 && cnt('ship') < (atWar ? 3 : 1) * sea) train('ship', 1.2);
  if (n.age >= 5 && cnt('capital') < (atWar ? 2 : 1) * sea) train('capital', 1.3);
  if (n.age >= 6 && cnt('sub') < (atWar ? 2 : 1) * sea) train('sub', 1.3);
  if (n.age >= 7 && sea && ai.aggr > 0.5 && cnt('carrier') < 1) train('carrier', 1.4);
  if (n.age >= 7) { if (cnt('bomber') < (atWar ? 3 : 1)) train('bomber', 1.2); if (cnt('fighter') < 2) train('fighter', 1.2); }
  for (const silo of g.bldsOf[id]) if (silo.type === 'silo' && silo.prog >= 1 && atWar) {
    if (!silo.q.length) { if (n.proj.bomb && !silo.workers) g.train(silo, 'nuke'); else if (n.proj.rockets && silo.ms < 2) g.train(silo, 'missile'); }
    if (ai.target < 0 || !g.pair(id, ai.target).war || (g.nations[ai.target].human && g.s.diff === 'easy')) continue;
    if (silo.workers) { const c = g.capital(ai.target); if (c) g.nukeAt(id, silo, c.c); }
    else if (silo.ms && g.rng.next() < 0.2) { const t = g.bldsOf[ai.target].filter((b) => (b.type === 'city' ? b.hp > b.mhp * 0.4 : BLD[b.type].attack || b.type === 'airbase' || b.type === 'silo') && dist(g.w.geo, b.c, silo.c) < g.missileReach(id)); if (t.length) g.missileAt(id, silo, g.rng.pick(t).c); }
  }
}
/** Cities that used to be theirs and are now under an enemy. */
const lost = (g: Game, n: number) => [...g.cities.values()].some((c) => c.n !== n && (c.first === n || c.was === n) && g.hostile(n, c.n));
const walled = (g: Game, n: Nation) => n.ai!.target >= 0 && g.citiesOf(n.ai!.target).some((c) => c.wl > 0);
const wars = (g: Game, n: number) => { const o: number[] = []; for (let i = 0; i < g.count; i++) if (i !== n && g.nations[i].alive && g.pair(i, n).war) o.push(i); return o; };

/** The best place for the next city that this nation knows about. */
export function site(g: Game, n: Nation): number {
  const id = n.id, cs = g.citiesOf(id), w = g.w, sail = n.techs[IX.navigation] ? 2 : n.techs[IX.sailing] ? 1 : 0; let best = -1, bv = 0;
  for (let t = 0; t < 60; t++) {
    let c: number;
    if (t < 46 || !sail) { const from = g.rng.pick(cs), ring = disc(w.geo, from.c, 17); c = ring[Math.floor(ring.length * (0.3 + 0.7 * g.rng.next()))]; } else c = g.rng.int(w.n);
    if (c === undefined || w.land[c] < 0 || !g.explored[id][c] || g.owner[c] >= 0 || g.whyNotCity(id, c)) continue;
    if (w.land[c] !== w.land[cs[0].c] && !sail) continue;
    let v = 10; for (const x of disc(w.geo, c, 5)) { if (w.land[x] < 0 || g.owner[x] >= 0) { v -= 0.1; continue; } v += w.rough[x] === 2 ? -0.05 : 0.08; if (w.feat[x]) v += 0.06; if (w.rare[x] >= 0) v += 2; }
    v -= dist(w.geo, c, g.nearestCity(id, c)!.c) * 0.22;
    if (v > bv) { bv = v; best = c; }
  }
  return best;
}
function roles(g: Game, n: Nation, cities: City[]) {
  const shut = cities.find((c) => c.blk > 0);
  for (const u of g.byNation[n.id]) {
    if (u.o.k !== 'idle' || u.rout > 0 || u.sky) continue;
    if (u.line === 'spy') { if (g.t >= u.ab && g.rng.next() < { easy: 0.02, medium: 0.04, hard: 0.06 }[g.s.diff]) sneak(g, n, u); continue; }
    if (u.line === 'para') { behind(g, n, u, cities); continue; }
    if (shut && (u.line === 'ship' || u.line === 'capital' || u.line === 'sub') && !u.tgt) { const D = harbours(g, shut)[0], sea = disc(g.w.geo, D?.c ?? shut.c, 4).filter((x) => g.w.land[x] < 0 && g.w.sea[x] === g.w.sea[u.c]); if (sea.length) { g.order([u.id], 'amove', g.rng.pick(sea)); continue; } } // break the blockade
    if (u.in) continue; if (u.line === 'guer') { const b = hideout(g, u, 40); if (b) g.order([u.id], 'hide', b.c, b.id); continue; }
    if (u.line === 'scout') g.order([u.id], 'explore', u.c);
    else if (u.line === 'settler' && u.load) { const L = u.load, x = g.cities.get(L) ?? null, at = disc(g.w.geo, u.c, 14).find((c) => g.w.land[c] === g.w.land[u.c] && !g.whyNotCity(n.id, c, x, L === -1)); if (at !== undefined) g.order([u.id], 'found', at); else g.kill(u); }
    else if (u.line === 'settler') { const s = site(g, n); if (s >= 0) g.order([u.id], 'found', s); }
    else if (AIR_REACH[u.line]) { if (u.down && u.fuel >= 0.95 && u.hp > u.mhp * 0.6 && g.rng.next() < 0.25) sortie(g, n, u); }
    else if (NAVY.includes(u.line) && n.ai!.target >= 0 && g.pair(n.id, n.ai!.target).war && g.rng.next() < 0.15) { const h = g.homeCell(u), T = g.citiesOf(n.ai!.target); void h; const c = T.length ? g.rng.pick(T) : null, sea = c ? disc(g.w.geo, harbours(g, c)[0]?.c ?? c.c, 4.5).filter((x) => g.w.land[x] < 0 && (n.techs[IX.navigation] || g.w.net[x] === g.w.net[u.c])) : []; if (sea.length) g.order([u.id], 'amove', g.rng.pick(sea)); }
    else if (NAVY.includes(u.line) && g.rng.next() < 0.06 && n.ai!.mode !== 'attack') { const c = g.rng.pick(cities), sea = disc(g.w.geo, c.c, 9).filter((x) => g.w.land[x] < 0); if (sea.length) g.order([u.id], 'amove', g.rng.pick(sea)); }
  }
}
function sortie(g: Game, n: Nation, u: Unit) {
  const lim = g.reach(u) - 1; let best = 0, at = -1, bv = 0;
  for (const o of wars(g, n.id)) {
    if (g.nations[o].human && g.s.diff === 'easy' && g.rng.next() < 0.6) continue;
    if (u.line === 'bomber') for (const b of g.bldsOf[o]) { if (dist(g.w.geo, u.c, b.c) > lim || b.hp <= 1) continue; const v = (b.type === 'city' ? (n.ai!.mode === 'attack' ? 3 : 1.2) : BLD[b.type].attack ? 2.2 : b.type === 'airbase' ? 2.6 : 1) + g.rng.next(); if (v > bv) { bv = v; best = b.id; at = b.c; } }
    for (const e of g.byNation[o]) { if (e.down || dist(g.w.geo, u.c, e.c) > lim) continue; const v = counter(u.line, e.line) * 0.9 + g.rng.next(); if (v > bv && (u.line === 'bomber' || v > 1)) { bv = v; best = e.id; at = e.c; } }
  }
  if (best) g.order([u.id], u.line === 'bomber' ? 'attack' : 'amove', at, u.line === 'bomber' ? best : 0);
}
const SOLDIERS: Line[] = ['beast', 'inf', 'sword', 'ranged', 'cav', 'light', 'siege', 'general', 'supply', 'eng', 'hack'];
const soldier = (u: Unit) => SOLDIERS.includes(u.line);
function strength(us: Unit[]) { return us.reduce((s, u) => s + LINES[u.line].pop * Math.pow(1.6, u.tier - 1) * (u.hp / u.mhp), 0); }

function reachable(g: Game, n: Nation, o: number): number { // distance to the closest enemy city that can be reached, or -1
  let b = -1; const same = new Set(g.citiesOf(n.id).map((c) => g.w.land[c.c])), sail = n.techs[IX.navigation];
  for (const c of g.citiesOf(o)) { if (!same.has(g.w.land[c.c]) && !sail) continue; const d = dist(g.w.geo, c.c, g.nearestCity(n.id, c.c)!.c) + (same.has(g.w.land[c.c]) ? 0 : 14); if (b < 0 || d < b) b = d; }
  return b;
}
function war(g: Game, n: Nation, cities: City[]) {
  const ai = n.ai!, id = n.id, mine = g.byNation[id].filter((u) => soldier(u) && u.rout <= 0), foes = wars(g, id);
  // someone is at the gates
  if (g.t - ai.threat < 12) {
    let spot = -1; for (const b of g.bldsOf[id]) if (g.t - b.hit < 10) { spot = b.c; if (b.type === 'city') break; }
    if (spot >= 0) { const home = mine.filter((u) => (ai.mode !== 'attack' || dist(g.w.geo, u.c, spot) < 16) && u.o.k !== 'amove' && !u.tgt); if (home.length) g.order(home.map((u) => u.id), 'amove', nearLand(g, spot)); }
  }
  if (!foes.length) {
    ai.target = -1; ai.mode = 'peace'; if (n.role) return; // in a campaign the story decides about wars
    if (g.t > ai.warT) {
      ai.warT = g.t + 14 + g.rng.next() * 16;
      let best = -1, bv = 0.8; const D = g.s.diff;
      for (let o = 0; o < g.count; o++) {
        if (o === id || !g.nations[o].alive) continue; const p = g.pair(id, o); if (!p.met || p.ally || g.t < p.truce) continue;
        const O = g.nations[o]; if (O.human && g.t < g.diff().warStart) continue;
        const d = reachable(g, n, o); if (d < 0) continue;
        const lead = O.space >= 2 || O.flight >= 0 || O.ecoT > 40 || g.capitalsHeld(o) >= g.capitalsNeeded() - 1 ? 0.7 : 0;
        const v = ai.aggr * 0.75 + (n.power / Math.max(1, O.power) - 1) * 0.75 - g.op[id][o] / 85 - d * 0.008 + (ai.plan === 'war' ? 0.18 : 0) + lead + (inLeague(g, id) ? (g.league!.against === o ? (D === 'easy' ? 0.15 : 0.35) : g.league!.members.includes(o) ? -2 : 0) : 0) + (O.human ? (D === 'hard' ? 0.05 : D === 'easy' ? -0.35 : 0) : 0) + Math.min(0.4, (g.t - ai.launched) / 2200) + (g.rng.next() - 0.5) * 0.2;
        if (v > bv) { bv = v; best = o; }
      }
      if (best >= 0 && strength(mine) > 3) { declareWar(g, id, best); ai.launched = g.t; ai.target = best; ai.mode = 'gather'; }
    }
    return;
  }
  if (n.hold && g.t < n.hold && ai.mode !== 'attack') return;
  if (ai.target < 0 || !foes.includes(ai.target)) { ai.target = foes.map((o) => ({ o, d: reachable(g, n, o) })).filter((x) => x.d >= 0).sort((a, b) => a.d - b.d)[0]?.o ?? -1; ai.mode = 'gather'; ai.wave = []; }
  if (ai.target < 0) return;
  // pick the city to take: close and weak
  const goal = g.citiesOf(ai.target).filter((c) => cities.some((m) => g.w.land[m.c] === g.w.land[c.c]) || n.techs[IX.navigation]).map((c) => ({ c, v: dist(g.w.geo, c.c, g.nearestCity(id, c.c)!.c) + g.blds.get(c.b)!.hp / 300 + c.wl * (c.gap > 1 ? 1 : 3) })).sort((a, b) => a.v - b.v)[0]?.c;
  if (!goal) return;
  const stage = g.nearestCity(id, goal.c)!, str = strength(mine), T = g.nations[ai.target];
  const local = strength(g.byNation[ai.target].filter((u) => soldier(u) && dist(g.w.geo, u.c, goal.c) < 12)) + Math.pow(1.6, T.age - 1) * 2.5;
  if (ai.mode !== 'attack') {
    ai.mode = 'gather';
    const dug = front(g, stage), spot = dug >= 0 ? dug : nearLand(g, stage.c); const lag = mine.filter((u) => u.o.k === 'idle' && !u.tgt && dist(g.w.geo, u.c, stage.c) > 6); if (lag.length) g.order(lag.map((u) => u.id), 'move', spot);
    ambush(g, n, stage, goal.c, mine);
    const ready = mine.filter((u) => dist(g.w.geo, u.c, stage.c) < 9 && u.hp > u.mhp * 0.6);
    const caution = g.s.diff === 'hard' ? 1.05 : g.s.diff === 'medium' ? 1.2 : 1.6;
    const engines = ready.filter((u) => u.line === 'siege').length, need = goal.wl && goal.gap < 2 && !g.trainable(id, 'siege') && g.t - g.pair(id, ai.target).since < 320 ? Math.min(3, goal.wl + 1) : 0;
    if (engines >= need && ready.length >= Math.min(12, 3 + n.age) && strength(ready) > (local + goal.wl * (n.age < 6 ? 1.2 : 0)) * caution * (1.15 - ai.aggr * 0.3)) { ai.mode = 'attack'; ai.wave = ready.map((u) => u.id); ai.focus = strength(ready); g.order(ai.wave, 'amove', nearLand(g, goal.c)); }
    else if (str < 0.45 * T.power && g.t - g.pair(id, ai.target).since > 90 && g.rng.next() < 0.05) propose(g, id, ai.target, 'peace');
  } else {
    const wave = ai.wave.map((i) => g.units.get(i)).filter((u): u is Unit => !!u);
    if (strength(wave) < ai.focus * 0.34 || !wave.length) { ai.mode = 'gather'; if (wave.length) g.order(wave.map((u) => u.id), 'move', nearLand(g, stage.c)); if (g.rng.next() < 0.45) propose(g, id, ai.target, 'peace'); ai.wave = []; return; }
    const siege = g.blds.get(goal.b)!; const idle = wave.filter((u) => u.o.k === 'idle' && !u.tgt);
    if (idle.length) { if (dist(g.w.geo, idle[0].c, goal.c) < 8 && siege.hp > 1) g.order(idle.filter((u) => u.line !== 'supply' && u.line !== 'general').map((u) => u.id), 'attack', goal.c, siege.id); else g.order(idle.map((u) => u.id), 'amove', nearLand(g, goal.c)); }
    for (const u of wave) if (u.line === 'general' && u.ab < g.t && wave.some((x) => x.mor < 45)) g.ability([u.id], 'rally');
  }
}
export function nearLand(g: Game, c: number): number { for (const x of disc(g.w.geo, c, 3)) if (g.canStand(x)) return x; return c; }

function talk(g: Game, n: Nation) {
  const id = n.id, ai = n.ai!;
  for (const o of g.rng.shuffle(Array.from({ length: g.count }, (_, i) => i))) {
    if (o === id || !g.nations[o].alive) continue; const p = g.pair(id, o); if (!p.met) continue;
    const like = g.op[id][o], human = g.nations[o].human;
    if (p.war) { if (g.t - p.since > 150 && (g.nations[o].power > n.power * 1.1 || g.rng.next() < 0.2)) { propose(g, id, o, 'peace'); return; } continue; }
    if (p.ally && like < 5) { setTreaty(g, id, o, 'ally', false); return; }
    if (p.trade && like < -30) { setTreaty(g, id, o, 'trade', false); return; }
    if (!p.trade && n.age >= 2 && like + ai.tradeK * 16 > 6) { propose(g, id, o, 'trade'); return; }
    if (!p.open && like > 6 && g.rng.next() < 0.5) { propose(g, id, o, 'open'); return; }
    if (!p.pact && n.age >= 2 && like > 16 - ai.sci * 8) { propose(g, id, o, 'pact'); return; }
    if (!p.ally && n.age >= 3 && like > 44) { propose(g, id, o, 'ally'); return; }
    if (human && g.s.diff !== 'easy' && like < -12 && n.power > g.nations[o].power * 1.9 && g.t > 500 && g.rng.next() < 0.3) { propose(g, id, o, 'demand'); return; }
    if (!human && ai.plan === 'dipl' && like > 10 && g.rng.next() < 0.3) { const r = n.res.indexOf(Math.max(...n.res)); propose(g, id, o, 'gift', r, n.res[r] * 0.12); return; }
  }
}
function endgame(g: Game, n: Nation) {
  const id = n.id, ai = n.ai!; if (n.age < 7) return;
  const wait = g.s.diff === 'easy' ? 0.02 : g.s.diff === 'medium' ? 0.12 : 0.5; if (g.rng.next() > wait) return;
  if (g.bldCount(id, 'stock') === 0 && tryBuild(g, n, 'stock', null)) return;
  if ((ai.plan === 'dipl' || ai.loyal > 0.6) && g.uniq.un === undefined && tryBuild(g, n, 'un', null)) return;
  if (n.age >= 7 && n.proj.spaceflight) { if (!g.bldCount(id, 'space')) { if (ai.plan === 'science' || ai.sci > 0.45) tryBuild(g, n, 'space', null); } else { g.spaceStart(id); if (n.space >= 4) g.launch(id); } }
  if (g.un && g.un.b && ai.plan === 'dipl') { const b = ballot(g); if (b.cand.includes(id)) { const o = b.by.findIndex((v, i) => i < g.count && g.nations[i].alive && i !== id && v !== id && g.pair(i, id).met && !g.pair(i, id).war); if (o >= 0) { const r = n.res.indexOf(Math.max(...n.res)); propose(g, id, o, 'gift', r, n.res[r] * 0.15); } } }
}
export type { Building };
