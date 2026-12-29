// What nations think of each other, and what they will sign.
import { RES_DEFS } from '../data/base';
import { BLD } from '../data/buildings';
import { CIVS } from '../data/civs';
import type { Game } from './game';
import { teach } from './mastery';
import { hash } from './rng';
import type { Offer, OfferKind, Treaty } from './types';

export const TREATY_NAME: Record<Treaty, string> = { open: 'Open Borders', trade: 'Trade Agreement', pact: 'Research Pact', ally: 'Alliance' };
export function meet(g: Game, a: number, b: number) { const p = g.pair(a, b); if (p.met || a === b) return; p.met = true; p.since = g.t; g.ev.push({ k: 'met', a, b }); }
export const canAttack = (g: Game, a: number, b: number) => g.hostile(a, b);

export interface Reason { text: string; v: number; }
/** What `a` thinks of `b`, itemized. The opinion drifts toward the sum. */
export function reasons(g: Game, a: number, b: number): Reason[] {
  const A = g.nations[a], B = g.nations[b], p = g.pair(a, b), t = CIVS[A.civ].ai, out: Reason[] = [];
  const add = (text: string, v: number) => { if (Math.abs(v) >= 0.5) out.push({ text, v: Math.round(v) }); };
  add('First impressions', (t.loyal - 0.5) * 12 - (t.aggr - 0.5) * 14);
  add('Temperament', (hash(g.s.seed * 131 + a * 17 + b * 5) - 0.6) * 34);
  if (B.human) add('Difficulty', g.diff().mercy);
  const top = Math.max(...g.nations.slice(0, g.count).map((x) => (x.alive ? x.gdp : 0))); if (B.gdp >= top && B.age >= 4 && !p.ally) add('Fears your lead', -10);
  if (g.league?.against === b && g.league.members.includes(a)) add('In a league against you', -8);
  add('Reputation and envoys', g.mod(b, 'relations'));
  if (p.trade) add('We trade', 6 + t.trade * 8);
  if (p.pact) add('Shared research', 5 + t.sci * 5);
  if (p.open) add('Open borders', 5);
  if (p.ally) add('Alliance', 20);
  if (p.war) add('At war', -60);
  const br = g.borders[a][b]; if (br > 0 && !p.ally) add('Crowded border', -Math.min(16, br * 0.35) * (0.5 + t.expand * 0.7));
  add('Warlike behaviour', -B.bad * (1.1 - t.aggr * 0.6));
  let foe = 0; for (let o = 0; o < g.count; o++) if (o !== a && o !== b && g.nations[o].alive && g.pair(a, o).war && g.pair(b, o).war) foe++;
  if (foe) add('Common enemy', 12 * foe);
  const like = CIVS[A.civ].likes, ex = A.age;
  if (like === 'fellow scholars' && B.age > ex) add('Admires your learning', 8);
  if (like === 'warriors' && B.power > A.power * 1.1) add('Respects strength', 9);
  if (like === 'strong armies' && B.power > A.power * 1.1) add('Respects strength', 9);
  if (like === 'the peaceful' && B.stats.wars === 0) add('Values your peace', 9);
  if (like === 'trade partners' && B.routes.length > 2) add('Likes your markets', 8);
  if (like === 'builders' && g.bldsOf[b].some((x) => BLD[x.type].cat === 'wonder')) add('Admires your wonders', 9);
  if (like === 'explorers' && B.cities > 2) add('Admires your reach', 7);
  const m = g.grudge[a][b]; add(m > 0 ? 'Remembers your kindness' : 'Remembers past wrongs', m);
  return out;
}
export function diploTick(g: Game) {
  const n = g.count, i = Math.floor(g.tick / 10) % n;
  if (g.nations[i].alive) for (let j = 0; j < n; j++) if (j !== i && g.nations[j].alive && g.pair(i, j).met) {
    const want = Math.max(-100, Math.min(100, reasons(g, i, j).reduce((s, r) => s + r.v, 0)));
    g.op[i][j] += (want - g.op[i][j]) * Math.min(1, 0.035 * n * 0.5 + 0.02); g.grudge[i][j] *= 0.9985 ** (n * 0.6);
  }
  g.offers = g.offers.filter((o) => g.t - o.t < 60);
  // United Nations
  const un = g.un; if (un && !g.s.span && g.t >= un.next) vote(g);
}
export function votesOf(g: Game, n: number): number { const N = g.nations[n]; return Math.round((N.pop * 0.6 + N.cities * 6 + 8) * (1 + g.mod(n, 'votes'))); }
/** Who would vote for whom right now. Candidates: the UN's host and the most liked other nation. */
export function ballot(g: Game, caller = -1, share = 0.6): { cand: number[]; votes: number[]; by: number[]; need: number } {
  const host = caller >= 0 ? caller : g.blds.get(g.un!.b)?.n ?? 0, alive = g.nations.slice(0, g.count).filter((x) => x.alive).map((x) => x.id);
  const sup = (c: number) => alive.reduce((s, o) => s + (o !== c && g.pair(o, c).met ? g.op[o][c] : 0), 0) + g.mod(c, 'votes') * 80;
  const rest = alive.filter((x) => x !== host).sort((a, b) => sup(b) - sup(a)), cand = [host, rest[0]].filter((x) => x !== undefined);
  const votes = cand.map(() => 0), by = g.nations.map(() => -1); let total = 0;
  for (const o of alive) {
    const v = votesOf(g, o); total += v;
    if (cand.includes(o)) { by[o] = o; votes[cand.indexOf(o)] += v; continue; }
    const s = cand.map((c) => (g.pair(o, c).met ? g.op[o][c] + (g.pair(o, c).ally ? 30 : 0) - (g.pair(o, c).war ? 100 : 0) : -20));
    const b = cand.length > 1 && s[1] > s[0] ? 1 : 0; if (s[b] >= 34) { by[o] = cand[b]; votes[b] += v; }
  }
  return { cand, votes, by, need: Math.ceil(total * share) };
}
function vote(g: Game) {
  const un = g.un!, r = ballot(g); un.round++; un.next = g.t + 240; un.last = { cand: r.cand, votes: r.votes, by: r.by };
  g.ev.push({ k: 'vote', un: { ...un } });
  const w = r.votes.findIndex((v) => v >= r.need); if (w >= 0 && un.round >= 2) g.finish(r.cand[w], 'diplomacy');
}
export function declareWar(g: Game, a: number, b: number, betray = false) {
  const p = g.pair(a, b); if (p.war || !g.nations[a].alive || !g.nations[b].alive || a === b) return;
  const broke = (p.ally ? 30 : 0) + (p.trade ? 6 : 0) + (p.open ? 6 : 0) + (p.pact ? 4 : 0) + (g.t < p.truce ? 15 : 0);
  p.met = true; p.war = true; p.open = p.trade = p.pact = p.ally = false; p.since = g.t;
  g.nations[a].stats.wars++; if (!betray) g.nations[a].bad = Math.min(60, g.nations[a].bad + 6 + broke * 0.6);
  g.grudge[b][a] -= 15 + broke;
  g.ev.push({ k: 'war', a, b });
  for (let o = 0; o < g.count; o++) if (o !== a && o !== b && g.nations[o].alive) { // allies answer the call
    if (g.pair(o, b).ally && !g.pair(o, a).ally && !g.pair(o, a).war) { g.nations[o].human ? 0 : declareWar(g, o, a, true); }
    else if (g.pair(o, b).ally && g.pair(o, a).ally) setTreaty(g, o, a, 'ally', false);
  }
}
export function makePeace(g: Game, a: number, b: number) { const p = g.pair(a, b); if (!p.war) return; p.war = false; p.truce = g.t + 240; p.since = g.t; g.grudge[a][b] = Math.max(g.grudge[a][b], -20); g.grudge[b][a] = Math.max(g.grudge[b][a], -20); for (const x of [a, b]) { const ai = g.nations[x].ai; if (ai && (ai.target === a || ai.target === b)) { ai.target = -1; ai.mode = 'peace'; ai.warT = g.t + 200; } } g.ev.push({ k: 'peace', a, b }); }
export function setTreaty(g: Game, a: number, b: number, t: Treaty, on: boolean) { const p = g.pair(a, b); if (p[t] === on) return; p[t] = on; if (on && t === 'ally') p.open = true; g.ev.push({ k: 'treaty', a, b, t, on }); if (!on) { g.grudge[b][a] -= t === 'ally' ? 12 : 4; } }

