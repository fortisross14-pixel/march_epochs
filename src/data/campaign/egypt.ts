// The Bronze Age: Egypt, from two quarrelling lands to the first peace treaty anyone wrote down.
import type { Campaign, Chapter, Side } from '../../sim/mission';
import { DESERT, GRASS, JUNGLE, MIDSEA, SAVANNA, STEPPE, WOODS, town } from './kit';
const you = (s: Partial<Side>): Side => ({ civ: 'egypt', age: 2, ...s });
const CAST: Chapter['cast'] = { meri: ['Merit, who measures the river', 'egypt', 'Ahhotep'], heru: ['Captain Heru', 'egypt', 'Horemheb'], ptah: ['Ptah, the builder', 'egypt', 'Ahmose'] };
const NILE = (f: number, more: Partial<Chapter['map']> = {}): Chapter['map'] => ({ f, parts: [{ coast: 'egypt', bio: (lo, _a, m) => (m > 0.86 ? STEPPE : lo > 33.6 ? DESERT : DESERT), draw: [['paint', 1.1, [[31.2, 30.9], [30.9, 29.6]], GRASS], ['paint', 0.55, [[30.9, 29.6], [30.8, 28.2], [31.3, 27], [32.4, 26.1], [32.6, 25.4], [32.9, 24.1]], GRASS], ['flat', 0.8, [[31.2, 30.6], [30.9, 28.6], [31.6, 26.9], [32.7, 25.5], [32.9, 24.2]]], ['ridge', 0.24, [[33.4, 27.6], [33.9, 26.2], [34.4, 25]]], ['hills', 0.3, [[29.6, 26.4], [29.4, 25.2]]]] }],
  places: { Thebes: [32.5, 25.7], Abydos: [31.7, 26.9], Memphis: [31, 29.6], Buto: [30.7, 31], Avaris: [32.1, 30.7], Aswan: [32.9, 24], Fayum: [30, 28.7], Amarna: [30.9, 27.9], Oasis: [29.3, 26.1], Coptos: [33.2, 26.4] }, homes: ['Thebes', 'Memphis', 'Buto', 'Avaris', 'Aswan', 'Amarna'], ruins: 6, trees: 1, rares: [['marble', 'Aswan'], ['gems', 'Coptos'], ['ivory', 'Oasis']], ...more });

