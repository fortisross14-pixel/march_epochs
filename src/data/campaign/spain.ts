// The Renaissance: Spain from the siege of Granada to an empire that everybody wants a piece of.
import type { Campaign, Chapter, Side } from '../../sim/mission';
import { EUROPE, JUNGLE, STEPPE, TROPIC, town } from './kit';
const you = (s: Partial<Side>): Side => ({ civ: 'spain', name: 'Castile', adj: 'Castilian', leader: 'Isabella', ...s });
const CAST: Chapter['cast'] = { isabel: ['Queen Isabella', 'spain'], cid: ['Captain Ferrán', 'spain', 'El Cid'], ines: ['Inés, ship’s carpenter', 'spain', 'Agustina'], luis: ['Luis, who keeps the books', 'spain', 'Spinola'] };
const PORTUGAL: Side = { civ: 'france', name: 'Portugal', adj: 'Portuguese', leader: 'João II', face: ['france', 'Vauban'], color: '#3a9a5c', age: 5, mode: 'calm' };
const TAINO: Side = { civ: 'inca', name: 'The Taíno', adj: 'Taíno', leader: 'Anacaona', face: ['inca', 'Cura Ocllo'], color: '#2fb0a0', age: 2, mode: 'calm' };

const granada: Chapter = {
  id: 'spain-1', title: 'The Last Siege', when: '1491', where: 'Granada', mins: 35, maxAge: 5,
  map: { f: 42, parts: [{ coast: 'granada', bio: EUROPE, draw: [['ridge', 0.16, [[-3.5, 37.02], [-2.95, 37.12]]], ['ridge', 0.12, [[-4.5, 37.1], [-4.1, 37.05]]], ['hills', 0.2, [[-3.4, 37.75], [-2.8, 38]]], ['flat', 0.28, [[-3.8, 37.3]]], ['flat', 0.3, [[-4.8, 37.9]]]] }],
    places: { Santafe: [-4.35, 37.5], Granada: [-3.6, 37.25], Malaga: [-4.45, 36.85], Baza: [-2.75, 37.55], Cordoba: [-4.95, 38], Almeria: [-2.5, 36.95], Pass: [-3.25, 37.5] }, homes: ['Cordoba', 'Granada', 'Malaga', 'Baza', 'Santafe'], rares: [['horses', 'Cordoba'], ['silk', 'Almeria']], ruins: 5 },
  sides: [you({ age: 4, techs: ['gunpowder'], gov: 'monarchy', towns: [{ at: 'Cordoba', name: 'Córdoba', lvl: 3, pop: 26, b: town(4, 4, 'palace'), wall: 2 }], units: [['inf', 3, 'Santafe'], ['sword', 3, 'Santafe'], ['ranged', 3, 'Santafe'], ['cav', 2, 'Santafe'], ['scout', 1, 'Santafe']], heroes: [['shield', 'Santafe', 'El Cid']], res: { food: 900, wood: 700, stone: 400, know: 300, iron: 350, admin: 90 }, limit: 4 }),
    { civ: 'ottoman', name: 'Emirate of Granada', adj: 'Granadan', leader: 'Boabdil', face: ['ottoman', 'Evrenos'], color: '#8a3b4f', age: 4, mode: 'war', hold: 900, rate: 0.8, limit: 3, towns: [{ at: 'Granada', name: 'Granada', lvl: 3, pop: 20, b: town(4, 3), wall: 2 }, { at: 'Malaga', name: 'Málaga', lvl: 2, pop: 10, b: town(4, 2, 'dock') }, { at: 'Baza', name: 'Baza', lvl: 2, pop: 9, b: town(4, 2, 'tower') }], units: [['inf', 3, 'Granada'], ['ranged', 5, 'Granada'], ['cav', 2, 'Granada'], ['inf', 2, 'Malaga'], ['ranged', 2, 'Malaga'], ['inf', 2, 'Baza'], ['cav', 2, 'Baza']] }],
  war: [[0, 1]], cast: { ...CAST, boabdil: ['Boabdil of Granada', 'ottoman', 'Evrenos'] }, see: [['Santafe', 12], ['Cordoba', 12]],
  story: ['The war has lasted ten years. The roads are full of people who have forgotten what they did before it.', 'One city is left. From the camp you can see its red walls, and behind them snow, in a country where nothing else is cold.', 'The Queen has moved into a tent and says she will leave when it is over. There is also a sailor in the camp who keeps asking to see her. She has told him: after Granada.'],
  end: 'Boabdil rode out in the morning and handed over the keys himself. He did not say much. At the top of the pass he stopped and looked back for a long time, and nobody hurried him.\n\nThat evening the Queen sent for the sailor.',
  goals: [
    { id: 'guns', t: 'Bring up 3 cannons', hint: 'Build Siege Works in Córdoba and train them there. Without them the walls will hold for ever.', k: 'have', line: 'siege', n: 3, point: '.b-siegeworks', tab: 'military' },
    { id: 'malaga', t: 'Take Málaga', hint: 'Its harbor feeds Granada. Cannons first, then foot soldiers.', k: 'take', at: ['Malaga'], mark: 'Malaga' },
    { id: 'baza', t: 'Take Baza', hint: 'The road over the mountains.', k: 'take', at: ['Baza'], mark: 'Baza' },
    { id: 'granada', t: 'Win Granada', hint: 'Storm it, or keep 10 squads around it for two minutes without a break. Once it is alone, it may open its gates.', k: 'take', at: ['Granada'], mark: 'Granada', after: 'guns' },
    { id: 'keys', t: 'Let Granada surrender without a storm', k: 'flag', f: 'keys', bonus: true, after: 'guns', hint: 'Take Málaga and Baza first. Then surround the city and wait.' },
  ],
  each: (m) => { if (m.is('malaga') && m.is('baza') && m.owns(1, 'Granada') && m.near('Granada', 11) >= 10) { m.flag('ring'); if (m.s.v.ring === 30) m.say('cid', 'They can see us from every window now. Hold still. Let them count.'); } else if (m.s.v.ring) m.s.v.ring = Math.max(0, m.s.v.ring - 2); },
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('cid', 'Good walls. Better than ours. We will need the big guns, and somebody to pull them.') },
    { when: (m) => m.is('malaga'), do: (m) => { m.give({ food: 300, iron: 150 }); m.say('luis', 'Málaga’s warehouses are full. I have never enjoyed counting so much.'); } },
    { when: (m) => m.is('baza'), do: (m) => m.say('cid', 'The mountain road is closed. Nobody comes to Granada now, and nobody leaves.') },
    { when: (m) => (m.s.v.ring ?? 0) >= 120, do: (m) => { m.flag('keys'); m.say('boabdil', 'Enough. My city has gardens four hundred years old. I would rather lose it whole. Take the keys, and be gentle with the water channels.'); m.handOver('Granada', 0); } },
  ],
  waves: [{ side: 1, from: 'Granada', to: 'Santafe', at: 240, every: 200, times: 8, up: 1.12, u: { cav: 2, ranged: 1 }, until: 'granada', warn: 'Riders are coming out of Granada.' }],
};
const OCEAN: Chapter['map'] = { f: 60, shelf: 3, parts: [{ coast: 'iberia', th: 0.62, on: [52, 14], bio: EUROPE, draw: [['ridge', 0.3, [[-0.4, 42.7], [1.6, 42.4]]], ['hills', 0.4, [[-5, 40.4], [-3.6, 41]]], ['flat', 0.8, [[-6, 37.6]]], ['land', 0.5, [[-15.4, 28.2]]]] }, { coast: 'antilles', th: 0.86, on: [-50, 6], bio: TROPIC, draw: [['land', 0.55, [[-82, 22.4], [-79.6, 21.9], [-77.2, 20.8]]], ['land', 0.6, [[-66.5, 18.3]]], ['land', 0.7, [[-74.5, 23.5]]], ['hills', 0.4, [[-71, 19]]], ['flat', 0.7, [[-70, 18.8]]]] }],
  places: { Sevilla: [-5.9, 37.6], '~Palos': [-7, 36.9], Lisbon: [-8.9, 39.1], Toledo: [-3.9, 39.9], '~Canary': [-9.6, 35.4], '~Deep': [-66, 23.5, 1], Bahamas: [-74.5, 23.5, 1], '~Landing': [-73.4, 22, 1], Hispaniola: [-70.6, 19, 1], Cuba: [-78.6, 21.7, 1], Rico: [-66.5, 18.3, 1] }, homes: ['Sevilla', 'Lisbon', 'Toledo', 'Hispaniola', 'Cuba', 'Rico'], ruins: 8, rares: [['spices', 'Hispaniola', ], ['gems', 'Cuba'], ['horses', 'Toledo']] };

