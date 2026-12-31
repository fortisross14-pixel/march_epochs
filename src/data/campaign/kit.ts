// Pieces the campaigns share: land colours by region and towns of a given size.
import type { Part } from '../../sim/atlas';
export const GRASS = 2, WOODS = 3, JUNGLE = 4, SAVANNA = 5, STEPPE = 6, DESERT = 7, TAIGA = 8, TUNDRA = 9, SNOW = 10;
type Bio = Part['bio'];
export const EUROPE: Bio = (_o, la, m) => (la > 62 ? (m > 0.5 ? TAIGA : TUNDRA) : la > 56 ? (m > 0.45 ? TAIGA : GRASS) : la < 40 ? (m > 0.62 ? WOODS : m > 0.32 ? GRASS : STEPPE) : m > 0.6 ? WOODS : m > 0.12 ? GRASS : STEPPE);
export const MIDSEA: Bio = (lo, la, m) => (la < 33.5 ? (m > 0.72 ? STEPPE : DESERT) : la < 37 && lo < 12 && la < 36.5 ? (m > 0.5 ? STEPPE : SAVANNA) : lo > 36 && la < 36 ? (m > 0.6 ? STEPPE : DESERT) : m > 0.62 ? WOODS : m > 0.3 ? GRASS : STEPPE);
export const TROPIC: Bio = (_o, _a, m) => (m > 0.42 ? JUNGLE : m > 0.2 ? GRASS : SAVANNA);
export const DRY: Bio = (_o, _a, m) => (m > 0.68 ? STEPPE : DESERT);
export const NORTH: Bio = (_o, la, m) => (la > 66 ? (m > 0.55 ? TUNDRA : SNOW) : la > 58 ? (m > 0.42 ? TAIGA : TUNDRA) : m > 0.5 ? WOODS : GRASS);
export const AMERICA: Bio = (lo, la, m) => (lo < -103 ? (la < 37 ? (m > 0.6 ? STEPPE : DESERT) : m > 0.6 ? TAIGA : STEPPE) : lo < -95 ? (m > 0.55 ? GRASS : STEPPE) : la > 46 ? (m > 0.4 ? TAIGA : GRASS) : m > 0.5 ? WOODS : GRASS);
/** Buildings of a grown town. Size 1 is a village, 4 a capital. */
export function town(age: number, size: 1 | 2 | 3 | 4, ...more: string[]): string {
  const b: string[] = [`farm*${size + 1}`, `lumber${size > 2 ? '*2' : ''}`, `house*${size * 2}`]; if (size > 1) b.push(`quarry${size > 3 ? '*2' : ''}`, 'barracks'); if (age > 1 && size > 1) b.push('university', 'granary', 'market'); if (age > 2) b.push('library', `mine${size > 2 ? '*2' : ''}`); if (age > 2 && size > 2) b.push('temple', 'office', 'stable'); if (age > 2 && size > 3) b.push('university', 'siegeworks'); if (age > 3 && size > 2) b.push('foundry'); if (age > 5 && size > 1) b.push('oilwell'); if (age > 5 && size > 3) b.push('refinery');
  return [...more, ...b].join(' '); // the special ones first, while there is room
}
