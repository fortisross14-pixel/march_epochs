// Turning Points at work: when they come, what each answer does, and the league that forms against a runaway leader.
import { ADMIN, FOOD, IRON, KNOW, WOOD, type Bag } from '../data/base';
import { LEAGUE_REST, LEAGUE_TIME, NEWS, TURNING, TURNINGS, WALKERS, WARNING, type AnswerId, type TurningDef } from '../data/turning';
import { FOOT, LINES, RIDERS, type Line } from '../data/units';
import { declareWar, makePeace, setTreaty } from './diplomacy';
import { disc, dist } from './geo';
import type { Game } from './game';
import type { Nation, Turn, Unit } from './types';

export const turnOf = (n: Nation): Turn | null => { const t = n.turns[n.turns.length - 1]; return t && !t.over ? t : null; };
/** The event that is biting right now, if any. */
export const biting = (g: Game, n: Nation, id: string): Turn | null => { const t = turnOf(n); return t && t.id === id && g.t >= t.at && t.hit ? t : null; };
export function answerCost(g: Game, n: number, id: string, a: AnswerId): Bag { const d = TURNING[id].answers.find((x) => x.id === a)!; return d.cost.map((v) => (v < 20 ? Math.round(v * g.costK(n)) : Math.round((v * g.costK(n)) / 5) * 5)); }
const soldiers = (g: Game, n: number) => g.byNation[n].filter((u) => (FOOT.includes(u.line) || RIDERS.includes(u.line) || u.line === 'beast') && !u.in);
/** The neighbour whose river could be taken. */
export function prey(g: Game, n: number): number { let b = -1, bv = 1e9; const c = g.capital(n); if (!c) return -1; for (let o = 0; o < g.count; o++) { const p = o === n ? null : g.pair(n, o); if (!p || !g.nations[o].alive || !p.met || p.ally || p.war || g.t < p.truce) continue; const x = g.nearestCity(o, c.c); if (!x || g.w.land[x.c] !== g.w.land[c.c]) continue; const v = dist(g.w.geo, x.c, c.c) + g.nations[o].power / Math.max(1, g.nations[n].power) * 12; if (v < bv) { bv = v; b = o; } } return b; }
export function helper(g: Game, n: number): number { let b = -1, bv = -25; for (let o = 0; o < g.count; o++) if (o !== n && g.nations[o].alive && g.pair(n, o).met && !g.pair(n, o).war && g.op[o][n] > bv) { bv = g.op[o][n]; b = o; } return b; }
const home = (g: Game, n: number) => { const c = g.capital(n); if (!c) return -1; return disc(g.w.geo, c.c, 17).filter((x) => g.w.land[x] === g.w.land[c.c] && dist(g.w.geo, x, c.c) > 8 && !g.whyNotCity(n, x, null, true)).sort((a, b) => dist(g.w.geo, a, c.c) - dist(g.w.geo, b, c.c))[0] ?? -1; };
export function whyNotAnswer(g: Game, n: number, a: AnswerId): string {
  const N = g.nations[n], t = turnOf(N); if (!t || t.hit) return 'Too late'; if (t.ans) return t.ans === a ? 'Your answer' : 'You have decided';
  if (a === 'fight') { if (t.id === 'winter' && !soldiers(g, n).length) return 'Needs a squad'; if (t.id === 'drought') { if (prey(g, n) < 0) return 'No neighbour to take it from'; if (soldiers(g, n).length < 3) return 'Needs three squads'; } if (WALKERS.includes(t.id) && soldiers(g, n).length < 2) return 'Needs two squads'; }
  if (a === 'share') { if (t.id === 'winter' && N.pop + N.army + 3 > N.cap) return 'No room. Build Homes'; if ((t.id === 'drought' || t.id === 'crash') && helper(g, n) < 0) return 'Nobody would help you'; if (WALKERS.includes(t.id) && home(g, n) < 0) return 'No free land near you'; }
  return g.can(n, answerCost(g, n, t.id, a)) ? '' : 'Not enough resources';
}
export function answerTurn(g: Game, n: number, a: AnswerId): string {
  const why = whyNotAnswer(g, n, a); if (why) return why; const N = g.nations[n], t = turnOf(N)!; g.pay(n, answerCost(g, n, t.id, a)); t.ans = a; g.ev.push({ k: 'turning', n, id: t.id, what: 'answer', ans: a });
  if (a === 'share' && t.id === 'winter') { const c = g.capital(n)!; c.pop += 4; g.assign(N); } // the clan does not wait
  if (a === 'share' && t.id === 'drought') { const o = helper(g, n); t.who = o; setTreaty(g, n, o, 'open', true); setTreaty(g, n, o, 'trade', true); g.grudge[o][n] = Math.min(45, g.grudge[o][n] + 12); g.grudge[n][o] = Math.min(45, g.grudge[n][o] + 12); g.tributes.push({ from: n, to: o, until: t.at + TURNING.drought.dur + 60, cut: 0.1 }); }
  if (a === 'share' && t.id === 'crash') { const o = helper(g, n); t.who = o; setTreaty(g, n, o, 'open', true); setTreaty(g, n, o, 'trade', true); g.grudge[o][n] = Math.min(45, Math.max(0, g.grudge[o][n]) + 28); g.nations[o].res[FOOD] += answerCost(g, n, t.id, a)[FOOD]; }
  if (a === 'fight' && t.id === 'drought') { const o = prey(g, n); t.who = o; const bad = N.bad; declareWar(g, n, o); N.bad = bad; if (N.ai) { N.ai.target = o; N.ai.mode = 'gather'; } }
  return '';
}
const LOOT = (g: Game, n: number) => 1 + (g.nations[n].age - 1) * 0.6;
/** Strangers on foot and horse, walking toward a town. */
function host(g: Game, at: number, k: number, tier: number): number[] { const ids: number[] = [], C = disc(g.w.geo, at, 3).filter((c) => g.canStand(c)), L: Line[] = ['sword', 'inf', 'ranged', 'cav']; for (let i = 0; i < k && C.length; i++) { const u = g.spawn(g.wild, L[i % L.length], g.rng.pick(C)); u.tier = Math.max(2, tier); u.uq = -1; g.stats(u); u.hp = u.mhp; ids.push(u.id); } return ids; }
function edge(g: Game, n: number, r0: number, r1: number): number { const c = g.capital(n); if (!c) return -1; const D = disc(g.w.geo, c.c, r1).filter((x) => g.w.land[x] === g.w.land[c.c] && g.canStand(x) && dist(g.w.geo, x, c.c) >= r0); const out = D.filter((x) => g.owner[x] !== n); return (out.length ? g.rng.pick(out) : D.length ? g.rng.pick(D) : -1); }
function strike(g: Game, N: Nation, t: Turn) {
  const n = N.id, c = g.capital(n); t.hit = true; if (!c) return; g.ev.push({ k: 'turning', n, id: t.id, what: 'hit', ans: t.ans });
  if (t.id === 'winter' && t.ans === 'fight') { t.foes = []; for (let i = 0; i < 2; i++) { const at = edge(g, n, 5, 9); if (at < 0) continue; const u = g.spawn(g.wild, 'beast', at); u.mhp *= 1.9; u.hp = u.mhp; u.guard = at + 1; t.foes.push(u.id); } }
  if (t.id === 'faith' && t.ans === 'share') for (let o = 0; o < g.count; o++) if (o !== n && g.pair(n, o).met) g.grudge[o][n] -= 9;
  if (t.id === 'strike' && t.ans === 'fight') { for (const x of g.citiesOf(n)) if (x.pop > 3) x.pop--; g.assign(N); }
  if (t.id === 'crash' && !t.ans) for (let r = 0; r < N.res.length; r++) if (r !== ADMIN && r !== KNOW) N.res[r] *= 0.8;
  if (WALKERS.includes(t.id)) {
    if (t.ans === 'pay') { const foe = Array.from({ length: g.count }, (_, o) => o).filter((o) => o !== n && g.nations[o].alive && !g.pair(n, o).ally && g.capital(o)).sort((a, b) => g.op[n][a] - g.op[n][b])[0]; if (foe !== undefined) { t.who = foe; const at = edge(g, foe, 9, 14); if (at >= 0) { t.foes = host(g, at, 4, N.age); t.to = foe; g.ev.push({ k: 'turning', n: foe, id: t.id, what: 'sent', ans: undefined }); } } }
    else if (t.ans === 'share') { const at = home(g, n); if (at >= 0) { const x = g.foundCity(n, at, false); x.free = 'colony'; x.pop = 5; const b = g.blds.get(x.b)!; b.prog = 1; b.hp = b.mhp; g.refresh(N); g.assign(N); } }
    else { const at = edge(g, n, 9, 13); if (at >= 0) { t.foes = host(g, at, t.ans === 'fight' ? 4 : 5, N.age); t.to = n; } }
  }
}
function end(g: Game, N: Nation, t: Turn) { t.over = true; if (t.id === 'strike' && t.hit) { const c = g.capital(N.id); if (c && t.ans === 'fight') c.unrest = Math.max(c.unrest, 35); if (c && t.ans === 'share') { c.pop += Math.max(0, Math.min(6, N.cap - N.pop - N.army)); g.assign(N); } } if (t.foes) for (const i of t.foes) { const u = g.units.get(i); if (u) g.kill(u); } g.ev.push({ k: 'turning', n: N.id, id: t.id, what: 'end', ans: t.ans }); }
export function turnTick(g: Game) {
  if (g.mission || g.s.field) return; g.cold = g.nations.some((x) => x.id < g.count && !!biting(g, x, 'winter'));
  for (const N of g.nations) {
    if (N.id >= g.count || !N.alive) continue; const n = N.id; let t = turnOf(N);
    if (!t) { const d = TURNINGS.find((x) => x.age === N.age && !N.turns.some((q) => q.id === x.id)); if (d && g.t >= N.ageAt + NEWS) { N.turns.push({ id: d.id, at: g.t + WARNING }); g.ev.push({ k: 'turning', n, id: d.id, what: 'news' }); } continue; }
    if (!t.hit) { if (g.t >= t.at) strike(g, N, t); continue; }
    const d = TURNING[t.id], gone = g.t - t.at;
    if (t.foes?.length) {
      const live = t.foes.filter((i) => g.units.has(i));
      for (let k = t.foes.length - live.length; k > 0; k--) if (t.ans === 'fight') { const v = Math.round((t.id === 'winter' ? 130 : 75) * LOOT(g, n) * g.costK(n) / 5) * 5; N.res[FOOD] += v; if (WALKERS.includes(t.id)) { N.res[IRON] += v * 0.5; N.res[WOOD] += v * 0.5; for (let o = 0; o < g.count; o++) if (o !== n && g.pair(n, o).met) g.grudge[o][n] = Math.min(45, g.grudge[o][n] + 3); } g.ev.push({ k: 'turning', n, id: t.id, what: 'kill', ans: 'fight', amt: v }); }
      t.foes = live; if (WALKERS.includes(t.id)) { const x = t.to !== undefined ? g.capital(t.to) : null; if (x) for (const i of live) { const u = g.units.get(i)!; if (u.o.k === 'idle' && !u.tgt) { const at = disc(g.w.geo, x.c, 5).filter((q) => g.canStand(q)); if (at.length) { const q = g.rng.pick(at); g.go(u, { k: 'amove', c: q, t: 0 }, q); } } } }
      if (!live.length && WALKERS.includes(t.id)) { end(g, N, t); continue; }
    }
    if (t.id === 'faith' && !t.ans) { const s = Math.floor(gone); if (s % 38 === 0 && t.last !== s) { t.last = s; const L = g.citiesOf(n).filter((c) => !c.free && c.unrest <= 0), x = L.length ? g.rng.pick(L) : null; if (x) { x.unrest = x.cap ? 26 : 44; g.ev.push({ k: 'turning', n, id: t.id, what: 'revolt', amt: x.id }); } } }
    if (t.id === 'plague' && t.ans !== 'fight') { const every = t.ans === 'pay' ? 50 : t.ans === 'share' ? 24 : 11, s = Math.floor(gone); if (s > 0 && s % every === 0 && t.last !== s) { t.last = s; const x = g.citiesOf(n).filter((c) => c.pop > 3).sort((a, b) => b.pop - a.pop)[0]; if (x) { x.pop--; g.assign(N); g.ev.push({ k: 'turning', n, id: 'plague', what: 'loss', ans: t.ans, amt: x.c }); } } if (t.ans === 'share' && !t.to) { t.to = 1; for (let o = 0; o < g.count; o++) if (o !== n && g.pair(n, o).met) g.grudge[o][n] = Math.min(45, g.grudge[o][n] + 13); } }
    if (gone >= d.dur + (t.id === 'plague' && t.ans === 'fight' ? 70 : 0)) end(g, N, t);
  }
}
/** What is left of a farm's or hunter's yield. -1: nothing special, the season decides. */
export function hunger(g: Game, n: Nation): number { const w = biting(g, n, 'winter'); if (w) return w.ans === 'pay' ? 1 : w.ans === 'fight' ? 0.5 : w.ans === 'share' ? 0.62 : 0.33; const d = biting(g, n, 'drought'); return d ? (d.ans === 'pay' ? 1 : d.ans === 'fight' ? 0.7 : d.ans === 'share' ? 0.72 : 0.38) : -1; }
/** How well people work, trade and think while a later Turning Point lasts. */
export const workK = (g: Game, n: Nation) => { const t = turnOf(n); if (!t?.hit) return 1; return t.id === 'strike' ? (t.ans === 'pay' || t.ans === 'fight' ? 1 : t.ans === 'share' ? 0.82 : 0.5) : t.id === 'crash' && t.ans === 'fight' ? 1.3 : 1; };
export const tradeK = (g: Game, n: Nation) => { const t = biting(g, n, 'crash'); return !t || t.ans === 'pay' ? 1 : t.ans === 'share' ? 0.5 : 0; };
export const learnK = (g: Game, n: Nation) => (biting(g, n, 'faith')?.ans === 'fight' ? 0.5 : 1);
export const openMind = (g: Game, n: Nation) => (biting(g, n, 'faith')?.ans === 'share' ? 1.25 : 1);
export const deepWinter = (g: Game, c: number) => { const o = g.owner[c]; return o >= 0 && o < g.count && !!biting(g, g.nations[o], 'winter'); };
export const shut = (g: Game, n: Nation) => biting(g, n, 'plague')?.ans === 'fight';
/** Nobody new comes while this lasts. */
export const barrenTime = (g: Game, n: Nation) => { const w = biting(g, n, 'winter'), p = biting(g, n, 'plague'); return (!!w && !w.ans) || (!!p && p.ans !== 'pay'); };
export const raidK = (g: Game, n: Nation) => { const t = turnOf(n); return t && t.id === 'drought' && t.ans === 'fight' ? 2 : 1; };

