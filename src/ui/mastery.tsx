// Masteries on screen: the chips at the left, the page where one of three is chosen, and the deals they open with other nations.
import type { ComponentChildren } from 'preact';
import { useSignal } from '@preact/signals';
import { AGES, RES_DEFS } from '../data/base';
import { MASTERIES, MASTERY, masteryArt, MASTERY_AGES, TRIBUTE_CUT, TRIBUTE_TIME, type MasteryDef } from '../data/mastery';
import { TECHS } from '../data/techs';
import type { Session } from '../app/session';
import { audio } from '../audio/audio';
import { embered, copy, copyCost, feeOf, lessons, master, masteryAt, masteryCost, mastered, openAge, restOf, takeTribute, teach, useCost, whyNotCopy, whyNotMaster, whyNotTeach, whyNotTribute, whyNotUse } from '../sim/mastery';
import { aid, aidCost, pirateCost, pirates, whyNotAid, whyNotPirate } from '../sim/late';
import { makePeace } from '../sim/diplomacy';
import { Art, Btn, Cost, Icon, Res, Ring, Tip, mid } from './bits';
type P = { s: Session };

/** One chip per Mastery. Press it, then point at the map. */
export function MasteryBar({ s }: P) { void s.tick.value;
  const { g, n } = s, age = openAge(g, g.me); const em = embered(g, g.me), own = em ? ['pack', ...n.mastery] : n.mastery; if (!own.length && !age) return null; const M = s.mode.value;
  const ready = age > 0 && MASTERIES.some((m) => m.age === age && !whyNotMaster(g, g.me, m.id));
  return <div class="mbar">{own.map((id) => { const d = MASTERY[id], w = d.use === 'fate' ? '' : whyNotUse(g, g.me, id), r = restOf(g, g.me, id), on = (M.k === 'verb' && M.id === id) || (M.k === 'dig' && M.f === 'canal' && id === 'canal');
    return <Btn key={id} class={`mchip ${w ? 'off' : ''}`} label={d.act} on={on} onClick={() => s.verb(id)} tip={() => <Tip t={em && id === 'pack' ? 'The Ember' : d.act} line={em && id === 'pack' ? 'Your first town can move to another place, once. It costs nothing.' : d.how}>{w ? <p class="bad">{w}</p> : <Cost c={useCost(g, g.me, id)} have={n.res} />}</Tip>}><span class="mring">{r > 0 && <Ring k={1 - r / d.rest} s={50} w={3} />}<Art sheet="deeds" i={masteryArt(id)} s={46} round /></span></Btn>; })}
    {age > 0 && <Btn class={`mchip add ${ready ? 'go' : ''}`} label="Choose a Mastery" onClick={() => { s.panel.value = 'mastery'; audio.play('page'); }} tip={() => <Tip t="Choose a Mastery" line={`One new action for the ${AGES[age - 1].name}. The other two close for this match.`} k="O" />}><span class="mring"><Icon n="laurel-crown" s={26} /></span></Btn>}</div>;
}
function Choice({ s, d }: P & { d: MasteryDef }) {
  const { g, n } = s, has = masteryAt(n, d.age), mine = has === d.id, w = whyNotMaster(g, g.me, d.id), c = masteryCost(g, g.me, d.id), late = n.age < d.age;
  return <article class={`mcard ${mine ? 'mine' : has ? 'shut' : ''} ${late ? 'late' : ''}`}><Art sheet="masteries" i={masteryArt(d.id)} class="mpic" /><h3>{d.name}</h3><p>{d.line}</p>
    {mine ? <b class="myes">Yours</b> : has ? <span class="dim">Closed</span> : <><Cost c={c} have={n.res} /><Btn class={`small ${w ? '' : 'gold'}`} disabled={!!w} onClick={() => { if (master(g, g.me, d.id)) { audio.play('tech'); if (!openAge(g, g.me)) s.panel.value = ''; } s.bump(); }} tip={() => <Tip t={d.act} line={d.how}>{w && <p class="bad">{w}</p>}</Tip>}>{late ? 'Not yet' : 'Choose'}</Btn></>}</article>;
}
export function MasteryBody({ s }: P) { void s.tick.value;
  const { g, n } = s, open = openAge(g, g.me), at = useSignal(open || n.age); const ages = Array.from({ length: MASTERY_AGES }, (_, i) => i + 1), a = Math.min(MASTERY_AGES, Math.max(1, at.value));
  if (g.mission) return <p class="dim">Campaigns are played without Masteries.</p>;
  return <><div class="mages">{ages.map((x) => { const id = masteryAt(n, x); return <Btn key={x} class={`mage ${x > n.age ? 'later' : ''}`} on={a === x} onClick={() => (at.value = x)}><Art sheet="ages" i={x - 1} s={56} /><span><b>{AGES[x - 1].name}</b><em>{id ? MASTERY[id].name : x > n.age ? 'Later' : 'Choose one'}</em></span></Btn>; })}</div>
    <div class="mthree">{MASTERIES.filter((d) => d.age === a).map((d) => <Choice key={d.id} s={s} d={d} />)}</div></>;
}
/** Under Nations: what your Masteries allow with this nation. */
export function Deals({ s, id }: P & { id: number }) { void s.tick.value;
  const { g } = s, me = g.me, war = g.pair(me, id).war, O = g.civ(id); if (!g.nations[id].alive) return null; const out = [];
  const pays = g.tributes.find((t) => !t.pirate && t.from === id && t.to === me), owed = g.tributes.find((t) => !t.pirate && t.from === me && t.to === id); if (pays) out.push(<p class="good" key="p">They pay you tribute for {Math.ceil(pays.until - g.t)} s</p>); if (owed) out.push(<p class="bad" key="o">You pay them tribute for {Math.ceil(owed.until - g.t)} s</p>);
  if (war && mastered(g, me, 'tribute')) { const w = whyNotTribute(g, me, id); out.push(<div class="treaty big" key="t"><Art sheet="deeds" i={masteryArt('tribute')} s={44} /><div><b>Peace for tribute</b><p>{w || `They keep their cities and send ${Math.round(TRIBUTE_CUT * 100)}% of their income for ${TRIBUTE_TIME / 60} minutes.`}</p></div><Btn class="small gold" disabled={!!w} onClick={() => { if (takeTribute(g, me, id)) audio.play('coin'); s.bump(); }}>Demand it</Btn></div>); }
  const go = (key: string, art: number, t: string, line: string, w: string, c: number[], act: () => boolean, btn: string) => out.push(<div class="treaty" key={key}><Art sheet="deeds" i={art} s={44} /><div><b>{t}</b><p>{w || line}</p>{(!w || w.startsWith('Not enough')) && <Cost c={c} have={s.n.res} s={15} />}</div><Btn class="small gold" disabled={!!w} onClick={() => { if (act()) audio.play('order'); s.bump(); }}>{btn}</Btn></div>);
  if (mastered(g, me, 'pirate')) { const run = g.tributes.find((t) => t.pirate && t.from === id && t.to === me); go('pi', masteryArt('pirate'), 'Privateers', run ? `At work for ${Math.ceil(run.until - g.t)} s more.` : 'Half their trade is yours for a while. They may find out.', run ? `At work for ${Math.ceil(run.until - g.t)} s more` : whyNotPirate(g, me, id), pirateCost(g, me), () => pirates(g, me, id), 'Send'); }
  if (mastered(g, me, 'aid')) go('ai', masteryArt('aid'), 'Send aid', war ? 'Ends the war at once, and they will remember it.' : 'They will remember it in every vote.', whyNotAid(g, me, id), aidCost(g, me), () => aid(g, me, id, () => makePeace(g, me, id)), 'Send');
  const row = (key: string, art: number, t: string, list: number[], why: (i: number) => string, act: (i: number) => void, price: (i: number) => ComponentChildren, line: (i: number) => string) => <div class="deal" key={key}><Art sheet="deeds" i={art} s={34} /><b>{t}</b><span class="dgo">{list.length ? list.slice(0, 5).map((i) => { const w = why(i); return <Btn key={i} class={`dtech ${w ? 'poor' : ''}`} label={TECHS[i].name} onClick={() => { if (w) return s.warn(w); act(i); audio.play('tech'); s.bump(); }} tip={() => <Tip t={TECHS[i].name} line={line(i)}>{w && <p class="bad">{w}</p>}</Tip>}><Art sheet="tech" i={i} s={40} />{price(i)}</Btn>; }) : <em class="dim">Nothing right now</em>}</span></div>;
  if (!war && mastered(g, me, 'selltech')) out.push(row('s', masteryArt('selltech'), 'Teach', lessons(g, me, id), (i) => whyNotTeach(g, me, id, i), (i) => teach(g, me, id, i), (i) => { const f = feeOf(g, id, i); return <span class="dfee">+{f.amt} <Res r={f.res} s={15} /></span>; }, () => `${O.leader} pays, and likes you better for it.`));
  if (!war && mastered(g, me, 'school')) out.push(row('c', masteryArt('school'), 'Copy', lessons(g, id, me), (i) => whyNotCopy(g, me, id, i), (i) => copy(g, me, id, i), (i) => { const c = copyCost(g, me, i), r = c.findIndex((v) => v > 0); return <span class="dfee">{c[r]} <Res r={r} s={15} /></span>; }, () => { const t = g.nations[id].tech; return `You learn it at once. They copy something from you.${t >= 0 ? ` They now study ${TECHS[t].name}.` : ''}`; }));
  return out.length ? <div class="deals">{out}</div> : null;
}
export const lessonText = (s: Session, o: { from: number; tech?: number; res?: number; amt?: number }) => `${TECHS[o.tech!]?.name} for ${o.amt} ${RES_DEFS[o.res!]?.name.toLowerCase()}.`;
void mid;
