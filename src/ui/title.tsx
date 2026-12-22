import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { AGES, effText } from '../data/base';
import { BLD } from '../data/buildings';
import { CIVS, CIV_IX } from '../data/civs';
import { MAPS, SIZES, type MapId, type SizeId } from '../sim/world';
import { DIFF, type Difficulty, type Settings as GS } from '../sim/types';
import { dropSlot, loadSlots, slots } from '../app/store';
import { bldPic, unitPic } from '../app/portrait';
import { audio } from '../audio/audio';
import { Art, Btn, Emblem, Icon, fmt, px } from './bits';
import { HelpBox, SettingsBox } from './settings';
void fmt;
const K = 'moe2-last'; const last = (): Partial<{ civ: string; size: SizeId; diff: Difficulty; map: MapId }> => { try { return JSON.parse(localStorage.getItem(K) ?? '{}'); } catch { return {}; } };
export function Title({ start, load }: { start: (s: GS) => void; load: (id: string) => void }) {
  const v = useSignal<'' | 'new' | 'load' | 'set' | 'help' | 'about'>(''); useEffect(() => { void loadSlots(); }, []); const go = (x: typeof v.value) => () => { audio.play('page'); v.value = x; }; const auto = slots.value[0];
  if (v.value === 'new') return <NewGame start={start} back={go('')} />;
  return <div class="title"><div class="tmain"><h1>March of<br />Epochs</h1><p class="tagline">One small planet. Eight ages. Your people.</p>
    <div class="mlist">{auto && <Btn class="gold big" onClick={() => load(auto.id)}>Continue <small>{auto.name}, {AGES[auto.age - 1].name}</small></Btn>}<Btn class={`big ${auto ? '' : 'gold'}`} onClick={go('new')}>New game</Btn>{slots.value.length > 0 && <Btn class="big" onClick={go('load')}>Load</Btn>}<Btn class="big" onClick={go('set')}>Settings</Btn><Btn class="big" onClick={go('help')}>Controls</Btn></div><button class="credit" type="button" onClick={go('about')}>Credits</button></div>
    {v.value && <div class="veil dark" onPointerDown={(e) => { if (e.target === e.currentTarget) v.value = ''; }}><section class="panel menu"><header><h2>{{ load: 'Load a game', set: 'Settings', help: 'Controls', about: 'Credits' }[v.value as 'load']}</h2><div class="sub" /><Btn class="sq close" label="Close" onClick={go('')}><Icon n="cancel" s={16} /></Btn></header><div class="body">
      {v.value === 'set' && <SettingsBox />}{v.value === 'help' && <HelpBox />}{v.value === 'about' && <div class="about"><p>Painted icons made with Gemini.</p><p>Small symbols from game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0.</p><p>Models sculpted in Blender. Fonts: Alegreya, by Juan Pablo del Peral.</p></div>}
      {v.value === 'load' && <div class="saves">{slots.value.map((s) => <div class="save" key={s.id}><Emblem civ={CIV_IX[s.civ]} s={44} /><div><b>{s.name}{s.id === 'auto' && <em> · autosave</em>}</b><p>{AGES[s.age - 1].name} · {Math.floor(s.t / 60)} min · {DIFF[s.diff as Difficulty]?.name} · {new Date(s.at).toLocaleDateString()}</p></div><Btn class="small gold" onClick={() => load(s.id)}>Load</Btn><Btn class="small" label="Delete" onClick={() => void dropSlot(s.id)}><Icon n="trash-can" s={16} /></Btn></div>)}</div>}</div></section></div>}</div>;
}
/** A tiny globe that shows how the land lies. */
function MapPic({ k, n }: { k: MapId; n: number }) {
  const L = '#9dbb5c'; return <svg class="mp" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><defs><clipPath id="gl"><circle cx="20" cy="20" r="18" /></clipPath></defs><circle cx="20" cy="20" r="18" fill={k === 'lakes' ? L : '#3f8fa8'} /><g clip-path="url(#gl)" fill={L}>
    {k === 'pangaea' && <path d="M8 13q6-8 15-5 11 2 10 12 1 9-8 11-7 5-12-1-9-6-5-17z" />}
    {k === 'continents' && ([[11, 15, 8, 10], [29, 22, 8, 11], [20, 34, 9, 4.5], [24, 6, 6, 4]] as const).slice(0, n).map(([x, y, a, b], i) => <ellipse key={i} cx={x} cy={y} rx={a} ry={b} transform={`rotate(${i * 25 - 15} ${x} ${y})`} />)}
    {k === 'islands' && ([[10, 13, 4], [21, 8, 3], [30, 15, 4], [18, 20, 4.4], [9, 25, 3], [27, 27, 4.2], [17, 32, 3.2], [34, 23, 2]] as const).map(([x, y, q], i) => <circle key={i} cx={x} cy={y} r={q} />)}
    {k === 'ring' && <circle cx="20" cy="20" r="11.5" fill="none" stroke={L} stroke-width="7" />}</g>
    {k === 'lakes' && <g fill="#3f8fa8" clip-path="url(#gl)">{([[12, 13, 3.4], [26, 11, 2.6], [30, 23, 3.6], [18, 24, 2.8], [13, 32, 2.4], [25, 33, 2.2]] as const).map(([x, y, q], i) => <ellipse key={i} cx={x} cy={y} rx={q * 1.3} ry={q} />)}</g>}<circle cx="20" cy="20" r="18" fill="none" stroke="rgba(255,240,200,.35)" /></svg>;
}
function NewGame({ start, back }: { start: (s: GS) => void; back: () => void }) {
  const L = last(), civ = useSignal(CIV_IX[L.civ ?? 'england'] ?? 0), size = useSignal<SizeId>(L.size ?? 'small'), diff = useSignal<Difficulty>(L.diff ?? 'easy'), map = useSignal<MapId>(L.map && MAPS[L.map] ? L.map : 'continents'), c = CIVS[civ.value];
  const go = () => { try { localStorage.setItem(K, JSON.stringify({ civ: c.id, size: size.value, diff: diff.value, map: map.value })); } catch { /* private */ } audio.play('war', 0.5); start({ seed: Math.floor(Math.random() * 1e6), size: size.value, civ: civ.value, diff: diff.value, map: map.value }); };
  const land = { small: 'Two', medium: 'Three', large: 'Four' }[size.value];
  return <div class="newg"><section class="panel"><header><h2>Choose your people</h2><div class="sub"><Btn class="small" onClick={() => { civ.value = Math.floor(Math.random() * CIVS.length); audio.play('page'); }}>Surprise me</Btn></div><Btn class="sq close" label="Back" onClick={back}><Icon n="cancel" s={16} /></Btn></header><div class="ngrid">
    <div class="civs">{CIVS.map((x, i) => <Btn key={x.id} class="civ" on={civ.value === i} onClick={() => { civ.value = i; audio.play('click'); }}><Emblem civ={i} s={44} /><b>{x.name}</b></Btn>)}</div>
    <div class="cdet" style={{ '--c': c.color } as never}><div class="chead"><div><h3>{c.name}</h3><p>{c.leader}</p></div><img src={bldPic(civ.value, 'temple', 4)} alt="" /></div>
      <div class="traits"><div><Icon n="village" s={24} /><p><b>{c.trait.name}</b>{effText(c.trait.eff).join(', ')}</p></div><div><Icon n="crossed-swords" s={24} /><p><b>{c.war.name}</b>{effText(c.war.eff).join(', ')}</p></div><div><Icon n={BLD[c.ub.base].icon} s={24} /><p><b>{c.ub.name}</b>{BLD[c.ub.base].name}: {effText(c.ub.eff).join(', ')}</p></div></div>
      <div class="uu">{c.units.map((u, i) => <div key={u.name}><img src={unitPic(civ.value, u.line, u.tiers[0], i)} alt="" /><b>{u.name}</b><em>{AGES[u.tiers[0] - 1].name}</em><p>{u.line2}</p></div>)}</div></div>
    <div class="opts"><h4>Planet <em>{SIZES[size.value].line}</em></h4><div class="pick p3">{(Object.keys(SIZES) as SizeId[]).map((k, i) => <Btn key={k} class="pk" on={size.value === k} onClick={() => { size.value = k; audio.play('click'); }}><span class="pl" style={{ width: px(22 + i * 8), height: px(22 + i * 8) }} /><b>{SIZES[k].name}</b></Btn>)}</div>
      <h4>Map</h4><div class="pick p5">{(Object.keys(MAPS) as MapId[]).map((k) => <Btn key={k} class="pk" on={map.value === k} onClick={() => { map.value = k; audio.play('click'); }}><MapPic k={k} n={{ small: 2, medium: 3, large: 4 }[size.value]} /><b>{MAPS[k].name}</b></Btn>)}</div><p class="mline">{map.value === 'continents' ? `${land} lands with oceans between them. Rivals overseas stay safe for a long time.` : MAPS[map.value].line}</p><h4>Difficulty</h4>{(Object.keys(DIFF) as Difficulty[]).map((k, i) => <Btn key={k} class="opt" on={diff.value === k} onClick={() => { diff.value = k; audio.play('click'); }}><span class="sk">{Array.from({ length: i + 1 }, (_, j) => <Icon key={j} n="crossed-swords" s={17} />)}</span><span><b>{DIFF[k].name}</b><em>{DIFF[k].line}</em></span></Btn>)}<Btn class="gold big go" onClick={go}>Begin</Btn></div></div></section></div>;
}
export const Loading = ({ i }: { i: number }) => <div class="loading"><Art sheet="ages" i={i} s={260} round /><h2>{['Lighting the first fire', 'Unpacking the campfire'][i % 2]}</h2><p>Building a planet takes a moment.</p></div>;
