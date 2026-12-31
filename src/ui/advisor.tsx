import { MASTERIES } from '../data/mastery';
import { openAge, ruled, whyNotMaster } from '../sim/mastery';
import { loot } from '../sim/spies';
// First steps. One goal at a time, then short reminders when something is clearly missing.
import { AGES } from '../data/base';
import { TECHS, TECH_IX, techsFor } from '../data/techs';
import { settings, setSetting } from '../app/store';
import { FOOT, RIDERS } from '../data/units';
import type { Session } from '../app/session';
import { Btn, Icon } from './bits';
interface Goal { id: string; t: string; line: string; done: (s: Session) => boolean; tab?: string; }
const has = (s: Session, ...b: string[]) => s.g.bldsOf[s.g.me].some((x) => b.includes(x.type));
const GOALS: Goal[] = [
  { id: 'cam', t: 'Look around', line: 'Move with WASD or the arrows. Scroll to zoom.', done: (s) => (s.moved > 8 && s.zoomed > 0) || s.g.t > 45 },
  { id: 'hunt', t: 'Feed your people', line: 'Pick Hunting Camp below, then click near deer.', done: (s) => has(s, 'hunt', 'farm', 'dock'), tab: 'economy' },
  { id: 'work', t: 'Put people to work', line: 'Right-click a building to send someone, or press + under Food at the top.', done: (s) => s.n.jobs[0] > 1 || s.n.auto },
  { id: 'wood', t: 'Bring in wood', line: 'Place a Lumber Camp by the trees, then right-click it to send people.', done: (s) => s.n.jobs[1] > 0, tab: 'economy' },
  { id: 'scout', t: 'Send your scout', line: 'Click the scout, then choose Explore.', done: (s) => s.g.byNation[s.g.me].some((u) => u.line === 'scout' && u.o.k === 'explore') || s.g.explored[s.g.me].reduce((a, b) => a + b, 0) > 1100 },
  { id: 'tech', t: 'Learn something', line: 'Pick a technology in Research. It takes minutes, so carry on meanwhile.', done: (s) => s.n.tech >= 0 || s.n.techs.some(Boolean) },
  { id: 'home', t: 'Make room to grow', line: 'Build Homes, under the City tab. People move in by themselves while there is food.', done: (s) => has(s, 'house'), tab: 'city' },
  { id: 'army', t: 'Raise a guard', line: 'Build Barracks, select them, train spears.', done: (s) => s.g.byNation[s.g.me].filter((u) => FOOT.includes(u.line)).length > 2 || s.n.age > 1, tab: 'military' },
  { id: 'stone', t: 'Cut some stone', line: 'The next age asks for it. Place a Quarry by rocks.', done: (s) => has(s, 'quarry') || s.n.age > 1, tab: 'economy' },
  { id: 'age', t: 'Reach the Bronze Age', line: `Learn ${techsFor(1)} technologies, then press Advance.`, done: (s) => s.n.age > 1 || s.n.ageP >= 0 },
  { id: 'know', t: 'Open a University', line: 'Learn Writing first. Then put people in it, as in a farm.', done: (s) => has(s, 'university') || s.n.age > 4, tab: 'works' },
  { id: 'city2', t: 'Found a second city', line: 'Train Settlers in your city and send them out.', done: (s) => s.n.cities > 1 || s.n.age > 3 },
  { id: 'town', t: 'Grow a Post into a Town', line: 'Select your new Post. It needs 5 citizens, 2 Homes and some administration.', done: (s) => [...s.g.cities.values()].filter((c) => c.n === s.g.me && c.lvl > 1).length > 1 || s.n.age > 4 },
  { id: 'office', t: 'Set up an Office', line: 'Learn Writing first. Officials gather administration.', done: (s) => has(s, 'office') || s.n.age > 4, tab: 'works' },
  { id: 'court', t: 'Build a Palace', line: 'Your capital must be a City. Then pick a government.', done: (s) => has(s, 'palace') || s.n.age > 5, tab: 'city' },
  { id: 'wall', t: 'Wall in your capital', line: 'Open the Walls tab and draw a palisade with a gate, or let the city build the whole ring.', done: (s) => [...s.g.cities.values()].some((c) => c.n === s.g.me && (c.wl > 0 || c.job === 'wall')) || s.n.age > 4 },
  { id: 'hero', t: 'Choose a commander', line: 'Press J. It costs administration, and squads can join them.', done: (s) => s.n.heroes.length > 0 || s.n.age > 5 },
  { id: 'group', t: 'Number your troops', line: 'Select some, press Shift + 1. After that, 1 selects them.', done: (s) => s.groups.some((x) => x.length > 0) || s.n.age > 5 },
  { id: 'shelf', t: 'Build a Library', line: 'Learn Philosophy. One Library helps every University in its city.', done: (s) => has(s, 'library') || s.n.age > 5, tab: 'works' },
  { id: 'trade', t: 'Open a market', line: 'Then offer trade to a neighbour under Nations.', done: (s) => has(s, 'market'), tab: 'economy' },
];
const passed = new WeakMap<object, Set<string>>();
const NEXT = (s: Session): [string, string] | null => {
  const { g, n } = s; if (n.res[0] < 60 && n.rate[0] < 0) return ['Food is running out', n.age > 1 ? n.jobs[0] < n.slots[0] ? 'Press + under Food to send more people.' : 'Build farms, then put people on them.' : n.jobs[0] < n.slots[0] ? 'Press + under Food to send more people.' : 'Build another Hunting Camp or a Farm.'];
  if (!g.free(n) && g.sites(g.me).length) return ['Nobody is free to build', 'Press − on a job at the top to free someone.'];
  const open = n.jobs.findIndex((j, i) => j < n.slots[i]); if (!n.auto && n.idle > 3 && open >= 0) return [`${n.idle} citizens have nothing to do`, 'Right-click a workplace to send them, or press + at the top.'];
  if (n.pop + n.army >= n.cap - 1 && n.cap < 150) return ['Your cities are full', 'Build Homes so people keep coming.'];
  if (n.tech < 0 && !n.techQ.length && TECHS.some((_, i) => !g.whyNotTech(g.me, i) && g.can(g.me, g.techCost(g.me, i)))) return ['Nobody is studying', 'Press T and pick a technology. Click more to line them up.'];
  if (n.age >= 3 && n.techs[TECH_IX.writing] && n.slots[3] && !n.jobs[3] && !n.auto) return ['Your Universities are empty', 'Right-click one to send people.'];
  if (n.age >= 3 && !has(s, 'mine') && n.rate[4] < 2) return ['No iron yet', 'Place an Iron Mine near ore.']; if (n.age >= 6 && !has(s, 'oilwell') && n.rate[5] < 2) return ['No oil yet', 'Oil Wells go on black seeps.'];
  if (n.age >= 3 && !g.byNation[g.me].some((u) => FOOT.includes(u.line) || RIDERS.includes(u.line))) return ['You have no army', 'Neighbours notice that sort of thing.'];
  if (n.age >= 6 && !g.digs.length && ![...g.field.values()].some((f) => f.n === g.me) && g.nations.some((o) => o.id < g.count && o.id !== g.me && o.alive && g.pair(g.me, o.id).war)) return ['Walls no longer hold', 'Open the Front tab and draw a trench facing the enemy.'];
  if (n.age >= 5) { const c = [...g.cities.values()].find((x) => (x.first === g.me || x.was === g.me) && g.hostile(g.me, x.n)); if (c && !g.byNation[g.me].some((u) => u.line === 'guer')) return [`${c.name} is under the enemy`, 'Train Guerrillas in the Barracks and hide them in its buildings.']; }
  if (n.age >= 5 && g.bldsOf[g.me].some((b) => b.type === 'office' && b.prog >= 1) && !g.byNation[g.me].some((u) => u.line === 'spy')) for (let o = 0; o < g.count; o++) if (o !== g.me && g.nations[o].alive && g.pair(g.me, o).met && !g.pair(g.me, o).ally && loot(g, g.me, o).length >= 3) return ['Others know more than you', 'Train Spies in an Office, then right-click a foreign Library or University.'];
  { const c = g.citiesOf(g.me).find((x) => x.blk); if (c && !g.byNation[g.me].some((u) => u.line === 'ship' || u.line === 'capital')) return [`${c.name} is cut off from the sea`, 'Build warships in the Harbor and drive the enemy fleet away.']; }
  if (openAge(g, g.me) && g.t > 150 && MASTERIES.some((m) => m.age === openAge(g, g.me) && !whyNotMaster(g, g.me, m.id))) return ['Choose a Mastery', 'Press O. One of three new actions is yours to pick.'];
  const up = g.citiesOf(g.me).find((c) => !g.whyNotLevel(c)); if (up) return [`${up.name} can grow`, `Select it and make it a ${up.lvl === 1 ? 'Town' : 'City'}.`];
  if (n.vault.length && n.heroes.length) return ['Something in the treasury', 'Press J and give it to a commander.'];
  if (g.hoards.some((h) => g.explored[g.me][h.c] && !h.guard)) return ['A treasure nobody guards', 'Look for the chest on the map and send a squad.'];
  if (n.age >= 2 && !n.dec && n.govT <= 0 && has(s, 'palace') && n.gov === 'chiefdom') return ['Choose a government', 'Open the Court with K.'];
  if (ruled(g, g.me) < n.cityLimit && n.age >= 2 && n.age < 7) return ['Room for another city', `You may have ${n.cityLimit}. Train Settlers.`]; if (n.age >= 7) return ['Choose how to win', 'Open Victory to compare the four ways.'];
  return n.age < 8 && !g.whyNotAge(g.me) ? [`The ${AGES[n.age].name} awaits`, 'You can afford to advance now.'] : null;
};
export function Advisor({ s }: { s: Session }) { void s.tick.value;
  if (!settings.value.hints) return null; let p = passed.get(s); if (!p) { p = new Set(); if (s.g.t > 400) GOALS.slice(0, 10).forEach((g) => p!.add(g.id)); passed.set(s, p); }
  for (const g of GOALS) if (!p.has(g.id) && g.done(s)) p.add(g.id); const i = GOALS.findIndex((g) => !p!.has(g.id)), G = GOALS[i], late = NEXT(s), urgent = late && /Food|full|Nobody/.test(late[0]) && s.g.t > 90; const show = urgent || !G ? late : ([G.t, G.line] as [string, string]); if (!show) return null;
  return <div class={`advisor ${urgent ? 'urgent' : ''}`} key={show[0]}><Icon n={urgent ? 'hazard-sign' : 'compass'} s={24} /><div><b>{show[0]}</b><p>{show[1]}</p></div>{!urgent && G && G.tab && s.tab.value !== G.tab && !s.sel.size && !s.selB && <Btn class="small" onClick={() => { s.tab.value = G.tab as 'city'; s.clear(); }}>Show</Btn>}<Btn class="x" label="Hide tips" onClick={() => setSetting('hints', false)}>×</Btn></div>;
}
