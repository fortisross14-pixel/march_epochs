// Commanders, what they are good at, and the objects they carry.
import { bag, type Bag, type Eff } from './base';

/** What a commander does for the army that follows. Shares: 0.1 is 10%. */
export type ArmyKey = 'atk' | 'def' | 'speed' | 'mor' | 'heal' | 'siege' | 'sight' | 'cav' | 'ranged' | 'foot' | 'horn';
export type ArmyEff = Partial<Record<ArmyKey, number>>;
const ARMY_LABEL: Record<ArmyKey, string> = { atk: 'attack', def: 'less harm taken', speed: 'marching speed', mor: 'morale', heal: 'healing in the field', siege: 'harm to walls and buildings', sight: 'sight', cav: 'attack of riders', ranged: 'attack of ranged troops', foot: 'less harm to foot soldiers', horn: 'faster Rally and Forced March' };
export function armyText(e: ArmyEff, k = 1): string[] { return (Object.keys(e) as ArmyKey[]).filter((x) => e[x]! * k >= 0.005).map((x) => (x === 'sight' ? `+${Math.round(e[x]! * k)} sight` : `${x === 'def' || x === 'foot' || x === 'horn' ? '' : '+'}${Math.round(e[x]! * k * 100)}% ${ARMY_LABEL[x]}`)); }

export interface SpecDef { id: string; name: string; icon: string; line: string; eff: ArmyEff; }
export const SPECS: SpecDef[] = [
  { id: 'siege', name: 'Siege Master', icon: 'catapult', line: 'Walls are only a question of time.', eff: { siege: 0.35, def: 0.03 } },
  { id: 'riders', name: 'Cavalry Leader', icon: 'cavalry', line: 'First in, first round the back.', eff: { cav: 0.16, speed: 0.08 } },
  { id: 'shield', name: 'Shield Captain', icon: 'shield', line: 'Nobody in this line takes a step back.', eff: { foot: 0.13, mor: 0.15 } },
  { id: 'archer', name: 'Master Archer', icon: 'archery-target', line: 'The battle is over before it arrives.', eff: { ranged: 0.15, sight: 1 } },
  { id: 'scout', name: 'Pathfinder', icon: 'compass', line: 'Knows a shorter way. There always is one.', eff: { speed: 0.16, sight: 2, atk: 0.03 } },
  { id: 'healer', name: 'Beloved Leader', icon: 'healing', line: 'Troops walk through fire, and get patched up after.', eff: { heal: 1, mor: 0.2, horn: 0.2 } },
];
export const SPEC: Record<string, SpecDef> = Object.fromEntries(SPECS.map((s) => [s.id, s]));

export const HERO_MAX = 3;
/** Administration for the first, second and third commander. */
export const HERO_COST = [40, 120, 260];
export const ARMY_MAX = 12;
/** Experience needed for each level. */
export const HERO_XP = [0, 60, 150, 280, 450, 700];
export const HERO_BACK = 110; // seconds to recover from a defeat
export const itemSlots = (lv: number) => (lv >= 4 ? 3 : lv >= 2 ? 2 : 1);
/** Every level sharpens the speciality, and steadies everyone a little. */
export const specK = (lv: number) => 1 + (lv - 1) * 0.18;
export const lvlEff = (lv: number): ArmyEff => ({ atk: (lv - 1) * 0.025, def: (lv - 1) * 0.025 });

export interface ItemDef { id: string; name: string; icon: string; line: string; army: ArmyEff; eff?: Eff; at?: string; age?: number; cost?: Bag; time?: number; }
const made = (at: string, age: number, id: string, name: string, icon: string, line: string, army: ArmyEff, cost: Parameters<typeof bag>[0], time: number): ItemDef => ({ id, name, icon, line, army, at, age, cost: bag(cost), time });
const rare = (id: string, name: string, icon: string, line: string, army: ArmyEff, eff: Eff): ItemDef => ({ id, name, icon, line, army, eff });
export const ITEMS: ItemDef[] = [
  // made at home, as many as you like
  made('barracks', 2, 'sword', 'Officer’s Sword', 'broadsword', 'Mostly for pointing at things.', { atk: 0.05 }, { wood: 60, food: 120, admin: 12 }, 26),
  made('temple', 2, 'banner', 'Army Banner', 'vertical-banner', 'Easy to find, hard to abandon.', { mor: 0.25 }, { food: 140, stone: 40, admin: 10 }, 24),
  made('stable', 2, 'horn', 'War Horn', 'trumpet-flag', 'Heard two valleys away.', { horn: 0.25, speed: 0.03 }, { food: 150, wood: 50, admin: 12 }, 24),
  made('siegeworks', 3, 'toolkit', 'Engineer’s Tools', 'gear-hammer', 'Every wall has a weak stone.', { siege: 0.18 }, { wood: 180, iron: 70, admin: 16 }, 30),
  made('university', 3, 'medkit', 'Surgeon’s Kit', 'caduceus', 'Boiled first, for luck.', { heal: 0.7 }, { know: 180, food: 160, admin: 16 }, 30),
  made('library', 3, 'maps', 'Field Maps', 'treasure-map', 'Hills included.', { speed: 0.06, sight: 1 }, { know: 160, wood: 100, admin: 14 }, 26),
  made('foundry', 4, 'armor', 'Fine Armour', 'bordered-shield', 'Fitted, polished, and hit quite often.', { def: 0.06 }, { iron: 320, know: 120, admin: 22 }, 34),
  // one of each on the planet, never for sale
  rare('t_crown', 'First King’s Crown', 'crown', 'Too heavy to wear for long.', { mor: 0.4, atk: 0.05 }, { rate_admin: 0.35, relations: 4 }),
  rare('t_spear', 'Spear of Dawn', 'thrown-spear', 'It is always pointing east.', { atk: 0.13 }, { atk_all: 0.05 }),
  rare('t_aegis', 'The Old Shield', 'spartan-helmet', 'Not one dent in it.', { def: 0.13 }, { city_hp: 0.25, hp_all: 0.03 }),
  rare('t_fleece', 'Golden Fleece', 'wool', 'Warm, and worth a war.', { heal: 1.2, mor: 0.15 }, { pop_growth: 0.25, winter: 0.2 }),
  rare('t_clock', 'Star Clock', 'sundial', 'Gears nobody can explain.', { sight: 3, speed: 0.06 }, { research_speed: 0.15 }),
  rare('t_drum', 'Thunder Drum', 'drum', 'The ground joins in.', { horn: 0.45, speed: 0.1 }, { train_speed: 0.2 }),
  rare('t_oracle', 'Oracle Stone', 'crystal-ball', 'Answers, but only in riddles.', { def: 0.06, sight: 2 }, { rate_know: 0.14 }),
  rare('t_scales', 'Merchant’s Scales', 'scales', 'They have never been fair.', { mor: 0.2, foot: 0.06 }, { trade: 0.25, exchange: 0.1 }),
  rare('t_hammer', 'Giant’s Hammer', 'thor-hammer', 'Four people carry it. One swings it.', { siege: 0.5 }, { build_speed: 0.2 }),
  rare('t_seed', 'Eternal Seed', 'seedling', 'Planted a hundred times, still there.', { heal: 0.8, def: 0.04 }, { rate_food: 0.14 }),
  rare('t_dragon', 'Dragon Standard', 'dragon-head', 'It roars when the wind is right.', { atk: 0.07, mor: 0.3 }, { morale: 0.15, atk_all: 0.02 }),
  rare('t_mask', 'Mask of the Sun', 'sun-priest', 'Whoever wears it is believed.', { atk: 0.06, def: 0.06 }, { rate_all: 0.05 }),
];
export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const TREASURES = ITEMS.filter((i) => i.eff).map((i) => i.id);
export const isTreasure = (id: string) => !!ITEM[id]?.eff;
export const itemsAt = (type: string) => ITEMS.filter((i) => i.at === type);
/** Buildings where a treasure can be put on show, one per city. */
export const SHOWCASE = ['temple', 'university', 'palace'];

