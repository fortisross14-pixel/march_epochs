import type { HeirloomId } from '../data/heirlooms';
import type { Bag, ModKey } from '../data/base';
import type { ArmyEff } from '../data/heroes';
import type { Line } from '../data/units';
import type { FieldKind } from '../data/field';
import type { WallKind } from '../data/walls';
import type { MapId, SizeId } from './world';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type OrderKind = 'idle' | 'move' | 'amove' | 'attack' | 'found' | 'explore' | 'hide' | 'jump' | 'spy';
export interface Order { k: OrderKind; c: number; t: number; }
export interface Unit {
  id: number; n: number; line: Line; tier: number; uq: number; // uq: index of the civ's unique unit, or -1
  x: number; y: number; z: number; c: number;                  // unit direction and cell
  hx: number; hy: number; hz: number;                          // heading (tangent)
  hp: number; mhp: number; mor: number; xp: number;
  o: Order; path: number[]; pi: number; dest: number;
  stance: 0 | 1 | 2; form: 0 | 1 | 2 | 3; cd: number; tgt: number; hit: number; rout: number; still: number;
  buff: number; march: number; ab: number; base: number; mv: boolean; dmgBy: number; repath: number;
  // aircraft: where they live, seconds of fuel, on the ground
  home: number; fuel: number; down: boolean;
  led: number; hero: number;              // the commander this squad follows; the commander this unit is
  near: boolean; fort: number;            // close to its commander; sheltered by walls of this level
  dug: number; dig: number;               // 1 in a trench, 2 beside a bunker; when it last took enemy works apart
  in: number; hid: boolean; loud: number; amb: number; // the building it hides in; lying in wait in the woods; when it last gave itself away
  sky: number;                            // 1 in the plane, then down to 0 under the parachute
  jam: number;                            // frozen by hackers until
  guard: number;                          // a beast that guards a treasure: its cell + 1
  load?: number;                          // settlers on the move: the town they carry, or -1 for a free town
  hired?: boolean;                        // a free company: wants wages, takes no room
}
export interface Field { c: number; n: number; k: FieldKind; hp: number; mhp: number; sp: number; } // sp: nations that found this mine, as bits
export interface Dig { id: number; n: number; k: FieldKind | WallKind; cells: number[]; at: number; p: number; crew: number; eng?: number; lost?: number; }
export interface Hero { id: number; name: string; spec: string; xp: number; lv: number; items: string[]; u: number; back: number; wins: number; s: ArmyEff; }
export interface Hoard { c: number; item: string; guard: number; }
export interface Road { a: number; b: number; cells: number[]; k: number; }
export interface QItem { line: Line; p: number; time: number; cost: Bag; }
export interface Building {
  id: number; n: number; type: string; city: number; c: number; hp: number; mhp: number; prog: number; workers: number; rich: number;
  q: QItem[]; rally: number; cd: number; tgt: number; hit: number; age: number; loop: boolean; born: number;
  ask?: number;                           // builders sent here by hand: served before any other site
  crew: number;                           // citizens building, improving or enlarging it right now
  lv: number; up: number;                 // level 1-3, and progress of an upgrade (-1: none)
  pj: string; pp: number;                 // study under way, and its progress
  ch?: number; chT?: number; jam?: number; // energy shield: charge, last hit; frozen until
  idle?: number; sack?: number; took?: number; // plundered until; how far the raid is; what it has taken
  sus?: number;                           // when someone last struck from inside
  ms: number;                             // guided missiles in store (workers counts the atomic ones)
}
export interface City {
  free?: 'colony' | 'vassal';             // rules itself: no workers, no orders, but it sends goods
  move?: number; levy?: number;           // the settlers on their way to its new place; seconds since the last squad
  wl: number; gap: number; own?: boolean; // walls: level 0-3, and pieces missing; drawn by hand instead of ordered as a ring
  job: '' | 'wall' | 'road'; jp: number; jl: number; // what the whole town is building, its progress, the wall level it will be
  show: string;                           // treasure on display
  lvl: number; up: number;  id: number; b: number; n: number; name: string; c: number; pop: number; grow: number; first: number; was?: number; blk: number; ash: number; ashBy: number; call?: number; /* citizens sent for */ cap: boolean; capBy: number; capT: number; unrest: number; }