const two: Chapter = {
  id: 'egypt-1', title: 'Two Lands', when: '3100 BC', where: 'The Nile', mins: 30, maxAge: 2, map: NILE(46),
  sides: [you({ name: 'Upper Egypt', adj: 'Upper Egyptian', leader: 'Narmer', bare: true, techs: ['fire', 'farming', 'tools', 'clans'], towns: [{ at: 'Thebes', name: 'Thebes', lvl: 2, pop: 12, b: 'farm*3 lumber quarry house*2 barracks' }], units: [['scout', 1, 'Thebes'], ['inf', 2, 'Thebes'], ['ranged', 1, 'Thebes']], res: { food: 300, wood: 280, stone: 140, know: 60, admin: 40 }, limit: 3 }),
    { civ: 'persia', name: 'Lower Egypt', adj: 'Lower Egyptian', leader: 'Wash', face: ['persia', 'Surena'], color: '#c0413a', age: 2, mode: 'war', hold: 1e9, rate: 0.75, towns: [{ at: 'Buto', name: 'Buto', lvl: 2, pop: 14, b: 'farm*3 lumber house*3 barracks market' }, { at: 'Memphis', name: 'White Walls', lvl: 2, pop: 10, b: 'farm*2 lumber house*2 barracks', wall: 1 }], units: [['inf', 3, 'Buto'], ['ranged', 3, 'Buto'], ['inf', 3, 'Memphis'], ['ranged', 2, 'Memphis']], limit: 2 }],
  met: [1], cast: { ...CAST, wash: ['Wash of the Delta', 'persia', 'Surena'] }, see: [['Thebes', 11]],
  story: ['The river is one river. Everybody who has ever thrown a stick into it knows that.', 'And yet there is a king with a white crown at one end and a king with a red crown at the other, and boats are stopped in the middle and asked what they are carrying.', 'Narmer has decided to own both hats. He is open to suggestions about how.'],
  end: 'He wore one crown inside the other. It looked ridiculous, and it was so heavy that he had to hold his head very still.\n\nPeople took that for dignity. It has been done that way ever since.',
  goals: [
    { id: 'write', t: 'Learn Writing', k: 'tech', know: ['writing'], hint: 'Open Research and pick it. It takes a few minutes, so get on with the rest.', point: '.research' },
    { id: 'office', t: 'Build an Office', k: 'build', type: 'office', after: 'write', hint: 'Officials gather administration, which pays for towns, commanders and governments.', point: '.b-office', tab: 'works' },
    { id: 'aby', t: 'Found Abydos, half way down the river', k: 'found', at: 'Abydos', r: 7, mark: 'Abydos', hint: 'A second town on the river makes everything after it easier.' },
    { id: 'unite', t: 'Unite the two lands', k: 'flag', f: 'unite', mark: ['Memphis', 'Buto'], after: 'aby', hint: 'Either take White Walls and Buto by force, or let the Delta like you so much (opinion 70) that Wash gives you his daughter and his crown.' },
    { id: 'soft', t: 'Do it without a war', k: 'flag', f: 'soft', bonus: true, after: 'aby', hint: 'Gifts, trade, open borders. Send what they are short of.' },
  ],
  each: (m) => { if (m.is('unite') || m.s.v.unite) return; if (m.owns(0, 'Buto') && m.owns(0, 'Memphis')) m.flag('unite'); else if (m.is('aby') && !m.g.pair(0, 1).war && m.g.op[1][0] >= 70) { m.say('wash', 'You send grain when we have grain. You send wood when we have none. My daughter says you are the better king. Take the red one, then. Mind the cobra.'); m.handOver('Buto', 0); m.handOver('Memphis', 0); m.flag('unite'); m.flag('soft'); } },
  beats: [
    { when: (m) => m.t > 3, do: (m) => { m.like(1, 5); m.say('meri', 'Every year I scratch the height of the flood into a rock. I could do so much more if I had something lighter than a rock.'); } },
    { when: (m) => m.is('write'), do: (m) => m.say('meri', 'Little pictures that stay where you put them. I wrote “bread”. A man I had never met brought me bread.') },
    { when: (m) => m.is('aby'), do: (m) => m.say('heru', 'From here we can reach White Walls in a day. With presents or with spears. I packed both.') },
  ],
};
const famine: Chapter = {
  id: 'egypt-2', title: 'The Year the River Slept', when: '2650 BC', where: 'Memphis', mins: 30, maxAge: 2, map: NILE(46), look: 'Memphis',
  sides: [you({ leader: 'Djoser', bare: true, techs: ['fire', 'farming', 'tools', 'clans', 'pottery', 'writing'], towns: [{ at: 'Memphis', name: 'Memphis', lvl: 2, pop: 18, b: 'farm*4 lumber quarry house*4 university office' }, { at: 'Abydos', name: 'Abydos', lvl: 1, pop: 7, b: 'farm*2 house' }], units: [['scout', 1, 'Memphis'], ['inf', 2, 'Memphis']], res: { food: 420, wood: 300, stone: 160, know: 100, admin: 60 }, limit: 4 }),
    { civ: 'mali', name: 'Nubia', adj: 'Nubian', leader: 'Queen Tiye', face: ['mali', 'Amina'], color: '#d28a2c', age: 2, mode: 'calm', rate: 0.6, towns: [{ at: 'Aswan', name: 'Elephantine', lvl: 2, pop: 12, b: 'farm*2 lumber quarry house*2 barracks market' }], units: [['ranged', 4, 'Aswan'], ['inf', 2, 'Aswan']], limit: 1 },
    { civ: 'persia', name: 'The oasis people', adj: 'Oasis', leader: 'Sheshi', face: ['persia', 'Artemisia'], color: '#9a7ad0', age: 2, mode: 'calm', rate: 0.5, towns: [{ at: 'Oasis', name: 'Three Wells', lvl: 1, pop: 8, b: 'farm hunt house*2' }], units: [['cav', 2, 'Oasis']], limit: 1 }],
  met: [1, 2], cast: { ...CAST, tiye: ['Tiye of Nubia', 'mali', 'Amina'], sheshi: ['Sheshi of Three Wells', 'persia', 'Artemisia'] }, see: [['Memphis', 12], ['Abydos', 9]], ban: ['w_pyramid'],
  story: ['Merit has come back from the measuring rock three days early, and she is not talking to anyone. That is how you know.', 'The river is low. It will be lower next year. The marks say it has happened before, and next to the oldest of those marks somebody has scratched a very small picture of a grave.', 'There is one good season left. Use it.'],
  end: 'In the third year the water came back, red and slow and up to the seventh mark. Merit sat down on her rock and cried where nobody could see.\n\nThen she scratched a new sign beside it. It means “granary”.',
  goals: [
    { id: 'irr', t: 'Learn Irrigation and The Wheel', k: 'tech', know: ['irrigation', 'wheel'], point: '.research', hint: 'Canals keep fields green, carts bring the grain in.' },
    { id: 'mill', t: 'Build a Mill in Memphis', k: 'build', type: 'granary', at: 'Memphis', r: 11, point: '.b-granary', tab: 'economy', hint: 'It makes room for people and opens studies about food.' },
    { id: 'seeds', t: 'Study Seed Selection', k: 'study', what: 'seeds', after: 'mill', hint: 'Click the Mill and pick it there.' },
    { id: 'farms', t: 'Have 12 Farms', k: 'build', type: 'farm', n: 12, hint: 'All along the green strip. A third town helps.' },
    { id: 'store', t: 'Store 2,500 food before the river sleeps', k: 'stock', res: { food: 2500 }, by: 1080, hint: 'You have eighteen minutes. More people on Food, fewer mouths in uniform.' },
    { id: 'share', t: 'Be a friend to both neighbours when it starts', k: 'flag', f: 'share', after: 'store', hint: 'Send food as a gift under Nations. Opinion 45 with Nubia and with Three Wells.', point: '.nav-nations' },
    { id: 'last', t: 'Live through the dry years', k: 'survive', secs: 420, after: 'store', hint: 'Farms give almost nothing now. You live from the store.' },
    { id: 'none', t: 'Lose nobody to hunger', k: 'flag', f: 'none', after: 'store', bonus: true, hint: 'Never let the food reach zero.' },
  ],
  each: (m) => { const n = m.g.nations[0]; if (m.is('store') && !m.is('last')) { n.pace = 0.42; if (n.starve > 2 && !m.s.missed.includes('none')) m.s.missed.push('none'); } if (m.is('last')) { n.pace = 1; if (!m.s.missed.includes('none') && !m.s.v.none) m.flag('none'); } if (m.is('store') && !m.s.v.share && m.g.op[1][0] >= 45 && m.g.op[2][0] >= 45) m.flag('share'); },
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('meri', 'Two marks lower than last year. Do not tell the priests yet, they will want to do something expensive.') },
    { when: (m) => m.is('mill'), do: (m) => m.say('ptah', 'Thick walls, one small door, and a cat. The cat is the important part.') },
    { when: (m) => m.t > 780 && !m.is('store'), do: (m) => m.say('meri', 'Five minutes, no more. Then the water stops at the second mark and stays there.') },
    { when: (m) => m.is('store'), do: (m) => { m.say('meri', 'It has stopped rising. That is all we get. Shut the doors and count everything.'); m.like(1, -5); } },
    { when: (m) => m.is('store') && m.since('store') > 40, do: (m) => m.say('tiye', 'It is the same up here. My mother said Egyptians only visit when they want gold. Prove her wrong. Bring bread.') },
    { when: (m) => m.is('store') && m.since('store') > 150, do: (m) => m.say('sheshi', 'Two of our three wells are dry. I am not proud. Please.') },
    { when: (m) => m.is('share'), do: (m) => { m.give({ admin: 50, stone: 200 }); m.say('tiye', 'My mother was wrong. It does not happen often. I had it written down.'); } },
  ],
};
const pyramid: Chapter = {
  id: 'egypt-3', title: 'A Mountain With Corners', when: '2560 BC', where: 'Giza', mins: 35, maxAge: 2, map: NILE(46), look: 'Memphis',
  sides: [you({ leader: 'Khufu', bare: true, techs: ['fire', 'farming', 'tools', 'clans', 'pottery', 'writing', 'irrigation', 'wheel'], gov: 'chiefdom', towns: [{ at: 'Memphis', name: 'Memphis', lvl: 2, pop: 22, b: 'farm*5 lumber quarry house*5 university office granary market' }, { at: 'Amarna', name: 'Hermopolis', lvl: 1, pop: 8, b: 'farm*2 lumber house*2' }], units: [['scout', 1, 'Memphis'], ['inf', 2, 'Memphis']], res: { food: 700, wood: 500, stone: 250, know: 160, admin: 90 }, limit: 5 }),
    { civ: 'mali', name: 'Nubia', adj: 'Nubian', leader: 'Queen Tiye', face: ['mali', 'Amina'], color: '#d28a2c', age: 2, mode: 'calm', towns: [{ at: 'Aswan', name: 'Elephantine', lvl: 2, pop: 14, b: 'farm*3 lumber quarry*2 house*3 barracks market' }], units: [['ranged', 4, 'Aswan']], limit: 1 },
    { civ: 'persia', name: 'Desert raiders', adj: 'Raider', leader: 'Nobody in particular', face: ['persia', 'Rostam'], color: '#8c6a4a', age: 2, mode: 'off' }],
  met: [1], war: [[0, 2]], like: [[1, 20]], cast: { ...CAST, khufu: ['Khufu', 'egypt'], tiye: ['Tiye of Nubia', 'mali', 'Amina'] }, see: [['Memphis', 12], ['Amarna', 9]],
  story: ['“How high?” asked Ptah, and Khufu pointed at the sun.', 'It will need two million stones. It will need bread and beer for everybody who drags one. It will need twenty years, and Khufu is already not feeling very well.', 'Ptah has drawn it in the sand with four lines. He keeps coming back to look at it. He thinks it might actually work.'],
  end: 'They put the last stone on at dawn, a small one covered in gold, and for a moment it was the first thing in the whole country to have sunlight on it.\n\nKhufu asked how long it would stand. “Oh,” said Ptah, “a while.”',
  goals: [
    { id: 'city', t: 'Make Memphis a City', k: 'towns', n: 1, lvl: 3, point: '.c-level', hint: 'Only a City can build a Wonder. It needs four different Town buildings, such as a Market, a Mill or a Temple.' },
    { id: 'mason', t: 'Learn Masonry and Calendar', k: 'tech', know: ['masonry', 'calendar'], point: '.research', hint: 'So that the corners are square and the workers know when to come.' },
    { id: 'stone', t: 'Bring 1,500 stone to Giza', k: 'stock', res: { stone: 1500 }, hint: 'Several full Quarries. Nubia has marble and likes to trade.' },
    { id: 'bread', t: 'Have 1,000 food ready for the workers', k: 'stock', res: { food: 1000 } },
    { id: 'pyr', t: 'Build the Great Pyramid', k: 'build', type: 'w_pyramid', after: 'city', hint: 'Free ten people and leave them free.', point: ['.b-w_pyramid', '.tab-wonder'], tab: 'wonder' },
    { id: 'fast', t: 'Finish it within 30 minutes', k: 'build', type: 'w_pyramid', by: 1800, bonus: true, hint: 'Khufu would very much like to see it.' },
    { id: 'marble', t: 'Trade with Nubia', k: 'treaty', with: [1], pact: 'trade', bonus: true, hint: 'A Market and a friendly word.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('ptah', 'They will tell you it was slaves. It was farmers, in the flood months, and I will be paying every one of them in beer.') },
    { when: (m) => m.t > 200, do: (m) => m.say('heru', 'So much bread in one place gets talked about. There are camps in the western desert that were not there last month.') },
    { when: (m) => m.is('stone'), do: (m) => m.say('ptah', 'Good. That is the first course. There are two hundred and nine more. I am joking. There are two hundred and nine more.') },
    { when: (m) => m.g.bldsOf[0].some((b) => b.type === 'w_pyramid' && b.prog > 0.5), do: (m) => m.say('khufu', 'I had them carry me up to the middle. I could see the sea. I have never seen the sea.') },
  ],
  waves: [{ side: 2, from: 'Oasis', to: 'Amarna', at: 360, every: 220, times: 8, up: 1.14, u: { inf: 1, cav: 1, ranged: 1 }, until: 'pyr', warn: 'Raiders are coming out of the western desert.' }],
};
const punt: Chapter = {
  id: 'egypt-4', title: 'The Road to Punt', when: '1470 BC', where: 'The Red Sea', mins: 30, maxAge: 2, look: 'Thebes',
  map: { f: 52, parts: [{ coast: 'redsea', bio: (lo, la, m) => (lo < 33.8 && lo > 31.4 && la > 21 ? GRASS : la < 15 ? (m > 0.55 ? JUNGLE : SAVANNA) : m > 0.72 ? STEPPE : DESERT), draw: [['ridge', 0.5, [[35, 24.6], [36.8, 20.4]]], ['ridge', 0.5, [[39.2, 14.6], [39.4, 11.8]]], ['flat', 1.3, [[33, 25.6]]], ['flat', 1.4, [[42, 11.6]]], ['flat', 0.8, [[34.6, 26.4]]]] }], places: { Thebes: [32.6, 25.8], Port: [34.2, 26.6], '~Harbor': [35.2, 26.6], '~Middle': [38.2, 19.6], '~Straits': [42.6, 13.4], Punt: [42.2, 11.2], Kush: [33.2, 19.4], Arabia: [43.2, 17.2], Coral: [37.4, 22] }, homes: ['Thebes', 'Port', 'Punt', 'Kush'], ruins: 9, rares: [['spices', 'Punt'], ['ivory', 'Kush'], ['gems', 'Arabia'], ['furs', 'Punt']] },
  sides: [you({ leader: 'Hatshepsut', bare: true, techs: ['fire', 'farming', 'tools', 'clans', 'pottery', 'writing', 'irrigation', 'wheel', 'masonry', 'kingship', 'bronze', 'sailing'], gov: 'monarchy', towns: [{ at: 'Thebes', name: 'Thebes', lvl: 3, pop: 24, b: 'farm*5 lumber*2 quarry house*5 university office granary market barracks palace' }], units: [['scout', 1, 'Thebes'], ['inf', 3, 'Thebes'], ['ranged', 2, 'Thebes']], res: { food: 600, wood: 420, stone: 260, know: 200, admin: 90 }, limit: 3 }),
    { civ: 'mali', name: 'Punt', adj: 'Puntite', leader: 'Ati', face: ['mali', 'Sogolon'], color: '#46a36a', age: 2, mode: 'calm', towns: [{ at: 'Punt', name: 'Punt', lvl: 2, pop: 16, b: 'farm*3 hunt lumber house*4 market temple' }], units: [['ranged', 3, 'Punt']], limit: 1 },
    { civ: 'persia', name: 'Sea thieves', adj: 'Thief', leader: 'The one-eyed man', face: ['persia', 'Rostam'], color: '#6a5a5a', age: 3, mode: 'off' }],
  war: [[0, 2]], cast: { ...CAST, hat: ['Hatshepsut', 'egypt'], ati: ['Ati, queen of Punt', 'mali', 'Sogolon'] }, see: [['Thebes', 12], ['Port', 5]], ban: ['w_pyramid'],
  story: ['The temple smells of nothing. The incense ran out four years ago, and the gods have not said anything, which could mean two things.', 'It came from a country called Punt. Everyone’s grandmother knew somebody who had been there. Nobody knows the way.', 'Hatshepsut has been king for seven years now, beard and all. She does not want a war. She wants trees that smell of heaven, with the roots still on.'],
  end: 'Thirty-one of the trees lived. They were planted in two rows in front of the temple, and on the first warm evening the whole city went quiet and simply breathed in.\n\nShe had it all carved on the wall, down to the fish. Ati is on there as well. She thought it made her look fat, and laughed for a day.',
  goals: [
    { id: 'port', t: 'Found a port on the Red Sea', k: 'found', at: 'Port', r: 6, mark: 'Port', hint: 'Across the desert, east of Thebes.' },
    { id: 'dock', t: 'Build a Harbor there', k: 'build', type: 'dock', at: 'Port', r: 12, after: 'port', point: '.b-dock', tab: 'economy', hint: 'Every plank has to come over the desert.' },
    { id: 'ships', t: 'Build 4 ships', k: 'have', line: 'ship', n: 4, after: 'dock', point: '.u-ship' },
    { id: 'goods', t: 'Load gifts: 600 food and 400 stone', k: 'stock', res: { food: 600, stone: 400 }, pay: true, after: 'dock', hint: 'Beads, bread and beer. It leaves your stores when it is reached.' },
    { id: 'sail', t: 'Sail south through the straits', k: 'reach', at: '~Straits', n: 2, line: ['ship'], r: 6, after: 'goods', mark: '~Straits', hint: 'Thieves wait half way down. Keep all four together.' },
    { id: 'trade', t: 'Trade with Punt', k: 'treaty', with: [1], pact: 'trade', after: 'sail', point: '.nav-nations', hint: 'You will need a Market. Ati likes stone beads, and jokes.' },
    { id: 'home', t: 'Bring 2 ships with the living trees home', k: 'reach', at: '~Harbor', n: 2, line: ['ship'], r: 5, after: 'trade', mark: '~Harbor' },
    { id: 'ape', t: 'Bring all four ships home', k: 'reach', at: '~Harbor', n: 4, line: ['ship'], r: 6, after: 'trade', bonus: true },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => { m.put(2, 'ship', Math.max(1, Math.round(2 * m.k)), '~Middle', 'thief'); m.say('hat', 'My stepson wants a war with somebody. Anybody. Before he finds one, let us go shopping.'); } },
    { when: (m) => m.is('port'), do: (m) => m.say('ptah', 'So: we build the ship by the river, take it apart, carry it across a desert, and put it together again. Who thinks of these things?') },
    { when: (m) => m.is('sail'), do: (m) => { m.meet(1); m.like(1, 20); m.reveal('Punt', 8); m.say('ati', 'How did you get here? Did you come down from the sky? You look tired. Your king has a beard and it is tied on. I like her already.'); } },
    { when: (m) => m.is('trade'), do: (m) => { m.march(2, { ship: 2 }, 'Arabia', '~Middle', 'thief'); m.say('heru', 'Trees, ivory, two panthers and an ape that has stolen my hat. Nobody told me about the ape.'); } },
  ],
  fail: [{ when: (m) => m.is('goods') && !m.is('home') && m.count('ship') < 2 && !m.built('dock'), t: 'No ships, and no harbor to build new ones.' }],
};
const hyksos: Chapter = {
  id: 'egypt-5', title: 'Hippos in the Pool', when: '1550 BC', where: 'Thebes', mins: 40, maxAge: 2, map: NILE(48), look: 'Thebes',
  sides: [you({ name: 'Thebes', adj: 'Theban', leader: 'Ahhotep', face: ['egypt', 'Ahhotep'], bare: true, techs: ['fire', 'farming', 'tools', 'clans', 'pottery', 'writing', 'irrigation', 'bronze', 'masonry'], towns: [{ at: 'Thebes', name: 'Thebes', lvl: 3, pop: 24, b: 'farm*5 lumber*2 quarry house*5 university office granary market barracks*2', wall: 1 }], units: [['scout', 1, 'Thebes'], ['inf', 4, 'Thebes'], ['ranged', 4, 'Thebes']], heroes: [['healer', 'Thebes', 'Ahhotep']], res: { food: 600, wood: 450, stone: 260, know: 220, admin: 120 }, limit: 4 }),
    { civ: 'ottoman', name: 'The Hyksos', adj: 'Hyksos', leader: 'Apepi', face: ['ottoman', 'Barbaros'], color: '#7a4fa0', age: 2, mode: 'war', hold: 1200, rate: 0.62, towns: [{ at: 'Avaris', name: 'Avaris', lvl: 3, pop: 22, b: town(2, 3, 'stable'), wall: 2 }, { at: 'Memphis', name: 'Memphis', lvl: 2, pop: 14, b: town(2, 2, 'stable') }, { at: 'Amarna', name: 'Hermopolis', lvl: 2, pop: 9, b: 'farm*2 lumber house*2 barracks' }], units: [['inf', 4, 'Avaris'], ['ranged', 4, 'Avaris'], ['cav', 4, 'Avaris'], ['inf', 3, 'Memphis'], ['cav', 2, 'Memphis'], ['ranged', 2, 'Memphis'], ['inf', 2, 'Amarna'], ['cav', 1, 'Amarna']], limit: 3 },
    { civ: 'mali', name: 'Kush', adj: 'Kushite', leader: 'The king of Kerma', face: ['mali', 'Sundiata'], color: '#d28a2c', age: 2, mode: 'calm', towns: [{ at: 'Aswan', name: 'Elephantine', lvl: 2, pop: 14, b: 'farm*3 lumber quarry house*3 barracks' }], units: [['ranged', 6, 'Aswan'], ['inf', 2, 'Aswan']], limit: 1 }],
  met: [1, 2], war: [[0, 1]], like: [[2, -10]], cast: { ...CAST, ahh: ['Queen Ahhotep', 'egypt', 'Ahhotep'], apepi: ['Apepi of Avaris', 'ottoman', 'Barbaros'] }, see: [['Thebes', 12]], ban: ['w_pyramid'],
  story: ['A letter has come from Avaris, five hundred miles away. The hippopotamuses in the pool at Thebes are too loud, it says, and king Apepi cannot sleep. Kindly remove them.', 'It is not about the hippopotamuses.', 'Ahhotep has buried a husband over this war, and a son. She has one son left and a dagger with golden flies on it, which is what they give you for not running away. She is writing the answer herself.'],
  end: 'They found Avaris half empty and the gates open. There was a pool in the palace garden, with no hippopotamuses in it.\n\nAhhotep had two sent up from Thebes. For the noise, she said.',
  goals: [
    { id: 'cart', t: 'Learn War Carts', k: 'tech', know: ['chariots'], point: '.research', hint: 'They have them and you do not. That is why they are in your country.' },
    { id: 'stable', t: 'Train 4 squads of chariots', k: 'have', line: 'cav', n: 4, after: 'cart', hint: 'Stables, then riders. Fast against archers, helpless against spears.', point: ['.u-cav', '.b-stable'], tab: 'military' },
    { id: 'herm', t: 'Win back Hermopolis', k: 'take', at: ['Amarna'], mark: 'Amarna', hint: 'The first town down the river.' },
    { id: 'mem', t: 'Win back Memphis', k: 'take', at: ['Memphis'], mark: 'Memphis', after: 'herm' },
    { id: 'ram', t: 'Bring 3 siege engines', k: 'have', line: 'siege', n: 3, after: 'mem', hint: 'Avaris has stone walls. War Carts also teaches you to build rams.', point: '.b-siegeworks', tab: 'military' },
    { id: 'ava', t: 'Take Avaris', k: 'take', at: ['Avaris'], mark: 'Avaris', after: 'mem' },
    { id: 'kush', t: 'Keep Kush out of it', k: 'like', side: 2, v: 35, bonus: true, hint: 'Apepi is writing to them as well. A gift or two would help.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('ahh', 'Tell him the hippopotamuses are staying. Then sharpen everything we own.') },
    { when: (m) => m.t > 420 && !m.is('kush'), do: (m) => { if (m.g.op[2][0] < 15) { m.war(2, 0); m.say('heru', 'Kush has answered Apepi’s letter. They are coming up from the south, and we are in the middle.'); } else m.say('heru', 'We caught Apepi’s messenger on the oasis road. He wants Kush to share us between them. Kush has not answered. Yet.'); } },
    { when: (m) => m.is('herm'), do: (m) => m.say('ahh', 'One. Bury ours, feed theirs, and be on the road before it is hot.') },
    { when: (m) => m.is('mem'), do: (m) => { m.give({ wood: 250, stone: 150 }); m.say('apepi', 'This was never your country alone. My grandfather was born here. Where exactly do you want me to go?'); } },
  ],
  waves: [{ side: 1, from: 'Amarna', to: 'Thebes', at: 280, every: 230, times: 7, up: 1.14, u: { cav: 2, ranged: 1, inf: 1 }, until: 'mem', warn: 'Hyksos chariots are coming up the river.' }],
  fail: [{ when: (m) => !m.owns(0, 'Thebes'), t: 'Thebes has fallen.' }],
};
const kadesh: Chapter = {
  id: 'egypt-6', title: 'Kadesh', when: '1274 BC', where: 'Syria', mins: 50, maxAge: 3, look: 'Gaza',
  map: { f: 62, parts: [{ coast: 'levant', bio: MIDSEA, draw: [['ridge', 0.24, [[36, 34.5], [36.2, 33.6]]], ['ridge', 0.3, [[34.6, 37.5], [36.6, 37.9]]], ['hills', 0.3, [[35.2, 32.4], [35.2, 31.6]]], ['sea', 0.15, [[35.5, 31.4]]], ['flat', 0.6, [[34.7, 31.4]]], ['flat', 0.6, [[36.9, 34.6]]], ['flat', 0.6, [[37.4, 36.4]]], ['woods', 0.4, [[37.3, 35.2]]]] }], places: { Gaza: [34.6, 31.4], Megiddo: [35.5, 32.7], Tyre: [35.6, 33.4], Damascus: [37.2, 33.1], Kadesh: [37.1, 34.7], Aleppo: [38, 36.4], Ugarit: [36.3, 36], Woods: [36.3, 34.9], Ford: [36.9, 34.2] }, homes: ['Gaza', 'Megiddo', 'Damascus', 'Kadesh', 'Aleppo', 'Ugarit'], ruins: 5, rares: [['silk', 'Ugarit'], ['horses', 'Damascus'], ['gems', 'Aleppo']] },
  sides: [you({ leader: 'Ramesses II', techs: ['bronze', 'chariots', 'writing', 'wheel', 'irrigation', 'masonry', 'kingship', 'calendar'], gov: 'monarchy', towns: [{ at: 'Gaza', name: 'Gaza', lvl: 3, pop: 28, b: town(2, 4, 'palace', 'temple', 'office', 'stable', 'siegeworks'), wall: 2 }, { at: 'Megiddo', name: 'Megiddo', lvl: 2, pop: 12, b: town(2, 2) }], units: [['scout', 1, 'Megiddo'], ['inf', 4, 'Megiddo'], ['ranged', 4, 'Megiddo'], ['cav', 4, 'Megiddo'], ['sword', 2, 'Megiddo']], heroes: [['riders', 'Megiddo', 'Horemheb']], res: { food: 900, wood: 700, stone: 400, know: 400, admin: 160 }, limit: 5 }),
    { civ: 'germany', name: 'The Hittites', adj: 'Hittite', leader: 'Muwatalli', face: ['germany', 'Arminius'], color: '#4a6fb0', age: 3, techs: ['ironwork'], mode: 'war', hold: 1500, rate: 0.9, towns: [{ at: 'Aleppo', name: 'Aleppo', lvl: 3, pop: 26, b: town(3, 3), wall: 2 }, { at: 'Kadesh', name: 'Kadesh', lvl: 2, pop: 14, b: town(2, 2, 'stable', 'tower'), wall: 2 }], units: [['inf', 4, 'Kadesh'], ['ranged', 4, 'Kadesh'], ['inf', 5, 'Aleppo'], ['sword', 4, 'Aleppo'], ['ranged', 4, 'Aleppo'], ['cav', 4, 'Aleppo']], limit: 3 },
    { civ: 'greece', name: 'Ugarit', adj: 'Ugaritic', leader: 'Niqmaddu', face: ['greece', 'Bouboulina'], color: '#4ab0a8', age: 2, mode: 'calm', towns: [{ at: 'Ugarit', name: 'Ugarit', lvl: 2, pop: 14, b: town(2, 2, 'dock') }], units: [['inf', 2, 'Ugarit'], ['ranged', 3, 'Ugarit']], limit: 1 },
    { civ: 'persia', name: 'Damascus', adj: 'Damascene', leader: 'The governor', face: ['persia', 'Artemisia'], color: '#c98a4a', age: 2, mode: 'off', towns: [{ at: 'Damascus', name: 'Damascus', lvl: 2, pop: 12, b: town(2, 2, 'stable') }], units: [['inf', 2, 'Damascus'], ['cav', 2, 'Damascus'], ['ranged', 2, 'Damascus']] }],
  met: [1, 2, 3], war: [[0, 1], [0, 3]], cast: { ...CAST, ram: ['Ramesses', 'egypt'], muw: ['Muwatalli, the Great King', 'germany', 'Arminius'], spy: ['Two men on the road', 'persia', 'Surena'] }, see: [['Gaza', 11], ['Megiddo', 12]], ban: ['w_pyramid'],
  story: ['Ramesses is twenty-nine, and has never lost anything in his life. He has twenty thousand men, a pet lion, and a very good sculptor.', 'Between him and the Great King of the Hittites there is one town on a hill, with a river on both sides. Kadesh. It has changed hands so often that people there greet you in two languages.', 'Captain Heru would like to go slowly and look behind every tree. Nobody has ever talked Ramesses into going slowly.'],
  end: 'Both kings went home and told everyone they had won. Ramesses had it carved on five temples, larger each time.\n\nThen, fifteen years later, they wrote something new: that neither would attack the other, for ever, and that each would help if the other was in trouble. It is the oldest treaty of its kind that we still have. A copy hangs in New York, in the building where nations go to talk.',
  goals: [
    { id: 'dam', t: 'Take Damascus', k: 'take', at: ['Damascus'], mark: 'Damascus', hint: 'You need it behind you, not beside you.' },
    { id: 'ford', t: 'March 10 squads to the ford before Kadesh', k: 'reach', at: 'Ford', n: 10, r: 6, line: ['inf', 'sword', 'ranged', 'cav'], mark: 'Ford', after: 'dam', hint: 'Pikes on the outside. Something is not right about this road.' },
    { id: 'amb', t: 'Break the ambush', k: 'slay', tag: 'ambush', after: 'ford', hint: 'Spears against chariots. Pull back to the ford if you must, but stay together.' },
    { id: 'kad', t: 'Take Kadesh', k: 'take', at: ['Kadesh'], mark: 'Kadesh', after: 'amb', hint: 'Stone walls and two rivers. Bring rams.' },
    { id: 'hold', t: 'Hold Kadesh for 6 minutes', k: 'hold', at: ['Kadesh'], secs: 360, after: 'kad', hint: 'Muwatalli is coming himself. Repair the walls and get everyone inside.' },
    { id: 'ug', t: 'Win Ugarit over', k: 'treaty', with: [2], pact: 'ally', bonus: true, hint: 'The Hittites tax them. Gifts and trade first.' },
    { id: 'iron', t: 'Reach the Classical Age', k: 'age', n: 3, bonus: true, hint: 'The Hittites have iron. It would be good to know how.' },
  ],
  beats: [
    { when: (m) => m.t > 3, do: (m) => m.say('ram', 'Four divisions, named after four gods. I shall lead the first one. Try to keep up.') },
    { when: (m) => m.is('dam'), do: (m) => m.say('spy', 'Great lord! Thank the gods. The Hittites are far away, in Aleppo. They are terrified of you. You could walk straight in. We are only shepherds, of course.') },
    { when: (m) => m.is('ford'), do: (m) => { m.march(1, { cav: 5, sword: 2, inf: 2 }, 'Woods', 'Ford', 'ambush'); m.march(1, { cav: 3, ranged: 3 }, 'Kadesh', 'Ford', 'ambush'); m.say('heru', 'Those shepherds had soldiers’ hands. Chariots! In the trees! All of them, everywhere! Close up, close up!'); } },
    { when: (m) => m.is('amb'), do: (m) => { m.give({ admin: 80, food: 300 }); m.say('ram', 'I was completely alone and I defeated all of them. Write that down. Heru, stop laughing and write that down.'); } },
    { when: (m) => m.is('kad'), do: (m) => m.say('muw', 'You are brave, and you are lucky, and you have no idea how many men I still have. Look north.') },
  ],
  waves: [{ side: 1, from: 'Kadesh', to: 'Megiddo', at: 420, every: 260, times: 4, u: { cav: 2, inf: 1, ranged: 1 }, until: 'ford', warn: 'Hittite riders are heading for Megiddo.' }, { side: 1, from: 'Aleppo', to: 'Kadesh', after: 'kad', at: 45, every: 80, times: 4, up: 1.15, u: { sword: 2, inf: 2, cav: 2, ranged: 2, siege: 1 }, warn: 'The Great King is marching on Kadesh.' }],
  fail: [{ when: (m) => !m.owns(0, 'Gaza') && !m.owns(0, 'Megiddo'), t: 'The road home is closed.' }],
};
export const EGYPT: Campaign = { id: 'egypt', age: 2, civ: 'egypt', name: 'Gift of the Nile', who: 'Egypt', kind: 'Building, and one very large battle', line: 'Two crowns, one river, a famine, a mountain with corners, and the first peace treaty anyone wrote down.', art: ['homelands', 9], chapters: [two, famine, pyramid, punt, hyksos, kadesh] };
void WOODS;