const ships: Chapter = {
  id: 'spain-2', title: 'Three Ships', when: '1492', where: 'Palos, and then nobody knows', mins: 35, maxAge: 5, map: OCEAN,
  sides: [you({ age: 5, bare: true, techs: ['fire', 'farming', 'tools', 'hunting', 'clans', 'pottery', 'taming', 'bronze', 'writing', 'wheel', 'masonry', 'kingship', 'irrigation', 'ironwork', 'sailing', 'coinage', 'engineering', 'laws', 'philosophy', 'steel', 'guilds', 'rotation'], gov: 'monarchy', towns: [{ at: 'Sevilla', name: 'Seville', lvl: 2, pop: 14, b: 'farm*3 lumber house*4 quarry university market mine' }], units: [['scout', 1, 'Sevilla'], ['inf', 2, 'Sevilla']], res: { food: 300, wood: 200, stone: 150, know: 150, iron: 100, admin: 60 }, limit: 2 }),
    { ...PORTUGAL, towns: [{ at: 'Lisbon', name: 'Lisbon', lvl: 3, pop: 20, b: town(5, 3, 'dock') }], units: [['inf', 3, 'Lisbon'], ['ranged', 3, 'Lisbon']], limit: 2 },
    { civ: 'ottoman', name: 'The corsairs', adj: 'Corsair', leader: 'Red Reis', face: ['ottoman', 'Turgut'], color: '#5a5a66', age: 4, mode: 'off' },
    { ...TAINO, towns: [{ at: 'Hispaniola', name: 'Maguana', lvl: 1, pop: 8, b: 'farm*2 hunt house*2' }], units: [['ranged', 2, 'Hispaniola']], limit: 1 }],
  met: [1], war: [[0, 2]], cast: { ...CAST, col: ['The sailor', 'greece', 'Themistocles'], joao: ['João of Portugal', 'france', 'Vauban'] }, see: [['Sevilla', 12]], ban: ['fort', 'w_palace', 'capital'],
  story: ['The sailor has a map. Half of it is empty, and that is the half he likes.', 'The Queen has given him a signature, a small purse, and a harbor town that owes the crown a favour. She has not given him ships. Those have to be built.', 'Every scholar in Salamanca says the sum is wrong and the ocean is far bigger than he thinks. They are right about that. They have just not thought of what might be in the middle.'],
  end: 'It was two hours after midnight when someone at the bow began to shout. After ten weeks of water, there was a line of white in the moonlight, and it was sand.\n\nThe scholars had been right about the size of the ocean. The sailor never admitted it.',
  goals: [
    { id: 'dock', t: 'Build a Harbor at Seville', hint: 'It must touch the water. Look for the shore south-west of the city.', k: 'build', type: 'dock', point: '.b-dock', tab: 'economy' },
    { id: 'wood', t: 'Gather 900 wood for the hulls', hint: 'Two more Lumber Camps, and everybody who can hold an axe.', k: 'stock', res: { wood: 900 }, point: '.plus-1' },
    { id: 'compass', t: 'Learn Compass and Ocean Navigation', hint: 'Ocean Navigation is what lets a ship leave the coast behind.', k: 'tech', know: ['compass', 'navigation'], point: '.research' },
    { id: 'three', t: 'Build three ships', hint: 'Train them in the Harbor.', k: 'have', line: 'ship', n: 3, after: 'dock', point: '.u-ship' },
    { id: 'stores', t: 'Load the ships: 800 food and 200 iron', hint: 'This leaves your stores when it is reached.', k: 'stock', res: { food: 800, iron: 200 }, pay: true, after: 'three' },
    { id: 'canary', t: 'Sail to the last islands on the map', k: 'reach', at: '~Canary', n: 3, line: ['ship'], r: 5, mark: '~Canary', after: 'stores', hint: 'Select the three ships and right-click on the water. Corsairs wait along this coast.' },
    { id: 'land', t: 'Sail west until you find land', k: 'reach', at: '~Landing', n: 1, line: ['ship'], r: 8, after: 'canary', hint: 'Straight west, into the dark. Keep the ships together.' },
    { id: 'all', t: 'Arrive with all three ships', k: 'reach', at: '~Landing', n: 3, line: ['ship'], r: 11, after: 'canary', bonus: true },
  ],
  each: (m) => { if (m.is('canary') && !m.is('land') && m.near('~Deep', 14, 0, ['ship'])) m.flag('deep', m.s.v.deep ? 0 : 1); if (m.s.shown.all !== undefined && !m.is('all') && m.count('ship') < 3 && !m.s.missed.includes('all')) m.s.missed.push('all'); },
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('col', 'Three ships. Not large, but I want them stubborn. And I would like to leave before the scholars finish their letter.') },
    { when: (m) => m.t > 90, do: (m) => m.say('joao', 'He asked me first, you know. I have cousins who asked for less and drowned. Good luck to you both.') },
    { when: (m) => m.is('dock'), do: (m) => m.say('ines', 'I have built fishing boats all my life. How different can it be? Do not answer that. Bring me oak.') },
    { when: (m) => m.is('three'), do: (m) => m.say('ines', 'There. One is fast, one is ugly, and one leaks a little. I am coming along to keep an eye on the third.') },
    { when: (m) => m.is('stores'), do: (m) => { const c = m.put(2, 'ship', Math.max(1, Math.round(2 * m.k)), '~Canary', 'reis'); m.send(c, '~Canary'); m.say('luis', 'Biscuit, salt fish, water, and wine in case the water goes bad. I packed it myself. Come back and tell me it was enough.'); } },
    { when: (m) => m.is('canary'), do: (m) => { m.say('col', 'That is the last name on the map. After this we make up our own. West.'); } },
    { when: (m) => m.is('canary') && m.since('canary') > 25, do: (m) => m.say('ines', 'The men have started counting days out loud. I would stop them, but I am counting as well.') },
    { when: (m) => !!m.s.v.deep, do: (m) => { m.reveal('Bahamas', 5); m.say('ines', 'Birds. Those are land birds. Tell the sailor there is a branch in the water, with the leaves still on!'); } },
  ],
  fail: [{ when: (m) => m.is('canary') && !m.count('ship'), t: 'The ocean kept all three ships.' }],
};

