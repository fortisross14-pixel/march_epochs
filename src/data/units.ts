import { type Bag, bag } from './base';

export type Line = 'inf' | 'ranged' | 'cav' | 'siege' | 'scout' | 'general' | 'settler' | 'supply' | 'ship' | 'fighter' | 'bomber' | 'nuke' | 'beast';
export type Domain = 'land' | 'sea' | 'air';
export interface LineDef {
  line: Line; name: string; role: string; domain: Domain; pop: number; hp: number; atk: number; period: number; range: number;
  speed: number; sight: number; cost: Bag; time: number; squad: number; at: string; civilian?: boolean; icon: string;
}
/** Base numbers at tier 1. Each tier multiplies health and attack (see TIER_POWER). */
export const LINES: Record<Line, LineDef> = {
  inf: { line: 'inf', name: 'Infantry', role: 'Holds the line. Strong against cavalry.', domain: 'land', pop: 1, hp: 130, atk: 11, period: 1.2, range: 0.75, speed: 0.95, sight: 5, cost: bag({ food: 42, wood: 14 }), time: 15, squad: 4, at: 'barracks', icon: 'sword-brandish' },
  ranged: { line: 'ranged', name: 'Ranged', role: 'Kills at a distance. Strong against infantry.', domain: 'land', pop: 1, hp: 80, atk: 10, period: 1.4, range: 3.6, speed: 0.95, sight: 6, cost: bag({ food: 28, wood: 34 }), time: 15, squad: 4, at: 'barracks', icon: 'bow-arrow' },
  cav: { line: 'cav', name: 'Cavalry', role: 'Fast. Strong against ranged and siege.', domain: 'land', pop: 2, hp: 165, atk: 15, period: 1.25, range: 0.8, speed: 1.7, sight: 6, cost: bag({ food: 78, wood: 26 }), time: 20, squad: 3, at: 'stable', icon: 'cavalry' },
  siege: { line: 'siege', name: 'Siege', role: 'Breaks cities and breaks morale. Needs guarding.', domain: 'land', pop: 2, hp: 95, atk: 26, period: 3.2, range: 4.8, speed: 0.62, sight: 5, cost: bag({ wood: 110, stone: 40 }), time: 28, squad: 1, at: 'siegeworks', icon: 'catapult' },
  scout: { line: 'scout', name: 'Scout', role: 'Sees far, runs fast, finds ruins.', domain: 'land', pop: 1, hp: 60, atk: 4, period: 1.2, range: 0.75, speed: 2, sight: 8, cost: bag({ food: 40 }), time: 12, squad: 1, at: 'city', icon: 'spyglass' },
  general: { line: 'general', name: 'General', role: 'Steadies nearby troops. Can rally or force a march.', domain: 'land', pop: 1, hp: 220, atk: 12, period: 1.2, range: 0.8, speed: 1.5, sight: 7, cost: bag({ food: 120, wood: 60 }), time: 26, squad: 1, at: 'barracks', icon: 'overlord-helm' },
  settler: { line: 'settler', name: 'Settlers', role: 'Founds a new city.', domain: 'land', pop: 2, hp: 90, atk: 0, period: 9, range: 0, speed: 0.95, sight: 5, cost: bag({ food: 140, wood: 120 }), time: 30, squad: 3, at: 'city', civilian: true, icon: 'camping-tent' },
  supply: { line: 'supply', name: 'Supply Wagon', role: 'Nearby troops ignore attrition and heal.', domain: 'land', pop: 1, hp: 120, atk: 0, period: 9, range: 0, speed: 0.85, sight: 4, cost: bag({ food: 60, wood: 70 }), time: 18, squad: 1, at: 'siegeworks', civilian: true, icon: 'old-wagon' },
  ship: { line: 'ship', name: 'Warship', role: 'Rules the coast and sinks landings.', domain: 'sea', pop: 2, hp: 260, atk: 20, period: 1.8, range: 4, speed: 1.7, sight: 7, cost: bag({ wood: 130, food: 40 }), time: 26, squad: 1, at: 'dock', icon: 'galleon' },
  fighter: { line: 'fighter', name: 'Fighter', role: 'Clears the sky. Harries troops.', domain: 'air', pop: 2, hp: 80, atk: 12, period: 0.8, range: 2.4, speed: 4.2, sight: 8, cost: bag({ iron: 40, oil: 35 }), time: 24, squad: 1, at: 'airbase', icon: 'jet-fighter' },
  bomber: { line: 'bomber', name: 'Bomber', role: 'Flattens buildings. Needs escorts.', domain: 'air', pop: 3, hp: 110, atk: 34, period: 2.6, range: 1.2, speed: 3.2, sight: 6, cost: bag({ iron: 60, oil: 55 }), time: 32, squad: 1, at: 'airbase', icon: 'bombing-run' },
  nuke: { line: 'nuke', name: 'Atomic Missile', role: 'Ends arguments, and friendships.', domain: 'air', pop: 0, hp: 1, atk: 0, period: 9, range: 0, speed: 0, sight: 0, cost: bag({ know: 1500, iron: 1200, oil: 1200 }), time: 90, squad: 1, at: 'silo', icon: 'nuclear-bomb' },
  beast: { line: 'beast', name: 'Wild Beast', role: 'Hungry.', domain: 'land', pop: 0, hp: 95, atk: 8, period: 1.3, range: 0.7, speed: 1.2, sight: 4, cost: bag({}), time: 0, squad: 1, at: '', icon: 'wolf-head' },
};
export const TIER_POWER = 1.3;
/** Name of each line at each age (tier). null: not available yet. */
export const TIER_NAMES: Partial<Record<Line, (string | null)[]>> = {
  inf: [null, 'Clubbers', 'Bronze Spears', 'Phalanx', 'Pikemen', 'Pike and Shot', 'Line Infantry', 'Riflemen', 'Exo Troopers'],
  ranged: [null, 'Spear Hurlers', 'Archers', 'Composite Bows', 'Crossbows', 'Arquebusiers', 'Skirmishers', 'Machine Guns', 'Railgunners'],
  cav: [null, 'Elk Riders', 'Chariots', 'Horsemen', 'Knights', 'Cuirassiers', 'Lancers', 'Tanks', 'Hover Tanks'],
  siege: [null, null, 'Battering Rams', 'Catapults', 'Trebuchets', 'Bombards', 'Howitzers', 'Rocket Artillery', 'Siege Walkers'],
  ship: [null, null, null, 'Triremes', 'Cogs', 'Galleons', 'Ironclads', 'Destroyers', 'Arsenal Ships'],
  fighter: [null, null, null, null, null, null, null, 'Fighters', 'Interceptors'],
  bomber: [null, null, null, null, null, null, null, 'Bombers', 'Stealth Wings'],
};
export const UPGRADABLE: Line[] = ['inf', 'ranged', 'cav', 'siege', 'ship', 'fighter', 'bomber'];

