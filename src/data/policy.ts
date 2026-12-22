// Governments, decrees and the studies that single buildings can carry out.
import { bag, type Bag, type Eff } from './base';
import type { Line } from './units';

export interface GovDef { id: string; name: string; age: number; icon: string; line: string; eff: Eff; }
export const GOVS: GovDef[] = [
  { id: 'chiefdom', name: 'Chiefdom', age: 1, icon: 'tribal-gear', line: 'The oldest voice decides.', eff: {} },
  { id: 'monarchy', name: 'Monarchy', age: 2, icon: 'crown', line: 'Strong walls, loyal officials.', eff: { city_hp: 0.15, rate_admin: 0.2, border: 1 } },
  { id: 'republic', name: 'Republic', age: 3, icon: 'greek-temple', line: 'Scholars and merchants thrive. Armies cost more.', eff: { rate_know: 0.12, trade: 0.15, relations: 4, unit_cost: 0.08 } },
  { id: 'empire', name: 'Empire', age: 3, icon: 'laurel-crown', line: 'One more city, sharper swords, fewer friends.', eff: { city_limit: 1, atk_all: 0.08, unit_cost: -0.05, relations: -7 } },
  { id: 'theocracy', name: 'Theocracy', age: 4, icon: 'prayer', line: 'Faith fills the towns. Doubt is discouraged.', eff: { pop_growth: 0.2, morale: 0.15, rate_food: 0.05, rate_know: -0.08 } },
  { id: 'league', name: 'Merchant League', age: 5, icon: 'trade', line: 'Everything has a price, soldiers included.', eff: { trade: 0.3, routes: 1, exchange: 0.12, atk_all: -0.05 } },
  { id: 'democracy', name: 'Democracy', age: 6, icon: 'vote', line: 'Admired and inventive. Slow to arm.', eff: { rate_know: 0.12, rate_all: 0.05, relations: 9, votes: 0.15, train_speed: -0.18 } },
  { id: 'planned', name: 'Planned Economy', age: 6, icon: 'factory', line: 'Mines and building sites first. Shops later.', eff: { rate_iron: 0.2, rate_oil: 0.2, build_speed: 0.25, trade: -0.2 } },
  { id: 'junta', name: 'Military Rule', age: 6, icon: 'medal', line: 'Cheap, fast armies. Nobody visits.', eff: { unit_cost: -0.14, train_speed: 0.2, upkeep: -0.2, relations: -12 } },
  { id: 'technocracy', name: 'Technocracy', age: 8, icon: 'processor', line: 'The engineers are in charge.', eff: { research_cost: -0.12, research_speed: 0.2, space_cost: -0.12, rate_food: -0.05 } },
];
export const GOV: Record<string, GovDef> = Object.fromEntries(GOVS.map((x) => [x.id, x]));
export const GOV_TIME = 25; // seconds of disorder after a change
export const govCost = (age: number): Bag => bag({ admin: 25 + age * 25 });

export interface DecreeDef { id: string; name: string; icon: string; line: string; eff: Eff; k: number; }
export const DECREES: DecreeDef[] = [
  { id: 'festival', name: 'Festival', icon: 'party-popper', line: 'Families grow and spirits lift.', eff: { pop_growth: 0.9, morale: 0.15 }, k: 0.8 },
  { id: 'works', name: 'Great Works', icon: 'hammer-nails', line: 'Everything is built faster.', eff: { build_speed: 0.6 }, k: 0.8 },
  { id: 'levy', name: 'Levy', icon: 'rally-the-troops', line: 'Troops train faster and eat less.', eff: { train_speed: 0.7, upkeep: -0.3 }, k: 1 },
  { id: 'fair', name: 'Trade Fair', icon: 'coins', line: 'Caravans bring much more.', eff: { trade: 0.5, relations: 3 }, k: 1 },
  { id: 'grants', name: 'Royal Grants', icon: 'book-cover', line: 'Technologies are learned faster.', eff: { research_speed: 0.6 }, k: 1 },
];
export const DECREE: Record<string, DecreeDef> = Object.fromEntries(DECREES.map((x) => [x.id, x]));
export const DECREE_TIME = 75;
export const decreeCost = (d: DecreeDef, age: number): Bag => bag({ admin: Math.round((22 + age * 11) * d.k / 5) * 5 });
export const COUNCIL_NEED = 0.75; // share of votes a council needs before the United Nations exists
export const councilCost = (age: number): Bag => bag({ admin: 110 + age * 40 });

