# March of Epochs: requirements

A real-time strategy game on a small round planet. You begin with a camp of six people and
no map, and finish, if you last, with a world presidency, a planetary economy, an empire,
or a flag on the next planet over. Laptop first (1440 × 900), mouse and keyboard.

## Pillars

1. **One round world.** No map edges. Continents, oceans, ice caps, fog of war. Zoom runs
   unbroken from a campfire to the whole globe.
2. **Eight ages you can feel.** Every age brings units, buildings, techs and usually a resource.
3. **Few clicks, real decisions.** Citizens find work on their own; you decide priorities,
   where to build, whom to trust and how to fight.
4. **Neighbours matter.** Knowledge leaks between peoples who know each other. Neighbours stay
   within reach of one another. Isolated continents drift centuries apart.
5. **Four honest ways to win**, each visible, each stoppable.

## R1 World

| ID | Requirement |
|---|---|
| R1.1 | Geodesic planet: small (5 colonies), medium (8), large (12) |
| R1.2 | Continents, mountains, rivers of green, deserts, jungle, tundra, ice; every start is fair |
| R1.3 | Fog of war: unknown / remembered / in sight. Ruins reward explorers |
| R1.4 | Several peoples share a continent; others are overseas and unknown until met |
| R1.5 | Coastal sailing arrives in the Classical Age, ocean crossing in the Renaissance |
| R1.7 | Five map types: Pangaea, Continents (2, 3 or 4 by size), Archipelago, Inland Sea, Lakes |
| R1.6 | Winters by hemisphere; wild beasts in early ages (colony survival) |

## R2 Economy

| ID | Requirement |
|---|---|
| R2.1 | Seven key resources: food, wood, stone; knowledge and administration (Bronze), iron (Classical), oil (Industrial) |
| R2.2 | Twelve rare resources on the map, each with its own bonus (marble, ivory, uranium…) |
| R2.3 | Population grows with food and housing. Citizens and soldiers share one population limit |
| R2.4 | Work is assigned automatically by priority, and can be set by hand |
| R2.6 | Output = citizens at work × efficiency: age, technologies, studies, building level, mills, foundries, seasons |
| R2.7 | Citizens are also the builders: people raising a building are not gathering |
| R2.5 | Trade routes with own and foreign cities; market exchange; world GDP ranking |

## R3 Ages and technology

| ID | Requirement |
|---|---|
| R3.1 | Stone, Bronze, Classical, Medieval, Renaissance, Industrial, Modern, Future |
| R3.2 | About sixty technologies in four branches: war, civics, economy, science |
| R3.3 | Advancing needs four techs of the current age plus resources |
| R3.4 | Diffusion: a tech is cheaper for each nation you know that has it; more on the same continent, more again with a research pact |

## R4 Civilizations

Twenty, each with an economic trait, a military trait, two unique units and its own architecture
from huts to towers: England, France, Spain, Germany, Rome, Greece, Norse, Russia, Ottomans,
Egypt, Persia, India, China, Japan, Korea, Mongols, Mali, Aztecs, Inca, America.

## R5 Combat

| ID | Requirement |
|---|---|
| R5.1 | Spears beat riders, swords beat spears and archers up close, heavy riders beat swords, light riders beat archers and siege, archers beat spears, siege beats walls |
| R5.2 | Facing matters: flank and rear attacks hurt more |
| R5.3 | Ground matters: height helps, forest shelters, landing from the sea is dangerous |
| R5.4 | Morale: outflanked, outnumbered or shelled squads break and run; generals steady them |
| R5.5 | Supply: enemy land wears armies down unless a supply wagon is near |
| R5.6 | Stances, formations, attack-move, control groups; generals have active orders |
| R5.7 | Fleets: escorts, great warships, submarines (unseen until close), carriers |
| R5.8 | Aircraft live on an airbase or a carrier, have fuel, and must come home to land |
| R5.9 | Guided missiles; atomic missiles only after a Laboratory builds the bomb |

## R6 Diplomacy

War, peace, open borders, trade, research pact, alliance; gifts, demands and reputation.
Leaders have temperaments and remember betrayal.

## R7 Winning

| Path | Condition |
|---|---|
| Conquest | Hold more than half of the world's original capitals |
| Diplomacy | Be elected President of the United Nations (Modern Age), or win 75% of all votes in a world council called from the Palace at any time |
| Economy | Hold a leading share of world GDP with trade partners, for four minutes with a Stock Exchange. Without one: a larger share, every living nation as partner, seven minutes |
| Knowledge | Build and launch a colony ship, and found a base on the neighbouring planet |

Every path is open from the first minute; geography and knowledge make early wins rare, not
forbidden. Rivals pursue these too. Losing every city is defeat.

## R11 Settlements and government

| ID | Requirement |
|---|---|
| R11.1 | Settlements are a Post, a Town or a City. Growing costs resources, administration and citizens |
| R11.2 | Posts hold gathering, homes and defence. Towns add offices, universities, temples, barracks. Only Cities hold wonders, laboratories and, in the capital, the Palace |
| R11.3 | Most buildings improve through three levels |
| R11.4 | Administration comes from officials in Offices. It pays for growth, upgrades, generals, governments, decrees and councils |
| R11.5 | Ten governments, five decrees |
| R11.6 | Buildings run their own studies: mills, offices, foundries, refineries, universities, barracks, stables, docks, laboratories |
| R11.7 | Each people has one special building of its own |

## R8 Difficulty

| Level | Intent |
|---|---|
| Settler (easy) | Casual. Rivals are slow, polite and forgiving |
| Ruler (medium) | Fair fight. Think, scout, keep an army, and you should win |
| Legend (hard) | Rivals are richer, sharper and opportunistic. Expect to lose sometimes |

## R9 Interface

One bar of resources on top, globe bottom left, selection and orders bottom centre, everything
else one key away. Text is capped: a headline and one line; detail in tooltips. Portraits are
rendered from the real 3D models. Advisor steps teach the first age. Saves in the browser.

## R10 Look

Warm low-poly diorama: golden light, soft sky, chunky readable shapes, dark slate pills and
leather-brown cards with gold numerals. Animated squads, seasons, smoke, birds, waves.

## Build order

1 simulation core, headless → 2 AI and victories → 3 planet and models → 4 interface →
5 visual and navigation pass → 6 balance pass over many simulated matches.
