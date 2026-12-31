// The campaigns on screen: choosing a chapter, the briefing, the goals beside the map, people talking, and how it ended.
import { Earned } from './chronicle';
import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { AGES } from '../data/base';
import { CHAPTERS } from '../data/campaign';
import { castOf, endOf, sceneOf } from '../data/campaign/art';
import { CIVS, CIV_IX } from '../data/civs';
import { DIFF, type Difficulty } from '../sim/types';
import { chapterOf, type Chapter, type Goal, type Side } from '../sim/mission';
import { crowns, crownsFor, current, nextOf, openAll, progress, setDiff, unlocked } from '../app/progress';
import { settings, setSetting } from '../app/store';
import { audio } from '../audio/audio';
import type { Session } from '../app/session';
import type { SaveMeta } from '../sim/save';
import { Art, Bar, Btn, Face, Icon, Leader, Scene, Tale, WORLD, span } from './bits';

/** A face from the painted portraits, for a side or someone who speaks. */
export const Portrait = ({ who, s }: { who: [name: string, civ: string, commander?: string]; s: number }) => <span class="leader" style={{ width: `${s}px`, height: `${s}px`, '--c': CIVS[CIV_IX[who[1]]].color } as never}>{castOf(who[0]) >= 0 ? <Art sheet="cast" i={castOf(who[0])} s={s} /> : who[2] ? <Face civ={CIV_IX[who[1]]} name={who[2]} s={s} /> : <Leader civ={CIV_IX[who[1]]} s={s} badge={false} />}</span>;
const sideName = (x: Side) => x.name ?? CIVS[CIV_IX[x.civ]].name;

