// Small shared pieces: icons, painted tiles, costs, tooltips, buttons.
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { ADMIN, RES_DEFS, type Bag } from '../data/base';
import { CIVS } from '../data/civs';
import { faceOf } from '../data/heroes';
import { audio } from '../audio/audio';
import { VERSION } from '../app/version';
import { ICONS } from './icons.gen';
export const Icon = ({ n, s = 20, c, class: k }: { n: string; s?: number; c?: string; class?: string }) => <svg class={`ic ${k ?? ''}`} viewBox="0 0 512 512" width={s} height={s} style={{ color: c }} fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] ?? '' }} />;
const SHEET = { ages: [4, 2], res: [5, 4], orders: [4, 4], tech: [4, 4], studies: [4, 4], emblems: [5, 4], leaders: [5, 4], homelands: [5, 4], power: [5, 4], worlds: [4, 4], objects: [5, 4], commanders: [5, 4], war: [4, 4], ways: [4, 5], story: [4, 4], cast: [5, 4], masteries: [4, 3], deeds: [6, 4], answers: [4, 3], turning: [4, 4] } as const, FILE: Partial<Record<Sheet, string>> = { res: 'resources' };
export type Sheet = keyof typeof SHEET;
/** Sets that are painted on several sheets, numbered from 1. */
const PARTS: Partial<Record<Sheet, number>> = { tech: 4, studies: 2, commanders: 3, story: 4, cast: 2, masteries: 2, answers: 2 };
/** Where things sit on the painted sheets. */
export const POWER = { conquest: 0, diplomacy: 1, economy: 2, space: 3, gov: 4, decree: 14, council: 19 } as const, WORLD = { map: 0, size: 5, diff: 8, lvl: 11, win: 14, lose: 15 } as const, FATE = { heir: 8, world: 12, league: 13, book: 14, count: 15 } as const;
/** Fetch sheets early, so pictures do not pop in. */
export const warm = (...f: Sheet[]) => f.flatMap((x) => (PARTS[x] ? Array.from({ length: PARTS[x]! }, (_, k) => `${x}-${k + 1}`) : [FILE[x] ?? x])).forEach((x) => { new Image().src = `./art/${x}.webp?v=${VERSION.id}`; });
/** Nation names inside a sentence: The Inca becomes the Inca. */
export const mid = (n: string) => n.replace(/^The /, 'the ');
export const px = (v?: number | string) => (typeof v === 'number' ? `${v}px` : v);
/** A tile from the painted sheets. */
export function Art({ sheet, i, s, h, class: k, round }: { sheet: Sheet; i: number; s?: number | string; h?: number | string; class?: string; round?: boolean }) {
  const [c, r] = SHEET[sheet], per = c * r, j = i % per, url = PARTS[sheet] ? `./art/${sheet}-${Math.floor(i / per) + 1}.webp?v=${VERSION.id}` : `./art/${FILE[sheet] ?? sheet}.webp?v=${VERSION.id}`;
  return <span class={`art ${round ? 'round' : ''} ${k ?? ''}`} style={{ width: px(s), height: px(h ?? s), backgroundImage: `url(${url})`, backgroundSize: `${c * 100}% ${r * 100}%`, backgroundPosition: `${((j % c) / (c - 1)) * 100}% ${(Math.floor(j / c) / (r - 1)) * 100}%` }} />;
}
export const Res = ({ r, s = 20 }: { r: number; s?: number }) => r === ADMIN ? <Art sheet="studies" i={31} s={s} round class="rs" /> : <Art sheet="res" i={r} s={s} round class="rs" />;
export const fmt = (v: number) => { const a = Math.abs(v); return a >= 10000 ? `${(v / 1000).toFixed(a >= 100000 ? 0 : 1)}k` : String(Math.floor(v)); };
export const Cost = ({ c, have, s = 17 }: { c: Bag; have?: Bag; s?: number }) => <span class="cost">{c.map((v, i) => (v > 0 ? <span key={i} class={have && have[i] < v ? 'short' : ''} title={RES_DEFS[i].name}><Res r={i} s={s} />{fmt(v)}</span> : null))}</span>;
/** In a campaign a side can wear another colour and another face. */
let looks: Record<number, { color?: string; face?: [number, string]; cast?: number }> = {};
export const setLooks = (l: typeof looks) => { looks = l; };
const tint = (civ: number) => looks[civ]?.color ?? CIVS[civ].color;
export const Emblem = ({ civ, s = 34 }: { civ: number; s?: number }) => <span class="emblem" style={{ width: px(s), height: px(s), background: tint(civ) }}><Art sheet="emblems" i={civ} s={s} round /></span>;
/** A leader's portrait with the nation's emblem at the corner. */
export const Leader = ({ civ, s = 44, badge = true }: { civ: number; s?: number; badge?: boolean }) => <span class="leader" style={{ width: px(s), height: px(s), '--c': tint(civ) } as never}>{(looks[civ]?.cast ?? -1) >= 0 ? <Art sheet="cast" i={looks[civ].cast!} s={s} /> : looks[civ]?.face ? <Face civ={looks[civ].face![0]} name={looks[civ].face![1]} s={s} /> : <Art sheet="leaders" i={civ} s={s} />}{badge && <Emblem civ={civ} s={Math.max(18, Math.round(s * 0.36))} />}</span>;
/** A commander's painted face. */
export const Face = ({ civ, name, s = 62 }: { civ: number; name: string; s?: number | string }) => <Art sheet="commanders" i={faceOf(CIVS[civ].id, civ, name)} s={s} />;
/** A chapter's own painting, filling whatever holds it. */
export const Tale = ({ i, y = 50 }: { i: number; y?: number }) => <span class="scene tale" style={{ '--y': `${y}%` } as never}><Art sheet="story" i={i} s="100%" /></span>;
/** A wide window onto a square painting. */
export const Scene = ({ sheet, i, y = 50, class: k = '' }: { sheet: Sheet; i: number; y?: number; class?: string }) => <span class={`scene ${k}`} style={{ '--y': `${y}%` } as never}><Art sheet={sheet} i={i} s="100%" /></span>;
/** A row of cards. When they do not all fit, the wheel moves it and the edge fades. */
export function Cards({ class: k = '', children }: { class?: string; children: ComponentChildren }) {
  const r = useRef<HTMLDivElement>(null), see = () => { const e = r.current; if (e) { e.classList.toggle('more', e.scrollLeft + e.clientWidth < e.scrollWidth - 4); e.classList.toggle('less', e.scrollLeft > 4); } }; useLayoutEffect(see);
  return <div class={`cards ${k}`} ref={r} onScroll={see} onWheel={(e) => { const d = r.current!; if (d.scrollWidth > d.clientWidth + 4) { d.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); } }}>{children}</div>;
}
export const Bar = ({ k, c, h = 7 }: { k: number; c?: string; h?: number }) => <span class="bar" style={{ height: px(h) }}><i style={{ width: `${Math.max(0, Math.min(1, k)) * 100}%`, background: c }} /></span>;
export const Ring = ({ k, s, c = 'var(--mint)', w = 4 }: { k: number; s: number; c?: string; w?: number }) => { const r = (s - w) / 2, L = Math.PI * 2 * r; return <svg class="ring" width={s} height={s}><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="rgba(255,255,255,.13)" stroke-width={w} /><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={c} stroke-width={w} stroke-linecap="round" stroke-dasharray={`${L * Math.max(0, Math.min(1, k))} ${L}`} transform={`rotate(-90 ${s / 2} ${s / 2})`} /></svg>; };
// tooltip: one at a time, next to what you point at
const tip = signal<{ el: HTMLElement; body: () => ComponentChildren } | null>(null);
export const closeTip = () => { tip.value = null; };
export const withTip = (body: () => ComponentChildren) => ({ onPointerEnter: (e: PointerEvent & { currentTarget: HTMLElement }) => { if (e.pointerType !== 'touch') tip.value = { el: e.currentTarget, body }; }, onPointerLeave: () => { tip.value = null; } });
export function TipLayer({ tick }: { tick?: { value: number } }) {
  const t = tip.value, ref = useRef<HTMLDivElement>(null); void tick?.value;
  useLayoutEffect(() => { const d = ref.current; if (!d || !t) return; if (!t.el.isConnected) { tip.value = null; return; } const r = t.el.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight; let x = r.left + r.width / 2 - w / 2, y = r.top - h - 10; if (y < 8) y = r.bottom + 10; if (y + h > innerHeight - 8 || t.el.classList.contains('tech')) { y = Math.max(8, Math.min(innerHeight - h - 8, r.top)); x = r.right + 10 + w > innerWidth ? r.left - w - 10 : r.right + 10; } d.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x))}px`; d.style.top = `${y}px`; d.style.opacity = '1'; });
  return t ? <div class="tip" ref={ref}>{t.body()}</div> : null;
}
export function Btn({ children, onClick, class: k = '', disabled, tip: t, on, label }: { children?: ComponentChildren; onClick?: (e: MouseEvent) => void; class?: string; disabled?: boolean; tip?: () => ComponentChildren; on?: boolean; label?: string }) {
  return <button type="button" aria-label={label} aria-disabled={disabled} class={`btn ${k} ${disabled ? 'off' : ''} ${on ? 'on' : ''}`} onClick={(e) => { (e.currentTarget as HTMLElement).blur(); audio.unlock(); if (disabled) { audio.play('no', 0.7); return; } onClick?.(e); }} {...(t ? withTip(t) : {})}>{children}</button>;
}
/** Seconds as people say them. */
export const span = (t: number) => (t < 90 ? `${Math.max(1, Math.ceil(t))} s` : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} min`);
export const Tip = ({ t, line, k, children }: { t: ComponentChildren; line?: ComponentChildren; k?: string; children?: ComponentChildren }) => <><b class="tt">{t}{k && <kbd>{k}</kbd>}</b>{line && <p>{line}</p>}{children}</>;