/** A caravan: from, to, worth, the good it brings, and the good the partner has plenty of. */
export interface Route { a: number; b: number; v: number; r: number; p: number; }
export interface Nation {
  id: number; civ: number; human: boolean; alive: boolean; age: number; res: Bag; rate: number[]; gross: number[];
  techs: boolean[]; tech: number; techP: number; techQ: number[]; ageP: number;
  tiers: Partial<Record<Line, number>>; mods: Partial<Record<ModKey, number>>;
  pop: number; army: number; cap: number; cities: number; cityLimit: number; idle: number;
  builders: number; proj: Record<string, true>; gov: string; govT: number; dec: string; decT: number; councilT: number;
  weight: number[]; auto: boolean; jobs: number[]; slots: number[];
  routes: Route[]; wants: Record<number, number>; /* what the player asked each partner city for */ tradeV: number; gdp: number; power: number; land: number;
  starve: number; trade: number[]; // trade: price pressure per resource
  heroes: Hero[]; vault: string[];
  mastery: string[]; rest: Record<string, number>; owed?: number; turns: Turn[]; ageAt: number; mark?: Mark; gift?: string; back?: Line[]; /* squads that will wake up again */ /* an Heirloom not used up yet */ seat?: number; /* the city it began with */ // chosen Masteries, when each can be used again, unpaid wages
  /** Campaign only: how a side behaves, when it may set out, and what it is allowed. */
  role?: 'off' | 'calm' | 'war'; hold?: number; lim?: number; room?: number; pace?: number; /** Reach of its aircraft, times this. */ wing?: number;
  space: number; spaceP: number; flight: number; ecoT: number; bad: number;
  ai: AIState | null; stats: { kills: number; lost: number; built: number; taken: number; wars: number }; hist: number[];
}
export interface AIState { /** Runs the towns only: somebody else leads the army. */ townsOnly?: boolean;
  t: number; plan: 'war' | 'science' | 'trade' | 'dipl'; target: number; warT: number; staging: number; wave: number[]; mode: 'peace' | 'gather' | 'attack' | 'defend';
  aggr: number; tradeK: number; sci: number; exp: number; loyal: number; offerT: number; threat: number; noRes: number; focus: number; launched: number; polT?: number; wish?: string; lessonT?: number;
}
export type Treaty = 'open' | 'trade' | 'pact' | 'ally';
export interface Pair { met: boolean; war: boolean; open: boolean; trade: boolean; pact: boolean; ally: boolean; truce: number; since: number; }
export interface Offer { id: number; from: number; to: number; kind: OfferKind; t: number; res?: number; amt?: number; tech?: number; }
export type OfferKind = 'peace' | 'open' | 'trade' | 'pact' | 'ally' | 'gift' | 'demand' | 'lesson';
export interface Tribute { from: number; to: number; until: number; cut?: number; /* ships without a flag, not a treaty */ pirate?: boolean; }
/** Weather somebody made. */
export interface Storm { c: number; n: number; until: number; }
/** A Turning Point in a nation's life. */
export interface Turn { id: string; at: number; ans?: 'pay' | 'fight' | 'share'; hit?: boolean; over?: boolean; who?: number; to?: number; foes?: number[]; last?: number; }
export interface League { against: number; members: number[]; until: number; }
export interface UN { b: number; next: number; round: number; last: { cand: number[]; votes: number[]; by: number[] } | null; }
export interface Win { n: number; kind: 'conquest' | 'diplomacy' | 'economy' | 'space' | 'defeat' | 'mission' | 'short'; t: number; }
/** Counted when an age begins, so the Age page can say what changed. */
export interface Mark { t: number; pop: number; cities: number; tech: number; kills: number; lost: number; built: number; taken: number; wars: number; }

