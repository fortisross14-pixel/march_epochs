// The eight campaigns, one for each age, in the order they open.
import type { Campaign } from '../../sim/mission';
import { EGYPT } from './egypt';
import { ROME } from './rome';
import { SPAIN } from './spain';
import { STONE } from './stone';
const ALL: Campaign[] = [STONE, EGYPT, ROME, SPAIN];
export const CHAPTERS = () => ALL;
