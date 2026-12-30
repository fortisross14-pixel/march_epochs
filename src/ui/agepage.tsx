// The page between two ages: what you did, what you chose, what comes next. The game waits and is saved.
import { useEffect } from 'preact/hooks';
import { AGES, RES_DEFS } from '../data/base';
import { BUILDINGS } from '../data/buildings';
import { MASTERY, MASTERIES, masteryArt } from '../data/mastery';
import { TURNING, TURNINGS, answerArt, turningArt } from '../data/turning';
import type { Session } from '../app/session';
import { audio } from '../audio/audio';
import { points, ranking } from '../sim/standing';
import { masteryAt } from '../sim/mastery';
import { Art, Bar, Btn, Emblem, FATE, Icon, Res } from './bits';
const more = (v: number, one: string, many = `${one}s`) => (v > 0 ? `${v} ${v === 1 ? one : many}` : '');
export const place = (i: number) => ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][i] ?? `${i + 1}th`;
export function AgePage({ s, quit }: { s: Session; quit: () => void }) {
  const p = s.agePage.value; useEffect(() => { if (p) audio.play('age'); }, [p?.a]); if (!p) return null;
  const { g, n } = s, was = AGES[p.a - 2], a = AGES[p.a - 1], m = p.was, now = n.stats, mins = Math.max(1, Math.round((g.t - m.t) / 60)), R = ranking(g), me = R.findIndex((x) => x.n === g.me), sp = g.s.span, last = sp && p.a === sp[1];
  const did = [more(now.built - m.built, 'building raised', 'buildings raised'), more(n.pop + n.army - m.pop, 'more person', 'more people'), more(n.techs.filter(Boolean).length - m.tech, 'technology learned', 'technologies learned'), more(n.cities - m.cities, 'new town'), more(now.taken - m.taken, 'city taken', 'cities taken'), more(now.kills - m.kills, 'enemy beaten', 'enemies beaten')].filter(Boolean).slice(0, 5);
  const ma = masteryAt(n, p.a - 1), M = ma ? MASTERY[ma] : null, can = MASTERIES.some((x) => x.age === p.a), T = n.turns.find((x) => TURNING[x.id].age === p.a - 1), D = T && TURNING[T.id], A = D?.answers.find((x) => x.id === T!.ans), next = TURNINGS.find((x) => x.age === p.a);
  const go = () => { s.agePage.value = null; audio.play('page'); s.bump(); };
  return <div class="veil dark agep"><section class="panel"><div class="aphead"><Art sheet="ages" i={p.a - 1} s={168} round /><div><em>The {was.name} is over, after {mins} {mins === 1 ? 'minute' : 'minutes'}</em><h1>{a.name}</h1><p>{a.line}</p></div></div>
    <div class="apcols"><div><h4>What you did</h4><ul class="apdid">{did.map((x) => <li key={x}>{x}</li>)}{!did.length && <li>You kept the fire burning</li>}</ul>
      {M && <p class="apline"><Art sheet="deeds" i={masteryArt(M.id)} s={46} /><span><b>{M.name}</b>{M.act} is yours for good</span></p>}{D && T!.hit && <p class="apline">{A ? <Art sheet="answers" i={answerArt(D.id, A.id)} s={46} /> : <Art sheet="turning" i={turningArt(D.id)} s={46} />}<span><b>{D.name}</b>{A ? A.name : 'You let it come'}</span></p>}</div>
      <div><h4>New now</h4><div class="apnew">{RES_DEFS.map((r, i) => r.age === p.a && <span key={r.id}><Res r={i} s={26} />{r.name}</span>)}{BUILDINGS.filter((d) => d.age === p.a && !d.tech && d.id !== 'city' && d.cat !== 'wall').slice(0, 5).map((d) => <span key={d.id}><Icon n={d.icon} s={21} />{d.name}</span>)}</div>
        {can && <p class="apline"><span class="trio">{MASTERIES.filter((x) => x.age === p.a).map((x) => <Art key={x.id} sheet="deeds" i={masteryArt(x.id)} s={46} />)}</span><span><b>Three new Masteries</b>You can have one of them</span></p>}{next && <p class="apline"><Art sheet="turning" i={turningArt(next.id)} s={46} /><span><b>{next.name}</b>{next.line}</span></p>}{last && <p class="apline"><Art sheet="turning" i={FATE.count} s={46} /><span><b>This is the last age</b>Once somebody leaves it, the world is counted</span></p>}</div></div>
    <p class="aprank">{place(me)} of {R.length} in the world{sp ? `, standing ${R[me].v}${me ? `. The leader has ${R[0].v}` : ''}` : ''}</p>
    <div class="row ctr"><Btn class="gold big" onClick={go}>Into the {a.name}</Btn><Btn class="big" onClick={quit}>Stop here</Btn></div><p class="dim apsave">{p.saved === null ? 'Saving' : p.saved ? 'Your game is saved' : 'This browser did not let the game save'}</p></section></div>;
}
/** Short game: who is ahead, and why. */
export function Standings({ s, full = false }: { s: Session; full?: boolean }) { void s.tick.value;
  const { g } = s, R = ranking(g), top = Math.max(1, R[0].v), met = (o: number) => o === g.me || full || g.pair(g.me, o).met;
  return <div class="ranks short">{R.map(({ n: o, v }) => <div key={o} class={`rank ${o === g.me ? 'me' : ''}`}>{met(o) ? <Emblem civ={g.nations[o].civ} s={26} /> : <span class="emblem un sm">?</span>}<b>{o === g.me ? 'You' : met(o) ? g.civ(o).name : 'Unknown'}</b><span>{met(o) ? AGES[g.nations[o].age - 1].name : 'Not met'}</span><Bar k={v / top} c={met(o) ? g.civ(o).color : '#777'} /><em>{v}</em></div>)}</div>;
}
export const Points = ({ s, n }: { s: Session; n: number }) => <div class="ptsl">{points(s.g, n).map((p) => <p class="kv" key={p.id}><span>{p.name}</span><b>{p.v}</b></p>)}</div>;
