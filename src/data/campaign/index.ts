// The eight campaigns, one for each age, in the order they open.
import type { Campaign } from '../../sim/mission';
import { AMERICA } from './america';
import { BRITAIN } from './britain';
import { EGYPT } from './egypt';
import { FUTURE } from './future';
import { NORSE } from './norse';
import { ROME } from './rome';
import { SPAIN } from './spain';
import { STONE } from './stone';
const ALL: Campaign[] = [STONE, EGYPT, ROME, NORSE, SPAIN, AMERICA, BRITAIN, FUTURE];
export const CHAPTERS = () => ALL;
