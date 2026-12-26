import { type Bag, bag } from './base';

export type Line = 'inf' | 'sword' | 'ranged' | 'cav' | 'light' | 'siege' | 'scout' | 'general' | 'settler' | 'supply' | 'ship' | 'capital' | 'sub' | 'carrier' | 'fighter' | 'bomber' | 'missile' | 'nuke' | 'beast' | 'eng' | 'guer' | 'para' | 'spy' | 'drone' | 'hack';
export type Domain = 'land' | 'sea' | 'air';
export interface LineDef {
  line: Line; name: string; role: string; domain: Domain; pop: number; hp: number; atk: number; period: number; range: number;
  speed: number; sight: number; cost: Bag; time: number; squad: number; at: string; civilian?: boolean; icon: string;
}
/** Base numbers at tier 1. Each tier multiplies health and attack (see TIER_POWER). */
export const LINES: Record<Line, LineDef> = {
  inf: { line: 'inf', name: 'Spears', role: 'Holds the line. Strong against riders and tanks.', domain: 'land', pop: 1, hp: 130, atk: 11, period: 1.2, range: 0.75, speed: 0.95, sight: 5, cost: bag({ food: 42, wood: 14 }), time: 15, squad: 4, at: 'barracks', icon: 'spears' },
  sword: { line: 'sword', name: 'Swords', role: 'Shock troops. Strong against spears and ranged troops.', domain: 'land', pop: 1, hp: 115, atk: 13, period: 1.15, range: 0.75, speed: 1.05, sight: 5, cost: bag({ food: 50, wood: 18 }), time: 16, squad: 4, at: 'barracks', icon: 'broadsword' },
  ranged: { line: 'ranged', name: 'Ranged', role: 'Kills at a distance. Strong against spears.', domain: 'land', pop: 1, hp: 80, atk: 10, period: 1.4, range: 3.6, speed: 0.95, sight: 6, cost: bag({ food: 28, wood: 34 }), time: 15, squad: 4, at: 'barracks', icon: 'bow-arrow' },
  cav: { line: 'cav', name: 'Heavy Riders', role: 'Hard charge. Strong against swords, ranged and light riders.', domain: 'land', pop: 2, hp: 165, atk: 15, period: 1.25, range: 0.8, speed: 1.7, sight: 6, cost: bag({ food: 78, wood: 26 }), time: 20, squad: 3, at: 'stable', icon: 'mounted-knight' },
  light: { line: 'light', name: 'Light Riders', role: 'Very fast raiders. Plunder workplaces, and hunt ranged troops, siege and wagons.', domain: 'land', pop: 1, hp: 95, atk: 10, period: 1.15, range: 0.8, speed: 2.15, sight: 7, cost: bag({ food: 56, wood: 14 }), time: 15, squad: 3, at: 'stable', icon: 'cavalry' },
  siege: { line: 'siege', name: 'Siege', role: 'Breaks cities and breaks morale. Needs guarding.', domain: 'land', pop: 2, hp: 95, atk: 26, period: 3.2, range: 4.8, speed: 0.62, sight: 5, cost: bag({ wood: 110, stone: 40 }), time: 28, squad: 1, at: 'siegeworks', icon: 'catapult' },
  scout: { line: 'scout', name: 'Scout', role: 'Sees far, runs fast, finds ruins.', domain: 'land', pop: 1, hp: 60, atk: 4, period: 1.2, range: 0.75, speed: 2, sight: 8, cost: bag({ food: 40 }), time: 12, squad: 1, at: 'city', icon: 'spyglass' },
  general: { line: 'general', name: 'Commander', role: 'Leads an army. Can rally it or force a march.', domain: 'land', pop: 1, hp: 220, atk: 12, period: 1.2, range: 0.8, speed: 1.5, sight: 7, cost: bag({ food: 90, wood: 40, admin: 25 }), time: 26, squad: 1, at: 'barracks', icon: 'overlord-helm' },
  guer: { line: 'guer', name: 'Guerrillas', role: 'Vanish into buildings and strike from there. Weak in open battle.', domain: 'land', pop: 1, hp: 74, atk: 11, period: 1.7, range: 2.5, speed: 1.3, sight: 6, cost: bag({ food: 50, wood: 20 }), time: 15, squad: 3, at: 'barracks', icon: 'hooded-figure' },
  para: { line: 'para', name: 'Paratroopers', role: 'Jump from an airbase or carrier, far behind the enemy lines.', domain: 'land', pop: 1, hp: 108, atk: 13, period: 1.2, range: 2.4, speed: 1.15, sight: 7, cost: bag({ food: 60, wood: 20, oil: 6 }), time: 20, squad: 3, at: 'airbase', icon: 'parachute' },
  spy: { line: 'spy', name: 'Spies', role: 'Steal technologies, wreck buildings, stir up cities, and sniff out guerrillas.', domain: 'land', pop: 1, hp: 60, atk: 0, period: 9, range: 0, speed: 1.6, sight: 7, cost: bag({ food: 30, admin: 18 }), time: 24, squad: 1, at: 'office', civilian: true, icon: 'spy' },
  drone: { line: 'drone', name: 'Drone Swarm', role: 'Cheap and quick. Slips under energy shields. Hunts troops and siege.', domain: 'air', pop: 1, hp: 42, atk: 9, period: 0.7, range: 2, speed: 4.4, sight: 7, cost: bag({ iron: 26, oil: 16 }), time: 14, squad: 1, at: 'airbase', icon: 'delivery-drone' },
  hack: { line: 'hack', name: 'Hackers', role: 'Freeze machines, towers and energy shields for a few seconds. Bring down drones.', domain: 'land', pop: 1, hp: 80, atk: 5, period: 3, range: 5.2, speed: 1.1, sight: 7, cost: bag({ food: 50, wood: 20, know: 12 }), time: 20, squad: 2, at: 'lab', icon: 'virus' },
  eng: { line: 'eng', name: 'Engineers', role: 'Clear mines, wire and tank traps. Dig anywhere, even at the front.', domain: 'land', pop: 1, hp: 100, atk: 5, period: 1.3, range: 0.75, speed: 1.05, sight: 6, cost: bag({ food: 36, wood: 26 }), time: 16, squad: 2, at: 'barracks', icon: 'trench-spade' },
  settler: { line: 'settler', name: 'Settlers', role: 'Founds a new city.', domain: 'land', pop: 2, hp: 90, atk: 0, period: 9, range: 0, speed: 0.95, sight: 5, cost: bag({ food: 140, wood: 120 }), time: 30, squad: 3, at: 'city', civilian: true, icon: 'camping-tent' },
  supply: { line: 'supply', name: 'Supply Wagon', role: 'Nearby troops ignore attrition and heal.', domain: 'land', pop: 1, hp: 120, atk: 0, period: 9, range: 0, speed: 0.85, sight: 4, cost: bag({ food: 60, wood: 70 }), time: 18, squad: 1, at: 'siegeworks', civilian: true, icon: 'old-wagon' },
  ship: { line: 'ship', name: 'Escort Ship', role: 'Quick warship. Sinks landings and hunts submarines.', domain: 'sea', pop: 2, hp: 260, atk: 20, period: 1.8, range: 4, speed: 1.7, sight: 7, cost: bag({ wood: 130, food: 40 }), time: 26, squad: 1, at: 'dock', icon: 'trireme' },
  capital: { line: 'capital', name: 'Great Warship', role: 'Heavy guns. Beats escorts and shells the shore.', domain: 'sea', pop: 3, hp: 400, atk: 33, period: 2.4, range: 5.4, speed: 1.25, sight: 7, cost: bag({ wood: 230, food: 60 }), time: 38, squad: 1, at: 'dock', icon: 'galleon' },
  sub: { line: 'sub', name: 'Submarine', role: 'Unseen until close. Sinks great ships and carriers.', domain: 'sea', pop: 2, hp: 180, atk: 40, period: 3.4, range: 3.4, speed: 1.35, sight: 6, cost: bag({ wood: 40, food: 30 }), time: 34, squad: 1, at: 'dock', icon: 'submarine' },
  carrier: { line: 'carrier', name: 'Aircraft Carrier', role: 'A floating airbase for four aircraft. Guard it.', domain: 'sea', pop: 4, hp: 420, atk: 8, period: 1.6, range: 3.2, speed: 1.3, sight: 8, cost: bag({ wood: 260, food: 90 }), time: 46, squad: 1, at: 'dock', icon: 'carrier' },
  fighter: { line: 'fighter', name: 'Fighter', role: 'Clears the sky. Takes off by itself when enemies come near.', domain: 'air', pop: 2, hp: 80, atk: 12, period: 0.8, range: 2.4, speed: 4.2, sight: 8, cost: bag({ iron: 40, oil: 35 }), time: 24, squad: 1, at: 'airbase', icon: 'jet-fighter' },
  bomber: { line: 'bomber', name: 'Bomber', role: 'Flattens buildings and ships. Send fighters with it.', domain: 'air', pop: 3, hp: 110, atk: 34, period: 2.6, range: 1.2, speed: 3.2, sight: 6, cost: bag({ iron: 60, oil: 55 }), time: 32, squad: 1, at: 'airbase', icon: 'bombing-run' },
  missile: { line: 'missile', name: 'Guided Missile', role: 'Destroys one spot, from far away. Used once.', domain: 'air', pop: 0, hp: 1, atk: 0, period: 9, range: 0, speed: 0, sight: 0, cost: bag({ know: 220, iron: 520, oil: 420 }), time: 40, squad: 1, at: 'silo', icon: 'missile-launcher' },
  nuke: { line: 'nuke', name: 'Atomic Missile', role: 'Ends arguments, and friendships.', domain: 'air', pop: 0, hp: 1, atk: 0, period: 9, range: 0, speed: 0, sight: 0, cost: bag({ know: 1500, iron: 1200, oil: 1200 }), time: 90, squad: 1, at: 'silo', icon: 'nuclear-bomb' },
  beast: { line: 'beast', name: 'Wild Beast', role: 'Hungry.', domain: 'land', pop: 0, hp: 95, atk: 8, period: 1.3, range: 0.7, speed: 1.2, sight: 4, cost: bag({}), time: 0, squad: 1, at: '', icon: 'wolf-head' },
};
export const TIER_POWER = 1.3;
/** Name of each line at each age (tier). null: not available yet. */
export const TIER_NAMES: Partial<Record<Line, (string | null)[]>> = {
  inf: [null, 'Clubbers', 'Bronze Spears', 'Phalanx', 'Pikemen', 'Pike and Shot', 'Line Infantry', 'Anti-Tank Teams', 'Exo Lancers'],
  sword: [null, null, 'Axemen', 'Swordsmen', 'Men-at-Arms', 'Sword and Buckler', 'Grenadiers', 'Assault Troops', 'Exo Troopers'],
  ranged: [null, 'Spear Hurlers', 'Archers', 'Composite Bows', 'Crossbows', 'Arquebusiers', 'Skirmishers', 'Machine Guns', 'Railgunners'],
  cav: [null, 'Elk Riders', 'Chariots', 'Heavy Horse', 'Knights', 'Cuirassiers', 'Lancers', 'Tanks', 'Hover Tanks'],
  light: [null, null, null, 'Horse Raiders', 'Light Horse', 'Dragoons', 'Hussars', 'Armored Cars', 'Skimmers'],
  siege: [null, null, 'Battering Rams', 'Catapults', 'Trebuchets', 'Bombards', 'Howitzers', 'Rocket Artillery', 'Siege Walkers'],
  ship: [null, null, null, 'Triremes', 'Cogs', 'Carracks', 'Steam Frigates', 'Destroyers', 'Missile Corvettes'],
  capital: [null, null, null, null, null, 'Galleons', 'Ironclads', 'Battleships', 'Arsenal Ships'],
  sub: [null, null, null, null, null, null, 'Diving Boats', 'Submarines', 'Ghost Submarines'],
  carrier: [null, null, null, null, null, null, null, 'Aircraft Carriers', 'Drone Carriers'],
  missile: [null, null, null, null, null, null, null, 'Guided Missiles', 'Hypersonic Missiles'],
  fighter: [null, null, null, null, null, null, null, 'Fighters', 'Interceptors'],
  bomber: [null, null, null, null, null, null, null, 'Bombers', 'Stealth Wings'],
  guer: [null, null, null, null, null, 'Partisans', 'Guerrillas', 'Resistance', 'Shadow Cells'],
  para: [null, null, null, null, null, null, null, 'Paratroopers', 'Drop Troopers'],
  spy: [null, null, null, null, null, 'Informers', 'Spies', 'Secret Agents', 'Ghost Agents'],
  drone: [null, null, null, null, null, null, null, null, 'Drone Swarm'],
  hack: [null, null, null, null, null, null, null, null, 'Hackers'],
  eng: [null, null, null, null, null, null, 'Sappers', 'Combat Engineers', 'Nano Engineers'],
};
/** Lines that simply appear with an age. */
export const LINE_AGE: Partial<Record<Line, number>> = { eng: 6, guer: 5, para: 7, spy: 5, drone: 8, hack: 8 };
export const UPGRADABLE: Line[] = ['inf', 'sword', 'ranged', 'cav', 'light', 'siege', 'ship', 'capital', 'sub', 'carrier', 'fighter', 'bomber'];
/** Lines whose level simply follows the age. */
export const AGED: Line[] = ['scout', 'general', 'supply', 'settler', 'sub', 'missile', 'nuke', 'eng', 'guer', 'para', 'spy', 'drone', 'hack'];
/** Which bonuses a line listens to. */
export const FAMILY: Partial<Record<Line, 'inf' | 'ranged' | 'cav' | 'siege' | 'ship' | 'air'>> = { inf: 'inf', sword: 'inf', general: 'inf', scout: 'inf', eng: 'inf', guer: 'ranged', para: 'inf', hack: 'ranged', drone: 'air', ranged: 'ranged', cav: 'cav', light: 'cav', siege: 'siege', ship: 'ship', capital: 'ship', sub: 'ship', carrier: 'ship', fighter: 'air', bomber: 'air' };
export const FOOT: Line[] = ['inf', 'sword', 'ranged'];
export const RIDERS: Line[] = ['cav', 'light'];
export const NAVY: Line[] = ['ship', 'capital', 'sub', 'carrier'];
export const AIR_REACH: Partial<Record<Line, number>> = { fighter: 20, bomber: 28, drone: 17 };
export const MISSILE_REACH = [0, 0, 0, 0, 0, 0, 0, 34, 999];

