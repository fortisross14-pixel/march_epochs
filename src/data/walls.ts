// Walls you draw yourself: three kinds of line, and what can be set into one.
import { bag, type Bag } from './base';
export type WallKind = 'w1' | 'w2' | 'w3' | 'wgate' | 'wtower';
/** cost and work are for one step. A gate or a tower asks for its own bag at each wall level. */
export interface WallTool { id: WallKind; name: string; age: number; tech?: string; lv: number; cost: Bag; more?: Bag[]; work: number; line: string; how: string; }
export const WALL_TOOLS: WallTool[] = [
  { id: 'w1', name: 'Palisade', age: 1, lv: 1, cost: bag({ wood: 7 }), work: 3.2, line: 'A fence of sharp logs. Stops beasts and raiders.', how: 'For each step. Press on the ground and drag to draw it.' },
  { id: 'w2', name: 'Stone Wall', age: 2, tech: 'masonry', lv: 2, cost: bag({ wood: 3, stone: 12 }), work: 5.6, line: 'Only siege engines get through quickly.', how: 'For each step. Draw over a palisade to replace it.' },
  { id: 'w3', name: 'Bastion', age: 5, tech: 'castles', lv: 3, cost: bag({ wood: 8, stone: 34, iron: 8 }), work: 9, line: 'Low, thick and angled, made for cannonballs.', how: 'For each step. Draw over an older wall to replace it.' },
  { id: 'wgate', name: 'Gate', age: 1, lv: 0, cost: bag({ wood: 20 }), more: [bag({ wood: 20 }), bag({ wood: 15, stone: 25 }), bag({ wood: 25, stone: 70, iron: 20 })], work: 6, line: 'Opens for your people and your friends. Keep it guarded.', how: 'Click a piece of wall, or the gap where you want it.' },
  { id: 'wtower', name: 'Wall Tower', age: 1, lv: 0, cost: bag({ wood: 40 }), more: [bag({ wood: 40 }), bag({ wood: 20, stone: 45 }), bag({ wood: 20, stone: 110, iron: 25 })], work: 10, line: 'Archers on top of a wall. Half the price of a Watchtower.', how: 'Click a piece of your wall.' },
];
export const WALL_TOOL = Object.fromEntries(WALL_TOOLS.map((t) => [t.id, t])) as Record<WallKind, WallTool>;
export const isWallKind = (k: string): k is WallKind => k in WALL_TOOL;
export const WALL_LINE = 44, WALL_MAX = 84; // steps in one drag, pieces per city
