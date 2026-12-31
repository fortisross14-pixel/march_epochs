// Learning. Scholars sit in Universities, a Library makes the Universities of its own city better, and research takes its time.
import { TECHS } from '../data/techs';
import type { Game } from './game';
import type { Building } from './types';
import { learnK } from './turning';

/** What a Library adds to the Universities around it, before and after the printing press. */
export const SHELVES = 0.5, PRINTED = 1;
/** What each scholar adds to the speed of research, and where it stops. */
export const SCHOLAR = 0.03, SCHOLARS_MAX = 50;
export const shelves = (g: Game, b: Building) => (b.type === 'library' && b.prog >= 1 ? (g.knows(b.n, 'printing') ? PRINTED : SHELVES) * (1 + (b.lv - 1) * 0.25) : 0);
/** Which cities of a nation have a Library, and how good it is. */
export function libraries(g: Game, n: number): Map<number, number> { const m = new Map<number, number>(); for (const b of g.bldsOf[n]) if (b.type === 'library' && b.prog >= 1) m.set(b.city, Math.max(m.get(b.city) ?? 0, shelves(g, b))); return m; }
export function scholars(g: Game, n: number): number { let k = 0; for (const b of g.bldsOf[n]) if (b.prog >= 1 && (b.type === 'university' || b.type === 'lab')) k += b.workers; return k; }
/** How fast a nation learns: 1 is a tribe round a fire. */
export const studyK = (g: Game, n: number) => learnK(g, g.nations[n]) * Math.max(0.2, 1 + g.mod(n, 'research_speed') + Math.min(SCHOLARS_MAX, scholars(g, n)) * SCHOLAR);
/** Seconds this nation needs for a technology, from start to end. */
export const studyTime = (g: Game, n: number, i: number) => TECHS[i].time / studyK(g, n);
/** Scholars and libraries of one town, for its panels. */
export function campus(g: Game, city: number, n: number) { let schools = 0, people = 0; for (const b of g.bldsOf[n]) if (b.city === city && b.type === 'university' && b.prog >= 1) { schools++; people += b.workers; } return { schools, people, boost: libraries(g, n).get(city) ?? 0 }; }
