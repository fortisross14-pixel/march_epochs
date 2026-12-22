// Many matches, summarized: ages over time, wars, winners. usage: batch <size> <diff> <seeds> <minutes> [playerAggr]
import { Game } from '../src/sim/game';
import { autopilot } from '../src/sim/autoplay';
const [, , size, diff, from, to, mins, stock] = process.argv;
for (let seed = +from; seed < +to; seed++) {
  const g = new Game({ seed, size: size as any, civ: (seed * 7) % 20, diff: diff as any }).begin(); g.headless = true; if (stock !== 'none') autopilot(g);
  const ages: number[][] = Array.from({ length: 9 }, () => []); const me: number[] = []; let wars = 0, caps = 0, outs = 0, meOut = 0, nukes = 0; const snap: string[] = []; const evAt: string[] = [];
  while (!g.win && g.t < +mins * 60) { g.step(); for (const e of g.drain()) { if (e.k === 'age') { ages[e.age].push(g.t / 60); if (e.n === 0) me[e.age] = g.t / 60; } if (e.k === 'war') wars++; if (e.k === 'capture') caps++; if (e.k === 'nuke') nukes++; if (e.k === 'out') { outs++; if (e.n === 0) meOut = g.t / 60; } if (e.k === 'launch' || e.k === 'vote') evAt.push(`${e.k[0]}${Math.round(g.t / 60)}`); }
    if (g.tick % 9000 === 0) { const L = g.nations.slice(0, g.count).filter((n) => n.alive), a = (f: (n: any) => number) => Math.round(L.reduce((s, n) => s + f(n), 0) / L.length); snap.push(`${Math.round(g.t / 60)}m pop${a((n) => n.pop)}+${a((n) => n.army)} c${(L.reduce((s, n) => s + n.cities, 0) / L.length).toFixed(1)} res${a((n) => n.res.reduce((x: number, y: number) => x + y, 0))} inc${a((n) => n.rate.reduce((x: number, y: number) => x + y, 0))} top${Math.max(...L.map((n) => Math.round(g.gdpShare(n.id) * 100)))}%`); } }
  const avg = ages.map((a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : '-')).slice(2), first = ages.map((a) => (a.length ? a[0].toFixed(0) : '-')).slice(2);
  console.log(`${size} ${diff} s${seed} avg[${avg}] first[${first}] me[${me.slice(2).map((x) => (x ?? 0).toFixed(0))}] wars${wars} caps${caps} outs${outs}${meOut ? ` MEOUT@${meOut.toFixed(0)}` : ''} nk${nukes} ${evAt.join(' ')} WIN ${g.win ? `${g.win.n === 0 ? 'ME' : g.win.n} ${g.win.kind} @${(g.t / 60).toFixed(0)}` : 'none'}\n    ${snap.join(' | ')}`);
}
