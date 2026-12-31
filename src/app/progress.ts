// Which campaign chapters are finished. Kept in two places, so clearing one of them does not lose the story.
import { signal } from '@preact/signals';
import { CHAPTERS } from '../data/campaign';
import type { Difficulty } from '../sim/types';
import { kvGet, kvPut } from './store';
const K = 'moe2-campaign';
export interface Progress { done: Record<string, { d: Difficulty; t: number }>; all?: boolean; diff: Difficulty; }
const RANK = { easy: 0, medium: 1, hard: 2 };
const read = (): Progress => { try { const p = JSON.parse(localStorage.getItem(K) ?? '') as Progress; if (p?.done) return p; } catch { /* first time, or private */ } return { done: {}, diff: 'easy' }; };
export const progress = signal<Progress>(read());
const keep = (p: Progress) => { progress.value = p; try { localStorage.setItem(K, JSON.stringify(p)); } catch { /* private */ } void kvPut('campaign', p); };
void kvGet<Progress>('campaign').then((p) => { if (p?.done && Object.keys(p.done).some((k) => !progress.value.done[k])) keep({ ...p, done: { ...p.done, ...progress.value.done } }); });
if (new URLSearchParams(location.search).get('campaign') === 'all') keep({ ...progress.value, all: true });
export const setDiff = (diff: Difficulty) => keep({ ...progress.value, diff });
export const openAll = (all: boolean) => keep({ ...progress.value, all });
/** One crown for Settler, two for Ruler, three for Legend. The best win counts. */
export const crownsFor = (d: Difficulty) => RANK[d] + 1;
export const crowns = (id: string, p: Progress = progress.value) => { const o = p.done[id]; return o ? crownsFor(o.d) : 0; };
export function finished(id: string, d: Difficulty, t: number) { const o = progress.value.done[id]; keep({ ...progress.value, done: { ...progress.value.done, [id]: o ? { d: RANK[d] > RANK[o.d] ? d : o.d, t: Math.min(t, o.t) } : { d, t } } }); }
/** Chapters open one after the other, and a campaign opens when the one before it is finished. */
export function unlocked(id: string): boolean { if (progress.value.all) return true; let prev = ''; for (const c of CHAPTERS()) for (const ch of c.chapters) { if (ch.id === id) return !prev || !!progress.value.done[prev] || !!progress.value.done[id]; prev = ch.id; } return false; }
export const nextOf = (id: string): string | null => { const all = CHAPTERS().flatMap((c) => c.chapters); const i = all.findIndex((x) => x.id === id); return all[i + 1]?.id ?? null; };
/** Where to go on: the first open chapter not finished yet. */
export const current = (): string => { const all = CHAPTERS().flatMap((c) => c.chapters); return (all.find((x) => !progress.value.done[x.id]) ?? all[0]).id; };