/** Would `to` accept this from `from`? Positive score means yes. */
export function weigh(g: Game, from: number, to: number, kind: OfferKind): { v: number; why: string } {
  const A = g.nations[to], p = g.pair(from, to), o = g.op[to][from], t = CIVS[A.civ].ai, str = g.nations[from].power / Math.max(1, A.power);
  const no = (v: number, why: string) => ({ v, why });
  switch (kind) {
    case 'peace': {
      if (g.mission?.locked(from, to)) return no(-99, 'Words will not end this war.');
      if (g.t - p.since < 45) return no(-50, 'The war has barely begun.');
      const lost = A.cities < 2 ? 25 : 0, v = (str - 1) * 40 + lost + (0.6 - t.aggr) * 40 + (g.t - p.since) / 14 + g.diff().mercy * (g.nations[from].human ? 1 : 0) - 14;
      return no(v, v > 0 ? 'Enough. Let it end here.' : str < 0.9 ? 'Why stop now? We are winning.' : 'Not yet.');
    }
    case 'open': return no(o - 2 - (0.5 - t.loyal) * 8, o > 2 ? 'Our roads are yours.' : 'We hardly trust you.');
    case 'trade': return no(o + 4 + t.trade * 16 - 8, o + t.trade * 16 > 4 ? 'Good for both of us.' : 'Your merchants are not welcome.');
    case 'pact': { const lag = g.nations[from].age - A.age, v = o - 14 + t.sci * 10 + lag * 8; return no(v, v > 0 ? 'Let the scholars talk.' : lag < 0 ? 'What could you teach us?' : 'We keep our secrets for now.'); }
    case 'ally': { const v = o - 48 + t.loyal * 14 + (str > 1.2 ? 6 : 0) - (g.t - p.since < 200 ? 10 : 0); return no(v, v > 0 ? 'Your enemies are ours.' : 'We are not that close.'); }
    case 'demand': { const v = (str - 1.7) * 30 - o * 0.2 - 8; return no(v, v > 0 ? 'Take it, and leave us be.' : 'You will regret that tone.'); }
    default: return no(1, 'Thank you.');
  }
}
export function propose(g: Game, from: number, to: number, kind: OfferKind, res?: number, amt?: number): { ok: boolean; why: string } {
  const F = g.nations[from], T = g.nations[to]; if (!F.alive || !T.alive || !g.pair(from, to).met) return { ok: false, why: 'We have not met.' };
  if (kind === 'gift') { const a = Math.min(amt ?? 0, F.res[res ?? 0]); if (a <= 0) return { ok: false, why: 'Nothing to give.' }; F.res[res!] -= a; T.res[res!] += a; const v = (a * RES_DEFS[res!].value) / (30 + T.age * 22); g.grudge[to][from] = Math.min(45, g.grudge[to][from] + v * (g.grudge[to][from] > 20 ? 0.4 : 1)); g.op[to][from] = Math.min(100, g.op[to][from] + v * 0.6); g.ev.push({ k: 'reply', from: to, kind, ok: true, why: 'A generous gift.' }); return { ok: true, why: 'A generous gift.' }; }
  if (T.human && kind === 'peace' && g.mission?.locked(from, to)) return { ok: false, why: '' }; if (T.human) { if (g.offers.some((o) => o.from === from && o.kind === kind)) return { ok: false, why: '' }; const offer: Offer = { id: g.nextId++, from, to, kind, t: g.t }; g.offers.push(offer); g.ev.push({ k: 'offer', offer }); return { ok: false, why: '' }; }
  const w = weigh(g, from, to, kind), ok = w.v > 0; if (ok) enact(g, from, to, kind); else if (kind === 'demand') { g.grudge[to][from] -= 10; }
  if (F.human) g.ev.push({ k: 'reply', from: to, kind, ok, why: w.why });
  return { ok, why: w.why };
}
export function enact(g: Game, from: number, to: number, kind: OfferKind) {
  if (kind === 'peace') makePeace(g, from, to);
  else if (kind === 'demand') { const T = g.nations[to], F = g.nations[from]; for (let r = 0; r < 6; r++) { const a = T.res[r] * 0.3; T.res[r] -= a; F.res[r] += a; } g.grudge[to][from] -= 22; F.bad = Math.min(60, F.bad + 3); }
  else if (kind !== 'gift' && kind !== 'lesson') setTreaty(g, from, to, kind, true);
}
export function answer(g: Game, id: number, yes: boolean) {
  const o = g.offers.find((x) => x.id === id); if (!o) return; g.offers = g.offers.filter((x) => x !== o);
  if (o.kind === 'lesson') { if (yes) teach(g, o.from, o.to, o.tech!); return; }
  if (yes) enact(g, o.from, o.to, o.kind); else { g.grudge[o.from][o.to] -= o.kind === 'demand' ? 8 : 2; }
}
