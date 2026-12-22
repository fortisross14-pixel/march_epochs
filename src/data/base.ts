// Ages, resources, rare goods and the vocabulary of modifiers used by techs, civs and wonders.
export const RES = ['food', 'wood', 'stone', 'know', 'iron', 'oil', 'admin'] as const;
export type ResId = (typeof RES)[number];
export const FOOD = 0, WOOD = 1, STONE = 2, KNOW = 3, IRON = 4, OIL = 5, ADMIN = 6;
export const NRES = 7;
export const zeros = (): number[] => [0, 0, 0, 0, 0, 0, 0];
export interface ResDef { id: ResId; name: string; icon: string; color: string; age: number; value: number; verb: string; }
export const RES_DEFS: ResDef[] = [
  { id: 'food', name: 'Food', icon: 'wheat', color: '#f2b84b', age: 1, value: 1, verb: 'Farmers and hunters' },
  { id: 'wood', name: 'Wood', icon: 'log', color: '#c98a4e', age: 1, value: 1, verb: 'Woodcutters' },
  { id: 'stone', name: 'Stone', icon: 'stone-pile', color: '#c3c7c4', age: 1, value: 1.2, verb: 'Quarry workers' },
  { id: 'know', name: 'Knowledge', icon: 'open-book', color: '#7cc7e8', age: 2, value: 1.6, verb: 'Scholars' },
  { id: 'iron', name: 'Iron', icon: 'metal-bar', color: '#e08a6a', age: 3, value: 1.5, verb: 'Miners' },
  { id: 'oil', name: 'Oil', icon: 'oil-drum', color: '#b69be0', age: 6, value: 2, verb: 'Oil crews' },
  { id: 'admin', name: 'Administration', icon: 'quill-ink', color: '#e9d8a6', age: 1, value: 1.4, verb: 'Officials' },
];
/** A cost or a stock: numbers in RES order. */
export type Bag = number[];
export const bag = (o: Partial<Record<ResId, number>>): Bag => RES.map((r) => o[r] ?? 0);

export interface AgeDef { n: number; name: string; title: string; line: string; cost: Bag; time: number; year: [number, number]; }
export const AGES: AgeDef[] = [
  { n: 1, name: 'Stone Age', title: 'Embers', line: 'A fire, a few families, and the dark beyond.', cost: bag({}), time: 0, year: [-9000, -3300] },
  { n: 2, name: 'Bronze Age', title: 'First Cities', line: 'Writing arrives. Knowledge can now be gathered.', cost: bag({ food: 280, wood: 220, stone: 60 }), time: 32, year: [-3300, -900] },
  { n: 3, name: 'Classical Age', title: 'Laws and Legions', line: 'Iron is worked, and ships hug the coast.', cost: bag({ food: 750, wood: 520, stone: 260, know: 220 }), time: 40, year: [-900, 500] },
  { n: 4, name: 'Medieval Age', title: 'Crowns and Faith', line: 'Castles, guilds and heavy horse.', cost: bag({ food: 1500, wood: 950, stone: 600, know: 650, iron: 420 }), time: 46, year: [500, 1450] },
  { n: 5, name: 'Renaissance', title: 'New Worlds', line: 'Gunpowder, printing, and the open ocean.', cost: bag({ food: 3400, wood: 2000, stone: 1200, know: 1900, iron: 1200 }), time: 52, year: [1450, 1780] },
  { n: 6, name: 'Industrial Age', title: 'Steam and Steel', line: 'Oil begins to flow. Everything speeds up.', cost: bag({ food: 6700, wood: 3900, stone: 2500, know: 4500, iron: 3100 }), time: 58, year: [1780, 1914] },
  { n: 7, name: 'Modern Age', title: 'One Small World', line: 'Aircraft, atoms and assemblies.', cost: bag({ food: 11200, wood: 5200, stone: 4000, know: 8400, iron: 5800, oil: 2600 }), time: 64, year: [1914, 2030] },
  { n: 8, name: 'Future Age', title: 'Beyond', line: 'The next planet is close enough to touch.', cost: bag({ food: 16300, stone: 6700, know: 13900, iron: 9200, oil: 6300 }), time: 72, year: [2030, 2150] },
];

export type ModKey =
  | 'rate_food' | 'rate_wood' | 'rate_stone' | 'rate_know' | 'rate_iron' | 'rate_oil' | 'rate_admin' | 'rate_all'
  | 'build_speed' | 'build_cost' | 'train_speed' | 'unit_cost' | 'research_cost' | 'research_speed' | 'age_cost'
  | 'hp_all' | 'atk_all' | 'hp_inf' | 'atk_inf' | 'hp_ranged' | 'atk_ranged' | 'hp_cav' | 'atk_cav' | 'hp_siege' | 'atk_siege'
  | 'hp_ship' | 'atk_ship' | 'hp_air' | 'atk_air'
  | 'speed_all' | 'speed_cav' | 'speed_ship' | 'pop_growth' | 'pop_cap' | 'city_limit' | 'border' | 'city_hp' | 'city_atk'
  | 'trade' | 'routes' | 'exchange' | 'relations' | 'sight' | 'attrition' | 'resist' | 'heal' | 'morale' | 'winter' | 'space_cost' | 'votes' | 'upkeep' | 'nuke_shield' | 'air_range' | 'upgrade_cost';