/** Three crowns: how hard a win was. */
const Crowns = ({ n, s = 18, class: k = '' }: { n: number; s?: number; class?: string }) => <span class={`crowns ${k}`} role="img" aria-label={`${n} of 3 crowns`}>{[1, 2, 3].map((i) => <i key={i} class={i <= n ? 'on' : ''}><Icon n="crown" s={s} /></i>)}</span>;
const sum = (ids: { id: string }[]) => ids.reduce((a, x) => a + crowns(x.id), 0);
export function CampaignScreen({ play, back, saves, load }: { play: (id: string) => void; back: () => void; saves: (SaveMeta & { id: string })[]; load: (slot: string) => void }) {
  const mine = saves.filter((x) => x.mission && chapterOf(x.mission)).sort((a, b) => b.at - a.at);
  const all = CHAPTERS(), P = progress.value, touched = useSignal(false), last = saves[0]?.mission && chapterOf(saves[0].mission) && !P.done[saves[0].mission] ? saves[0].mission : '', sel = useSignal(last || current()), f = chapterOf(sel.value)!, C = f.c, ch = f.ch, open = unlocked(ch.id), kept = mine.find((x) => x.mission === ch.id), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('.camp.on')?.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => { if (last && !touched.value) sel.value = last; }, [last]); // the saves arrive a moment later
  const pick = (id: string) => { touched.value = true; sel.value = id; audio.play('page'); };
  return <div class="newg camps"><section class="panel"><header><h2>Campaigns</h2><div class="sub dim">{Object.keys(P.done).length} of {all.reduce((a, c) => a + c.chapters.length, 0)} chapters finished <span class="ctotal"><Icon n="crown" s={17} /> {sum(all.flatMap((c) => c.chapters))} of {all.reduce((a, c) => a + c.chapters.length * 3, 0)}</span></div><label class="openall"><input type="checkbox" checked={!!P.all} onChange={(e) => openAll(e.currentTarget.checked)} /> Open every chapter</label><Btn class="sq close" label="Back" onClick={back}><Icon n="cancel" s={16} /></Btn></header><div class="cgrid">
    <div class="clist" ref={box}>{all.map((c) => { const k = c.chapters.filter((x) => P.done[x.id]).length, on = c.id === C.id, ok = unlocked(c.chapters[0].id); return <Btn key={c.id} class={`camp ${ok ? '' : 'shut'}`} on={on} onClick={() => pick((c.chapters.find((x) => !P.done[x.id]) ?? c.chapters[0]).id)}><span class="cthumb"><Tale i={sceneOf(c.id)} /></span><span><em>{AGES[c.age - 1].name}</em><b>{c.name}</b><i class="cpips">{c.chapters.map((x) => <i key={x.id} class={`c${crowns(x.id)}`} />)}</i></span>{!ok ? <Icon n="padlock" s={18} /> : k > 0 && <span class={`ccount ${sum(c.chapters) === c.chapters.length * 3 ? 'full' : ''}`}><Icon n="crown" s={17} />{sum(c.chapters)}<small>/{c.chapters.length * 3}</small></span>}</Btn>; })}</div>
    <div class="cmid"><div class={`chead big ${open ? '' : 'shut'}`}><Tale key={ch.id} i={sceneOf(C.id, f.i)} /><div><h3>{C.name}</h3><p>{C.who}. {C.kind}.</p></div></div><p class="cline">{C.line}</p>
      <ol class="trail">{C.chapters.map((x, i) => { const d = P.done[x.id], ok = unlocked(x.id); return <li key={x.id} class={d ? 'done' : ok ? 'now' : 'shut'}><Btn class="stop" on={x.id === ch.id} onClick={() => pick(x.id)}><span class="ember">{d ? <Icon n="campfire" s={20} /> : ok ? i + 1 : <Icon n="padlock" s={14} />}</span><span><b>{x.title}</b><em>{x.when}, {x.where}</em></span>{(d || ok) && <Crowns n={crowns(x.id)} s={25} />}</Btn></li>; })}</ol></div>
    <div class="cbrief"><em>Chapter {f.i + 1}</em><h3>{ch.title}</h3><p class="cwhere">{ch.where}, {ch.when}</p><div class="cstory">{open ? ch.story.map((p, i) => <p key={i}>{p}</p>) : <p>Finish the chapter before this one to open it.</p>}</div>
      {ch.sides.length > 1 && open && <div class="cfaces">{ch.sides.slice(1).map((x, i) => <span key={i}><Portrait who={[x.leader ?? '', x.face?.[0] ?? x.civ, x.face?.[1]]} s={44} /><b>{sideName(x)}</b></span>)}</div>}
      <p class="cmins"><Icon n="hourglass" s={17} /> About {ch.mins} to {Math.round((ch.mins * 1.5) / 5) * 5} minutes</p>
      <div class="seg wide">{(Object.keys(DIFF) as Difficulty[]).map((k) => <Btn key={k} on={P.diff === k} onClick={() => { setDiff(k); audio.play('click'); }}><span class={`dcr ${crowns(ch.id) >= crownsFor(k) ? 'won' : ''}`}>{DIFF[k].name}<span>{Array.from({ length: crownsFor(k) }, (_, i) => <Icon key={i} n="crown" s={15} />)}</span></span></Btn>)}</div>
      {kept && <Btn class="gold big go" onClick={() => { audio.play('war', 0.5); load(kept.id); }}>Continue <small>{Math.max(1, Math.round(kept.t / 60))} min in, {DIFF[kept.diff as Difficulty]?.name}</small></Btn>}
      <Btn class={`big go ${kept ? '' : 'gold'}`} disabled={!open} onClick={() => { audio.play('war', 0.5); play(ch.id); }}>{kept ? 'Start over' : P.done[ch.id] ? 'Play again' : 'Begin the chapter'}</Btn></div></div></section></div>;
}

