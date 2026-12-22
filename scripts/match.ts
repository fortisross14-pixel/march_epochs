import { Game } from '../src/sim/game';
import { autopilot } from '../src/sim/autoplay';
import { CIVS } from '../src/data/civs';
import { TECHS } from '../src/data/techs';
const [, , size = 'small', diff = 'medium', seed = '1', mins = '80', every = '10'] = process.argv;
const g = new Game({ seed: +seed, size: size as any, civ: (+seed * 7) % 20, diff: diff as any }).begin();
g.headless = true; autopilot(g);
const t0 = performance.now(); const log: string[] = [];
const nm = (i: number) => (i < g.count ? CIVS[g.nations[i].civ].id + (i === 0 ? '*' : '') : 'wild');
let next = 0; const cnt: Record<string, number> = {};
while (!g.win && g.t < +mins * 60) {
  g.step();
  for (const e of g.drain()) { cnt[e.k] = (cnt[e.k] ?? 0) + 1; const T = `${Math.floor(g.t / 60)}:${String(Math.floor(g.t % 60)).padStart(2, '0')}`;
    if (e.k === 'age') log.push(`${T} ${nm(e.n)} age ${e.age}`); if (e.k === 'war') log.push(`${T} WAR ${nm(e.a)}→${nm(e.b)}`); if (e.k === 'peace') log.push(`${T} peace ${nm(e.a)} ${nm(e.b)}`); if (e.k === 'capture') log.push(`${T} ${nm(e.n)} takes ${g.cities.get(e.city)?.name} from ${nm(e.from)}`); if (e.k === 'out') log.push(`${T} ${nm(e.n)} is out`); if (e.k === 'vote') log.push(`${T} vote ${e.un.last!.cand.map(nm)} ${e.un.last!.votes}`); if (e.k === 'win') log.push(`${T} WIN ${nm(e.win.n)} ${e.win.kind}`); if (e.k === 'nuke') log.push(`${T} NUKE by ${nm(e.n)}`); if (e.k === 'launch' || e.k === 'ecolead') log.push(`${T} ${e.k} ${nm(e.n)}`); }
  if (g.t >= next) { next += +every * 60; console.log(`— ${Math.round(g.t / 60)} min  (${Math.round(performance.now() - t0)}ms, ${g.units.size}u ${g.blds.size}b)`);
    for (const n of g.nations.slice(0, g.count)) if (n.alive) console.log(`  ${nm(n.id).padEnd(9)} age${n.age} t${n.techs.filter(Boolean).length} pop${n.pop}+${n.army}/${n.cap} idle${n.idle} c${n.cities}/${n.cityLimit} res ${n.res.map((v) => Math.round(v)).join('/')} rate ${n.rate.map((v) => v.toFixed(1)).join('/')} trade${n.tradeV.toFixed(1)} gdp${Math.round(n.gdp)} pow${Math.round(n.power)} ${n.ai?.mode ?? ''} ${n.ai?.plan}`); }
}
console.log(log.join('\n')); console.log(JSON.stringify(cnt), g.win, Math.round(g.t / 60)); void TECHS;