/** Damage multiplier, attacker line → defender line. */
export const COUNTER: Partial<Record<Line, Partial<Record<Line | 'building', number>>>> = {
  inf: { cav: 1.6, ranged: 0.95, inf: 1, siege: 1.3, building: 0.32, general: 1 },
  ranged: { inf: 1.5, cav: 0.62, ranged: 1, siege: 0.75, building: 0.14, fighter: 0.7, bomber: 0.8, ship: 0.35 },
  cav: { ranged: 1.75, siege: 1.9, inf: 0.68, cav: 1, building: 0.22, supply: 1.6, settler: 1.6 },
  siege: { building: 3.4, inf: 1.1, ranged: 0.9, cav: 0.55, siege: 1.2, ship: 1.5 },
  ship: { ship: 1, building: 1.3, inf: 1, ranged: 1, cav: 0.9, siege: 1 },
  fighter: { bomber: 2.4, fighter: 1, inf: 0.8, ranged: 0.8, cav: 0.8, siege: 1.3, ship: 0.6, building: 0.15 },
  bomber: { building: 3, inf: 1.2, ranged: 1.2, cav: 1.2, siege: 1.8, ship: 1.7 },
  general: { building: 0.2 }, scout: { building: 0.05 }, beast: { building: 0.2 },
};
export function counter(a: Line, b: Line | 'building'): number { return COUNTER[a]?.[b] ?? 1; }

/** Cost of a unit at a tier: base cost grows, and materials change with the age. */
export function unitBaseCost(line: Line, tier: number): Bag {
  const c = LINES[line].cost.slice();
  if (line === 'nuke') return c;
  if (line === 'fighter' || line === 'bomber') { const k = tier >= 8 ? 8 : 6; return c.map((v) => Math.round((v * k) / 5) * 5); }
  const g = Math.pow(1.36, tier - 1);
  const out = c.map((v) => v * g);
  const move = (from: number, to: number, f: number) => { const v = out[from] * f; out[from] -= v; out[to] += v * 0.85; };
  if (tier >= 3 && ['inf', 'cav', 'siege', 'ship', 'ranged', 'general'].includes(line)) move(1, 4, line === 'ranged' ? 0.4 : 0.55);
  if (tier >= 5) move(1, 4, 0.6);
  if (line === 'siege' && tier >= 5) move(2, 4, 0.9);
  if (tier >= 7 && ['cav', 'siege', 'ship'].includes(line)) { move(0, 5, 0.65); move(1, 4, 1); }
  return out.map((v) => Math.round(v / 5) * 5);
}
