// Turning Points: once per age something comes that a nation must answer. Three answers, and each has its price.
import { bag, type Bag } from './base';
export type AnswerId = 'pay' | 'fight' | 'share';
export interface AnswerDef { id: AnswerId; name: string; line: string; cost: Bag; icon: string; }
export interface TurningDef { id: string; age: number; name: string; line: string; now: string; none: string; dur: number; icon: string; tone: string; answers: [AnswerDef, AnswerDef, AnswerDef]; }
export const TURNINGS: TurningDef[] = [
  { id: 'winter', age: 1, name: 'The Long Winter', line: 'The old people say this winter will not end.', now: 'Little grows and little can be hunted.', none: 'Two thirds of your food income is lost, and nobody new comes.', dur: 90, icon: 'snowflake-2', tone: '#a9dcf2', answers: [
    { id: 'pay', name: 'Eat the stores', line: 'You feel none of it.', cost: bag({ food: 120, admin: 9 }), icon: 'wheat' },
    { id: 'fight', name: 'Hunt the great beasts', line: 'Two giants come close. Each one feeds you well, if you can bring it down.', cost: bag({ admin: 3 }), icon: 'mammoth' },
    { id: 'share', name: 'Take in a hungry clan', line: 'Four more people for good, and they help you through. More mouths too.', cost: bag({ food: 30, admin: 6 }), icon: 'camping-tent' }] },
  { id: 'drought', age: 2, name: 'The Drought', line: 'The river is lower every week.', now: 'The fields are drying out.', none: 'Farms and hunters bring in little more than a third.', dur: 120, icon: 'heat-haze', tone: '#f0c070', answers: [
    { id: 'pay', name: 'Dig wells', line: 'You feel none of it.', cost: bag({ stone: 110, admin: 14 }), icon: 'well' },
    { id: 'fight', name: 'Take their river', line: 'War with your weakest neighbour. Nobody blames you, and raids bring double.', cost: bag({ admin: 5 }), icon: 'torch' },
    { id: 'share', name: 'Share the water', line: 'A neighbour helps and becomes a trade partner. You send food for it.', cost: bag({ admin: 9 }), icon: 'shaking-hands' }] },
  { id: 'people', age: 3, name: 'A People on the Move', line: 'Thousands are walking toward your land.', now: 'They are here.', none: 'They take what they need from your fields.', dur: 170, icon: 'walking-boot', tone: '#e8b08a', answers: [
    { id: 'pay', name: 'Pay them to walk on', line: 'They turn toward a rival instead.', cost: bag({ food: 230, admin: 18 }), icon: 'coins-pile' },
    { id: 'fight', name: 'Meet them at the border', line: 'Defeat them for loot and respect everywhere.', cost: bag({ admin: 7 }), icon: 'crossed-swords' },
    { id: 'share', name: 'Give them land', line: 'They found a free town beside you.', cost: bag({ food: 110, wood: 110, admin: 24 }), icon: 'village' }] },
  { id: 'plague', age: 4, name: 'The Plague', line: 'Ships came in with nobody alive on board.', now: 'People are dying in the streets.', none: 'Every few seconds a town loses somebody.', dur: 110, icon: 'plague-doctor-profile', tone: '#b9d08a', answers: [
    { id: 'pay', name: 'Call the doctors', line: 'Almost everybody lives.', cost: bag({ know: 230, admin: 24 }), icon: 'doctor-face' },
    { id: 'fight', name: 'Shut the gates', line: 'Nobody dies, but no trade and no newcomers for three minutes.', cost: bag({ admin: 9 }), icon: 'closed-doors' },
    { id: 'share', name: 'Stay open and help', line: 'You lose some people. Every nation you know remembers it.', cost: bag({ food: 120, admin: 12 }), icon: 'heart-wings' }] },
];
export const TURNING: Record<string, TurningDef> = Object.fromEntries(TURNINGS.map((t) => [t.id, t]));
/** Seconds after an age begins that the news arrives, and how long there is to answer. */
export const NEWS = 150, WARNING = 120;
/** A league: how long it lasts, how long the world rests afterwards. */
export const LEAGUE_TIME = 420, LEAGUE_REST = 540;
