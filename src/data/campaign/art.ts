// Which painting goes with which chapter and which person. Scenes sit on four sheets of 16, faces on two of 20.
const FIRST: Record<string, number> = { stone: 0, egypt: 8, rome: 16, norse: 24, spain: 32, america: 40, britain: 48, future: 56 };
/** The cover of a campaign, or one of its chapters. */
export const sceneOf = (camp: string, chapter = -1) => FIRST[camp] + 1 + chapter;
/** Chapters that end on a painting of their own. */
const LAST: Record<string, number> = { 'egypt-6': 15, 'rome-6': 23, 'america-6': 47 };
export const endOf = (camp: string, chapter: number) => LAST[`${camp}-${chapter + 1}`] ?? sceneOf(camp, chapter);
const PEOPLE = ['Asha', 'Tano', 'Imani', 'Merit', 'Captain Heru', 'Ptah', 'Livia', 'Marcus', 'Åsa', 'Ulf', 'Captain Ferrán', 'Inés', 'Luis', 'Edith', 'Sergeant Tom Hale', 'Axis', 'Aiko', 'Captain Obi|Captain Adeyemi', 'Dr. Lin', 'ECHO',
  'Urm', 'Sisa', 'Hatshepsut', 'Ati', 'Hannibal', 'Zenobia', 'Brother Finn', 'The woman with the red cloak', 'The sailor', 'Anacaona', 'Malintzin', 'Robert Fulton', 'Red Cloud', 'Li Wei', 'Flight Lieutenant Jan', 'Colette', 'Miep', 'Grandmother Sato', 'Minjun, who', 'Mira Vane'];
/** The painted face of somebody with a name, or -1. */
export const castOf = (name?: string) => (name ? PEOPLE.findIndex((p) => p.split('|').some((x) => name === x || (name.startsWith(x) && /[ ,]/.test(name[x.length])))) : -1);