// ───────────── a league against the leader
const strong = (g: Game, n: number) => { const N = g.nations[n]; return N.gdp + N.power * 0.6 + g.capitalsHeld(n) * 40 + N.space * 60 + (N.ecoT > 0 ? 80 : 0); };
export function leader(g: Game): number {
  const L = g.nations.slice(0, g.count).filter((x) => x.alive); if (L.length < 3) return -1; const s = L.map((x) => ({ n: x.id, v: strong(g, x.id) })).sort((a, b) => b.v - a.v), D = g.s.diff, need = g.nations[s[0].n].human ? (D === 'easy' ? 2 : D === 'medium' ? 1.6 : 1.4) : 1.5; return s[0].v > s[1].v * need && g.nations[s[0].n].age >= 3 ? s[0].n : -1;
}
export const inLeague = (g: Game, n: number) => !!g.league && g.league.members.includes(n);
const joins = (g: Game, o: number, L: number) => { const p = g.pair(o, L); return g.nations[o].alive && o !== L && p.met && !p.ally && g.op[o][L] < 22; };
export function whyNotLeague(g: Game, n: number): string { const L = g.league; if (!L) return 'No league'; if (L.against === n) return 'It is against you'; if (L.members.includes(n)) return 'You are in it'; const p = g.pair(n, L.against); return !p.met ? 'You have not met them' : p.ally ? 'They are your ally' : ''; }
export function joinLeague(g: Game, n: number): boolean { if (whyNotLeague(g, n)) return false; const L = g.league!; L.members.push(n); bond(g, n); g.ev.push({ k: 'league', what: 'join', n, against: L.against }); return true; }
function bond(g: Game, n: number) { const L = g.league!; for (const t of ['trade', 'pact', 'open'] as const) if (g.pair(n, L.against)[t]) setTreaty(g, n, L.against, t, false); for (const o of L.members) if (o !== n && g.pair(o, n).met) { makePeace(g, o, n); setTreaty(g, o, n, 'open', true); g.grudge[o][n] = Math.min(45, g.grudge[o][n] + 8); g.grudge[n][o] = Math.min(45, g.grudge[n][o] + 8); } }
export function leagueTick(g: Game) {
  if (g.mission || g.s.field || g.count < 3) return; const L = g.league;
  if (!L) { if (g.t < 700 || g.t < g.leagueT) return; const a = leader(g); if (a < 0) return; const M = g.nations.filter((x) => x.id < g.count && !x.human && joins(g, x.id, a)).map((x) => x.id); if (M.length < 2) { g.leagueT = g.t + 60; return; } g.league = { against: a, members: M, until: g.t + LEAGUE_TIME }; for (const m of M) bond(g, m); g.ev.push({ k: 'league', what: 'form', n: M[0], against: a }); return; }
  const out = (m: number) => { const p = g.pair(m, L.against); return !g.nations[m].alive || p.ally || p.trade || p.pact || (!g.nations[m].human && g.op[m][L.against] > 26); };
  for (const m of [...L.members]) if (out(m)) { L.members.splice(L.members.indexOf(m), 1); if (g.nations[m].alive) g.ev.push({ k: 'league', what: 'leave', n: m, against: L.against }); }
  if (g.t >= L.until || L.members.length < 2 || !g.nations[L.against].alive) { g.league = null; g.leagueT = g.t + LEAGUE_REST; g.ev.push({ k: 'league', what: 'end', n: L.members[0] ?? -1, against: L.against }); }
}