export type Ev =
  | { k: 'shot'; from: number; to: number; line: Line | 'tower'; tier: number; hit: boolean; x: number; y: number; z: number; tx: number; ty: number; tz: number }
  | { k: 'die'; id: number; line: Line; n: number; x: number; y: number; z: number }
  | { k: 'raze'; id: number; type: string; n: number; c: number }
  | { k: 'built'; id: number; n: number; type: string; c: number }
  | { k: 'placed'; id: number; n: number; type: string; c: number }
  | { k: 'trained'; id: number; n: number; line: Line; c: number }
  | { k: 'tech'; n: number; tech: number }
  | { k: 'age'; n: number; age: number }
  | { k: 'capture'; n: number; from: number; city: number }
  | { k: 'found'; n: number; city: number }
  | { k: 'route'; n: number; b: number; r: number }
  | { k: 'ruin'; n: number; c: number; res: number; amt: number }
  | { k: 'met'; a: number; b: number }
  | { k: 'war'; a: number; b: number } | { k: 'peace'; a: number; b: number } | { k: 'treaty'; a: number; b: number; t: Treaty; on: boolean }
  | { k: 'offer'; offer: Offer }
  | { k: 'reply'; from: number; kind: OfferKind; ok: boolean; why: string }
  | { k: 'out'; n: number; by: number }
  | { k: 'vote'; un: UN } | { k: 'nuke'; n: number; c: number; from: number }
  | { k: 'project'; n: number; id: string; c: number } | { k: 'level'; n: number; city: number; lvl: number } | { k: 'upgraded'; n: number; id: number; type: string; lv: number; c: number }
  | { k: 'gov'; n: number; id: string } | { k: 'decree'; n: number; id: string } | { k: 'council'; n: number; ok: boolean; call: boolean; yes: number; need: number } | { k: 'missile'; n: number; c: number; from: number }
  | { k: 'launch'; n: number } | { k: 'spacepart'; n: number; part: number } | { k: 'ecolead'; n: number; on: boolean }
  | { k: 'win'; win: Win }
  | { k: 'alert'; n: number; kind: 'attack' | 'starve' | 'winter' | 'pop' | 'idle' | 'rout' | 'crash'; c: number }
  | { k: 'walls'; n: number; city: number; lvl: number; fresh: boolean } | { k: 'road'; n: number; a: number; b: number; on: boolean } | { k: 'roads' }
  | { k: 'fate'; n: number; from: number; city: number; f: 'keep' | 'loot' | 'free' | 'vassal' | 'tribute'; to: number }
  | { k: 'turning'; n: number; id: string; what: 'news' | 'answer' | 'hit' | 'kill' | 'revolt' | 'loss' | 'sent' | 'end'; ans?: 'pay' | 'fight' | 'share'; amt?: number } | { k: 'count'; n: number; at: number } | { k: 'league'; what: 'form' | 'join' | 'leave' | 'end'; n: number; against: number }
  | { k: 'mastery'; n: number; id: string } | { k: 'verb'; n: number; id: string; c: number; m: number } | { k: 'moved'; n: number; city: number; c: number } | { k: 'tribute'; from: number; to: number; on: boolean } | { k: 'lesson'; from: number; to: number; tech: number; res: number; amt: number } | { k: 'copied'; n: number; from: number; tech: number; gave: number } | { k: 'lured'; n: number; by: number; city: number; m: number } | { k: 'levy'; n: number; city: number; id: number; c: number } | { k: 'quit'; n: number; m: number }
  | { k: 'spy'; n: number; from: number; id: number; type: string; c: number; what: 'tech' | 'know' | 'sabotage' | 'unrest' | 'caught'; tech: number; amt: number } | { k: 'sniffed'; n: number; id: number; c: number } | { k: 'scorch'; n: number; city: number; c: number } | { k: 'shield'; id: number; n: number; c: number; on: boolean } | { k: 'jam'; id: number; n: number; c: number }
  | { k: 'raid'; n: number; from: number; id: number; type: string; c: number; res: number; amt: number } | { k: 'blockade'; n: number; from: number; city: number; c: number; on: boolean } | { k: 'jump'; n: number; id: number; c: number } | { k: 'landed'; n: number; id: number; c: number }
  | { k: 'hid'; id: number; n: number; c: number; on: boolean } | { k: 'hint'; id: number; n: number; by: number; c: number } | { k: 'ambush'; n: number; from: number; c: number }
  | { k: 'field'; c: number; n: number; f: FieldKind; on: boolean; boom: boolean } | { k: 'dug'; n: number; f: FieldKind | WallKind; c: number; m: number } | { k: 'wallbit'; c: number; n: number } | { k: 'nogate'; n: number; city: number }
  | { k: 'hero'; n: number; id: number; what: 'hired' | 'level' | 'fell' | 'back'; by: number; c: number }
  | { k: 'item'; n: number; item: string; how: 'found' | 'made' | 'taken' | 'lost'; c: number; from: number }
  | { k: 'say'; who: string; text: string } | { k: 'goal'; id: string; what: 'new' | 'done' | 'missed' }
  | { k: 'territory' } | { k: 'grow'; n: number; c: number };

export interface Settings { seed: number; size: SizeId; civ: number; diff: Difficulty; civs?: number[]; map?: MapId;
  /** How the planet is made. 1: the first, denser kind, kept for older saves. 2: forests in clumps, open ground around every start. */
  gen?: 1 | 2;
  /** A campaign chapter: brings its own planet, sides and goals. */
  mission?: string;
  /** The practice field: free people, nothing to pay, nobody else on the planet. */
  field?: boolean;
  /** Short game: the first and the last of its three ages. */
  span?: [number, number];
  /** Another way to open: see data/heirlooms. */
  heirloom?: HeirloomId;
  /** A Mastery brought along from another planet. */
  carry?: string; }
/** Difficulty numbers. The human's own bonus applies to `you`; rivals use `ai`. */
export interface DiffDef { name: string; line: string; aiRate: number; aiCost: number; aiThink: number; aiArmy: number; warStart: number; youRate: number; youHp: number; mercy: number; }
export const DIFF: Record<Difficulty, DiffDef> = {
  easy: { name: 'Settler', line: 'Relaxed. Rivals are slow and forgiving.', aiRate: 0.62, aiCost: 1.15, aiThink: 5, aiArmy: 0.55, warStart: 1080, youRate: 1.2, youHp: 1.15, mercy: 25 },
  medium: { name: 'Ruler', line: 'A fair fight. Plan well and you win.', aiRate: 0.8, aiCost: 1, aiThink: 2.4, aiArmy: 0.9, warStart: 660, youRate: 1, youHp: 1, mercy: 6 },
  hard: { name: 'Legend', line: 'Rivals react fast and strike at weakness.', aiRate: 0.905, aiCost: 0.985, aiThink: 1.5, aiArmy: 1.05, warStart: 600, youRate: 1, youHp: 1, mercy: 2 },
};