const landfall: Chapter = {
  id: 'spain-3', title: 'Landfall', when: '1493', where: 'Hispaniola', mins: 30, maxAge: 5, look: 'Isabela',
  map: { f: 40, parts: [{ coast: 'hispaniola', bio: TROPIC, draw: [['ridge', 0.24, [[-71.3, 19.05], [-70.6, 18.8]]], ['hills', 0.2, [[-72.6, 18.5]]], ['flat', 0.34, [[-71, 19.7]]], ['flat', 0.34, [[-69.8, 18.7]]], ['land', 0.3, [[-69.4, 18.8], [-71, 19.65]]]] }],
    places: { Isabela: [-70.95, 19.7], Maguana: [-71.4, 18.55], Higuey: [-68.9, 18.7], Cibao: [-70.3, 19.2], Gold: [-70.6, 19.35], Bay: [-69.4, 19.2], West: [-72.5, 19.4], '~Sea': [-70.9, 20.3] }, homes: ['Isabela', 'Maguana', 'Higuey', 'West'], ruins: 9, trees: 1.2, rares: [['gems', 'Gold'], ['spices', 'Bay']] },
  sides: [you({ age: 5, units: [['settler', 2, 'Isabela'], ['inf', 2, 'Isabela'], ['ranged', 1, 'Isabela'], ['scout', 1, 'Isabela'], ['ship', 1, '~Sea']], res: { food: 380, wood: 320, stone: 120, know: 60, iron: 120, admin: 60 }, limit: 3, room: 4 }),
    { ...TAINO, towns: [{ at: 'Maguana', name: 'Maguana', lvl: 2, pop: 14, b: 'farm*4 hunt*2 lumber house*4 barracks market' }, { at: 'Higuey', name: 'Higüey', lvl: 1, pop: 7, b: 'farm*2 hunt house*2' }], units: [['ranged', 4, 'Maguana'], ['inf', 2, 'Maguana'], ['ranged', 2, 'Higuey']], limit: 2 }],
  met: [], cast: { ...CAST, ana: ['Anacaona of Maguana', 'inca', 'Cura Ocllo'], col: ['The sailor', 'greece', 'Themistocles'] }, ban: ['w_palace'],
  story: ['The second crossing was easier, because this time everybody knew there was another side.', 'The hold is full of seeds, hens, nails and people who sold everything to come. They were told there would be gold in the rivers. There are mosquitoes in the rivers.', 'Somebody has lived here for a thousand years already. They are watching you unload, and wondering what all the nails are for.'],
  end: 'The church had half a roof and the bakery had a queue. Ships could find the harbor at night, because somebody always kept a lamp there.\n\nAnacaona came to see it. She walked all the way round, touched the wall, and asked how many more of you there were. Nobody liked the question.',
  goals: [
    { id: 'found', t: 'Found La Isabela', hint: 'Select the Settlers and found the town on the marked shore.', k: 'found', at: 'Isabela', mark: 'Isabela' },
    { id: 'food', t: 'Plant 4 Farms before the biscuit runs out', hint: 'Watch the food number. If it goes below zero, people starve.', k: 'build', type: 'farm', n: 4, after: 'found', by: 420, point: '.b-farm', tab: 'economy' },
    { id: 'taino', t: 'Find the people of the island', k: 'see', at: ['Maguana'], mark: 'Maguana', after: 'found', hint: 'Over the mountains to the south.' },
    { id: 'trade', t: 'Agree to trade with the Taíno', k: 'treaty', with: [1], pact: 'trade', after: 'taino', hint: 'Open Nations (N). A gift first makes them listen.', point: '.nav-nations' },
    { id: 'dock', t: 'Build a Harbor and a Temple', hint: 'La Isabela has to be a Town for a Temple.', k: 'build', type: 'temple', after: 'found', point: '.b-temple' },
    { id: 'dock2', t: 'Build a Harbor', k: 'build', type: 'dock', after: 'found', point: '.b-dock', tab: 'economy' },
    { id: 'second', t: 'Found a second settlement', hint: 'Anywhere you like, at some distance.', k: 'towns', n: 2, after: 'food' },
    { id: 'folk', t: 'Reach 55 citizens', hint: 'Homes, food, and patience.', k: 'people', n: 55, after: 'food' },
    { id: 'gold', t: 'Open the gold river', k: 'build', type: 'post', after: 'trade', bonus: true, mark: 'Gold', hint: 'A Trading House on the gems in the hills.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('ines', 'Solid ground. It keeps moving. Give me a day and I will build you anything you like.') },
    { when: (m) => m.is('found'), do: (m) => { m.g.nations[0].auto = false; m.say('luis', 'We have biscuit for seven minutes of story, by my count. I suggest vegetables.'); } },
    { when: (m) => m.is('taino'), do: (m) => { m.meet(1); m.like(1, 20); m.say('ana', 'You built a square house in a round-house country. The wind will explain it to you. Come, eat first.'); } },
    { when: (m) => m.is('trade'), do: (m) => { m.give({ food: 260 }); m.say('ana', 'This is cassava. You must cook it properly or it kills you. I thought I should say so. Many would not.'); } },
    { when: (m) => m.t > 560, do: (m) => m.say('ana', 'My people are tying down their roofs. The birds left this morning. You should do the same.') },
    { when: (m) => m.t > 650, do: (m) => { m.harm('Isabela', 12, 0.5); m.g.ev.push({ k: 'alert', n: 0, kind: 'raid', c: m.at('Isabela') } as never); m.say('ines', 'The Taíno have a word for that wind. Hurakan. It has taken half the roofs. The round houses are fine, of course.'); } },
    { when: (m) => m.is('gold'), do: (m) => { m.give({ admin: 60 }); m.say('luis', 'It is gold. It is also a very small amount of gold. I will phrase it carefully in the letter.'); } },
  ],
};
const MEXICO: Chapter['map'] = { f: 56, parts: [{ coast: 'mexico', bio: (lo, la, m) => (lo > -97.3 || la < 17.6 ? (m > 0.35 ? JUNGLE : 5) : m > 0.55 ? 3 : m > 0.25 ? 2 : STEPPE), draw: [['land', 0.4, [[-95.8, 18.9], [-94.8, 18.4]]], ['ridge', 0.22, [[-97.5, 19.9], [-97.35, 19.2]]], ['ridge', 0.2, [[-98.65, 19.35], [-98.6, 18.95]]], ['ridge', 0.24, [[-97, 17.4], [-98.4, 17.6]]], ['sea', 0.22, [[-99.35, 19.75]]], ['hills', 0.3, [[-100.4, 19.6]]], ['flat', 0.4, [[-99.1, 19.35]]], ['flat', 0.4, [[-98.1, 19.4]]], ['flat', 0.4, [[-96.4, 19.3]]]] }],
  places: { Veracruz: [-96.3, 19.05], Cempoala: [-96.7, 20], Tlaxcala: [-98.05, 19.45], Cholula: [-98.2, 18.6], Mexico: [-99.4, 19.3], Texcoco: [-98.95, 20.05], Tacuba: [-100.2, 19.1], Oaxaca: [-96.7, 17.4], Tula: [-99.6, 20.6], Jungle: [-95.4, 17.8] }, homes: ['Veracruz', 'Cempoala', 'Tlaxcala', 'Cholula', 'Mexico', 'Texcoco', 'Tacuba', 'Oaxaca'], ruins: 9, trees: 1.1, rares: [['gems', 'Tlaxcala'], ['ivory', 'Jungle'], ['silk', 'Oaxaca'], ['spices', 'Cempoala']] };
const TOTONAC: Side = { civ: 'mali', name: 'The Totonacs', adj: 'Totonac', leader: 'Chicomácatl', face: ['mali', 'Sundiata'], color: '#e08a3c', age: 3, mode: 'calm' }, TLAXCALA: Side = { civ: 'inca', name: 'Tlaxcala', adj: 'Tlaxcalan', leader: 'Xicotencatl', face: ['inca', 'Cahuide'], color: '#c9443a', age: 3, mode: 'calm' }, MEXICA: Side = { civ: 'aztec', name: 'The Mexica', adj: 'Mexica', leader: 'Moctezuma', age: 4, techs: [], color: '#2f8a6a' };
const CAST4: Chapter['cast'] = { ...CAST, malin: ['Malintzin', 'aztec', 'Tlacaelel'], chico: ['Chicomácatl of Cempoala', 'mali', 'Sundiata'], xico: ['Xicotencatl of Tlaxcala', 'inca', 'Cahuide'], moct: ['Moctezuma', 'aztec'], cuauh: ['Cuauhtémoc', 'aztec', 'Cuauhtémoc'] };

const coast: Chapter = {
  id: 'spain-4', title: 'A Country With Its Own Kings', when: '1519', where: 'The coast of Mexico', mins: 35, maxAge: 5, map: MEXICO, look: 'Veracruz',
  sides: [you({ name: 'Spain', adj: 'Spanish', age: 5, units: [['settler', 2, 'Veracruz'], ['inf', 2, 'Veracruz'], ['ranged', 2, 'Veracruz'], ['cav', 1, 'Veracruz'], ['scout', 1, 'Veracruz']], res: { food: 500, wood: 420, stone: 160, know: 80, iron: 200, admin: 80 }, limit: 3, room: 6 }),
    { ...TOTONAC, towns: [{ at: 'Cempoala', name: 'Cempoala', lvl: 2, pop: 14, b: town(3, 2) }], units: [['inf', 3, 'Cempoala'], ['ranged', 2, 'Cempoala']], limit: 1 },
    { ...TLAXCALA, towns: [{ at: 'Tlaxcala', name: 'Tlaxcala', lvl: 2, pop: 16, b: town(3, 2, 'tower') }], units: [['inf', 4, 'Tlaxcala'], ['ranged', 4, 'Tlaxcala']], limit: 1 },
    { ...MEXICA, mode: 'calm', towns: [{ at: 'Mexico', name: 'Tenochtitlan', lvl: 3, pop: 34, b: town(4, 3), wall: 2 }, { at: 'Texcoco', name: 'Texcoco', lvl: 2, pop: 14, b: town(3, 2) }], units: [['inf', 6, 'Mexico'], ['sword', 4, 'Mexico'], ['ranged', 5, 'Mexico']], limit: 2 }],
  met: [], war: [[2, 3]], cast: CAST4, treasures: [['t_mask', 'Cholula', 2], ['t_oracle', 'Oaxaca', 3], ['t_drum', 'Jungle', 2]],
  story: ['The coast goes on and on. Behind it there are mountains, and behind the mountains, people say, a city on a lake with more people in it than Seville.', 'You have eleven ships, and four hundred opinions about what to do next.', 'A woman named Malintzin speaks all the languages that matter here. She was given away twice before she was twenty. She has noticed that you cannot do anything without her.'],
  end: 'Malintzin counted them for you on her fingers: who hates whom, who owes tribute, who would like to stop. When she ran out of fingers she looked toward the mountains.\n\n“He knows you are here,” she said. “He has had pictures of you since the first day.”',
  goals: [
    { id: 'found', t: 'Found Veracruz', k: 'found', at: 'Veracruz', mark: 'Veracruz', hint: 'On the shore where you landed.' },
    { id: 'meet', t: 'Find Cempoala, Tlaxcala and the city on the lake', k: 'see', at: ['Cempoala', 'Tlaxcala', 'Mexico'], mark: ['Cempoala', 'Tlaxcala', 'Mexico'], hint: 'Scouts are quick, and nobody minds them much.' },
    { id: 'toto', t: 'Become an ally of the Totonacs', k: 'treaty', with: [1], pact: 'ally', after: 'found', hint: 'Gifts and trade first. They pay tribute to the lake city and would like to stop.', point: '.nav-nations' },
    { id: 'tlax', t: 'Win the respect of Tlaxcala', k: 'like', side: 2, v: 45, after: 'meet', hint: 'Gifts help. So does being an enemy of their enemy, but not yet.' },
    { id: 'market', t: 'Run 2 trade routes', k: 'routes', n: 2, after: 'toto', hint: 'A Market in a Town, then offer trade under Nations.', point: '.b-market', tab: 'economy' },
    { id: 'folk', t: 'Reach 50 citizens', k: 'people', n: 50, after: 'found', hint: 'You may found up to three towns.' },
    { id: 'item', t: 'Find one of the old treasures', k: 'item', n: 1, bonus: true, mark: ['Cholula', 'Jungle'], hint: 'They are guarded. Take soldiers.' },
    { id: 'peace', t: 'Do not go to war with the Mexica', k: 'flag', f: 'peace', bonus: true, hint: 'Not yet.' },
  ],
  each: (m) => { if (m.is('folk') && m.is('market') && m.is('tlax') && !m.is('peace') && !m.g.pair(0, 3).war) m.flag('peace', m.s.v.peace ? 0 : 1); },
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('malin', 'I will speak and you will nod. It has worked so far.') },
    { when: (m) => m.seen('Cempoala'), do: (m) => { m.meet(1); m.like(1, 25); m.say('chico', 'You smell terrible and your animals are enormous. Come in. Do you know what they charge us every eighty days?'); } },
    { when: (m) => m.seen('Tlaxcala'), do: (m) => { m.meet(2); m.like(2, -10); m.say('xico', 'We have been surrounded for sixty years and we are still here. Explain why we should be impressed by you.'); } },
    { when: (m) => m.seen('Mexico'), do: (m) => { m.meet(3); m.say('moct', 'My painters have shown me your ships, your dogs and your deer without horns. Here is gold. Please accept it and go home.'); m.give({ admin: 60, iron: 150 }); } },
    { when: (m) => m.is('toto'), do: (m) => { m.like(2, 18); m.say('malin', 'The Totonacs have told everybody that you are their friend. Tlaxcala heard. It counts for something.'); } },
    { when: (m) => m.is('tlax'), do: (m) => m.say('xico', 'You keep your word, and you do not run. I have friends who manage only one of the two.') },
  ],
};

