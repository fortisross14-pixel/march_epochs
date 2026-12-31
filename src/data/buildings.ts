import { bag, type Bag, type Eff } from './base';
import type { Line } from './units';

export type Need = 'flat' | 'forest' | 'rock' | 'ore' | 'oil' | 'coast' | 'rare' | 'game' | 'farm';
export type BCat = 'front' | 'wall' | 'works' | 'economy' | 'city' | 'military' | 'wonder';
export interface BuildingDef {
  id: string; name: string; cat: BCat; age: number; cost: Bag; time: number; hp: number; line: string; icon: string;
  need: Need; res?: number; slots?: number; rate?: number; trains?: Line[]; eff?: Eff; perCity?: number; perNation?: number; unique?: boolean;
  tech?: string; attack?: number; range?: number; popCap?: number; border?: number; key?: string;
  /** Smallest settlement that can hold it: 1 post, 2 town, 3 city. */
  lvl?: 1 | 2 | 3; capital?: boolean; proj?: string;
}
const B: BuildingDef[] = [
  { id: 'city', name: 'City Center', cat: 'city', age: 1, cost: bag({}), time: 12, hp: 1500, line: 'Heart of a city. Lose the last one and you lose.', icon: 'village', need: 'flat', trains: ['scout', 'settler'], attack: 14, range: 5, popCap: 12, border: 7 },
  // Economy
  { id: 'hunt', name: 'Hunting Camp', cat: 'economy', age: 1, cost: bag({ wood: 30 }), time: 9, hp: 220, line: 'Food from game and berries near woods.', icon: 'meat', need: 'game', res: 0, slots: 4, rate: 0.66, key: 'H' },
  { id: 'farm', name: 'Farm', cat: 'economy', age: 1, cost: bag({ wood: 55 }), time: 11, hp: 260, line: 'Steady food. Best on green land.', icon: 'wheat', need: 'farm', res: 0, slots: 5, rate: 0.78, tech: 'farming', key: 'F' },
  { id: 'lumber', name: 'Lumber Camp', cat: 'economy', age: 1, cost: bag({ wood: 30 }), time: 9, hp: 260, line: 'Wood from nearby forest.', icon: 'wood-axe', need: 'forest', res: 1, slots: 5, rate: 0.68, key: 'L' },
  { id: 'quarry', name: 'Quarry', cat: 'economy', age: 1, cost: bag({ wood: 45 }), time: 11, hp: 320, line: 'Stone from rocky ground.', icon: 'mining', need: 'rock', res: 2, slots: 5, rate: 0.55, key: 'Q' },
  { id: 'mine', name: 'Iron Mine', cat: 'economy', age: 3, cost: bag({ wood: 90, stone: 40 }), time: 16, hp: 380, line: 'Iron from ore veins in the hills.', icon: 'ore', need: 'ore', res: 4, slots: 5, rate: 0.55, key: 'I' },
  { id: 'oilwell', name: 'Oil Well', cat: 'economy', age: 6, cost: bag({ wood: 160, iron: 140 }), time: 20, hp: 420, line: 'Oil from seeps on land.', icon: 'oil-pump', need: 'oil', res: 5, slots: 5, rate: 0.65, key: 'O' },
  { id: 'market', name: 'Market', cat: 'economy', age: 2, cost: bag({ wood: 120, stone: 30 }), time: 18, hp: 420, line: 'Two trade routes, and an exchange.', icon: 'trade', need: 'flat', perCity: 1, eff: { routes: 2 }, key: 'M', lvl: 2 },
  { id: 'post', name: 'Trading House', cat: 'economy', age: 1, cost: bag({ wood: 60 }), time: 12, hp: 260, line: 'Claims a rare resource and its bonus.', icon: 'swap-bag', need: 'rare', key: 'R' },
  { id: 'granary', name: 'Mill', cat: 'works', age: 2, cost: bag({ wood: 110, stone: 40 }), time: 16, hp: 400, line: '+12% food, room for four, and better farming to study.', icon: 'windmill', need: 'flat', perCity: 1, eff: { rate_food: 0.12 }, popCap: 4, key: 'G', lvl: 2 },
  { id: 'foundry', name: 'Foundry', cat: 'works', age: 4, cost: bag({ wood: 180, stone: 120 }), time: 22, hp: 480, line: '+12% wood, stone and iron. Studies better tools.', icon: 'anvil-impact', need: 'flat', perCity: 1, eff: { rate_wood: 0.12, rate_stone: 0.12, rate_iron: 0.12 }, tech: 'guilds', key: 'N', lvl: 2 },
  { id: 'refinery', name: 'Refinery', cat: 'works', age: 6, cost: bag({ stone: 220, iron: 260 }), time: 26, hp: 560, line: '+20% oil, +6% everything. Studies new materials.', icon: 'refinery', need: 'flat', perCity: 1, perNation: 3, eff: { rate_oil: 0.2, rate_all: 0.06 }, tech: 'petroleum', key: 'Y', lvl: 2 },
  { id: 'office', name: 'Office', cat: 'works', age: 2, cost: bag({ wood: 90, stone: 40 }), time: 16, hp: 380, line: 'Officials gather administration, and keep the army fed for less.', icon: 'quill-ink', need: 'flat', res: 6, slots: 4, rate: 0.08, trains: ['spy'], perCity: 1, tech: 'writing', key: 'J', lvl: 2 },
  { id: 'university', name: 'University', cat: 'works', age: 2, cost: bag({ wood: 100, stone: 60 }), time: 18, hp: 480, line: 'Put scholars in it. They gather knowledge, and each one makes research faster.', icon: 'graduate-cap', need: 'flat', res: 3, slots: 5, rate: 0.5, perCity: 3, tech: 'writing', key: 'U', lvl: 2 },
  { id: 'library', name: 'Library', cat: 'works', age: 3, cost: bag({ wood: 160, stone: 130, know: 60 }), time: 22, hp: 420, line: '+50% knowledge from the Universities of this city. Nobody works in it.', icon: 'bookshelf', need: 'flat', perCity: 1, tech: 'philosophy', key: 'K', lvl: 2 },
  { id: 'lab', name: 'Laboratory', cat: 'works', age: 6, cost: bag({ stone: 420, know: 700, iron: 420 }), time: 40, hp: 620, line: 'Secret projects: submarines, missiles, the atom, space.', icon: 'microscope', need: 'flat', trains: ['hack'], res: 3, slots: 4, rate: 0.8, perCity: 1, perNation: 2, tech: 'electricity', key: 'V', lvl: 3 },
  // City
  { id: 'house', name: 'Homes', cat: 'city', age: 1, cost: bag({ wood: 65 }), time: 11, hp: 260, line: 'Room for eight more people. They come by themselves while there is food.', icon: 'house', need: 'flat', popCap: 8, key: 'E' },
  { id: 'temple', name: 'Temple', cat: 'city', age: 2, cost: bag({ wood: 80, stone: 90 }), time: 20, hp: 520, line: 'Wider borders, faster growth.', icon: 'temple-gate', need: 'flat', perCity: 1, border: 2, eff: { pop_growth: 0.1, morale: 0.02 }, key: 'T', lvl: 2 },
  { id: 'palace', name: 'Palace', cat: 'city', age: 2, cost: bag({ wood: 220, stone: 260, admin: 40 }), time: 38, hp: 1100, line: 'Choose a government, issue decrees, call a council.', icon: 'throne-king', need: 'flat', perNation: 1, border: 1, eff: { rate_admin: 0.15, relations: 3 }, tech: 'kingship', key: 'P', lvl: 3, capital: true },
  // Military
  { id: 'barracks', name: 'Barracks', cat: 'military', age: 1, cost: bag({ wood: 90 }), time: 15, hp: 520, line: 'Trains spears, swords and ranged troops.', icon: 'crossed-swords', need: 'flat', trains: ['inf', 'sword', 'ranged', 'eng', 'guer'], key: 'B', lvl: 2 },
  { id: 'stable', name: 'Stables', cat: 'military', age: 1, cost: bag({ wood: 120 }), time: 17, hp: 520, line: 'Trains heavy and light riders, one day tanks.', icon: 'horseshoe', need: 'flat', trains: ['cav', 'light'], tech: 'taming', key: 'C', lvl: 2 },
  { id: 'siegeworks', name: 'Siege Works', cat: 'military', age: 2, cost: bag({ wood: 150, stone: 60 }), time: 20, hp: 520, line: 'Builds siege engines and supply wagons.', icon: 'catapult', need: 'flat', trains: ['siege', 'supply'], tech: 'chariots', key: 'S', lvl: 2 },
  { id: 'tower', name: 'Watchtower', cat: 'military', age: 2, cost: bag({ wood: 50, stone: 90 }), time: 16, hp: 700, line: 'Fires on enemies. Sees far.', icon: 'watchtower', need: 'flat', tech: 'masonry', attack: 13, range: 5, key: 'W' },
  { id: 'fort', name: 'Fort', cat: 'military', age: 4, cost: bag({ wood: 180, stone: 320 }), time: 32, hp: 1800, line: 'Pushes borders out and holds them.', icon: 'castle', need: 'flat', tech: 'castles', attack: 16, range: 5.6, border: 4, perCity: 1, key: 'Z' },
  { id: 'dock', name: 'Harbor', cat: 'military', age: 2, cost: bag({ wood: 140 }), time: 20, hp: 520, line: 'Fishing now, warships from the Classical Age.', icon: 'harbor-dock', need: 'coast', res: 0, slots: 4, rate: 0.7, trains: ['ship', 'capital', 'sub', 'carrier'], perCity: 1, key: 'D' },
  { id: 'airbase', name: 'Airbase', cat: 'military', age: 7, cost: bag({ stone: 260, iron: 320 }), time: 28, hp: 620, line: 'Home to six aircraft. They must return to land.', icon: 'control-tower', need: 'flat', trains: ['fighter', 'bomber', 'para', 'drone'], tech: 'flight', key: 'A', lvl: 2 },
  { id: 'silo', name: 'Missile Silo', cat: 'military', age: 7, cost: bag({ stone: 500, iron: 700, oil: 400 }), time: 45, hp: 700, line: 'Stores missiles your Laboratory has designed.', icon: 'missile-launcher', need: 'flat', trains: ['missile', 'nuke'], tech: 'atom', perNation: 2, key: 'X', lvl: 2 },
  { id: 'shield', name: 'Shield Post', cat: 'front', age: 8, cost: bag({ know: 400, iron: 380, oil: 220 }), time: 24, hp: 1300, line: 'Soaks up most shots fired into its dome, and one missile. It empties, then fills up again. Drones and Hackers get past it.', icon: 'energy-shield', need: 'flat', range: 4.2, perCity: 2 },
  { id: 'bunker', name: 'Bunker', cat: 'front', age: 7, cost: bag({ stone: 320, iron: 160 }), time: 20, hp: 1500, line: 'Machine guns behind concrete. Troops beside it are covered. Bullets hardly scratch it.', icon: 'bunker', need: 'flat', attack: 15, range: 4.6, perCity: 4 },
  { id: 'wall', name: 'Wall', cat: 'wall', age: 1, cost: bag({}), time: 0, hp: 420, line: 'Part of the town wall. Order walls from the town itself.', icon: 'stone-wall', need: 'flat' },
  { id: 'gate', name: 'Gate', cat: 'wall', age: 1, cost: bag({}), time: 0, hp: 330, line: 'Opens for your people and your friends. The weakest point.', icon: 'medieval-gate', need: 'flat' },
  { id: 'wtower', name: 'Wall Tower', cat: 'wall', age: 1, cost: bag({}), time: 0, hp: 520, line: 'Archers on top of the wall.', icon: 'watchtower', need: 'flat', attack: 9, range: 4.6 },
  { id: 'camp', name: 'Legion Camp', cat: 'wall', age: 3, cost: bag({}), time: 0, hp: 620, line: 'Feeds and heals your troops, and shoots at whoever comes close.', icon: 'barracks-tent', need: 'flat', attack: 10, range: 4 },
  // Victory buildings
  { id: 'un', name: 'United Nations', cat: 'wonder', age: 7, cost: bag({ stone: 1200, know: 1500, iron: 600 }), time: 75, hp: 1500, line: 'Opens elections for President of the planet.', icon: 'peace-dove', need: 'flat', tech: 'treaty', unique: true, eff: { relations: 8 }, lvl: 3 },
  { id: 'stock', name: 'Stock Exchange', cat: 'wonder', age: 7, cost: bag({ stone: 700, know: 900, iron: 500 }), time: 60, hp: 1000, line: 'Makes the economic victory much easier.', icon: 'chart', need: 'flat', tech: 'global', perNation: 1, eff: { trade: 0.25, routes: 2 }, lvl: 3 },
  { id: 'space', name: 'Space Center', cat: 'wonder', age: 7, cost: bag({ stone: 1200, know: 1800, iron: 1500, oil: 900 }), time: 75, hp: 1200, line: 'Builds the colony ship.', icon: 'rocket', need: 'flat', proj: 'spaceflight', perNation: 1, lvl: 3 },
  // Wonders: one of each on the planet
  { id: 'w_circle', name: 'Great Circle', cat: 'wonder', age: 1, cost: bag({ wood: 120, stone: 220 }), time: 50, hp: 700, line: 'People gather where the stones stand.', icon: 'stone-block', need: 'flat', unique: true, border: 2, eff: { pop_growth: 0.2, rate_food: 0.06 }, lvl: 3 },
  { id: 'w_pyramid', name: 'Great Pyramid', cat: 'wonder', age: 2, cost: bag({ wood: 200, stone: 520 }), time: 65, hp: 1200, line: 'Nobody who sees it stays unconvinced.', icon: 'great-pyramid', need: 'flat', unique: true, eff: { build_speed: 0.2, rate_all: 0.05, city_limit: 1 }, lvl: 3 },
  { id: 'w_arena', name: 'Grand Arena', cat: 'wonder', age: 3, cost: bag({ wood: 350, stone: 650, iron: 200 }), time: 70, hp: 1200, line: 'Seats for fifty thousand opinions.', icon: 'ancient-columns', need: 'flat', unique: true, eff: { pop_cap: 15, morale: 0.12, train_speed: 0.12 }, lvl: 3 },
  { id: 'w_cathedral', name: 'High Cathedral', cat: 'wonder', age: 4, cost: bag({ wood: 500, stone: 1000, know: 300 }), time: 75, hp: 1200, line: 'Four generations of patience.', icon: 'byzantin-temple', need: 'flat', unique: true, eff: { rate_know: 0.2, relations: 6, border: 1 }, lvl: 3 },
  { id: 'w_palace', name: 'Garden Palace', cat: 'wonder', age: 5, cost: bag({ wood: 700, stone: 1300, know: 600 }), time: 80, hp: 1200, line: 'Every envoy leaves impressed.', icon: 'indian-palace', need: 'flat', unique: true, eff: { trade: 0.3, relations: 10, votes: 0.1 }, lvl: 3 },
  { id: 'w_tower', name: 'Iron Tower', cat: 'wonder', age: 6, cost: bag({ stone: 700, know: 900, iron: 1600 }), time: 85, hp: 1200, line: 'Built to be temporary. It wasn’t.', icon: 'tv-tower', need: 'flat', unique: true, eff: { rate_all: 0.08, research_speed: 0.15, sight: 2 }, lvl: 3 },
];
export const BUILDINGS = B;
export const BLD: Record<string, BuildingDef> = Object.fromEntries(B.map((b) => [b.id, b]));
export const SPACE_PARTS = [
  { name: 'Launch Engines', cost: bag({ know: 2100, iron: 2100, oil: 2100 }), time: 60, icon: 'rocket-thruster' },
  { name: 'Habitat Ring', cost: bag({ know: 2500, iron: 2800, stone: 1400 }), time: 60, icon: 'habitat-dome' },
  { name: 'Living Garden', cost: bag({ know: 2800, food: 4600, wood: 1600 }), time: 60, icon: 'greenhouse' },
  { name: 'Colony Crew', cost: bag({ know: 3200, food: 3900, oil: 1800 }), time: 60, icon: 'astronaut-helmet' },
];
export const SPACE_FLIGHT = 100;

export const LEVELS = [
  { name: 'Post', line: 'Gathers, guards and claims land.', cost: bag({}), time: 0, pop: 0, cap: 7, hp: 0.6, border: -0.6 },
  { name: 'Town', line: 'Opens barracks, markets, temples and universities.', cost: bag({ wood: 140, stone: 50, admin: 25 }), time: 24, pop: 5, cap: 12, hp: 1, border: 0 },
  { name: 'City', line: 'Opens the palace, laboratories and wonders.', cost: bag({ wood: 320, stone: 240, admin: 60 }), time: 40, pop: 12, cap: 20, hp: 1.3, border: 0.8 },
] as const;
export const BUILD_K = 2.6;
/** Construction is counted in builder-seconds: one builder does one a second. Wonders are the work of a generation. */
export const workOf = (d: BuildingDef) => Math.round(d.time * (d.cat === 'wonder' ? 14 : BUILD_K));
export const crewOf = (d: BuildingDef) => (d.cat === 'wonder' ? 10 : d.time >= 26 ? 6 : d.time >= 15 ? 4 : 3);
export const GROW_CREW = 5, SETTLERS = 2;
export const AIR_ROOM = 6, CARRIER_ROOM = 4;
