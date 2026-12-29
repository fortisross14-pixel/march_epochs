// The Chronicle: one page for every finished match and campaign, and the Heirlooms they earned. Kept in two places.
import { signal } from '@preact/signals';
import { CHAPTERS } from '../data/campaign';
import type { HeirloomId } from '../data/heirlooms';
import type { Game } from '../sim/game';
import type { Difficulty } from '../sim/types';
import type { MapId, SizeId } from '../sim/world';
import { progress, type Progress } from './progress';
import { kvGet, kvPut } from './store';
export interface Page { at: number; key: string; civ: number; size: SizeId; diff: Difficulty; map?: MapId; won: boolean; by: number; end: string; min: number; age: number; mastery: string[]; camp?: string; span?: [number, number]; pic?: string; }
/** The planet a colony ship reached, and what its settlers still know. */
export interface NewWorld { seed: number; map: MapId; civ: number; mastery: string[]; at: number; }
export interface Chronicle { v: 1; pages: Page[]; heirlooms: HeirloomId[]; world?: NewWorld; }
const K = 'moe2-chronicle', MAX = 40, NONE: Chronicle = { v: 1, pages: [], heirlooms: [] };
const good = (c: unknown): c is Chronicle => !!c && (c as Chronicle).v === 1 && Array.isArray((c as Chronicle).pages) && Array.isArray((c as Chronicle).heirlooms);
const read = (): Chronicle => { try { const c = JSON.parse(localStorage.getItem(K) ?? ''); if (good(c)) return c; } catch { /* first time, or private */ } return NONE; };
export const chronicle = signal<Chronicle>(read());
function keep(c: Chronicle) { chronicle.value = c; try { localStorage.setItem(K, JSON.stringify({ ...c, pages: c.pages.map((p) => ({ ...p, pic: undefined })) })); } catch { /* private or full */ } void kvPut('chronicle', c); }
/** Two copies of the same book become one: every page once, the richer copy of each. */
export function merge(a: Chronicle, b: Chronicle): Chronicle { const P = new Map<string, Page>(); for (const p of [...a.pages, ...b.pages]) { const o = P.get(p.key); if (!o || p.at > o.at || (p.at === o.at && p.pic && !o.pic)) P.set(p.key, p); } const w = [a.world, b.world].filter((x) => !!x).sort((x, y) => y!.at - x!.at)[0]; return { v: 1, pages: [...P.values()].sort((x, y) => y.at - x.at).slice(0, MAX), heirlooms: [...new Set([...a.heirlooms, ...b.heirlooms])], ...(w ? { world: w } : {}) }; }
export const ready = kvGet<Chronicle>('chronicle').then((c) => { if (good(c)) keep(merge(chronicle.value, c)); });
const done = (p: Progress, id: string) => !!CHAPTERS().find((c) => c.id === id)?.chapters.every((x) => p.done[x.id]);
/** Everything earned so far. Campaigns finished before the Chronicle existed count too. */
export const owned = (c: Chronicle = chronicle.value, p: Progress = progress.value): HeirloomId[] => [...new Set<HeirloomId>([...c.heirlooms, ...(done(p, 'stone') ? ['ember' as const] : []), ...(done(p, 'spain') ? ['map' as const] : [])])];
export function pageOf(g: Game, at: number, pic?: string): Page { const w = g.win!, N = g.nations[g.me], camp = g.mission?.camp.id; return { at, key: camp ? `camp-${camp}` : `${g.s.seed}-${N.civ}-${g.s.size}`, civ: N.civ, size: g.s.size, diff: g.s.diff, ...(g.s.map ? { map: g.s.map } : {}), won: w.n === g.me && w.kind !== 'defeat', by: g.nations[w.n].civ, end: w.kind, min: Math.max(1, Math.round(g.t / 60)), age: N.age, mastery: [...N.mastery], ...(camp ? { camp } : {}), ...(g.s.span ? { span: g.s.span } : {}), ...(pic ? { pic } : {}) }; }
/** What this ending earns. */
export function earns(p: Page): HeirloomId[] { const o: HeirloomId[] = []; if (p.camp === 'stone' && p.won) o.push('ember'); if (p.camp === 'spain' && p.won) o.push('map'); if (!p.camp && p.won && p.end === 'diplomacy') o.push('treaty'); if (!p.camp && !p.won && p.age > 4) o.push('crown'); return o; }
/** Write the page. Gives back only the Heirlooms that are new. `had` is what was owned before the match ended. */
export function record(g: Game, had: HeirloomId[], pic?: string, at = Date.now()): HeirloomId[] {
  if (!g.win || g.s.field) return []; const p = pageOf(g, at, pic), got = earns(p), fresh = got.filter((h) => !had.includes(h)), MAPS: MapId[] = ['pangaea', 'continents', 'islands', 'ring', 'lakes'];
  const world: NewWorld | undefined = p.won && p.end === 'space' && !p.camp ? { seed: (g.s.seed * 7919 + 101) % 1e6, map: MAPS[g.s.seed % 5], civ: p.civ, mastery: p.mastery, at } : undefined;
  keep(merge(chronicle.value, { v: 1, pages: [p], heirlooms: got, ...(world ? { world } : {}) })); return fresh;
}
