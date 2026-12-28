// Plays a campaign chapter without a screen: a rival brain runs the economy, and a coach works on the goals.
import { Game } from '../src/sim/game';
import { missionSettings, type Goal } from '../src/sim/mission';
import { autopilot } from '../src/sim/autoplay';
import { findSpot, nearLand } from '../src/sim/ai';
import { propose, declareWar, weigh } from '../src/sim/diplomacy';
import { BLD } from '../src/data/buildings';
import { PROJ } from '../src/data/policy';
import { RES } from '../src/data/base';
import { AIR_REACH, LINES, NAVY, type Line } from '../src/data/units';
import { hire, whyNotHire, bestSpec } from '../src/sim/heroes';
import { startRoad, startWall } from '../src/sim/works';
import { startDig } from '../src/sim/field';
import { disc, dist } from '../src/sim/geo';
import { TECH_IX } from '../src/data/techs';
import { fromSave, toSave } from '../src/sim/save';
void [startDig, bestSpec];
export function coach(g: Game, G: Goal) {
  const m = g.mission!, me = g.me, n = g.nations[me], mine = g.byNation[me], cities = g.citiesOf(me), foot = mine.filter((u) => !LINES[u.line].civilian && u.line !== 'scout' && LINES[u.line].domain === 'land' && u.rout <= 0);
  const put = (type: string, near = -1) => { if (!g.unlocked(me, BLD[type]) || !g.can(me, g.buildCost(me, type)) || g.bldsOf[me].some((b) => b.type === type && b.prog < 1)) return; let c = -1; if (near >= 0) { for (const x of disc(g.w.geo, near, 8)) if (!g.whyNotBuild(me, type, x)) { c = x; break; } } else for (const t of cities) if ((c = findSpot(g, me, type, t)) >= 0) break; if (c >= 0) g.build(me, type, c); };
  const train = (L: Line) => { for (const b of g.bldsOf[me]) if (BLD[b.type].trains?.includes(L) && b.prog >= 1 && b.q.length < 2) { if (!g.train(b, L)) return true; } return false; };
  const sail = (c: number, us = foot) => { const go = us.filter((u) => dist(g.w.geo, u.c, c) > 3 && !(u.o.k !== 'idle' && dist(g.w.geo, u.dest, c) < 5)); if (go.length) g.order(go.map((u) => u.id), 'amove', c); };
  const muster = () => { for (const b of g.bldsOf[me]) if (b.prog >= 1 && !b.q.length && BLD[b.type].trains) for (const L of ['siege', 'inf', 'ranged', 'sword', 'cav', 'light'] as Line[]) if (BLD[b.type].trains!.includes(L) && g.rng.next() < 0.5 && !g.train(b, L)) break; if (n.res[0] > 700 * n.age && g.bldCount(me, 'barracks') < 4) put('barracks'); if (n.pop + n.army > n.cap - 6) put('house'); };
  if (G.k === 'take' || G.k === 'beat' || G.k === 'slay' || G.k === 'survive' || G.k === 'hold' || G.k === 'wreck') muster();
  const M = (Array.isArray(G.mark) ? G.mark : G.mark ? [G.mark] : []).map((x) => m.at(x));
  switch (G.k) {
    case 'build': if (G.type !== 'post' || g.bldCount(me, 'post') < (G.n ?? 1)) put(G.type, G.at ? m.at(G.at) : M[0] ?? -1); if (!g.unlocked(me, BLD[G.type]) && BLD[G.type].tech) g.research(me, TECH_IX[BLD[G.type].tech!]); if ((BLD[G.type].lvl ?? 1) > g.topLevel(me)) for (const c of cities) if (!g.whyNotLevel(c)) g.levelUp(c); break;
    case 'have': for (const L of Array.isArray(G.line) ? G.line : [G.line]) { if (!g.bldsOf[me].some((b) => BLD[b.type].trains?.includes(L))) { const d = Object.values(BLD).find((x) => x.trains?.includes(L)); if (d) { put(d.id); if (d.tech) g.research(me, TECH_IX[d.tech]); } } train(L); } break;
    case 'people': for (const c of cities) if (!g.whyNotCall(c) && n.res[0] > g.callCost(c)[0] * 1.5) g.callCitizen(c); if (n.pop + n.army >= n.cap - 2) put('house'); break;
    case 'tech': for (const x of G.know) g.research(me, TECH_IX[x], true); break;
    case 'age': case 'techs': if (!g.whyNotAge(me)) g.advance(me); break;
    case 'towns': for (const c of cities) if (!g.whyNotLevel(c)) g.levelUp(c); break;
    case 'found': { const s = mine.find((u) => u.line === 'settler' && u.o.k === 'idle'), at = m.at(G.at); if (s) { const c = disc(g.w.geo, at, G.r ?? 6).find((x) => !g.whyNotCity(me, x)); if (c !== undefined) g.order([s.id], 'found', c); } else if (!mine.some((u) => u.line === 'settler')) train('settler'); break; }
    case 'see': { const s = mine.find((u) => u.line === 'scout') ?? mine.find((u) => u.line === 'ship') ?? foot[0], c = G.at.map((x) => m.at(x)).find((x) => !g.explored[me][x]); if (s && c !== undefined && (s.o.k === 'explore' || s.o.k === 'idle')) g.order([s.id], 'move', LINES[s.line].domain === 'sea' ? disc(g.w.geo, c, 6).find((x) => g.w.land[x] < 0) ?? c : c); else if (!s) train('scout'); break; }
    case 'explore': for (const s of mine) if (s.line === 'scout' && s.o.k === 'idle') g.order([s.id], 'explore', s.c); if (!mine.some((u) => u.line === 'scout')) train('scout'); break;
    case 'reach': { const c = m.at(G.at), sea = G.line?.some((l) => NAVY.includes(l)), T = G.tag ? m.s.tags[G.tag] ?? [] : null, us = mine.filter((u) => (G.line ? G.line.includes(u.line) : foot.includes(u)) && (!T || T.includes(u.id)));
      if (us.length < G.n && G.line && !T) for (const L of G.line) train(L); if (us.length >= G.n) { const to = sea ? disc(g.w.geo, c, G.r ?? 4).find((x) => g.w.land[x] < 0) ?? c : nearLand(g, c); const go = us.filter((u) => u.o.k === 'idle' && dist(g.w.geo, u.c, c) > (G.r ?? 4) * 0.7); if (go.length) g.order(go.map((u) => u.id), 'move', to); if (!sea && T) { const esc = foot.filter((u) => u.o.k === 'idle'); if (esc.length) g.order(esc.map((u) => u.id), 'amove', to); } } break; }
    case 'take': { const c = G.at.map((x) => m.city(x)).find((x) => x && x.n !== me && !(G.ally && g.pair(x.n, me).ally)); if (!c) break; if (!g.pair(me, c.n).war && g.nations[c.n].role !== undefined) declareWar(g, me, c.n, true); if (n.ai) { n.ai.target = c.n; } assault(g, foot, c.c, c.b); break; }
    case 'beat': case 'wreck': { for (const o of G.k === 'beat' ? G.side : [G.side]) { if (!g.nations[o].alive) continue; if (!g.pair(me, o).war) declareWar(g, me, o, true); const t = G.k === 'wreck' ? g.bldsOf[o].find((b) => b.type === G.type) : null, c = g.citiesOf(o)[0]; if (t) assault(g, foot, t.c, t.id); else if (c) assault(g, foot, c.c, c.b); else { const u = g.byNation[o][0]; if (u) assault(g, foot, u.c, 0); } break; } break; }
    case 'slay': { const u = m.tagged(G.tag)[0]; if (u) { if (LINES[u.line].domain === 'sea') { const f = mine.filter((x) => NAVY.includes(x.line)); if (f.length > 3) sail(u.c, f); else train('ship'); } else if (!m.city(M.length ? (Array.isArray(G.mark) ? G.mark[0] : G.mark!) : '') || true) assault(g, foot, u.c, 0); } break; }
    case 'like': case 'treaty': for (const o of G.k === 'like' ? [G.side] : G.with) { if (!g.pair(me, o).met || !g.nations[o].alive) continue; const want = G.k === 'like' ? G.v : 60; if (g.op[o][me] < want && g.rng.next() < 0.25) { const r = [0, 1, 2, 4].sort((a, b) => n.res[b] - n.res[a])[0]; if (n.res[r] > 120 + n.age * 80) propose(g, me, o, 'gift', r, n.res[r] * 0.3); } if (G.k === 'treaty' && !g.pair(me, o)[G.pact] && weigh(g, me, o, G.pact).v > 0) propose(g, me, o, G.pact); } break;
    case 'wall': for (const c of cities) if (c.wl < G.lvl && (!G.at || m.city(G.at) === c)) startWall(g, c); break;
    case 'road': for (const c of cities) startRoad(g, c); break;
    case 'routes': put('market'); for (const o of g.nations) if (o.id < g.count && o.id !== me && o.alive && g.pair(me, o.id).met && !g.pair(me, o.id).war && !g.pair(me, o.id).trade) propose(g, me, o.id, 'trade'); break;
    case 'study': { const P = PROJ[G.what], b = g.bldsOf[me].find((x) => x.type === P.at && x.prog >= 1); if (!b) put(P.at); else if (!g.whyNotProject(me, P)) g.study(b, G.what); break; }
    case 'hero': if (!whyNotHire(g, me)) hire(g, me, bestSpec(g, n)); break;
    case 'stock': case 'income': for (const [r, t] of [['food', 'farm'], ['wood', 'lumber'], ['stone', 'quarry'], ['know', 'library'], ['iron', 'mine'], ['oil', 'oilwell'], ['admin', 'office']] as const) if (G.k === 'income' ? G.res === r : G.res[r]) { const i = RES.indexOf(r); n.weight = n.weight.map((v, k) => (k === i ? 4 : v)); if (n.jobs[i] >= n.slots[i]) put(t); } break;
    case 'parts': g.spaceStart(me); if (!g.bldCount(me, 'space')) put('space'); break; case 'won': if (n.space >= 4) g.launch(me); else g.spaceStart(me); if (G.how === 'diplomacy' && !g.un) { put('un'); if (!g.whyNotCouncil(me)) g.council(me); } break;
    case 'dig': { const c = M[0] ?? cities[0]?.c; if (c !== undefined) { const at = disc(g.w.geo, c, 5).filter((x) => g.canStand(x)).slice(20, 28); startDig(g, me, G.f as 'trench', at); } break; }
  }
}
const push = new WeakMap<Game, { on: boolean; k: number }>();
/** Gather at home, go together, pull back when beaten. */
function assault(g: Game, foot: ReturnType<Game['byNation']['slice']>[number], c: number, id: number) {
  const P = push.get(g) ?? { on: false, k: 0 }; push.set(g, P); const n = g.nations[g.me], near0 = g.units, foes = [...near0.values()].filter((u) => g.hostile(g.me, u.n) && dist(g.w.geo, u.c, c) < 9 && !LINES[u.line].civilian).length, need = Math.max(8, Math.min(26, foes + 5 + P.k * 3)), home = g.nearestCity(g.me, c)?.c ?? c;
  if (!P.on && (foot.length >= need || (n.army > n.cap * 0.38 && foot.length > 6))) P.on = true; else if (P.on && foot.length < Math.min(need, 12) * 0.4) { P.on = false; P.k++; g.order(foot.map((u) => u.id), 'move', nearLand(g, home)); }
  if (!P.on) { const lag = foot.filter((u) => u.o.k === 'idle' && !u.tgt && dist(g.w.geo, u.c, home) > 7); if (lag.length) g.order(lag.map((u) => u.id), 'move', nearLand(g, home)); return; }
  const near = foot.filter((u) => dist(g.w.geo, u.c, c) < 10), idle = foot.filter((u) => u.o.k === 'idle' && !u.tgt); if (id && near.length > foot.length * 0.5) { const b = near.filter((u) => u.o.k !== 'attack' && (foes < 3 || !u.tgt)); if (b.length) g.order(b.map((u) => u.id), 'attack', c, id); } const far = idle.filter((u) => !near.includes(u)); if (far.length) g.order(far.map((u) => u.id), 'amove', nearLand(g, c));
}
void AIR_REACH;
export function play(id: string, diff: 'easy' | 'medium' | 'hard', mins: number, log = false, seed = 0) {
  const s = missionSettings(id, diff); if (seed) s.seed += seed; let g = new Game(s).begin(); if (seed) g.rng.s = seed * 7919 + 13; autopilot(g, 0.4); g.nations[0].role = 'calm'; g.nations[0].hold = 1e9; const m0: [string, number][] = []; let saved = false;
  for (let i = 0; i < mins * 600 && !g.win; i++) {
    g.step(); const ev = g.drain(); for (const e of ev) { if (e.k === 'goal' && e.what !== 'new') m0.push([`${e.id}${e.what === 'missed' ? '(missed)' : ''}`, g.t]); if (log && e.k === 'say') console.log(`   ${(g.t / 60).toFixed(1)} ${e.who}: ${e.text}`); if (log && e.k === 'capture') console.log(`   ${(g.t / 60).toFixed(1)} side ${e.n} took ${g.cities.get(e.city)?.name}`); }
    if (i % 15 === 7) { const M = g.mission!; if (g.t > 20) M.s.v.cam = 1; for (const G of M.goals) if (!M.is(G.id) && !M.s.missed.includes(G.id)) coach(g, G); for (const c of [...g.choices]) void c; for (const o of [...g.offers]) if (o.to === g.me && o.kind !== 'demand') { g.offers = g.offers.filter((x) => x !== o); propose(g, g.me, o.from, o.kind); } }
    if (!saved && g.t > 600) { saved = true; const t = toSave(g), r = fromSave(t); r.nations[0].role = 'calm'; r.nations[0].hold = 1e9; if (r.mission!.s.id !== id || Object.keys(r.mission!.s.done).length !== Object.keys(g.mission!.s.done).length) throw new Error('save lost the chapter'); g = r; }
    if (log && i % 3000 === 0) { const n = g.nations[0]; console.log(`${(g.t / 60).toFixed(0)}m age ${n.age} pop ${n.pop}+${n.army}/${n.cap} cities ${n.cities} res ${n.res.map((v) => Math.round(v)).join(' ')} | ${g.nations.slice(1, g.count).map((x) => `${g.civ(x.id).name.slice(0, 9)} a${x.age} c${x.cities} p${x.pop}+${x.army}`).join(' | ')} | open: ${g.mission!.goals.filter((G) => !g.mission!.is(G.id)).map((G) => `${G.id} ${g.mission!.progress(G).join('/')}`).join(', ')}`); }
  }
  const M = g.mission!; return { id, diff, won: g.win?.kind === 'mission', t: g.t / 60, why: g.win ? M.s.why : 'time', goals: m0.map(([a, t]) => `${a}@${(t / 60).toFixed(0)}`).join(' '), open: M.goals.filter((G) => !M.is(G.id) && !G.bonus).map((G) => `${G.id} ${M.progress(G).join('/')}`).join(', ') };
}
const [ids, diffs = 'medium', mins = '60', flag = '', seeds = '1'] = process.argv.slice(2);
if (ids) for (const id of ids.split(',')) for (const d of diffs.split(',')) for (let k = 0; k < +seeds; k++) { const t0 = Date.now(); try { const r = play(id, d as 'easy', +mins, flag === 'log', k); console.log(`${r.won ? 'WON ' : 'LOST'} ${id} ${d} ${r.t.toFixed(0)}m ${r.won ? '' : `[${r.why}] open: ${r.open}`} | ${r.goals} (${((Date.now() - t0) / 1000).toFixed(0)}s)`); } catch (e) { console.log('FAIL', id, d, (e as Error).stack?.split('\n').slice(0, 5).join('\n')); } }