/** Who answers when a country calls, in order. */
export const HERO_NAMES: Record<string, string[]> = {
  england: ['Boudica', 'Drake', 'Wellington', 'Nelson'], france: ['Joan of Arc', 'Roland', 'Vauban', 'Ney'], spain: ['El Cid', 'Agustina', 'Spinola', 'Gonzalo'], germany: ['Arminius', 'Barbarossa', 'Wallenstein', 'Blücher'],
  rome: ['Scipio', 'Agrippa', 'Trajan', 'Marius'], greece: ['Leonidas', 'Themistocles', 'Bouboulina', 'Epaminondas'], norse: ['Lagertha', 'Ragnar', 'Rollo', 'Gustav'], russia: ['Nevsky', 'Olga', 'Suvorov', 'Kutuzov'],
  ottoman: ['Evrenos', 'Barbaros', 'Turgut', 'Köprülü'], egypt: ['Ahmose', 'Ahhotep', 'Horemheb', 'Piye'], persia: ['Artemisia', 'Surena', 'Rostam', 'Mardonius'], india: ['Lakshmibai', 'Porus', 'Shivaji', 'Bajirao'],
  china: ['Fu Hao', 'Sun Tzu', 'Yue Fei', 'Zheng He'], japan: ['Tomoe Gozen', 'Yoshitsune', 'Musashi', 'Nobunaga'], korea: ['Yi Sun-sin', 'Eulji', 'Gwon Yul', 'Kim Yu-sin'], mongols: ['Subutai', 'Khutulun', 'Jebe', 'Muqali'],
  mali: ['Sundiata', 'Amina', 'Sogolon', 'Askia'], aztec: ['Tlacaelel', 'Cuauhtémoc', 'Ahuitzotl', 'Cuitláhuac'], inca: ['Rumiñahui', 'Cura Ocllo', 'Cahuide', 'Quisquis'], america: ['Washington', 'Tubman', 'Grant', 'Sherman'],
};

/** Tiles on the painted commanders sheets: three sheets of twenty countries, in the order the names are used. */
export const faceOf = (civ: string, i: number, name: string) => { const k = HERO_NAMES[civ].indexOf(name); return (k < 0 ? 0 : k % 3) * 20 + i; };
export const itemArt = (id: string) => ITEMS.findIndex((x) => x.id === id);
/** Tiles on the war sheet. The six specialities come first, in the order of SPECS. */
export const WAR = { wall: 6, road: 9, broken: 10, army: 11, group: 12, keep: 13, loot: 14, free: 15 } as const, CHEST = 19;

/** Town walls: palisade, stone, bastions. */
export interface WallDef { name: string; age: number; tech?: string; cost: Bag; work: number; hp: number; till: number; line: string; }
export const WALLS: WallDef[] = [
  { name: 'Palisade', age: 1, cost: bag({ wood: 130 }), work: 45, hp: 1, till: 2, line: 'Sharp logs. Stops beasts and raiders.' },
  { name: 'Stone Walls', age: 2, tech: 'masonry', cost: bag({ wood: 60, stone: 240 }), work: 95, hp: 2.6, till: 4, line: 'Only siege engines get through these quickly.' },
  { name: 'Bastions', age: 5, tech: 'castles', cost: bag({ wood: 150, stone: 700, iron: 160 }), work: 150, hp: 4.4, till: 5, line: 'Low, thick and angled, made for cannonballs.' },
];
export const WALL_R = 4; // steps from the city center
