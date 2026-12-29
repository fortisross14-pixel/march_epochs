// Field works: what people dig into open ground once walls stop being enough.
import { bag, type Bag } from './base';
export type FieldKind = 'trench' | 'wire' | 'trap' | 'mine' | 'canal';
export interface FieldDef { id: FieldKind; name: string; age: number; cost: Bag; work: number; hp: number; icon: string; line: string; good: string; bad: string; }
/** Costs and work are for one step of the line. Hit points are at the age it first appears. */
export const FIELDS: FieldDef[] = [
  { id: 'trench', name: 'Trench', age: 6, cost: bag({ wood: 30, stone: 10 }), work: 7, hp: 900, icon: 'trench-spade', line: 'Soldiers inside are very hard to shoot.', good: 'Guns, machine guns, tanks', bad: 'Artillery, bombers, assault troops' },
  { id: 'wire', name: 'Barbed Wire', age: 6, cost: bag({ wood: 10, iron: 25 }), work: 4, hp: 260, icon: 'barbed-wire', line: 'Enemies on foot and horse crawl through it. Yours know the gaps.', good: 'Infantry and riders', bad: 'Tanks roll over it' },
  { id: 'trap', name: 'Tank Traps', age: 7, cost: bag({ stone: 60, iron: 30 }), work: 9, hp: 700, icon: 'caltrops', line: 'Enemy vehicles cannot pass. People walk through.', good: 'Tanks, armored cars, rocket trucks', bad: 'Engineers, artillery' },
  { id: 'mine', name: 'Minefield', age: 7, cost: bag({ iron: 40, oil: 20 }), work: 6, hp: 1, icon: 'minefield', line: 'Hidden. Goes off once under the first enemy.', good: 'Anyone who did not look', bad: 'Engineers and scouts see it' },
];
/** Dug like a trench, but it carries water. Needs the Mastery. */
export const CANAL: FieldDef = { id: 'canal', name: 'Canal', age: 2, cost: bag({ wood: 5, stone: 12 }), work: 5, hp: 500, icon: 'water-drop', line: 'Farms close to it grow as well as on the best land.', good: 'Dry land', bad: 'Enemy Engineers' };
/** Where the ways of war sit on their painted sheet. */
export const WAYS = { guer: 0, ambush: 1, raid: 2, blockade: 3, jump: 4, scorch: 5, spy: 6, sabotage: 7, square: 8, volley: 9, trench: 10, wire: 11, bunker: 12, mine: 13, shield: 14, jam: 15, trap: 16 } as const;
export const FIELD: Record<FieldKind, FieldDef> = Object.fromEntries([...FIELDS, CANAL].map((f) => [f.id, f])) as Record<FieldKind, FieldDef>;
export const FIELD_IX: Record<FieldKind, number> = { trench: 1, wire: 2, trap: 3, mine: 4, canal: 5 };
export const FIELD_MAX = 110, LINE_MAX = 24, DIG_CREW = 8, ENGINEER = 2, ENG_REACH = 4;
