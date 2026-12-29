// Masteries: once per age a nation chooses one of three new things to do. The other two are closed for the match.
import { bag, type Bag } from './base';
export type VerbId = 'pack' | 'burn' | 'tame' | 'canal' | 'tribute' | 'selltech' | 'colony' | 'camp' | 'school' | 'vassal' | 'pilgrim' | 'hire';
/** How it is used: pick a place on the map, draw a line, open Nations, or press and it happens. 'fate' waits for a captured city. */
export type VerbUse = 'cell' | 'line' | 'nations' | 'now' | 'fate';
export interface MasteryDef { id: VerbId; age: number; name: string; act: string; line: string; how: string; cost: Bag; icon: string; use: VerbUse; rest: number; }
export const MASTERIES: MasteryDef[] = [
  { id: 'pack', age: 1, name: 'Wanderers', act: 'Move a town', line: 'Pack up a Post or Town and settle it somewhere better.', how: 'Click where it should go. The people walk there, everything they owned is paid back, and nobody is lost.', cost: bag({ food: 70, wood: 70 }), icon: 'old-wagon', use: 'cell', rest: 60 },
  { id: 'burn', age: 1, name: 'Fire Drivers', act: 'Set a fire', line: 'Burn forest to clear land, or to drive out whoever hides in it.', how: 'Click a forest near your people. Fields grow richer on the ash.', cost: bag({ food: 60, wood: 40 }), icon: 'burning-tree', use: 'cell', rest: 40 },
  { id: 'tame', age: 1, name: 'Tamers', act: 'Tame a beast', line: 'Win over wild beasts. Up to three fight for you.', how: 'Click a beast close to your people. It grows stronger with every age.', cost: bag({ food: 110 }), icon: 'wolf-head', use: 'cell', rest: 20 },
  { id: 'canal', age: 2, name: 'Canals', act: 'Dig a canal', line: 'Lead water inland. Farms beside it are as good as the best land.', how: 'Draw a line that starts at the water. Free citizens dig it.', cost: bag({ stone: 60, know: 50 }), icon: 'water-drop', use: 'line', rest: 0 },
  { id: 'tribute', age: 2, name: 'Tribute', act: 'Demand tribute', line: 'A beaten rival pays you for years instead of losing a city.', how: 'Ask an enemy you are beating, under Nations, or choose it after taking a city. They keep the city and send a fifth of their income.', cost: bag({ food: 80, know: 55 }), icon: 'coins-pile', use: 'nations', rest: 0 },
  { id: 'selltech', age: 2, name: 'Scribes', act: 'Teach for pay', line: 'Sell a technology for goods and friendship.', how: 'Open Nations and pick a pupil who knows less than you.', cost: bag({ wood: 80, know: 55 }), icon: 'scroll-quill', use: 'nations', rest: 0 },
  { id: 'colony', age: 3, name: 'Colonists', act: 'Send colonists', line: 'Found free towns beyond your city limit. They rule themselves and send you goods.', how: 'Click open land. A free town grows on its own, guards your border and trades with you.', cost: bag({ food: 150, know: 160 }), icon: 'flag-objective', use: 'cell', rest: 30 },
  { id: 'camp', age: 3, name: 'Legion Camps', act: 'Build a camp', line: 'Soldiers build camps on the march, even in enemy land.', how: 'Click near your squads. A camp feeds and heals them, and shoots at whoever comes close.', cost: bag({ wood: 140, know: 150 }), icon: 'barracks-tent', use: 'cell', rest: 15 },
  { id: 'school', age: 3, name: 'Open School', act: 'Copy a study', line: 'See what others study and copy it cheaply. They copy something from you.', how: 'Open Nations and pick what to copy.', cost: bag({ wood: 90, know: 170 }), icon: 'teacher', use: 'nations', rest: 0 },
  { id: 'vassal', age: 4, name: 'Vassals', act: 'Take a vassal', line: 'A city you take may keep its ruler, stay calm, and send you troops.', how: 'Choose it after you capture a city.', cost: bag({ food: 260, know: 320 }), icon: 'kneeling', use: 'fate', rest: 0 },
  { id: 'pilgrim', age: 4, name: 'Pilgrims', act: 'Call pilgrims', line: 'Draw citizens out of unhappy foreign towns.', how: 'Works from a Temple. Hungry, restless and warring towns lose people to you.', cost: bag({ food: 200, know: 330 }), icon: 'prayer', use: 'now', rest: 110 },
  { id: 'hire', age: 4, name: 'Free Companies', act: 'Hire a company', line: 'Hire three squads at once. They leave when the money does.', how: 'They appear at your Barracks at once and take no room, but want wages every second.', cost: bag({ iron: 160, know: 320 }), icon: 'two-coins', use: 'now', rest: 60 },
];
export const MASTERY: Record<string, MasteryDef> = Object.fromEntries(MASTERIES.map((m) => [m.id, m]));
export const MASTERY_AGES = 4;
/** The limits of each action, in one place. */
export const TAME_MAX = 3, CAMP_MAX = 3, COLONY_MAX = 2, BURN_R = 2.2, CANAL_REACH = 2.2, TRIBUTE_TIME = 360, TRIBUTE_CUT = 0.2, COMPANY = 3, VASSAL_LEVY = 80, TEACH_REST = 110, COPY_REST = 85, CAMP_R = 4;
