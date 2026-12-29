import { bag, type Bag, type Eff } from './base';
import type { Line } from './units';

export type Branch = 'war' | 'civics' | 'economy' | 'science';
export interface TechDef {
  id: string; name: string; age: number; branch: Branch; icon: string; line: string;
  eff?: Eff; tiers?: Line[]; unlock?: string[]; cost: Bag; time: number; req?: string;
  /** What it changes besides numbers. Campaigns keep the older rules. */ rule?: string;
}
const W = 'war', C = 'civics', E = 'economy', S = 'science';
// Cost of an average tech in each age: food, wood, stone, knowledge, iron, oil.
const COST: Bag[] = [
  [], [75, 65, 15, 0, 0, 0], [140, 110, 45, 50, 0, 0], [230, 170, 90, 150, 50, 0], [430, 280, 170, 390, 200, 0],
  [940, 540, 350, 1080, 520, 0], [1650, 860, 590, 2300, 1100, 200], [2400, 1000, 850, 4000, 1850, 900], [3200, 1050, 1200, 6200, 2700, 1800],
];
const TIME = [0, 18, 24, 30, 36, 44, 52, 58, 62];
type Row = [id: string, name: string, branch: Branch, icon: string, line: string, k: number, eff: Eff, extra?: { tiers?: Line[]; unlock?: string[]; req?: string; rule?: string }];
const T: Row[][] = [
  [],
  [
    ['fire', 'Fire Keeping', S, 'campfire', 'Warm nights, longer lives.', 0.7, { winter: 0.3, pop_growth: 0.15 }],
    ['farming', 'Agriculture', E, 'plow', 'Plant what you used to chase.', 0.8, { rate_food: 0.08 }, { unlock: ['farm'] }],
    ['tools', 'Stone Tools', E, 'stone-axe', 'A better edge for every hand.', 0.8, { rate_wood: 0.15, rate_stone: 0.15 }],
    ['hunting', 'Hunting Parties', W, 'thrown-spear', 'Track further, throw harder.', 0.7, { atk_ranged: 0.1, sight: 1, rate_food: 0.06 }],
    ['clans', 'Clan Councils', C, 'tribal-gear', 'Room for a second hearth.', 1.2, { city_limit: 1, border: 1 }],
    ['pottery', 'Pottery', S, 'amphora', 'Store it now, eat it in winter.', 0.7, { pop_cap: 5, winter: 0.15 }],
    ['taming', 'Taming', W, 'horse-head', 'Riders, at last.', 0.8, { speed_cav: 0.05 }, { tiers: ['cav'], unlock: ['stable'] }],
  ],
  [
    ['bronze', 'Bronze Arms', W, 'spear-hook', 'New infantry and archers.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['chariots', 'War Carts', W, 'chariot', 'Chariots, and rams for walls.', 1.1, {}, { tiers: ['cav', 'siege'], unlock: ['siegeworks'] }],
    ['writing', 'Writing', S, 'stone-tablet', 'What is learned stays learned.', 0.8, { rate_know: 0.2, rate_admin: 0.1 }, { unlock: ['office'] }],
    ['wheel', 'The Wheel', E, 'stone-wheel', 'Carts roll between cities.', 0.9, { build_speed: 0.1, routes: 1, trade: 0.1 }],
    ['irrigation', 'Irrigation', E, 'water-drop', 'Rivers, politely redirected.', 1, { rate_food: 0.18 }],
    ['masonry', 'Masonry', C, 'stone-wall', 'Walls that outlast their builders.', 1, { city_hp: 0.25, rate_stone: 0.15 }, { unlock: ['tower'] }],
    ['kingship', 'Kingship', C, 'crown', 'One voice, wider lands.', 1.2, { city_limit: 1, border: 1 }, { unlock: ['palace'] }],
    ['calendar', 'Calendar', S, 'sundial', 'Winter stops being a surprise.', 0.8, { winter: 0.25, rate_know: 0.08 }],
  ],
  [
    ['ironwork', 'Iron Working', W, 'anvil', 'New infantry and archers.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['cavalry', 'Horsemanship', W, 'cavalry', 'Heavy and light riders, and catapults.', 1.1, {}, { tiers: ['cav', 'light', 'siege'] }],
    ['sailing', 'Sailing', S, 'trireme', 'Armies may cross coastal waters.', 1, { sight: 1 }, { tiers: ['ship'] }],
    ['philosophy', 'Philosophy', S, 'greek-temple', 'Asking better questions.', 1, { research_cost: -0.08, rate_know: 0.12 }, { unlock: ['university'] }],
    ['laws', 'Code of Laws', C, 'scales', 'Order at home, trust abroad.', 1.2, { city_limit: 1, relations: 5 }],
    ['coinage', 'Coinage', E, 'coins', 'Trade without the bartering.', 1, { trade: 0.25, routes: 1 }],
    ['engineering', 'Engineering', E, 'stone-bridge', 'Roads, arches and aqueducts.', 1, { build_speed: 0.2, speed_all: 0.08 }],
    ['medicine', 'Medicine', S, 'caduceus', 'More of the wounded walk home.', 0.9, { heal: 0.5, pop_growth: 0.15 }],
  ],
  [
    ['steel', 'Steelmaking', W, 'sword-smithing', 'New infantry and archers.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['chivalry', 'Chivalry', W, 'mounted-knight', 'Knights, and trebuchets.', 1.1, {}, { tiers: ['cav', 'light', 'siege'] }],
    ['castles', 'Fortification', W, 'castle', 'Forts hold what armies take.', 1, { city_hp: 0.35, city_atk: 0.2 }, { unlock: ['fort'] }],
    ['feudalism', 'Feudalism', C, 'throne-king', 'Land for loyalty.', 1.2, { city_limit: 1, pop_cap: 6 }],
    ['theology', 'Theology', C, 'church', 'Faith carries borders and hearts.', 0.9, { border: 1, morale: 0.12 }],
    ['guilds', 'Guilds', E, 'gear-hammer', 'Craft becomes a trade secret.', 1, { rate_wood: 0.12, rate_iron: 0.18 }, { unlock: ['foundry'] }],
    ['rotation', 'Crop Rotation', E, 'field', 'Let a third of it rest.', 1, { rate_food: 0.18 }],
    ['compass', 'Compass', S, 'compass', 'Steadier ships, longer eyes.', 0.9, { speed_ship: 0.15, sight: 1 }, { tiers: ['ship'] }],
  ],
  [
    ['gunpowder', 'Gunpowder', W, 'powder', 'New infantry and gunners.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['ballistics', 'Ballistics', W, 'cannon', 'Cuirassiers and bombards.', 1.1, {}, { tiers: ['cav', 'light', 'siege'] }],
    ['navigation', 'Ocean Navigation', S, 'galleon', 'The deep sea is open. Carracks and galleons.', 1, { speed_ship: 0.1, sight: 1 }, { tiers: ['ship', 'capital'] }],
    ['printing', 'Printing Press', S, 'gear-stick-pattern', 'Ideas at the speed of ink.', 1, { rate_know: 0.2, research_cost: -0.06 }],
    ['banking', 'Banking', E, 'bank', 'Money that works while you sleep.', 1, { trade: 0.3, routes: 1, exchange: 0.15 }],
    ['nations', 'Nation States', C, 'flying-flag', 'A people, a border, a flag.', 1.2, { city_limit: 1, border: 1 }],
    ['embassies', 'Embassies', C, 'shaking-hands', 'Talk first. Talk often.', 0.9, { relations: 10, votes: 0.1 }],
    ['astronomy', 'Astronomy', S, 'telescope', 'It moves, after all.', 0.9, { rate_know: 0.12, research_speed: 0.1 }],
  ],
  [
    ['rifling', 'Rifling', W, 'winchester-rifle', 'New infantry and gunners.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['breech', 'Breech Loading', W, 'field-gun', 'Lancers and howitzers.', 1.1, {}, { tiers: ['cav', 'light', 'siege'] }],
    ['steam', 'Steam Power', E, 'steam', 'Ironclads, and everything else.', 1.1, { rate_all: 0.08 }, { tiers: ['ship', 'capital'] }],
    ['railways', 'Railways', E, 'steam-locomotive', 'The far side of the map is near.', 1, { speed_all: 0.15, trade: 0.2, routes: 1 }],
    ['electricity', 'Electricity', S, 'light-bulb', 'The working day gets longer.', 1, { rate_know: 0.18, build_speed: 0.2 }, { unlock: ['lab'] }],
    ['petroleum', 'Petroleum', E, 'oil-pump', 'Black, and worth fighting over.', 1, { rate_oil: 0.25 }, { unlock: ['refinery'] }],
    ['sanitation', 'Sanitation', C, 'water-tower', 'Cities stop killing people.', 1, { pop_cap: 12, pop_growth: 0.25 }],
    ['nationalism', 'Nationalism', C, 'trumpet-flag', 'Everyone suddenly has an anthem.', 1.1, { city_limit: 1, morale: 0.12 }],
  ],
  [
    ['combined', 'Combined Arms', W, 'machine-gun', 'New infantry and machine guns.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['mechanized', 'Mechanized War', W, 'battle-tank', 'Tanks, rockets, destroyers and battleships.', 1.1, {}, { tiers: ['cav', 'light', 'siege', 'ship', 'capital'] }],
    ['flight', 'Flight', W, 'biplane', 'Fighters, bombers, and ships to carry them.', 1.1, {}, { tiers: ['fighter', 'bomber', 'carrier'], unlock: ['airbase'] }],
    ['atom', 'Atomic Theory', S, 'atom', 'A great deal of power, unwisely small.', 1.1, { rate_all: 0.06 }, { unlock: ['silo'] }],
    ['treaty', 'International Law', C, 'freedom-dove', 'A table big enough for everyone.', 1, { relations: 8, votes: 0.1 }, { unlock: ['un'] }],
    ['media', 'Mass Media', C, 'radio-tower', 'Your story, in every home.', 0.9, { relations: 6, votes: 0.1, morale: 0.08 }],
    ['green', 'Green Revolution', E, 'wheat', 'More food than anyone planned for.', 1, { rate_food: 0.3 }],
    ['global', 'Globalization', E, 'cargo-ship', 'Everything comes from everywhere.', 1, { trade: 0.35, routes: 2 }, { unlock: ['stock'] }],
    ['computers', 'Computers', S, 'processor', 'Counting, very quickly.', 1, { rate_know: 0.25, research_speed: 0.15 }],
  ],
  [
    ['exosuits', 'Powered Armor', W, 'mecha-mask', 'New infantry and railguns.', 1.1, {}, { tiers: ['inf', 'sword', 'ranged'] }],
    ['antigrav', 'Antigravity', W, 'interceptor-ship', 'Hover armor, new fleets, new wings.', 1.2, {}, { tiers: ['cav', 'light', 'siege', 'ship', 'capital', 'fighter', 'bomber', 'carrier'] }],
    ['fusion', 'Fusion', E, 'atom-core', 'A small sun, on a leash.', 1.1, { rate_all: 0.1 }, { rule: 'Nothing you build or train needs oil' }],
    ['orbital', 'Orbital Trade', E, 'defense-satellite', 'Markets with no horizon.', 1, { trade: 0.2, routes: 2 }, { rule: 'Trade with every nation you know, treaty or not, and across any sea' }],
    ['minds', 'Thinking Machines', S, 'artificial-intelligence', 'They mostly help.', 1, { rate_know: 0.15 }, { rule: 'Every technology of the earlier ages is yours at once' }],
    ['genes', 'Gene Therapy', C, 'dna1', 'Longer lives, steadier hands.', 1, { pop_growth: 0.2, pop_cap: 15 }, { rule: 'One fallen squad in three wakes up in your capital' }],
    ['rocketry', 'Rocketry', S, 'rocket', 'A road straight up.', 1.1, { space_cost: -0.18, air_range: 0.2 }],
    ['ecology', 'Closed Ecology', S, 'greenhouse', 'A garden that needs no planet.', 1, { space_cost: -0.18, winter: 1 }],
  ],
];
export const TECHS: TechDef[] = T.flatMap((rows, age) =>
  rows.map(([id, name, branch, icon, line, k, eff, x]) => ({
    id, name, branch, icon, line, age, eff, ...x, cost: [...COST[age], 0].map((c) => Math.round((c * k) / 5) * 5), time: TIME[age],
  })),
);
export const TECH_IX: Record<string, number> = Object.fromEntries(TECHS.map((t, i) => [t.id, i]));
export const TECHS_PER_AGE = 4;
export { bag };
