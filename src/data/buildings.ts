import { bag, type Bag, type Eff } from './base';
import type { Line } from './units';

export type Need = 'flat' | 'forest' | 'rock' | 'ore' | 'oil' | 'coast' | 'rare' | 'game' | 'farm';
export type BCat = 'economy' | 'city' | 'military' | 'wonder';
export interface BuildingDef {
  id: string; name: string; cat: BCat; age: number; cost: Bag; time: number; hp: number; line: string; icon: string;
  need: Need; res?: number; slots?: number; rate?: number; trains?: Line[]; eff?: Eff; perCity?: number; perNation?: number; unique?: boolean;
  tech?: string; attack?: number; range?: number; popCap?: number; border?: number; key?: string;
}
const B: BuildingDef[] = [
  { id: 'city', name: 'City Center', cat: 'city', age: 1, cost: bag({}), time: 12, hp: 1500, line: 'Heart of a city. Lose the last one and you lose.', icon: 'village', need: 'flat', trains: ['scout', 'settler'], attack: 14, range: 5, popCap: 12, border: 7 },
  // Economy
  { id: 'hunt', name: 'Hunting Camp', cat: 'economy', age: 1, cost: bag({ wood: 30 }), time: 9, hp: 220, line: 'Food from game and berries near woods.', icon: 'meat', need: 'game', res: 0, slots: 4, rate: 0.66, key: 'H' },
  { id: 'farm', name: 'Farm', cat: 'economy', age: 1, cost: bag({ wood: 55 }), time: 11, hp: 260, line: 'Steady food. Best on green land.', icon: 'wheat', need: 'farm', res: 0, slots: 5, rate: 0.78, tech: 'farming', key: 'F' },
  { id: 'lumber', name: 'Lumber Camp', cat: 'economy', age: 1, cost: bag({ wood: 30 }), time: 9, hp: 260, line: 'Wood from nearby forest.', icon: 'wood-axe', need: 'forest', res: 1, slots: 5, rate: 0.68, key: 'L' },
  { id: 'quarry', name: 'Quarry', cat: 'economy', age: 1, cost: bag({ wood: 45 }), time: 11, hp: 320, line: 'Stone from rocky ground.', icon: 'mining', need: 'rock', res: 2, slots: 5, rate: 0.55, key: 'Q' },
  { id: 'library', name: 'Library', cat: 'economy', age: 2, cost: bag({ wood: 90, stone: 50 }), time: 18, hp: 400, line: 'Scholars gather knowledge.', icon: 'bookshelf', need: 'flat', res: 3, slots: 5, rate: 0.49, perCity: 2, key: 'K' },
  { id: 'mine', name: 'Iron Mine', cat: 'economy', age: 3, cost: bag({ wood: 90, stone: 40 }), time: 16, hp: 380, line: 'Iron from ore veins in the hills.', icon: 'ore', need: 'ore', res: 4, slots: 5, rate: 0.55, key: 'I' },
  { id: 'oilwell', name: 'Oil Well', cat: 'economy', age: 6, cost: bag({ wood: 160, iron: 140 }), time: 20, hp: 420, line: 'Oil from seeps on land.', icon: 'oil-pump', need: 'oil', res: 5, slots: 5, rate: 0.65, key: 'O' },
  { id: 'market', name: 'Market', cat: 'economy', age: 2, cost: bag({ wood: 120, stone: 30 }), time: 18, hp: 420, line: 'Two trade routes, and an exchange.', icon: 'trade', need: 'flat', perCity: 1, eff: { routes: 2 }, key: 'M' },
  { id: 'post', name: 'Trading Post', cat: 'economy', age: 1, cost: bag({ wood: 60 }), time: 12, hp: 260, line: 'Claims a rare resource and its bonus.', icon: 'swap-bag', need: 'rare', key: 'R' },
  { id: 'granary', name: 'Granary', cat: 'economy', age: 2, cost: bag({ wood: 110, stone: 40 }), time: 16, hp: 400, line: '+12% food and room for 4 more people.', icon: 'granary', need: 'flat', perCity: 1, eff: { rate_food: 0.12 }, popCap: 4, key: 'G' },
  { id: 'foundry', name: 'Foundry', cat: 'economy', age: 4, cost: bag({ wood: 180, stone: 120 }), time: 22, hp: 480, line: '+12% wood, stone and iron.', icon: 'anvil-impact', need: 'flat', perCity: 1, eff: { rate_wood: 0.12, rate_stone: 0.12, rate_iron: 0.12 }, tech: 'guilds', key: 'N' },
  { id: 'refinery', name: 'Refinery', cat: 'economy', age: 6, cost: bag({ stone: 220, iron: 260 }), time: 26, hp: 560, line: '+20% oil, +8% everything else.', icon: 'refinery', need: 'flat', perCity: 1, perNation: 3, eff: { rate_oil: 0.2, rate_all: 0.06 }, tech: 'petroleum', key: 'Y' },
  // City
  { id: 'house', name: 'Homes', cat: 'city', age: 1, cost: bag({ wood: 65 }), time: 11, hp: 260, line: 'Room for eight more people.', icon: 'house', need: 'flat', popCap: 8, key: 'E' },
  { id: 'temple', name: 'Temple', cat: 'city', age: 2, cost: bag({ wood: 80, stone: 90 }), time: 20, hp: 520, line: 'Wider borders, faster growth.', icon: 'temple-gate', need: 'flat', perCity: 1, border: 2, eff: { pop_growth: 0.1, morale: 0.02 }, key: 'T' },
  // Military
  { id: 'barracks', name: 'Barracks', cat: 'military', age: 1, cost: bag({ wood: 90 }), time: 15, hp: 520, line: 'Trains infantry, ranged troops and generals.', icon: 'crossed-swords', need: 'flat', trains: ['inf', 'ranged', 'general'], key: 'B' },
  { id: 'stable', name: 'Stables', cat: 'military', age: 1, cost: bag({ wood: 120 }), time: 17, hp: 520, line: 'Trains cavalry, and one day tanks.', icon: 'horseshoe', need: 'flat', trains: ['cav'], tech: 'taming', key: 'C' },
  { id: 'siegeworks', name: 'Siege Works', cat: 'military', age: 2, cost: bag({ wood: 150, stone: 60 }), time: 20, hp: 520, line: 'Builds siege engines and supply wagons.', icon: 'catapult', need: 'flat', trains: ['siege', 'supply'], tech: 'chariots', key: 'S' },
  { id: 'tower', name: 'Watchtower', cat: 'military', age: 2, cost: bag({ wood: 50, stone: 90 }), time: 16, hp: 700, line: 'Fires on enemies. Sees far.', icon: 'watchtower', need: 'flat', tech: 'masonry', attack: 13, range: 5, key: 'W' },
  { id: 'fort', name: 'Fort', cat: 'military', age: 4, cost: bag({ wood: 180, stone: 320 }), time: 32, hp: 1800, line: 'Pushes borders out and holds them.', icon: 'castle', need: 'flat', tech: 'castles', attack: 16, range: 5.6, border: 4, trains: ['general'], perCity: 1, key: 'Z' },
  { id: 'dock', name: 'Harbor', cat: 'military', age: 2, cost: bag({ wood: 140 }), time: 20, hp: 520, line: 'Fishing now, warships from the Classical Age.', icon: 'harbor-dock', need: 'coast', res: 0, slots: 4, rate: 0.7, trains: ['ship'], perCity: 1, key: 'D' },
  { id: 'airbase', name: 'Airbase', cat: 'military', age: 7, cost: bag({ stone: 260, iron: 320 }), time: 28, hp: 620, line: 'Launches fighters and bombers.', icon: 'control-tower', need: 'flat', trains: ['fighter', 'bomber'], tech: 'flight', key: 'A' },
  { id: 'silo', name: 'Missile Silo', cat: 'military', age: 7, cost: bag({ stone: 500, iron: 700, oil: 400 }), time: 45, hp: 700, line: 'Builds atomic missiles. Needs uranium.', icon: 'missile-launcher', need: 'flat', trains: ['nuke'], tech: 'atom', perNation: 1, key: 'X' },
  // Victory buildings
  { id: 'un', name: 'United Nations', cat: 'wonder', age: 7, cost: bag({ stone: 1200, know: 1500, iron: 600 }), time: 75, hp: 1500, line: 'Opens elections for President of the planet.', icon: 'peace-dove', need: 'flat', tech: 'treaty', unique: true, eff: { relations: 8 } },
  { id: 'stock', name: 'Stock Exchange', cat: 'wonder', age: 7, cost: bag({ stone: 700, know: 900, iron: 500 }), time: 60, hp: 1000, line: 'Needed for the economic victory.', icon: 'chart', need: 'flat', tech: 'global', perNation: 1, eff: { trade: 0.25, routes: 2 } },
  { id: 'space', name: 'Space Center', cat: 'wonder', age: 8, cost: bag({ stone: 1200, know: 1800, iron: 1500, oil: 900 }), time: 75, hp: 1200, line: 'Builds the colony ship.', icon: 'rocket', need: 'flat', tech: 'rocketry', perNation: 1 },
  // Wonders: one of each on the planet
  { id: 'w_circle', name: 'Great Circle', cat: 'wonder', age: 1, cost: bag({ wood: 120, stone: 220 }), time: 50, hp: 700, line: 'People gather where the stones stand.', icon: 'stone-block', need: 'flat', unique: true, border: 2, eff: { pop_growth: 0.2, rate_food: 0.06 } },
  { id: 'w_pyramid', name: 'Great Pyramid', cat: 'wonder', age: 2, cost: bag({ wood: 200, stone: 520 }), time: 65, hp: 1200, line: 'Nobody who sees it stays unconvinced.', icon: 'great-pyramid', need: 'flat', unique: true, eff: { build_speed: 0.2, rate_all: 0.05, city_limit: 1 } },
  { id: 'w_arena', name: 'Grand Arena', cat: 'wonder', age: 3, cost: bag({ wood: 350, stone: 650, iron: 200 }), time: 70, hp: 1200, line: 'Seats for fifty thousand opinions.', icon: 'ancient-columns', need: 'flat', unique: true, eff: { pop_cap: 15, morale: 0.12, train_speed: 0.12 } },
  { id: 'w_cathedral', name: 'High Cathedral', cat: 'wonder', age: 4, cost: bag({ wood: 500, stone: 1000, know: 300 }), time: 75, hp: 1200, line: 'Four generations of patience.', icon: 'byzantin-temple', need: 'flat', unique: true, eff: { rate_know: 0.2, relations: 6, border: 1 } },
  { id: 'w_palace', name: 'Garden Palace', cat: 'wonder', age: 5, cost: bag({ wood: 700, stone: 1300, know: 600 }), time: 80, hp: 1200, line: 'Every envoy leaves impressed.', icon: 'indian-palace', need: 'flat', unique: true, eff: { trade: 0.3, relations: 10, votes: 0.1 } },
  { id: 'w_tower', name: 'Iron Tower', cat: 'wonder', age: 6, cost: bag({ stone: 700, know: 900, iron: 1600 }), time: 85, hp: 1200, line: 'Built to be temporary. It wasn’t.', icon: 'tv-tower', need: 'flat', unique: true, eff: { rate_all: 0.08, research_speed: 0.15, sight: 2 } },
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
