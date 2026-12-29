// Field works, in small pieces: something on every cell, and stretches one unit long along x between two cells.
import { MB } from '../mb';
import { CIVS } from '../../data/civs';
const EARTH = '#7d5b3c', DARK = '#4b3828', BAG = '#c9b184', STEEL = '#6f7780', WOOD = '#84603c', WIRE = '#8d949b', CONC = '#aeb0ab';
/** kind: trench, wire, trap, mine, peg. part: 0 on the cell, 1 between two cells, 2 the bank that closes an open side. */
export function fieldModel(civ: string, kind: string, part: number): MB {
  const m = new MB(), T = CIVS.find((x) => x.id === civ)!.color;
  if (kind === 'trench') {
    if (part === 0) { m.cyl(0.36, 0.36, 0.05, 9, 0, -0.03, 0, DARK); m.box(0.3, 0.02, 0.09, 0, 0.02, 0.1, WOOD); m.box(0.3, 0.02, 0.09, 0, 0.02, -0.08, WOOD); }
    else if (part === 1) { m.box(1, 0.05, 0.52, 0, -0.032, 0, DARK); for (const s of [1, -1]) { m.box(1, 0.17, 0.2, 0, -0.04, s * 0.37, EARTH, { tx: 0.96, tz: 0.45, jit: 0.05 }); for (let i = 0; i < 4; i++) m.box(0.2, 0.06, 0.1, -0.36 + i * 0.24, 0.115, s * 0.35, i % 2 ? BAG : '#b99f70', { tx: 0.86, tz: 0.8 }); m.box(0.98, 0.1, 0.02, 0, 0, s * 0.265, WOOD); } for (const x of [-0.25, 0, 0.25]) m.box(0.09, 0.02, 0.4, x, 0.02, 0, WOOD); }
    else { m.box(0.5, 0.17, 0.2, 0, -0.04, 0.37, EARTH, { tx: 0.8, tz: 0.45, jit: 0.05 }); m.box(0.2, 0.06, 0.1, -0.08, 0.115, 0.35, BAG, { tx: 0.86, tz: 0.8 }); m.box(0.2, 0.06, 0.1, 0.13, 0.115, 0.35, '#b99f70', { tx: 0.86, tz: 0.8 }); }
  } else if (kind === 'canal') { // clear water between two low banks
    if (part === 0) { m.cyl(0.3, 0.3, 0.04, 9, 0, 0.0, 0, '#4fa9bd'); m.cyl(0.36, 0.34, 0.03, 9, 0, -0.02, 0, '#a98b5c'); }
    else if (part === 1) { m.box(1, 0.04, 0.4, 0, 0.0, 0, '#4fa9bd'); m.box(0.7, 0.045, 0.05, 0.05, 0.0, 0.06, '#8fd3dc'); for (const s of [1, -1]) { m.box(1, 0.11, 0.13, 0, -0.03, s * 0.25, '#b0925f', { tx: 0.98, tz: 0.5, jit: 0.04 }); for (let i = 0; i < 3; i++) m.cone(0.035, 0.12, 4, -0.3 + i * 0.3, 0.05, s * 0.29, i % 2 ? '#7fae4a' : '#93bd55'); } }
    else { m.box(0.4, 0.11, 0.13, 0, -0.03, 0.29, '#b0925f', { tx: 0.86, tz: 0.5, jit: 0.04 }); m.cone(0.035, 0.12, 4, 0.07, 0.05, 0.31, '#93bd55'); }
  } else if (kind === 'ash') { m.cyl(0.52, 0.42, 0.014, 8, 0, 0.0, 0, '#4d443d'); m.cyl(0.3, 0.22, 0.012, 7, 0.1, 0.012, -0.08, '#7e766c'); for (const [x, z, h] of [[-0.18, 0.12, 0.16], [0.2, 0.18, 0.1], [0.02, -0.24, 0.13]] as const) m.cyl(0.035, 0.022, h, 5, x, 0, z, '#2f2824'); m.cone(0.04, 0.1, 4, -0.05, 0.01, 0.26, '#8fb24e'); m.cone(0.035, 0.08, 4, 0.28, 0.01, -0.1, '#7fa546');
  } else if (kind === 'wire') {
    if (part !== 1) { for (const s of [1, -1]) m.tube([-0.12 * s, -0.04, 0.09], [0.12 * s, 0.32, -0.05], 0.018, WOOD); m.box(0.07, 0.05, 0.012, 0.02, 0.24, 0.05, T); }
    else { for (let i = 0; i < 6; i++) { const x = -0.42 + i * 0.168, r = 0.125; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, b = ((k + 1) / 6) * 6.283; m.tube([x + k * 0.028, 0.13 + Math.sin(a) * r, Math.cos(a) * r], [x + (k + 1) * 0.028, 0.13 + Math.sin(b) * r, Math.cos(b) * r], 0.012, WIRE, 3); } } m.tube([-0.5, 0.27, 0], [0.5, 0.27, 0], 0.008, WIRE, 3); m.tube([-0.5, 0.1, 0.05], [0.5, 0.1, -0.05], 0.008, WIRE, 3); }
  } else if (kind === 'trap') {
    for (const [x, z, a] of [[-0.24, 0.14, 0.3], [0.22, 0.18, 1.4], [0.02, -0.22, 2.3]] as const) m.at(x, 0.12, z, a, 1, () => { m.tube([-0.16, -0.14, -0.08], [0.16, 0.16, 0.08], 0.026, STEEL); m.tube([0.16, -0.14, -0.08], [-0.16, 0.16, 0.08], 0.026, '#7d858d'); m.tube([0, -0.14, 0.17], [0, 0.16, -0.15], 0.026, STEEL); }); m.box(0.16, 0.13, 0.16, -0.3, -0.02, -0.26, CONC, { tx: 0.4, tz: 0.4 }); m.box(0.16, 0.13, 0.16, 0.36, -0.02, -0.16, CONC, { tx: 0.4, tz: 0.4 });
  } else if (kind === 'mine') {
    for (const [x, z] of [[-0.18, 0.12], [0.2, 0.08], [0.0, -0.2]] as const) { m.cyl(0.085, 0.075, 0.035, 8, x, -0.005, z, '#5b6048'); m.cyl(0.03, 0.03, 0.02, 6, x, 0.03, z, '#b84a38'); } m.tube([0.02, 0, 0.02], [0.02, 0.26, 0.02], 0.01, WOOD); m.box(0.1, 0.065, 0.01, 0.075, 0.19, 0.02, T);
  } else { m.tube([0, -0.03, 0], [0, 0.17, 0], 0.014, WOOD); m.box(0.075, 0.05, 0.01, 0.04, 0.12, 0, T); }
  return m;
}
