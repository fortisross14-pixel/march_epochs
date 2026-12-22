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
| R1.6 | Winters by hemisphere; wild beasts in early ages (colony survival) |

## R2 Economy

| ID | Requirement |
|---|---|
| R2.1 | Six key resources: food, wood, stone; knowledge (Bronze), iron (Classical), oil (Industrial) |
| R2.2 | Twelve rare resources on the map, each with its own bonus (marble, ivory, uranium…) |
| R2.3 | Population grows with food and housing. Citizens and soldiers share one population limit |
| R2.4 | Work is assigned automatically by priority, and can be set by hand |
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
| R5.1 | Infantry beats cavalry, cavalry beats ranged, ranged beats infantry, siege beats walls |
| R5.2 | Facing matters: flank and rear attacks hurt more |
| R5.3 | Ground matters: height helps, forest shelters, landing from the sea is dangerous |
| R5.4 | Morale: outflanked, outnumbered or shelled squads break and run; generals steady them |
| R5.5 | Supply: enemy land wears armies down unless a supply wagon is near |
| R5.6 | Stances, formations, attack-move, control groups; generals have active orders |
| R5.7 | Ships, aircraft and one very frightening missile |

## R6 Diplomacy

War, peace, open borders, trade, research pact, alliance; gifts, demands and reputation.
Leaders have temperaments and remember betrayal.

## R7 Winning

| Path | Condition |
|---|---|
| Conquest | Hold more than half of the world's original capitals |
| Diplomacy | Be elected President of the United Nations (Modern Age) |
| Economy | Hold a leading share of world GDP with a Stock Exchange and trade partners, for four minutes |
| Knowledge | Build and launch a colony ship, and found a base on the neighbouring planet |

Rivals pursue these too. Losing every city is defeat.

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