export type Eff = Partial<Record<ModKey, number>>;

/** Keys whose value is an absolute number, not a percentage. */
const ABS: ModKey[] = ['pop_cap', 'city_limit', 'border', 'routes', 'relations', 'sight'];
const LABEL: Record<ModKey, string> = {
  rate_food: 'food', rate_wood: 'wood', rate_stone: 'stone', rate_know: 'knowledge', rate_iron: 'iron', rate_oil: 'oil', rate_admin: 'administration', rate_all: 'all gathering',
  build_speed: 'building speed', build_cost: 'building cost', train_speed: 'training speed', unit_cost: 'unit cost',
  research_cost: 'research cost', research_speed: 'research speed', age_cost: 'cost of new ages',
  hp_all: 'unit health', atk_all: 'unit attack', hp_inf: 'infantry health', atk_inf: 'infantry attack', hp_ranged: 'ranged health', atk_ranged: 'ranged attack',
  hp_cav: 'cavalry health', atk_cav: 'cavalry attack', hp_siege: 'siege health', atk_siege: 'siege attack', hp_ship: 'ship health', atk_ship: 'ship attack',
  hp_air: 'aircraft health', atk_air: 'aircraft attack',
  speed_all: 'unit speed', speed_cav: 'cavalry speed', speed_ship: 'ship speed', pop_growth: 'population growth', pop_cap: 'population limit',
  city_limit: 'city limit', border: 'border range', city_hp: 'city and fort strength', city_atk: 'city and tower fire', trade: 'trade income', routes: 'trade routes',
  exchange: 'market rates', relations: 'opinion of you', sight: 'sight', attrition: 'wear on invaders', resist: 'less wear abroad', heal: 'healing', morale: 'morale',
  winter: 'less winter hardship', space_cost: 'space program cost', votes: 'council votes', upkeep: 'food for the army', nuke_shield: 'of a missile’s harm stopped at home', air_range: 'aircraft reach', upgrade_cost: 'upgrade cost',
};
export function effText(e: Eff): string[] {
  return (Object.keys(e) as ModKey[]).map((k) => {
    const v = e[k]!;
    const s = v > 0 ? '+' : '−';
    const a = Math.abs(v);
    return ABS.includes(k) ? `${s}${a} ${LABEL[k]}` : `${s}${Math.round(a * 100)}% ${LABEL[k]}`;
  });
}

export interface RareDef { id: string; name: string; icon: string; age: number; eff: Eff; biomes: string; sea?: boolean; color: string; }
/** biomes: letters of the biomes where the good is found (see worldgen). */
export const RARES: RareDef[] = [
  { id: 'marble', name: 'Marble', icon: 'ionic-column', age: 1, eff: { build_cost: -0.12, city_hp: 0.1 }, biomes: 'gsh', color: '#f4efe6' },
  { id: 'ivory', name: 'Ivory', icon: 'ivory-tusks', age: 1, eff: { trade: 0.2, morale: 0.1 }, biomes: 'vjs', color: '#fff3d0' },
  { id: 'horses', name: 'Horses', icon: 'horse-head', age: 1, eff: { hp_cav: 0.15, speed_cav: 0.1 }, biomes: 'gsv', color: '#a9713f' },
  { id: 'furs', name: 'Furs', icon: 'fur-shirt', age: 1, eff: { winter: 0.3, pop_growth: 0.12 }, biomes: 'tn', color: '#8d6a4a' },
  { id: 'spices', name: 'Spices', icon: 'powder-bag', age: 1, eff: { rate_food: 0.12, trade: 0.1 }, biomes: 'jv', color: '#e2662f' },
  { id: 'silk', name: 'Silk', icon: 'rolled-cloth', age: 2, eff: { trade: 0.2, relations: 5 }, biomes: 'fgj', color: '#e6a3c8' },
  { id: 'gems', name: 'Gems', icon: 'gems', age: 1, eff: { trade: 0.15, research_cost: -0.05 }, biomes: 'hdj', color: '#5bd0c0' },
  { id: 'whales', name: 'Whales', icon: 'sperm-whale', age: 3, eff: { rate_food: 0.12, speed_ship: 0.15 }, biomes: 'o', sea: true, color: '#7897b8' },
  { id: 'sulphur', name: 'Sulphur', icon: 'gold-nuggets', age: 4, eff: { atk_ranged: 0.1, atk_siege: 0.12 }, biomes: 'dhs', color: '#f0dc3c' },
  { id: 'rubber', name: 'Rubber', icon: 'car-wheel', age: 6, eff: { speed_all: 0.1, unit_cost: -0.08 }, biomes: 'jf', color: '#454a4d' },
  { id: 'aluminium', name: 'Aluminium', icon: 'minerals', age: 7, eff: { hp_air: 0.2, space_cost: -0.1 }, biomes: 'hgdsv', color: '#cfdbe2' },
  { id: 'uranium', name: 'Uranium', icon: 'radioactive', age: 7, eff: { rate_all: 0.05, space_cost: -0.1 }, biomes: 'dhtn', color: '#86f05a' },
];
export const URANIUM = 11;
