// Heirlooms: another way to open a match. Each one gives something and takes something, so none is simply better.
export type HeirloomId = 'ember' | 'map' | 'treaty' | 'crown';
export interface HeirloomDef { id: HeirloomId; name: string; icon: string; tone: string; how: string; get: string; lose: string; }
export const HEIRLOOMS: HeirloomDef[] = [
  { id: 'ember', name: 'The Ember', icon: 'campfire', tone: '#ffb469', how: 'Finish the campaign The First Fire', get: 'Your first town can pack up and move, once', lose: 'A third less food to begin with' },
  { id: 'map', name: 'The Sailor’s Map', icon: 'treasure-map', tone: '#f0d79a', how: 'Finish the campaign The Edge of the Map', get: 'A ship, and sailing from the start', lose: 'A third less wood to begin with' },
  { id: 'treaty', name: 'The Silver Treaty', icon: 'peace-dove', tone: '#cfe4f2', how: 'Win a match by votes', get: 'One neighbour already knows you and trades with you', lose: 'They start one technology ahead' },
  { id: 'crown', name: 'The Broken Crown', icon: 'crown', tone: '#f29a86', how: 'Lose a match after the Medieval Age', get: 'An old commander joins you at once', lose: 'One rival remembers you, and not fondly' },
];
export const HEIRLOOM = Object.fromEntries(HEIRLOOMS.map((h) => [h.id, h])) as Record<HeirloomId, HeirloomDef>;
/** Its place on the painted sheet, after the eight events. */
export const heirArt = (id: HeirloomId) => 8 + HEIRLOOMS.findIndex((h) => h.id === id);