/** A study belongs to a kind of building. Any one of them can carry it out; the whole nation gains. */
export interface ProjectDef { id: string; at: string; name: string; age: number; icon: string; line: string; cost: Bag; time: number; eff: Eff; units?: Line[]; opens?: string; rare?: number; needs?: string; big?: boolean; }
const P = (at: string, age: number, id: string, name: string, icon: string, line: string, cost: Partial<Record<'food' | 'wood' | 'stone' | 'know' | 'iron' | 'oil' | 'admin', number>>, time: number, eff: Eff, x: Partial<ProjectDef> = {}): ProjectDef => ({ id, at, name, age, icon, line, cost: bag(cost), time, eff, ...x });
export const PROJECTS: ProjectDef[] = [
  // Mill
  P('granary', 2, 'seeds', 'Seed Selection', 'seedling', 'Keep the best, plant the best.', { food: 120, know: 40 }, 24, { rate_food: 0.08 }),
  P('granary', 4, 'heavyplow', 'Heavy Plough', 'plow', 'Deeper furrows, fuller sacks.', { food: 350, iron: 160, know: 180 }, 34, { rate_food: 0.1 }),
  P('granary', 5, 'preserve', 'Preserved Food', 'canned-fish', 'Summer, in a jar.', { food: 700, know: 500 }, 40, { winter: 0.3, upkeep: -0.1 }),
  P('granary', 7, 'fertilizer', 'Fertilizer', 'fertilizer-bag', 'Two harvests where one grew.', { know: 1700, oil: 600 }, 50, { rate_food: 0.18 }),
  // Office
  P('office', 2, 'census', 'Census', 'abacus', 'Count everyone once.', { wood: 90, know: 50 }, 22, { rate_admin: 0.15 }),
  P('office', 3, 'quarter', 'Quartermasters', 'knapsack', 'Somebody finally counts the bread.', { food: 260, know: 110, admin: 25 }, 30, { upkeep: -0.15 }),
  P('office', 4, 'taxroll', 'Tax Rolls', 'scroll-quill', 'Fair, written, and unavoidable.', { wood: 260, know: 240, admin: 35 }, 34, { trade: 0.12, rate_admin: 0.12 }),
  P('office', 5, 'planning', 'Town Planning', 'treasure-map', 'Draw first, build second.', { stone: 420, know: 480, admin: 50 }, 40, { build_cost: -0.06, upgrade_cost: -0.15 }),
  P('office', 6, 'logistics', 'Army Logistics', 'cargo-crate', 'Trains full of boots and biscuits.', { know: 1200, iron: 700, admin: 80 }, 46, { upkeep: -0.2, unit_cost: -0.05 }),
  // Foundry
  P('foundry', 4, 'bellows', 'Water Bellows', 'anvil', 'The river breathes for the fire.', { wood: 300, iron: 160, know: 160 }, 32, { rate_iron: 0.12 }),
  P('foundry', 5, 'blast', 'Blast Furnace', 'furnace', 'Hotter, taller, louder.', { stone: 600, iron: 350, know: 420 }, 42, { rate_iron: 0.1, rate_stone: 0.12, hp_all: 0.04 }),
  P('foundry', 6, 'assembly', 'Assembly Line', 'gears', 'One man, one bolt, all day.', { iron: 1100, know: 1300 }, 50, { train_speed: 0.2, unit_cost: -0.05 }),
  // Refinery
  P('refinery', 6, 'cracking', 'Oil Cracking', 'chemical-tank', 'More from every barrel.', { iron: 700, know: 1100, oil: 250 }, 44, { rate_oil: 0.18 }),
  P('refinery', 7, 'synrubber', 'Synthetic Rubber', 'car-wheel', 'Tyres without a jungle.', { know: 1800, oil: 800 }, 50, { speed_all: 0.08, air_range: 0.15 }),
  P('refinery', 7, 'plastics', 'Plastics', 'plastic-duck', 'Cheap, light, and here forever.', { know: 2000, oil: 900 }, 52, { build_cost: -0.08, trade: 0.12 }),
  // University
  P('university', 3, 'anatomy', 'Anatomy', 'anatomy', 'Look inside before you cut.', { know: 200, food: 160 }, 32, { heal: 0.4, hp_all: 0.03 }),
  P('university', 4, 'scholar', 'Scholarships', 'scroll-unfurled', 'Clever farmers’ children, too.', { food: 400, know: 350, admin: 30 }, 36, { rate_know: 0.1 }),
  P('university', 5, 'method', 'Scientific Method', 'magnifying-glass', 'Try it. Write it down. Try again.', { know: 1000 }, 44, { research_speed: 0.18 }),
  P('university', 6, 'schools', 'Public Schools', 'teacher', 'Everyone reads.', { know: 1900, stone: 700, admin: 80 }, 50, { rate_know: 0.1, rate_admin: 0.15 }),
  // Barracks, stables, harbor
  P('barracks', 2, 'drill', 'Drill Yards', 'sword-brandish', 'Left, right, again.', { food: 140, wood: 90 }, 24, { train_speed: 0.1 }),
  P('barracks', 3, 'rations', 'Field Rations', 'meat', 'March on a full stomach.', { food: 340, know: 90 }, 30, { resist: 0.25 }),
  P('barracks', 5, 'officers', 'Officer School', 'medal', 'Someone who has read about it.', { know: 700, food: 700, admin: 60 }, 42, { morale: 0.12, atk_all: 0.04 }),
  P('stable', 4, 'breeding', 'War Breeding', 'horseshoe', 'Bigger, calmer, faster.', { food: 520, know: 200 }, 34, { hp_cav: 0.1, speed_cav: 0.06 }),
  P('dock', 4, 'drydock', 'Dry Docks', 'anchor', 'Careful hulls last.', { wood: 420, know: 220 }, 34, { hp_ship: 0.12 }),
  P('dock', 6, 'navalacademy', 'Naval Academy', 'ship-wheel', 'Gunnery, by the numbers.', { know: 1200, iron: 500 }, 46, { atk_ship: 0.12, speed_ship: 0.08 }),
  // Laboratory: the big ones
  P('lab', 6, 'subs', 'Submarines', 'submarine', 'Warships nobody sees coming.', { know: 1700, iron: 1200, oil: 350 }, 55, {}, { units: ['sub'], big: true }),
  P('lab', 7, 'radar', 'Radar', 'radar-dish', 'See them before they see you.', { know: 2300, iron: 900 }, 55, { sight: 2, atk_air: 0.1, city_atk: 0.15 }, { big: true }),
  P('lab', 7, 'rockets', 'Guided Missiles', 'missile-launcher', 'One building, one button.', { know: 2700, iron: 1500, oil: 1000 }, 65, {}, { units: ['missile'], big: true }),
  P('lab', 7, 'bomb', 'The Bomb', 'nuclear-bomb', 'Needs uranium. Changes everything.', { know: 4200, iron: 2200, oil: 1500, admin: 150 }, 95, {}, { units: ['nuke'], rare: 11, needs: 'rockets', big: true }),
  P('lab', 7, 'spaceflight', 'Space Exploration', 'rocket', 'Opens the Space Center.', { know: 4600, iron: 2000, oil: 1600, admin: 120 }, 90, {}, { opens: 'space', big: true }),
  P('lab', 8, 'shield', 'Missile Shield', 'defense-satellite', 'Most of what falls never lands.', { know: 5200, iron: 2600, oil: 1800 }, 80, { nuke_shield: 0.75 }, { big: true }),
];
export const PROJ: Record<string, ProjectDef> = Object.fromEntries(PROJECTS.map((x) => [x.id, x]));
export const projectsAt = (type: string) => PROJECTS.filter((x) => x.at === type);