/** Damage multiplier, attacker line → defender line. Spears beat riders, riders beat swords, swords beat spears; ranged beats spears; light riders beat ranged. */
export const COUNTER: Partial<Record<Line, Partial<Record<Line | 'building', number>>>> = {
  inf: { cav: 1.85, light: 1.65, sword: 0.78, ranged: 0.92, siege: 1.2, building: 0.3, supply: 1.2 },
  sword: { inf: 1.4, ranged: 1.45, siege: 1.6, cav: 0.62, light: 0.8, building: 0.42 },
  ranged: { inf: 1.5, sword: 0.85, cav: 0.62, light: 0.8, siege: 0.75, building: 0.14, fighter: 0.7, bomber: 0.8, ship: 0.35, capital: 0.2, carrier: 0.2 },
  cav: { sword: 1.55, ranged: 1.6, light: 1.35, siege: 1.8, inf: 0.6, building: 0.22, supply: 1.6, settler: 1.6 },
  light: { ranged: 1.75, siege: 2.1, supply: 2.2, settler: 2, scout: 1.6, general: 1.3, sword: 1.05, inf: 0.58, cav: 0.65, building: 0.14 },
  siege: { building: 3.4, inf: 1.1, sword: 1.05, ranged: 0.9, cav: 0.55, light: 0.4, siege: 1.2, ship: 1.3, capital: 1.3, carrier: 1.4 },
  ship: { sub: 2.6, capital: 0.7, carrier: 1.2, building: 0.9, cav: 0.9, fighter: 0.9, bomber: 1.1 },
  capital: { ship: 1.35, carrier: 1.6, building: 2.6, siege: 1.2 },
  sub: { capital: 2.1, carrier: 2.4, ship: 0.7 },
  carrier: { building: 0.3, fighter: 1.2, bomber: 1.2 },
  fighter: { bomber: 2.4, drone: 2, inf: 0.8, sword: 0.8, ranged: 0.8, cav: 0.7, light: 1.1, siege: 1.3, ship: 0.5, capital: 0.3, carrier: 0.4, sub: 0.6, building: 0.12 },
  bomber: { building: 3, inf: 1.2, sword: 1.2, ranged: 1.2, cav: 1.2, siege: 1.8, ship: 1.4, capital: 1.7, carrier: 2, sub: 1.5 },
  para: { ranged: 1.2, siege: 2, supply: 1.6, cav: 0.7, light: 0.9, building: 0.6 },
  drone: { inf: 1.2, sword: 1.2, ranged: 1.3, siege: 1.9, supply: 1.6, cav: 0.7, light: 0.9, drone: 1, building: 0.2, ship: 0.5, capital: 0.3 },
  hack: { drone: 4, cav: 2, light: 1.8, siege: 2.2, fighter: 1.5, bomber: 1.5, inf: 0.5, sword: 0.5, ranged: 0.5, building: 0.1 },
  guer: { inf: 0.8, sword: 0.75, ranged: 0.85, cav: 0.6, light: 0.7, siege: 1.6, building: 0.5 },
  eng: { building: 1.7, cav: 0.8, light: 0.8 },
  general: { building: 0.2 }, scout: { building: 0.05 }, beast: { building: 0.2 },
};
/** What a line is good and bad against, for tooltips. */
export function matchups(l: Line): { good: Line[]; bad: Line[] } {
  const all: Line[] = ['inf', 'sword', 'ranged', 'cav', 'light', 'siege', 'ship', 'capital', 'sub', 'carrier', 'fighter', 'bomber'], good: Line[] = [], bad: Line[] = [];
  for (const o of all) { if ((COUNTER[l]?.[o] ?? 1) >= 1.3) good.push(o); if ((COUNTER[o]?.[l] ?? 1) >= 1.45 && o !== 'siege' && (o !== 'bomber' || LINES[l].domain === 'sea')) bad.push(o); }
  return { good: good.slice(0, 4), bad: bad.slice(0, 3) };
}
export function counter(a: Line, b: Line | 'building'): number { return COUNTER[a]?.[b] ?? 1; }

/** Cost of a unit at a tier: base cost grows, and materials change with the age. */
export function unitBaseCost(line: Line, tier: number): Bag {
  const c = LINES[line].cost.slice();
  if (line === 'nuke' || line === 'missile') return c;
  if (line === 'fighter' || line === 'bomber' || line === 'drone') { const k = tier >= 8 ? 8 : 6; return c.map((v) => Math.round((v * k) / 5) * 5); }
  const g = Math.pow(1.36, tier - 1);
  const out = c.map((v, i) => v * (i === 6 ? 1 + (tier - 1) * 0.45 : g));
  const move = (from: number, to: number, f: number) => { const v = out[from] * f; out[from] -= v; out[to] += v * 0.85; };
  if (tier >= 3 && line !== 'settler' && line !== 'scout' && line !== 'supply') move(1, 4, line === 'ranged' ? 0.4 : 0.55);
  if (tier >= 5) move(1, 4, 0.6);
  if (line === 'siege' && tier >= 5) move(2, 4, 0.9);
  if (tier >= 7 && ['cav', 'light', 'siege', 'ship', 'capital', 'sub', 'carrier'].includes(line)) { move(0, 5, 0.65); move(1, 4, 1); }
  return out.map((v) => Math.round(v / 5) * 5);
}