const count = (G: Goal, a: number, b: number) => (G.k === 'survive' || G.k === 'hold' ? `${span(Math.max(1, b - a))} left` : b > 1 ? `${Math.min(a, b).toLocaleString('en')} / ${b.toLocaleString('en')}` : '');
function GoalRow({ s, G, wide }: { s: Session; G: Goal; wide?: boolean }) {
  const m = s.g.mission!, done = m.is(G.id), missed = m.s.missed.includes(G.id), [a, b] = done ? [1, 1] : m.progress(G), left = m.left(G), marks = G.mark ? (Array.isArray(G.mark) ? G.mark : [G.mark]) : [], n = useRef(0), on = s.goal === G.id;
  const go = () => { if (marks.length) { s.go(m.at(marks[n.current++ % marks.length]), 16); audio.play('click'); } s.goal = on && !marks.length ? '' : G.id; s.bump(); };
  return <div class={`goal ${done ? 'done' : missed ? 'missed' : ''} ${G.bonus ? 'bonus' : ''} ${on ? 'on' : ''}`}><button type="button" onClick={go}><i class="tick">{done && <Icon n="check-mark" s={13} />}</i><span><b>{G.t}</b>{!done && !missed && b > 1 && <span class="gp"><Bar k={a / b} c="var(--teal2)" h={6} /><small>{count(G, a, b)}</small></span>}{left >= 0 && !missed && <small class="late">{span(Math.max(1, left))} left</small>}{missed && <small>Too late</small>}</span>{marks.length > 0 && !done && !missed && <Icon n="compass" s={17} />}</button>{(on || wide) && !done && !missed && G.hint && <p>{G.hint}</p>}</div>;
}
/** The goals beside the map. The first open one explains itself. */
export function Goals({ s }: { s: Session }) { void s.tick.value;
  const m = s.g.mission!, list = m.goals, main = list.filter((G) => !G.bonus && !m.is(G.id)), extra = list.filter((G) => G.bonus && !m.is(G.id) && !m.s.missed.includes(G.id)), last = list.filter((G) => m.is(G.id) && s.g.t - m.s.done[G.id] < 6), fold = useSignal(false);
  if (!main.some((G) => G.id === s.goal) && !extra.some((G) => G.id === s.goal)) s.goal = main[0]?.id ?? '';
  const G = m.def.goals.find((x) => x.id === s.goal), tab = G?.tab && s.tab.value !== G.tab && !s.sel.size && !s.selB;
  return <section class="goals"><header><button type="button" onClick={() => { s.panel.value = 'victory'; }}><b>{m.def.title}</b><Icon n="open-book" s={17} /></button><Btn class="x" label={fold.value ? 'Show goals' : 'Hide goals'} onClick={() => (fold.value = !fold.value)}>{fold.value ? '+' : '−'}</Btn></header>
    {!fold.value && <div class="glist">{last.map((x) => <GoalRow key={x.id} s={s} G={x} />)}{main.map((x) => <GoalRow key={x.id} s={s} G={x} />)}{extra.length > 0 && <h5>If you can</h5>}{extra.map((x) => <GoalRow key={x.id} s={s} G={x} />)}{tab && settings.value.hints && <Btn class="small" onClick={() => { s.tab.value = G!.tab as 'city'; s.clear(); }}>Show me where</Btn>}</div>}{settings.value.hints && !fold.value && <Pointer s={s} />}</section>;
}
/** A ring around the button the goal is about. */
function Pointer({ s }: { s: Session }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = () => {
    const el = r.current; if (!el) return; const m = s.g.mission!, G = m.def.goals.find((x) => x.id === s.goal && !m.is(x.id)); let hit: Element | null = null;
    if (G?.point && !s.panel.value && !s.story.value && s.mode.value.k === 'none') for (const q of Array.isArray(G.point) ? G.point : [G.point]) { const t = /^\.b-(.+)$/.exec(q)?.[1]; if (t && G.k !== 'build' && s.g.bldsOf[s.g.me].some((b) => b.type === t)) continue; if (t && G.k === 'build' && G.type === t && s.g.bldsOf[s.g.me].filter((b) => b.type === t).length >= (G.n ?? 1)) continue; hit = [...document.querySelectorAll(`.hud ${q}`)].find((e) => (e as HTMLElement).offsetWidth > 0 && !(e as HTMLButtonElement).disabled) ?? null; if (hit) break; }
    if (!hit) { el.style.display = 'none'; return; } const b = hit.getBoundingClientRect(), z = settings.value.text; void z; el.style.display = ''; el.style.left = `${b.left - 5}px`; el.style.top = `${b.top - 5}px`; el.style.width = `${b.width + 10}px`; el.style.height = `${b.height + 10}px`;
  }; const t = setInterval(f, 160); f(); return () => clearInterval(t); }, [s]);
  return <div class="pointer" ref={r} style={{ display: 'none' }} />;
}
/** Someone has something to say. */
export function Speech({ s }: { s: Session }) { void s.tick.value; const q = s.said.value; if (!q || s.story.value) return null; const who = s.g.mission!.def.cast[q.who];
  return <button type="button" class="speech" key={q.t} onClick={() => s.hush()}>{who && <Portrait who={who} s={78} />}<span>{who && <b>{who[0]}</b>}<p>{q.text}</p></span></button>;
}
const Story = ({ ch }: { ch: Chapter }) => <>{ch.story.map((p, i) => <p key={i}>{p}</p>)}</>;
/** Before the first move: where we are and what is asked. */
export function Briefing({ s }: { s: Session }) { void s.tick.value; if (!s.story.value) return null; const m = s.g.mission!, ch = m.def;
  return <div class="veil brief"><section class="panel"><div class="bpic"><Tale i={sceneOf(m.camp.id, m.index)} /><div><em>{m.camp.name}, chapter {m.index + 1}</em><h2>{ch.title}</h2><p>{ch.where}, {ch.when}</p></div></div><div class="body"><Story ch={ch} /><h4>What to do first</h4><ul class="todo">{m.goals.filter((G) => !G.bonus).slice(0, 4).map((G) => <li key={G.id}>{G.t}</li>)}</ul><div class="row ctr"><Btn class="gold big" onClick={() => s.begin()}>Begin</Btn></div></div></section></div>;
}
/** The chapter so far, behind the Chapter button. */
export function ChapterBody({ s, restart }: { s: Session; restart: () => void }) { void s.tick.value; const m = s.g.mission!, sure = useSignal(false);
  return <div class="chap"><div><p class="cwhere">{m.def.where}, {m.def.when}</p><Story ch={m.def} />{s.log.length > 0 && <><h4>What was said</h4><div class="log">{[...s.log].reverse().map((x, i) => <p key={i}><b>{m.def.cast[x.who]?.[0] ?? 'News'}</b>{x.text}</p>)}</div></>}</div>
    <div><h4>Goals</h4>{m.goals.filter((G) => !G.bonus).map((G) => <GoalRow key={G.id} s={s} G={G} wide />)}{m.goals.some((G) => G.bonus) && <h4>If you can</h4>}{m.goals.filter((G) => G.bonus).map((G) => <GoalRow key={G.id} s={s} G={G} wide />)}<Btn class="small" onClick={() => (sure.value ? restart() : (sure.value = true))}>{sure.value ? 'Yes, start again' : 'Start this chapter again'}</Btn></div></div>;
}
export function ChapterEnd({ s, quit, play }: { s: Session; quit: () => void; play: (id: string) => void }) {
  const g = s.g, m = g.mission!, w = g.win, hide = useSignal(false); if (!s.over.value || !w) return null; if (hide.value) return <Btn class="gold big back" onClick={() => (hide.value = false)}>Back to the story</Btn>;
  const won = w.kind === 'mission', next = nextOf(m.s.id), N = next ? chapterOf(next)! : null, over = won && (!N || N.c !== m.camp), best = crowns(m.s.id), st = s.n.stats;
  return <div class={`end cend ${won ? 'won' : 'lost'}`}><section class="panel"><div class="ehead">{won ? <Tale i={endOf(m.camp.id, m.index)} y={36} /> : <Scene sheet="worlds" i={WORLD.lose} y={62} />}<div><em>{m.camp.name}, chapter {m.index + 1}</em><h1>{won ? m.def.title : 'It ends here, this time'}</h1><p>{won ? `Finished in ${Math.max(1, Math.round(g.t / 60))} minute${g.t < 90 ? "" : "s"} on ${DIFF[g.s.diff].name}` : m.s.why}</p>{won && <div class="cwon"><Crowns n={crownsFor(g.s.diff)} s={44} class="pop" />{best < 3 && <small>{best === 1 ? 'Win it on Ruler for two crowns' : 'Win it on Legend for all three'}</small>}</div>}</div></div>
    <div class="ecols">{won ? <div class="cstory"><p>{m.def.end}</p>{over && <p class="gold">{N ? `The campaign is complete. ${N.c.name} is now open: ${N.c.line}` : 'That was the last campaign. Every age has had its story, and all of them were yours.'}</p>}</div> : <div class="cstory"><p>What helped others here:</p><ul class="todo">{m.goals.filter((G) => !m.is(G.id) && G.hint).slice(0, 3).map((G) => <li key={G.id}>{G.hint}</li>)}{g.s.diff !== 'easy' && <li>You can also try it one level easier. The story is the same.</li>}</ul></div>}
      <div class="est">{m.def.goals.filter((G) => G.bonus && m.s.shown[G.id] !== undefined).map((G) => <p class={`kv ${m.is(G.id) ? 'good' : 'dim'}`} key={G.id}><span>{G.t}</span><b>{m.is(G.id) ? 'Done' : 'Not this time'}</b></p>)}{([['Citizens', s.n.pop], ['Buildings raised', st.built], ['Enemies defeated', st.kills], ['Units lost', st.lost]] as [string, number][]).map(([a, b]) => <p class="kv" key={a}><span>{a}</span><b>{b}</b></p>)}</div></div>
    <Earned ids={s.earned.value} />
    <div class="row ctr">{won && N ? <Btn class="gold big" onClick={() => play(next!)}>{over ? `Begin ${N.c.name}` : `Next: ${N.ch.title}`}</Btn> : !won ? <Btn class="gold big" onClick={() => play(m.s.id)}>Try again</Btn> : null}{won && <Btn class="big" onClick={() => play(m.s.id)}>Play it again</Btn>}<Btn class="big" onClick={() => (hide.value = true)}>See the planet</Btn><Btn class="big" onClick={quit}>Main menu</Btn></div></section></div>;
}
void setSetting;
