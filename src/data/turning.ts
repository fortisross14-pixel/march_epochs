// Turning Points: once per age something comes that a nation must answer. Three answers, and each has its price.
import { bag, type Bag } from './base';
export type AnswerId = 'pay' | 'fight' | 'share';
export interface AnswerDef { id: AnswerId; name: string; line: string; cost: Bag; icon: string; }
export interface TurningDef { id: string; age: number; name: string; line: string; now: string; none: string; dur: number; icon: string; tone: string; answers: [AnswerDef, AnswerDef, AnswerDef]; }
export const TURNINGS: TurningDef[] = [
  { id: 'winter', age: 1, name: 'The Long Winter', line: 'The old people say this winter will not end.', now: 'Little grows and little can be hunted.', none: 'Two thirds of your food income is lost, and nobody new comes.', dur: 90, icon: 'snowflake-2', tone: '#a9dcf2', answers: [
    { id: 'pay', name: 'Eat the stores', line: 'You feel none of it.', cost: bag({ food: 85, admin: 6 }), icon: 'wheat' },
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
  { id: 'faith', age: 5, name: 'The New Faith', line: 'Somebody nailed a paper to a church door.', now: 'Every town argues about it.', none: 'Your towns take turns in revolt.', dur: 150, icon: 'holy-symbol', tone: '#e6c7f0', answers: [
    { id: 'pay', name: 'Let both preach', line: 'Officials keep the peace. You feel none of it.', cost: bag({ food: 330, admin: 26 }), icon: 'freedom-dove' },
    { id: 'fight', name: 'Forbid it', line: 'The towns stay calm, but nobody dares to think. Research takes twice as long.', cost: bag({ admin: 14 }), icon: 'padlock' },
    { id: 'share', name: 'Join it', line: 'Knowledge flows, a quarter more than before. Every nation you know dislikes it.', cost: bag({ know: 260, admin: 20 }), icon: 'candle-flame' }] },
  { id: 'strike', age: 6, name: 'The Great Strike', line: 'The whistles blow and nobody comes to work.', now: 'Half your people have put down their tools.', none: 'Everybody works at half speed.', dur: 130, icon: 'striking-splinter', tone: '#f2a38c', answers: [
    { id: 'pay', name: 'Raise the wages', line: 'Work goes on as before.', cost: bag({ food: 850, admin: 32 }), icon: 'money-stack' },
    { id: 'fight', name: 'Send the soldiers', line: 'Work goes on, but every town loses a citizen and your capital will not forget.', cost: bag({ admin: 16 }), icon: 'sword-brandish' },
    { id: 'share', name: 'Give them a share', line: 'A little slower for now. Afterwards six new citizens come to stay.', cost: bag({ iron: 260, admin: 40 }), icon: 'three-friends' }] },
  { id: 'crash', age: 7, name: 'The Crash', line: 'Yesterday every paper was worth a fortune.', now: 'The markets are empty.', none: 'A fifth of your stores is gone, and trade stops.', dur: 150, icon: 'falling', tone: '#9fc3e8', answers: [
    { id: 'pay', name: 'Save the banks', line: 'You feel none of it.', cost: bag({ iron: 600, admin: 45 }), icon: 'bank' },
    { id: 'fight', name: 'Close the borders', line: 'No trade at all, but your own people work a third harder.', cost: bag({ admin: 20 }), icon: 'barricade' },
    { id: 'share', name: 'Save a neighbour too', line: 'Half your trade goes on, and they become a close friend.', cost: bag({ food: 1500, admin: 40 }), icon: 'shaking-hands' }] },
  { id: 'machines', age: 8, name: 'The Machines Wake', line: 'They have stopped asking for orders.', now: 'They are outside your towns.', none: 'They take your towns apart, wall by wall.', dur: 170, icon: 'robot-antennas', tone: '#9be8dc', answers: [
    { id: 'pay', name: 'Send them elsewhere', line: 'They walk toward a rival instead.', cost: bag({ know: 1500, admin: 50 }), icon: 'lever' },
    { id: 'fight', name: 'Break them', line: 'Defeat them for spare parts and respect everywhere.', cost: bag({ admin: 20 }), icon: 'gear-hammer' },
    { id: 'share', name: 'Give them a town', line: 'They found a free town beside you.', cost: bag({ iron: 1400, admin: 60 }), icon: 'robot-golem' }] },
];
/** Strangers who walk toward a town: their events share the same rules. */
export const WALKERS = ['people', 'machines'];
export const TURNING: Record<string, TurningDef> = Object.fromEntries(TURNINGS.map((t) => [t.id, t]));
/** Seconds after an age begins that the news arrives, and how long there is to answer. */
export const NEWS = 150, WARNING = 120;
/** A league: how long it lasts, how long the world rests afterwards. */
export const LEAGUE_TIME = 420, LEAGUE_REST = 540;
/** Places on the painted sheets: the event, and its three answers. */
export const turningArt = (id: string) => TURNINGS.findIndex((t) => t.id === id);
export const answerArt = (id: string, a: AnswerId) => turningArt(id) * 3 + ['pay', 'fight', 'share'].indexOf(a);
/** Which part of an answer's picture shows on its wide card, from top (0) to bottom (100). */
export const answerView = (i: number) => ({ 4: 42, 8: 60, 16: 85, 17: 65, 18: 40, 19: 70, 20: 45, 21: 45, 22: 34, 23: 72 } as Record<number, number>)[i] ?? 30;