// ───────────── how rivals answer
export function aiTurn(g: Game, N: Nation) {
  const t = turnOf(N), n = N.id; if (!t || t.hit || t.ans || g.t < t.at - 95 + (n % 5) * 9) return; const a = N.ai!, d: TurningDef = TURNING[t.id], late = g.t > t.at - 20; if (!late && g.rng.next() > 0.12) return;
  const rich = (k: AnswerId) => { const c = answerCost(g, n, t.id, k); return c.every((v, i) => v === 0 || N.res[i] > v * (i === ADMIN ? 1 : 1.25)) ? 0.35 : late ? 0 : -0.5; }, army = soldiers(g, n).length;
  const like: Record<AnswerId, number> = { pay: 0.55 + rich('pay') + (1 - a.aggr) * 0.2, fight: 0.4 + a.aggr * 0.7 + Math.min(0.35, army * 0.04) + (t.id === 'plague' ? 0.25 - N.routes.length * 0.12 : 0), share: 0.5 + a.loyal * 0.35 + rich('share') + (t.id === 'winter' || t.id === 'strike' ? 0.15 : 0) };
  const P = d.answers.filter((x) => !whyNotAnswer(g, n, x.id)).map((x) => ({ id: x.id, v: like[x.id] + g.rng.next() * 0.6 })).sort((x, y) => y.v - x.v)[0]; if (P) answerTurn(g, n, P.id);
  if (t.id === 'plague') void KNOW;
}
/** Beasts and strangers that a Turning Point brought: they follow their own orders. */
export const fromTurn = (u: Unit) => u.line !== 'beast' && !LINES[u.line].civilian;
