// The Chronicle on the main menu: Heirlooms at the left, a page for every match at the right.
import { AGES } from '../data/base';
import { CIVS } from '../data/civs';
import { CHAPTERS } from '../data/campaign';
import { HEIRLOOM, HEIRLOOMS, heirArt, type HeirloomId } from '../data/heirlooms';
import { MASTERY, masteryArt } from '../data/mastery';
import { DIFF } from '../sim/types';
import { chronicle, owned, type Page } from '../app/chronicle';
import { Art, Btn, Emblem, FATE, Icon, Scene, Tip, WORLD, mid } from './bits';
const HOW: Record<string, string> = { conquest: 'by conquest', diplomacy: 'by votes', economy: 'by trade', space: 'by reaching another planet', short: 'by standing' };
const title = (p: Page) => { const c = p.camp && CHAPTERS().find((x) => x.id === p.camp); if (c) return c.name; return p.won ? `${CIVS[p.civ].name} won ${HOW[p.end] ?? ''}` : p.end === 'defeat' ? `${CIVS[p.civ].name} fell` : `${CIVS[p.by].name} won ${HOW[p.end] ?? ''}`; };
function Leaf({ p }: { p: Page }) {
  return <article class={`leaf ${p.won ? 'won' : ''}`}>{p.pic ? <img src={p.pic} alt="" /> : <span class="nopic"><Scene sheet="homelands" i={p.civ} /></span>}<Emblem civ={p.civ} s={40} /><div><h3>{title(p)}</h3><p>{p.camp ? 'Campaign finished' : p.span ? `Short game, ${AGES[p.span[0] - 1].name} to ${AGES[p.span[1] - 1].name}` : `Reached the ${AGES[p.age - 1].name}`} · {p.min} min · {DIFF[p.diff].name}</p>
    <p class="lm">{p.mastery.map((m) => MASTERY[m] && <span key={m}><Art sheet="deeds" i={masteryArt(m)} s={24} round />{MASTERY[m].name}</span>)}{!p.mastery.length && !p.won && !p.camp && <span>As {mid(CIVS[p.civ].name)}</span>}<em>{new Date(p.at).toLocaleDateString()}</em></p></div></article>;
}
export function Loom({ id, has }: { id: HeirloomId; has: boolean }) { const h = HEIRLOOM[id]; return <article class={`loom ${has ? 'has' : ''}`} style={{ '--c': h.tone } as never}><span class="tpic">{has ? <Art sheet="turning" i={heirArt(id)} s="100%" /> : <Icon n="padlock" s={32} />}</span><div><h3>{h.name}</h3>{has ? <><p>{h.get}.</p><p class="dim">{h.lose}.</p></> : <p class="dim">{h.how}.</p>}</div></article>; }
export function ChronicleScreen({ back, play }: { back: () => void; play: () => void }) {
  const c = chronicle.value, mine = owned();
  return <div class="newg"><section class="panel chron"><header><h2>Chronicle</h2><div class="sub"><span class="dim">{c.pages.length ? `${c.pages.length} ${c.pages.length === 1 ? 'page' : 'pages'}` : ''}</span></div><Btn class="sq close" label="Back" onClick={back}><Icon n="cancel" s={16} /></Btn></header><div class="chrgrid">
    <div class="looms"><h4>Heirlooms <em>Take one into a new game. Each opens it differently.</em></h4>{HEIRLOOMS.map((h) => <Loom key={h.id} id={h.id} has={mine.includes(h.id)} />)}{c.world && <article class="loom has" style={{ '--c': '#b9a6ff' } as never}><span class="tpic"><Art sheet="turning" i={FATE.world} s="100%" /></span><div><h3>A new world</h3><p>{CIVS[c.world.civ].name === 'America' ? 'America’s' : `${CIVS[c.world.civ].name}’s`} ship landed there. Pick it under Map in a new game.</p></div></article>}<Btn class="gold big" onClick={play}>New game</Btn></div>
    <div class="leaves">{c.pages.map((p) => <Leaf key={p.key} p={p} />)}{!c.pages.length && <div class="blank"><Art sheet="turning" i={FATE.book} s={190} /><p>The first page is empty. Finish a match or a campaign, won or lost, and it is written here.</p></div>}</div></div></section></div>;
}
/** On the result screen: what this match left behind. */
export const Earned = ({ ids, world }: { ids: HeirloomId[]; world?: () => void }) => (ids.length || world ? <div class="earned">{ids.map((i) => <div key={i} class="loom has" style={{ '--c': HEIRLOOM[i].tone } as never}><span class="tpic"><Art sheet="turning" i={heirArt(i)} s="100%" /></span><div><h3>New Heirloom: {HEIRLOOM[i].name}</h3><p>{HEIRLOOM[i].get}. {HEIRLOOM[i].lose}.</p></div></div>)}{world && <div class="loom has" style={{ '--c': '#b9a6ff' } as never}><span class="tpic"><Art sheet="turning" i={FATE.world} s="100%" /></span><div><h3>Your ship has landed</h3><p>The next match can start on that world, with one Mastery you bring along.</p></div><Btn class="small gold" onClick={world}>Go there</Btn></div>}</div> : null);
export const loomTip = (id: HeirloomId, has: boolean) => () => { const h = HEIRLOOM[id]; return <Tip t={h.name} line={has ? `${h.get}.` : `${h.how}.`}>{has && <p class="bad">{h.lose}</p>}</Tip>; };
void WORLD;
