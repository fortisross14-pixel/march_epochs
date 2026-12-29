import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { AGES, effText } from '../data/base';
import { BLD } from '../data/buildings';
import { CIVS, CIV_IX } from '../data/civs';
import { MAPS, SIZES, type MapId, type SizeId } from '../sim/world';
import { DIFF, type Difficulty, type Settings as GS } from '../sim/types';
import { dropSlot, loadSlots, slots } from '../app/store';
import { unitPic } from '../app/portrait';
import { install, installNow } from '../app/install';
import { audio } from '../audio/audio';
import { Leader, Scene, WORLD, warm, Art, Btn, Emblem, Icon, fmt, px } from './bits';
import { HelpBox, SettingsBox } from './settings';
import { CampaignScreen } from './campaign';
import { current, progress } from '../app/progress';
import { chapterOf } from '../sim/mission';
void fmt;
const K = 'moe2-last'; const last = (): Partial<{ civ: string; size: SizeId; diff: Difficulty; map: MapId }> => { try { return JSON.parse(localStorage.getItem(K) ?? '{}'); } catch { return {}; } };
export function Title({ start, load, chapter, at = '' }: { start: (s: GS) => void; load: (id: string) => void; chapter: (id: string) => void; at?: '' | 'camp' }) {
  const v = useSignal<'' | 'camp' | 'new' | 'load' | 'set' | 'help' | 'about'>(at); useEffect(() => { void loadSlots(); warm('story', 'cast', 'emblems', 'leaders', 'homelands', 'worlds', 'power', 'objects', 'war', 'ways', 'commanders'); }, []); const go = (x: typeof v.value) => () => { audio.play('page'); v.value = x; }; const auto = slots.value[0];
  if (v.value === 'new') return <NewGame start={start} back={go('')} />;
  if (v.value === 'camp') return <CampaignScreen play={chapter} back={go('')} saves={slots.value} load={load} />;
  const cur = chapterOf(current())!, begun = Object.keys(progress.value.done).length > 0;
  return <div class="title"><div class="tmain"><h1>March of<br />Epochs</h1><p class="tagline">One small planet. Eight ages. Your people.</p>
    <div class="mlist">{auto && <Btn class="gold big" onClick={() => load(auto.id)}>Continue <small>{auto.name}, {auto.mission ? 'campaign' : AGES[auto.age - 1].name}</small></Btn>}<Btn class={`big ${auto ? '' : 'gold'}`} onClick={go('camp')}>Campaign <small>{begun ? `Next: ${cur.ch.title}` : 'Start here. It teaches the game.'}</small></Btn><Btn class="big" onClick={go('new')}>Single player <small>Any people, any planet</small></Btn><Btn class="big" onClick={() => start({ seed: 21, size: 'small', civ: CIV_IX[last().civ ?? 'england'] ?? 0, diff: 'easy', map: 'continents', field: true })}>Practice field <small>Build freely, pay nothing</small></Btn>{slots.value.length > 0 && <Btn class="big" onClick={go('load')}>Load</Btn>}<Btn class="big half" onClick={go('set')}>Settings</Btn><Btn class="big half" onClick={go('help')}>Controls</Btn>{install.value === 'ready' && <Btn class="big" onClick={() => void installNow()}>Install the game</Btn>}</div><button class="credit" type="button" onClick={go('about')}>Credits</button></div>
    {v.value && <div class="veil dark" onPointerDown={(e) => { if (e.target === e.currentTarget) v.value = ''; }}><section class="panel menu"><header><h2>{{ load: 'Load a game', set: 'Settings', help: 'Controls', about: 'Credits' }[v.value as 'load']}</h2><div class="sub" /><Btn class="sq close" label="Close" onClick={go('')}><Icon n="cancel" s={16} /></Btn></header><div class="body">
      {v.value === 'set' && <SettingsBox />}{v.value === 'help' && <HelpBox />}{v.value === 'about' && <div class="about"><p>Painted icons made with Gemini.</p><p>Small symbols from game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0.</p><p>Models sculpted in Blender. Fonts: Alegreya, by Juan Pablo del Peral.</p></div>}
      {v.value === 'load' && <div class="saves">{slots.value.map((s) => <div class="save" key={s.id}><Emblem civ={CIV_IX[s.civ]} s={44} /><div><b>{s.name}{(s.id === 'auto' || s.id === 'camp') && <em> · autosave</em>}</b><p>{s.mission ? 'Campaign' : AGES[s.age - 1].name} · {Math.floor(s.t / 60)} min · {DIFF[s.diff as Difficulty]?.name} · {new Date(s.at).toLocaleDateString()}</p></div><Btn class="small gold" onClick={() => load(s.id)}>Load</Btn><Btn class="small" label="Delete" onClick={() => void dropSlot(s.id)}><Icon n="trash-can" s={16} /></Btn></div>)}</div>}</div></section></div>}</div>;
}
/** In the order they are painted. */
const MAP_IDS: MapId[] = ['pangaea', 'continents', 'islands', 'ring', 'lakes'];
function NewGame({ start, back }: { start: (s: GS) => void; back: () => void }) {
  const L = last(), civ = useSignal(CIV_IX[L.civ ?? 'england'] ?? 0), size = useSignal<SizeId>(L.size ?? 'small'), diff = useSignal<Difficulty>(L.diff ?? 'easy'), map = useSignal<MapId>(L.map && MAPS[L.map] ? L.map : 'continents'), c = CIVS[civ.value];
  const go = () => { try { localStorage.setItem(K, JSON.stringify({ civ: c.id, size: size.value, diff: diff.value, map: map.value })); } catch { /* private */ } audio.play('war', 0.5); start({ seed: Math.floor(Math.random() * 1e6), size: size.value, civ: civ.value, diff: diff.value, map: map.value }); };
  const land = { small: 'Two', medium: 'Three', large: 'Four' }[size.value];
  return <div class="newg"><section class="panel"><header><h2>Choose your people</h2><div class="sub"><Btn class="small" onClick={() => { civ.value = Math.floor(Math.random() * CIVS.length); audio.play('page'); }}>Surprise me</Btn></div><Btn class="sq close" label="Back" onClick={back}><Icon n="cancel" s={16} /></Btn></header><div class="ngrid">
    <div class="civs">{CIVS.map((x, i) => <Btn key={x.id} class="civ" on={civ.value === i} onClick={() => { civ.value = i; audio.play('click'); }}><Emblem civ={i} s={44} /><b>{x.name}</b></Btn>)}</div>
    <div class="cdet" style={{ '--c': c.color } as never}><div class="chead"><Scene sheet="homelands" i={civ.value} /><div><h3>{c.name}</h3><p>{c.leader}</p></div><Leader civ={civ.value} s={150} badge={false} /></div>
      <div class="traits"><div><Icon n="village" s={24} /><p><b>{c.trait.name}</b>{effText(c.trait.eff).join(', ')}</p></div><div><Icon n="crossed-swords" s={24} /><p><b>{c.war.name}</b>{effText(c.war.eff).join(', ')}</p></div><div><Icon n={BLD[c.ub.base].icon} s={24} /><p><b>{c.ub.name}</b>{BLD[c.ub.base].name}: {effText(c.ub.eff).join(', ')}</p></div></div>
      <div class="uu">{c.units.map((u, i) => <div key={u.name}><img src={unitPic(civ.value, u.line, u.tiers[0], i)} alt="" /><b>{u.name}</b><em>{AGES[u.tiers[0] - 1].name}</em><p>{u.line2}</p></div>)}</div></div>
    <div class="opts"><h4>Planet <em>{SIZES[size.value].line}</em></h4><div class="pick p3">{(Object.keys(SIZES) as SizeId[]).map((k, i) => <Btn key={k} class="pk" on={size.value === k} onClick={() => { size.value = k; audio.play('click'); }}><Scene sheet="worlds" i={WORLD.size + i} /><b>{SIZES[k].name}</b></Btn>)}</div>
      <h4>Map</h4><div class="pick p5">{MAP_IDS.map((k, i) => <Btn key={k} class="pk" on={map.value === k} onClick={() => { map.value = k; audio.play('click'); }}><Scene sheet="worlds" i={WORLD.map + i} /><b>{MAPS[k].name}</b></Btn>)}</div><p class="mline">{map.value === 'continents' ? `${land} lands with oceans between them. Rivals overseas stay safe for a long time.` : MAPS[map.value].line}</p><h4>Difficulty</h4>{(Object.keys(DIFF) as Difficulty[]).map((k, i) => <Btn key={k} class="opt" on={diff.value === k} onClick={() => { diff.value = k; audio.play('click'); }}><Art sheet="worlds" i={WORLD.diff + i} s={52} /><span><b>{DIFF[k].name}</b><em>{DIFF[k].line}</em></span></Btn>)}<Btn class="gold big go" onClick={go}>Begin</Btn></div></div></section></div>;
}
export const Loading = ({ i }: { i: number }) => <div class="loading"><Art sheet="ages" i={i} s={260} round /><h2>{['Lighting the first fire', 'Unpacking the campfire'][i % 2]}</h2><p>Building a planet takes a moment.</p></div>;