const lake: Chapter = {
  id: 'spain-5', title: 'The City on the Lake', when: '1521', where: 'The Valley of Mexico', mins: 45, maxAge: 5, map: MEXICO, look: 'Veracruz',
  sides: [you({ name: 'Spain', adj: 'Spanish', age: 5, gov: 'monarchy', towns: [{ at: 'Veracruz', name: 'Veracruz', lvl: 3, pop: 24, b: town(5, 3, 'siegeworks', 'dock'), cap: true }], units: [['inf', 2, 'Veracruz'], ['sword', 3, 'Veracruz'], ['ranged', 3, 'Veracruz'], ['cav', 2, 'Veracruz'], ['scout', 1, 'Veracruz']], heroes: [['siege', 'Veracruz', 'Spinola']], res: { food: 700, wood: 600, stone: 300, know: 300, iron: 450, admin: 140 }, limit: 4 }),
    { ...TOTONAC, towns: [{ at: 'Cempoala', name: 'Cempoala', lvl: 2, pop: 15, b: town(3, 2) }], units: [['inf', 3, 'Cempoala'], ['ranged', 3, 'Cempoala']], limit: 1 },
    { ...TLAXCALA, towns: [{ at: 'Tlaxcala', name: 'Tlaxcala', lvl: 2, pop: 18, b: town(3, 2, 'tower', 'barracks') }], units: [['inf', 5, 'Tlaxcala'], ['ranged', 5, 'Tlaxcala']], limit: 1 },
    { ...MEXICA, leader: 'Cuauhtémoc', face: ['aztec', 'Cuauhtémoc'], mode: 'war', hold: 780, rate: 0.72, towns: [{ at: 'Mexico', name: 'Tenochtitlan', lvl: 3, pop: 36, b: town(4, 4), wall: 2 }, { at: 'Texcoco', name: 'Texcoco', lvl: 2, pop: 15, b: town(4, 2, 'barracks') }, { at: 'Tacuba', name: 'Tacuba', lvl: 2, pop: 13, b: town(4, 2) }, { at: 'Cholula', name: 'Cholula', lvl: 2, pop: 12, b: town(4, 2) }], units: [['inf', 6, 'Mexico'], ['sword', 6, 'Mexico'], ['ranged', 6, 'Mexico'], ['inf', 3, 'Texcoco'], ['sword', 2, 'Texcoco'], ['ranged', 2, 'Texcoco'], ['inf', 3, 'Cholula'], ['ranged', 3, 'Cholula'], ['inf', 2, 'Tacuba'], ['ranged', 2, 'Tacuba']], limit: 4 }],
  met: [1, 2], war: [[0, 3], [1, 3], [2, 3]], like: [[1, 40], [2, 22]], cast: CAST4, see: [['Veracruz', 13], ['Cempoala', 8]],
  story: ['It went wrong in one night. There was a festival, a massacre that should never have happened, and then a run along the causeway in the rain with the whole city awake.', 'Those who came back are in Veracruz now. The new ruler of the lake city is twenty-five, and he will not be sending gold.', 'You cannot win this alone. Malintzin has said so three times, slowly, so that you would understand it. There are peoples all around that lake who have been waiting for this war longer than you have.'],
  end: 'Eighty days. When it was over there was hardly a wall left standing in the most beautiful city any of you had ever seen.\n\nThe Tlaxcalans went home with their share. Malintzin stayed and looked at the water for a while. “Now they will tell it as if you did it by yourselves,” she said.',
  goals: [
    { id: 'ally', t: 'Bring Tlaxcala and the Totonacs into an alliance', k: 'treaty', with: [1, 2], pact: 'ally', hint: 'Open Nations. Gifts of what they lack. You can ask an ally to join your war.', point: '.nav-nations' },
    { id: 'cholula', t: 'Take Cholula', k: 'take', at: ['Cholula'], ally: true, mark: 'Cholula', after: 'ally', hint: 'It guards the road to the valley.' },
    { id: 'texcoco', t: 'Take Texcoco', k: 'take', at: ['Texcoco'], ally: true, mark: 'Texcoco', after: 'ally' },
    { id: 'tacuba', t: 'Take Tacuba', k: 'take', at: ['Tacuba'], ally: true, mark: 'Tacuba', after: 'ally', bonus: true, hint: 'With all the shore towns gone, nobody can bring food in.' },
    { id: 'guns', t: 'Have 4 siege engines', k: 'have', line: 'siege', n: 4, after: 'cholula', hint: 'Stone walls and a very large garrison.', point: '.b-siegeworks' },
    { id: 'city', t: 'Take Tenochtitlan', k: 'take', at: ['Mexico'], ally: true, mark: 'Mexico', after: 'cholula', hint: 'Engines behind pikes, with your commander in the middle. Do not go in piece by piece.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('malin', 'Tlaxcala first. Bring something. And this time, let me choose the words.') },
    { when: (m) => m.is('ally'), do: (m) => { m.war(1, 3); m.war(2, 3); m.give({ food: 300 }); m.say('xico', 'Fifty thousand of us. A few hundred of you. I want it written down in that order.'); } },
    { when: (m) => m.is('cholula'), do: (m) => { m.march(2, { inf: 4, ranged: 3 }, 'Tlaxcala', 'Texcoco', undefined, true); m.say('xico', 'The road is open. My people are already on it.'); } },
    { when: (m) => m.is('texcoco'), do: (m) => m.say('cuauh', 'You will have to take it stone by stone. I hope you like stone.') },
  ],
  waves: [{ side: 3, from: 'Cholula', to: 'Veracruz', at: 300, every: 210, times: 6, up: 1.18, u: { inf: 2, sword: 1, ranged: 2 }, until: 'cholula', warn: 'Mexica warriors are on the road to Veracruz.' }, { side: 3, from: 'Tacuba', to: 'Tlaxcala', at: 520, every: 260, times: 4, u: { inf: 2, ranged: 2 }, until: 'texcoco' }],
};

const silver: Chapter = {
  id: 'spain-6', title: 'The Silver Fleet', when: '1572', where: 'The Caribbean and the Atlantic', mins: 40, maxAge: 5, map: OCEAN, look: 'Cuba',
  sides: [you({ name: 'Spain', adj: 'Spanish', leader: 'Philip II', age: 5, gov: 'monarchy', towns: [{ at: 'Cuba', name: 'Havana', lvl: 2, pop: 15, b: 'farm*3 lumber*2 house*4 quarry mine barracks', cap: true }, { at: 'Hispaniola', name: 'Santo Domingo', lvl: 3, pop: 20, b: 'farm*4 lumber house*5 quarry market temple university barracks dock mine office' }, { at: 'Sevilla', name: 'Seville', lvl: 3, pop: 22, b: 'farm*3 lumber house*5 market temple university barracks dock' }], units: [['inf', 2, 'Cuba'], ['ranged', 3, 'Cuba'], ['ranged', 2, 'Hispaniola'], ['ship', 2, '~Landing'], ['ship', 1, '~Palos']], res: { food: 700, wood: 700, stone: 300, know: 300, iron: 400, admin: 120 }, limit: 4 }),
    { civ: 'england', name: 'The privateers', adj: 'Privateer', leader: 'Francis Drake', face: ['england', 'Drake'], color: '#b04a5a', age: 5, mode: 'off', towns: [{ at: 'Rico', name: 'Hidden Cove', lvl: 1, pop: 8, b: 'hunt lumber house*2 tower dock' }], units: [['ranged', 3, 'Rico'], ['sword', 2, 'Rico'], ['ship', 2, 'Rico']] },
    { ...PORTUGAL, leader: 'Sebastian', towns: [{ at: 'Lisbon', name: 'Lisbon', lvl: 3, pop: 20, b: town(5, 3, 'dock') }], units: [['inf', 3, 'Lisbon'], ['ranged', 3, 'Lisbon']], limit: 1 }],
  met: [1, 2], war: [[0, 1]], like: [[2, 25]], cast: { ...CAST, drake: ['Francis Drake', 'england', 'Drake'] }, see: [['Cuba', 9], ['Hispaniola', 9], ['Sevilla', 9], ['~Landing', 5]],
  story: ['The silver comes down from the mountains on mules, crosses one sea, and waits in Havana for the fleet. The King in Madrid has already spent it.', 'Everybody in the world knows about that harbor. One of them is an Englishman with a short beard and excellent manners, and he has just been seen in the next bay.', 'Get three treasure ships across the ocean. Two would be acceptable. One would be your last posting.'],
  end: 'They unloaded for three days. By the fourth it was all gone: to the bankers in Genoa, to the army in Flanders, to the price of bread, which had doubled.\n\n“It goes through us like water,” said Luis. Then he wrote down the date of the next fleet.',
  goals: [
    { id: 'mines', t: 'Open the silver trade', k: 'build', type: 'post', mark: 'Cuba', hint: 'A Trading House on the gems near Havana.', point: '.b-post', tab: 'economy' },
    { id: 'wealth', t: 'Fill the chests: 1,200 iron and 1,000 wood', k: 'stock', res: { iron: 1200, wood: 1000 }, pay: true, hint: 'Everything gathered in all your towns counts. It leaves your stores when it is reached.' },
    { id: 'escort', t: 'Have 6 warships ready', k: 'have', line: ['ship', 'capital'], n: 6, hint: 'Harbors build them. Galleons are slower and much stronger.', point: '.b-dock' },
    { id: 'cross', t: 'Bring 2 treasure ships to Seville', k: 'reach', at: '~Palos', n: 2, tag: 'silver', line: ['capital'], r: 7, mark: '~Palos', after: 'wealth', hint: 'The three big ships at Santo Domingo. Escort them all the way.' },
    { id: 'cross3', t: 'Bring all three', k: 'reach', at: '~Palos', n: 3, tag: 'silver', line: ['capital'], r: 8, after: 'wealth', bonus: true },
    { id: 'cove', t: 'Burn out Hidden Cove', k: 'take', at: ['Rico'], bonus: true, mark: 'Rico', hint: 'Soldiers can cross the sea by themselves. Send warships ahead of them.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('luis', 'The mule trains are in. There is so much of it that we are using silver to prop the door open. This cannot last.') },
    { when: (m) => m.t > 60, do: (m) => m.say('drake', 'Good morning! What a very nice harbor, and what a very small garrison. I shall come back when you are less busy.') },
    { when: (m) => m.is('wealth') && m.is('mines'), do: (m) => { m.put(0, 'capital', 3, '~Landing', 'silver'); for (const u of m.tagged('silver')) { u.mhp *= 1.6; u.hp = u.mhp; } m.g.order(m.tagged('silver').map((u) => u.id), 'move', m.at('~Landing')); m.say('ines', 'Three ships, and all of them low in the water. They turn like cows. Stay close to them.'); } },
    { when: (m) => m.is('wealth') && m.is('mines') && m.since('wealth') > 40, do: (m) => { m.march(1, { ship: 3 }, '~Deep', '~Landing', 'hunt'); m.say('drake', 'Ah. There they are. Would you mind slowing down a little? It is only money.'); } },
    { when: (m) => m.is('wealth') && m.tagged('silver').some((u) => m.g.w.geo.p[u.c * 3] > 0), do: (m) => { m.march(1, { ship: 2, capital: 1 }, '~Canary', '~Palos', 'hunt'); m.say('ines', 'More sails off the Canaries. They knew where we would be. Somebody in Seville talks too much.'); } },
  ],
  waves: [{ side: 1, from: 'Rico', to: 'Hispaniola', at: 300, every: 240, times: 5, up: 1.12, u: { sword: 2, ranged: 1 }, until: 'cove', warn: 'Privateers are landing near Santo Domingo.' }],
  fail: [{ when: (m) => !!m.s.tags.silver && !m.is('cross') && m.tagged('silver').length < 2, t: 'The silver is at the bottom of the sea, or in London.' }],
};

const sun: Chapter = {
  id: 'spain-7', title: 'Everyone Wants a Piece', when: '1588', where: 'Western Europe', mins: 55, maxAge: 6,
  map: { f: 62, parts: [{ coast: 'westsea', bio: EUROPE, draw: [['ridge', 0.5, [[-1.2, 42.8], [1.6, 42.5]]], ['ridge', 0.6, [[6.8, 44.3], [7.4, 46], [10, 46.6]]], ['hills', 0.8, [[-5, 40.3], [-3.4, 41]]], ['flat', 1.2, [[-4, 39.6]]], ['flat', 1.2, [[-6, 37.4]]], ['flat', 1.2, [[4.8, 51]]], ['flat', 1.2, [[2.4, 48.8]]], ['flat', 1.1, [[4.4, 43.7]]], ['flat', 1.1, [[0.2, 51.8]]], ['flat', 1.2, [[2.6, 35.8]]]] }],
    places: { Madrid: [-3.8, 40], Sevilla: [-5.8, 37.5], Barcelona: [1.6, 41.6], Antwerp: [5, 51], Paris: [2.4, 48.6], Lyon: [4.4, 45.4], Bordeaux: [-0.4, 44.8], London: [-0.4, 51.7], York: [-1.4, 54], Algiers: [2.8, 35.6], Milan: [9.4, 45.2], '~Channel': [-1.6, 49.9], '~Gulf': [-3.4, 45], '~Balear': [3.4, 38.6] }, homes: ['Madrid', 'Sevilla', 'Barcelona', 'Antwerp', 'Paris', 'Lyon', 'Bordeaux', 'London', 'Algiers', 'Milan'], ruins: 6, rares: [['horses', 'Sevilla'], ['silk', 'Milan'], ['furs', 'York'], ['gems', 'Barcelona'], ['sulphur', 'Bordeaux']] },
  sides: [you({ name: 'Spain', adj: 'Spanish', leader: 'Philip II', age: 5, gov: 'monarchy', towns: [{ at: 'Madrid', name: 'Madrid', lvl: 3, pop: 30, b: town(5, 4, 'palace'), wall: 2, cap: true }, { at: 'Sevilla', name: 'Seville', lvl: 2, pop: 16, b: town(5, 2, 'dock') }, { at: 'Antwerp', name: 'Antwerp', lvl: 3, pop: 20, b: town(5, 2, 'dock', 'fort', 'tower*2'), wall: 3 }], units: [['inf', 4, 'Madrid'], ['ranged', 4, 'Madrid'], ['cav', 2, 'Madrid'], ['siege', 2, 'Madrid'], ['inf', 6, 'Antwerp'], ['ranged', 8, 'Antwerp'], ['siege', 1, 'Antwerp'], ['ship', 2, '~Gulf'], ['scout', 1, 'Madrid']], heroes: [['shield', 'Madrid', 'Spinola'], ['archer', 'Antwerp', 'Agustina']], res: { food: 1400, wood: 1100, stone: 700, know: 700, iron: 800, admin: 220 }, limit: 6 }),
    { civ: 'england', age: 5, leader: 'Elizabeth I', mode: 'war', hold: 1080, towns: [{ at: 'London', name: 'London', lvl: 3, pop: 24, b: town(5, 3, 'dock') }], units: [['inf', 3, 'London'], ['ranged', 5, 'London'], ['ship', 4, '~Channel']], limit: 2 },
    { civ: 'france', age: 5, leader: 'Henry of Navarre', face: ['france', 'Roland'], mode: 'war', hold: 720, towns: [{ at: 'Paris', name: 'Paris', lvl: 3, pop: 26, b: town(5, 3), wall: 2 }, { at: 'Bordeaux', name: 'Bordeaux', lvl: 2, pop: 14, b: town(5, 2) }, { at: 'Lyon', name: 'Lyon', lvl: 2, pop: 13, b: town(5, 2) }], units: [['inf', 5, 'Paris'], ['ranged', 5, 'Paris'], ['cav', 4, 'Paris'], ['siege', 2, 'Paris'], ['inf', 2, 'Bordeaux'], ['ranged', 2, 'Bordeaux'], ['inf', 2, 'Lyon'], ['ranged', 2, 'Lyon']], limit: 4 },
    { civ: 'ottoman', age: 5, leader: 'Murad III', mode: 'off', towns: [{ at: 'Algiers', name: 'Algiers', lvl: 2, pop: 16, b: town(5, 2, 'dock', 'tower') }], units: [['inf', 3, 'Algiers'], ['ranged', 4, 'Algiers'], ['ship', 3, '~Balear']], limit: 1 },
    { civ: 'rome', name: 'Milan', adj: 'Milanese', leader: 'The Governor', face: ['rome', 'Agrippa'], color: '#d0b04a', age: 5, mode: 'calm', towns: [{ at: 'Milan', name: 'Milan', lvl: 2, pop: 16, b: town(5, 2, 'barracks'), wall: 2 }], units: [['inf', 3, 'Milan'], ['ranged', 3, 'Milan']], limit: 1 }],
  met: [1, 2, 3, 4], war: [[0, 1], [0, 2], [0, 3], [2, 4]], ally: [[0, 4]], like: [[4, 50]], cast: { ...CAST, philip: ['King Philip', 'spain'], bess: ['Elizabeth of England', 'england'], henry: ['Henry of Navarre', 'france', 'Roland'], leon: ['Spinola, in Antwerp', 'spain', 'Spinola'] }, see: [['Madrid', 14], ['Sevilla', 11], ['Antwerp', 10]],
  story: ['The sun never sets on it, people say. That also means that it is always the middle of the night somewhere, and something is always on fire.', 'France is in the north, England is in the Channel, and there are sails off Algiers. Antwerp is a very long way from home with two regiments and a grumpy general.', 'The King reads every letter himself. There are four hundred today. Yours is on top.'],
  end: 'In the end nobody won, exactly. They stopped. The King signed the papers with ink on both hands and asked if there were any more letters.\n\nA hundred years earlier the edge of the map had been a beach at Palos. Now there was no edge anywhere. That had seemed like good news at the time.',
  goals: [
    { id: 'hold', t: 'Keep Madrid, Seville and Antwerp for 15 minutes', k: 'hold', at: ['Madrid', 'Sevilla', 'Antwerp'], secs: 900, hint: 'Walls, towers and pikes behind them. If one falls, win it back: the count starts again.', mark: ['Antwerp', 'Sevilla'] },
    { id: 'fleet', t: 'Sink the fleet in the Channel', k: 'slay', tag: 'channel', mark: '~Channel', hint: 'Galleons and frigates together. Your Harbors are in Seville and Antwerp.' },
    { id: 'palace', t: 'Finish the King’s Garden Palace', k: 'build', type: 'w_palace', hint: 'A Wonder, in Madrid. Ten builders.', point: ['.b-w_palace', '.tab-wonder'], tab: 'wonder' },
    { id: 'france', t: 'Take Bordeaux and Lyon', k: 'take', at: ['Bordeaux', 'Lyon'], ally: true, mark: ['Bordeaux', 'Lyon'], hint: 'France will not talk while it still thinks it is winning.' },
    { id: 'algiers', t: 'Silence Algiers', k: 'take', at: ['Algiers'], bonus: true, mark: 'Algiers', hint: 'The raids on Seville end when it falls.' },
    { id: 'steam', t: 'Reach the Industrial Age', k: 'age', n: 6, bonus: true, hint: 'If you can still find time for the future.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => { m.put(1, 'ship', Math.round(3 * m.k), '~Channel', 'channel'); m.put(1, 'capital', Math.max(1, Math.round(1 * m.k)), '~Channel', 'channel'); for (const u of m.g.byNation[1]) if (u.line === 'ship' && !m.s.tags.channel.includes(u.id)) m.s.tags.channel.push(u.id); m.say('philip', 'France wants Milan. England wants our ships. The Turk wants Seville. I want this palace finished. Begin.'); } },
    { when: (m) => m.t > 240, do: (m) => m.say('bess', 'I may have the body of a weak and feeble woman, but I have your sailing times.') },
    { when: (m) => m.is('fleet'), do: (m) => { m.give({ iron: 400, wood: 300 }); m.say('leon', 'The Channel is quiet. I can hear myself complain again. Send me powder.'); } },
    { when: (m) => m.is('palace'), do: (m) => m.say('philip', 'It is very plain, very large and very cold. It is exactly what I wanted.') },
    { when: (m) => m.is('france'), do: (m) => { m.peace(0, 2); m.say('henry', 'Fine. You keep the south for now, I keep Paris, and we both pretend it was about religion.'); } },
  ],
  waves: [{ side: 2, from: 'Bordeaux', to: 'Madrid', at: 420, every: 260, times: 6, up: 1.12, u: { inf: 3, ranged: 2, cav: 1 }, until: 'france', warn: 'A French army is crossing the Pyrenees.' }, { side: 3, from: 'Algiers', to: 'Sevilla', at: 540, every: 280, times: 6, up: 1.1, u: { sword: 2, ranged: 2 }, until: 'algiers', warn: 'Sails from Algiers. They are making for Seville.' }, { side: 1, from: 'London', to: 'Antwerp', at: 660, every: 300, times: 5, up: 1.12, u: { inf: 3, ranged: 3 }, until: 'fleet', warn: 'The English are landing near Antwerp.' }],
  fail: [{ when: (m) => !m.owns(0, 'Madrid'), t: 'Madrid has fallen.' }],
};
export const SPAIN: Campaign = { id: 'spain', age: 5, civ: 'spain', name: 'The Edge of the Map', who: 'Spain', kind: 'Exploration and conquest', line: 'From the last siege of an old war to a new continent, and to the price of owning too much of the world.', art: ['homelands', 2], chapters: [granada, ships, landfall, coast, lake, silver, sun] };
