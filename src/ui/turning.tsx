// The Turning Point on screen: a pill at the top while it lasts, and the three answers while there is still time.
import { TURNING, type AnswerId } from '../data/turning';
import type { Session } from '../app/session';
import { audio } from '../audio/audio';
import { answerCost, answerTurn, helper, joinLeague, prey, turnOf, whyNotAnswer, whyNotLeague } from '../sim/turning';
import { Btn, Cost, Icon, Tip, mid } from './bits';
type P = { s: Session };
const clock = (t: number) => { const x = Math.max(0, Math.ceil(t)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };
export function TurnPills({ s }: P) { void s.tick.value;
  const { g, n } = s, t = turnOf(n), L = g.league, d = t ? TURNING[t.id] : null, me = g.me, known = (o: number) => o === me || g.pair(me, o).met; if (!t && !L) return null;
  const a = d?.answers.find((x) => x.id === t!.ans), left = d ? t!.at + d.dur - g.t : 0;
  return <div class="pills">{d && t && <Btn class={`pill ${!t.hit && !t.ans ? 'ask' : ''}`} onClick={() => { if (!t.hit) { s.turnOpen.value = !s.turnOpen.value; audio.play('page'); s.bump(); } }} tip={() => <Tip t={d.name} line={t.hit ? d.now : d.line}><p class={a ? 'good' : 'bad'}>{a ? `${a.name}. ${a.line}` : d.none}</p></Tip>}><Icon n={d.icon} s={24} c={d.tone} /><b>{d.name}</b><em>{t.hit ? (left > 0 ? `${clock(left)} left` : 'ending') : t.ans ? `${a!.name}, in ${clock(t.at - g.t)}` : `in ${clock(t.at - g.t)}. Choose`}</em></Btn>}
    {L && (L.against === me || L.members.some(known)) && <Btn class={`pill ${L.against === me ? 'foe' : ''}`} onClick={() => { const o = L.against === me ? L.members[0] : known(L.against) ? L.against : L.members.find(known) ?? -1; if (o >= 0 && o !== me) s.focusN.value = o; s.panel.value = 'nations'; }} tip={() => <Tip t={L.against === me ? 'A league against you' : `A league against ${known(L.against) ? mid(g.civ(L.against).name) : 'an unknown nation'}`} line={L.against === me ? 'You are far ahead, so they stand together. A treaty or a big gift draws each of them away.' : 'Its members keep peace with each other and end their treaties with the leader.'}><p>{L.members.map((o) => (o === me ? 'You' : known(o) ? g.civ(o).name : 'Unknown')).join(', ')}</p></Tip>}><Icon n="round-table" s={23} c={L.against === me ? '#ffb09a' : '#ffe08a'} /><b>{L.against === me ? 'League against you' : 'League'}</b><em>{clock(L.until - g.t)}</em></Btn>}
    {L && !whyNotLeague(g, me) && <Btn class="small gold" onClick={() => { joinLeague(g, me); audio.play('meet'); s.bump(); }} tip={() => <Tip t="Join the league" line={`Peace and open borders with its members. Your treaties with ${mid(g.civ(L.against).name)} end.`} />}>Join</Btn>}</div>;
}
export function TurnBox({ s }: P) { void s.tick.value;
  const { g, n } = s, t = turnOf(n); if (!t || t.hit || !s.turnOpen.value || g.choices.length) return null; const d = TURNING[t.id];
  const who = (a: AnswerId) => { const o = t.id !== 'drought' ? -1 : a === 'fight' ? prey(g, g.me) : a === 'share' ? helper(g, g.me) : -1; return o >= 0 ? ` ${g.civ(o).name}.` : ''; };
  return <section class="turnbox" style={{ '--c': d.tone } as never}><header><span class="tpic"><Icon n={d.icon} s={44} /></span><div><h3>{d.name} comes in {clock(t.at - g.t)}</h3><p>{d.line} <span class="dim">If you do nothing: {d.none.charAt(0).toLowerCase() + d.none.slice(1)}</span></p></div><Btn class="x" label="Decide later" onClick={() => { s.turnOpen.value = false; s.bump(); }}>×</Btn></header>
    <div class="tans">{d.answers.map((a) => { const w = whyNotAnswer(g, g.me, a.id), mine = t.ans === a.id; return <Btn key={a.id} class={`tan ${mine ? 'mine' : w ? 'poor' : ''}`} onClick={() => { if (mine) return; if (w) return s.warn(w); answerTurn(g, g.me, a.id); audio.play('horn'); s.turnOpen.value = false; s.bump(); }}><Icon n={a.icon} s={36} /><b>{a.name}</b><p>{a.line}{who(a.id)}</p>{mine ? <em class="good">Decided</em> : <Cost c={answerCost(g, g.me, t.id, a.id)} have={n.res} s={17} />}{w && !mine && <em class="bad">{w}</em>}</Btn>; })}</div></section>;
}
