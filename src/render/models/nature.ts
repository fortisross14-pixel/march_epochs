import { creature, steed } from './units';
import { MB, FLAG, HEAD, LEG_A, LEG_B, shade } from '../mb';

export type TreeKind = 'oak' | 'pine' | 'palm' | 'acacia' | 'cactus' | 'snowpine' | 'bush' | 'fern';
/** Raises the leaves on a longer trunk, so there is room to walk underneath. */
function stilts(m: MB, up: number): MB { for (let i = 1; i < m.pos.length; i += 3) { const t = Math.min(1, Math.max(0, (m.pos[i] - 0.03) / 0.09)); m.pos[i] += up * t * t * (3 - 2 * t); } return m; }
const LIFT: Partial<Record<TreeKind, number>> = { oak: 0.05, pine: 0.16, snowpine: 0.16 };
export function tree(k: TreeKind, v = 0): MB { return stilts(grow(k, v), LIFT[k] ?? 0); }
function grow(k: TreeKind, v: number): MB {
  const m = new MB();
  const leaf = (c1: string, c2: string, c3: string, wood = '#7a4f30') => ({ c1, c2, c3, wood });
  switch (k) {
    case 'oak': return m.kit('n_oak' + (v ? 1 : 0), v ? leaf('#7d9c34', '#a3ba48', '#567428') : leaf('#6b9434', '#93b548', '#4b6f29'));
    case 'pine': return m.kit('n_pine', leaf('#447a45', '#5b9150', '#2f5636'));
    case 'snowpine': return m.kit('n_snowpine', leaf('#4c7a5c', '#6a9576', '#33584a'));
    case 'palm': return m.kit('n_palm' + (v ? 1 : 0), leaf('#4d8a36', '#79ab3e', '#8a5a34', '#9c6e42'));
    case 'acacia': return m.kit('n_acacia', leaf('#8c9d3a', '#adb84c', '#66762c', '#83593a'));
    case 'cactus': return m.kit('n_cactus', leaf('#5f924e', '#74a75a', '#f08a7a'));
    case 'bush': return m.kit('n_bush', leaf('#7aa03c', '#9dbb4c', '#54762c'));
    case 'fern': return m.kit('n_fern', leaf('#5f9438', '#82b045', '#5f9438'));
  }
}
export function grass(c = '#8fa83e'): MB { return new MB().kit('n_grass', { c1: c, c2: shade(c, 0.07) }); }
export function rock(kind: 'stone' | 'ore' | 'mountain' | 'snowmountain' | 'oil' | 'pebble', v = 0): MB {
  const m = new MB();
  if (kind === 'stone') return m.kit('n_stone', { c1: '#a99b8b', c2: '#c9bba7' });
  if (kind === 'ore') return m.kit('n_ore', { c1: '#806759', c2: '#9c8170', c3: '#e07a3c' });
  if (kind === 'pebble') return m.kit('n_pebble', { c1: '#b09c82', c2: '#cbb798' });
  if (kind === 'oil') { // a seep: stained earth, a pool with a coloured sheen, bubbles and a few stones
    m.cyl(0.5, 0.44, 0.035, 11, 0, 0, 0, '#8d7450', { jit: 0.05 }); m.cyl(0.37, 0.36, 0.02, 11, 0, 0.032, 0, '#4b4358'); m.cyl(0.13, 0.13, 0.008, 9, -0.12, 0.05, 0.1, '#8b7fc0', { sz: 0.5 } as never); m.cyl(0.08, 0.08, 0.008, 8, 0.14, 0.05, -0.12, '#5fa7a6');
    m.ball(0.075, 0.08, 0.05, 0.1, '#665c7c', { sy: 0.7 }); m.ball(0.045, -0.1, 0.05, -0.12, '#665c7c', { sy: 0.7 }); m.push(0.42, 0, 0.16); m.kit('n_pebble', { c1: '#a89684', c2: '#c4b19a' }); return m.pop(); }
  return kind === 'snowmountain' ? m.kit('n_mountS' + (v % 3), { c1: '#978c86', c2: '#aea49b', c3: '#7d7272', white: '#f7f8fb' }) : m.kit('n_mount' + (v % 3), { c1: '#a88a70', c2: '#c4a583', c3: '#87695a', white: '#f6f2ec' });
}
export function ruin(): MB { const m = new MB(), c = '#cdbfa2'; m.cyl(0.55, 0.55, 0.05, 10, 0, 0, 0, '#a99c80'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, h = [0.6, 0.35, 0.62, 0.2, 0.6, 0.45][i]; m.cyl(0.06, 0.05, h, 6, Math.sin(a) * 0.42, 0.04, Math.cos(a) * 0.42, c); } m.box(0.5, 0.08, 0.13, 0.21, 0.64, 0.36, c, { ry: 1.05 }); m.box(0.2, 0.2, 0.2, 0, 0.05, 0, '#e0b23f', { ry: 0.5, glow: 0.35 }); return m; }
/** Where a treasure waits: worn steps, broken pillars, an open chest. */
export function hoard(): MB {
  const m = new MB(), c = '#c9bfa8'; m.cyl(0.62, 0.58, 0.07, 8, 0, 0, 0, '#a89d86'); m.cyl(0.44, 0.4, 0.07, 8, 0, 0.07, 0, c); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.6, h = [0.62, 0.24, 0.5, 0.7, 0.3][i]; m.cyl(0.055, 0.048, h, 6, Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5, c); }
  m.box(0.34, 0.15, 0.22, 0, 0.14, 0, '#7a4a28'); for (const x of [-0.12, 0.12]) m.box(0.035, 0.155, 0.23, x, 0.139, 0, '#e0b23f'); m.box(0.3, 0.05, 0.18, 0, 0.27, 0, '#ffd45e', { glow: 0.7 }); m.box(0.34, 0.05, 0.2, 0, 0.36, -0.14, '#8a5630', { rx: -1.05 }); for (const [x, z] of [[0.24, 0.12], [-0.26, 0.05], [0.1, 0.2]]) m.box(0.045, 0.03, 0.045, x, 0.14, z, '#ffd45e', { glow: 0.6, ry: x * 9 }); return m;
}
export function lair(): MB { const m = new MB(); m.cyl(0.5, 0.25, 0.45, 6, 0, -0.05, -0.12, '#7b6d62', { jit: 0.1 }); m.box(0.28, 0.24, 0.16, 0, 0, 0.26, '#241d1b'); for (const [x, z, r] of [[0.3, 0.45, 0.4], [-0.32, 0.4, 1.4], [0.05, 0.55, 2]] as const) m.tube([x - 0.08, 0.03, z], [x + Math.cos(r) * 0.1, 0.05, z + Math.sin(r) * 0.1], 0.015, '#eee3cc'); m.ball(0.05, -0.2, 0.05, 0.52, '#eee3cc'); return m; }

/** A rare good, big enough to be told apart at a glance. */
export function rare(id: string): MB {
  const m = new MB(), slab = (r: number, c: string, n = 9) => m.cyl(r, r * 0.9, 0.05, n, 0, -0.03, 0, c, { jit: 0.04 });
  const gem = (x: number, z: number, r: number, h: number, c: string, a: number, lean: number) => { m.push(x, -0.02, z, a, 1, lean); m.lathe([[r * 0.7, 0], [r, h * 0.55], [r * 0.62, h * 0.86], [0.001, h]], 6, 0, 0, 0, c, { glow: 0.3, jit: 0.13 }); m.pop(); };
  switch (id) {
    case 'marble': { // cut blocks and a column standing ready
      slab(0.52, '#c9bda9'); const w = '#fbf8f2', g = '#d5d2d6'; m.box(0.42, 0.24, 0.3, -0.2, 0, -0.16, w, { ry: 0.2, jit: 0.02 }); m.box(0.3, 0.2, 0.26, -0.2, 0.24, -0.16, '#ece8e4', { ry: 0.5, jit: 0.02 }); m.box(0.24, 0.17, 0.2, -0.24, 0, 0.2, w, { ry: -0.4, jit: 0.02 }); m.box(0.425, 0.02, 0.305, -0.2, 0.1, -0.16, g, { ry: 0.2 }); m.box(0.305, 0.018, 0.265, -0.2, 0.34, -0.16, g, { ry: 0.5 });
      m.box(0.26, 0.05, 0.26, 0.22, 0, 0.02, w); m.cyl(0.095, 0.08, 0.5, 9, 0.22, 0.05, 0.02, w, { jit: 0.09 }); m.cyl(0.08, 0.115, 0.05, 9, 0.22, 0.55, 0.02, w); m.box(0.26, 0.05, 0.26, 0.22, 0.6, 0.02, w); m.push(0.12, 0.08, 0.34, 1.2); m.cyl(0.08, 0.08, 0.3, 9, 0, -0.15, 0, w, { rx: Math.PI / 2, jit: 0.09 }); m.pop(); break; }
    case 'ivory': m.push(-0.06, 0, -0.06, 0.5, 0.95); creature(m, 'elephant'); m.pop(); for (const s of [1, -1]) { const at = (k: number): [number, number, number] => [0.36 + s * (0.05 + Math.sin(k * 2.2) * 0.12), k * 0.42, 0.3 - Math.sin(k * 1.6) * 0.06]; for (let i = 0; i < 4; i++) m.tube(at(i / 4), at((i + 1) / 4), 0.04 - i * 0.008, '#fdf5e0', 6); } break;
    case 'horses': m.at(-0.2, 0, -0.06, 0.6, 1.15, () => steed(m, '#8a4a2a', false, '#fff')); m.at(0.26, 0, 0.12, -0.5, 1.15, () => steed(m, '#c7a06c', false, '#fff')); break;
    case 'furs': { // pelts on a frame and a fox who still has its own
      slab(0.46, '#93804f'); m.push(-0.14, 0, -0.14, 0.25); for (const s of [1, -1]) m.cyl(0.026, 0.024, 0.66, 5, s * 0.3, 0, 0, '#6d4627'); m.cyl(0.022, 0.022, 0.72, 5, 0, 0.24, 0, '#6d4627', { rz: Math.PI / 2 }); [['#c9642c', -0.17], ['#f3ece0', 0], ['#6b4a34', 0.17]].forEach(([k, x]) => { m.box(0.15, 0.32, 0.05, +x, 0.26, 0.02, k as string, { tx: 0.8 }); m.box(0.05, 0.16, 0.045, +x, 0.12, 0.02, k as string); m.cone(0.03, 0.07, 5, +x, 0.06, 0.02, k === '#f3ece0' ? '#3a2a22' : '#f7efe0'); }); m.pop();
      m.push(0.2, 0, 0.2, 0.9, 1.05); m.box(0.12, 0.12, 0.28, 0, 0.09, 0, '#dc6f2c', { tx: 0.8 }); m.box(0.13, 0.12, 0.13, 0, 0.17, 0.17, '#e27a35', { tz: 0.8 }); m.box(0.06, 0.05, 0.1, 0, 0.17, 0.26, '#fbf3e6', { tx: 0.7 }); m.ball(0.018, 0, 0.21, 0.315, '#23201f', { seg: 4 }); for (const s of [1, -1]) { m.cone(0.034, 0.09, 4, s * 0.045, 0.28, 0.16, '#3a2a22'); for (const z of [0.09, -0.09]) m.box(0.032, 0.1, 0.035, s * 0.04, 0, z, '#3a2a22'); } m.push(0, 0.15, -0.13, 0, 1, -2.1); m.lathe([[0.025, 0], [0.075, 0.13], [0.05, 0.22]], 7, 0, 0, 0, '#dc6f2c'); m.lathe([[0.05, 0.22], [0.001, 0.3]], 7, 0, 0, 0, '#fbf3e6'); m.pop(); m.pop(); break; }
    case 'spices': slab(0.5, '#b88a56'); for (const [x, z, s, c] of [[-0.22, -0.1, 1.1, '#e0461f'], [0.2, -0.14, 1.15, '#f5b21c'], [0.0, 0.2, 1, '#8f3d1c'], [0.34, 0.2, 0.75, '#7ea23a'], [-0.36, 0.22, 0.75, '#d9762a']] as const) m.at(x, 0, z, x * 5, s, () => { m.lathe([[0.12, 0], [0.165, 0.09], [0.15, 0.19], [0.18, 0.225], [0.13, 0.21]], 9, 0, 0, 0, '#dcc08c'); m.cone(0.14, 0.17, 9, 0, 0.19, 0, c, { jit: 0.03 }); }); break;
    case 'silk': slab(0.46, '#a3a157'); m.at(-0.18, 0, -0.16, 0, 1.15, () => { m.kit('n_oak0', { c1: '#7fae42', c2: '#a9cb5a', c3: '#5f8a32', wood: '#7a4f30' }); for (let i = 0; i < 6; i++) m.ball(0.05, Math.sin(i * 1.05) * 0.22, 0.34 + (i % 3) * 0.08, Math.cos(i * 1.05) * 0.22, '#fffaf4', { sy: 1.4, seg: 5 }); }); [['#c2356f', 0.09, 0.3], ['#3f9fc0', 0.09, 0.46], ['#f0c03a', 0.24, 0.38]].forEach(([k, y, z]) => { m.cyl(0.085, 0.085, 0.42, 10, 0.2, +y - 0.21, +z - 0.14, k as string, { rz: Math.PI / 2 }); for (const s of [1, -1]) m.cyl(0.035, 0.035, 0.02, 7, 0.2 + s * 0.212, +y - 0.01, +z - 0.14, '#fff6e4', { rz: Math.PI / 2 }); }); m.box(0.17, 0.02, 0.22, 0.12, 0.0, 0.44, '#c2356f', { rx: 0.08 }); break;
    case 'gems': slab(0.44, '#6d6470'); m.cyl(0.32, 0.16, 0.16, 7, 0, -0.02, 0, '#7d7480', { jit: 0.09 }); gem(0, -0.04, 0.12, 0.72, '#2fd6c6', 0, 0); gem(0.17, 0.02, 0.09, 0.5, '#e04a8a', 1.2, 0.35); gem(-0.17, 0.02, 0.095, 0.54, '#8a5cf0', -1.2, 0.35); gem(0.05, 0.18, 0.08, 0.38, '#ffc83a', 0.2, 0.45); gem(-0.08, -0.2, 0.08, 0.44, '#3f9cf5', 3.4, 0.35); gem(-0.24, 0.24, 0.05, 0.2, '#2fd6c6', -0.6, 0.3); gem(0.3, 0.22, 0.05, 0.22, '#8a5cf0', 0.7, 0.3); break;
    case 'whales': { // a back, a tail and a fountain
      const b = '#3d6288', l = '#e6eef2'; m.push(0, -0.05, 0.05, 0.7); m.lathe([[0.001, -0.66], [0.06, -0.52], [0.17, -0.26], [0.27, 0.04], [0.29, 0.28], [0.2, 0.46], [0.001, 0.54]], 10, 0, 0.08, 0, b, { rx: Math.PI / 2, jit: 0.03 }); m.lathe([[0.16, 0], [0.24, 0.16], [0.17, 0.32], [0.001, 0.4]], 8, 0, 0.0, 0.17, l, { rx: Math.PI / 2 }); for (const s of [1, -1]) { m.poly([[0, 0, 0.1], [s * 0.36, 0.02, -0.12], [s * 0.3, 0.03, -0.18], [0, 0.03, -0.06]], [[0, 1, 2, 3], [3, 2, 1, 0]], s * 0.22, 0.05, 0.16, '#34557a'); m.ball(0.028, s * 0.25, 0.14, 0.38, '#fdfdfd', { seg: 5 }); m.ball(0.016, s * 0.265, 0.145, 0.395, '#15181c', { seg: 4 }); } m.push(0, 0.06, -0.52, 0, 1, -0.75); m.cyl(0.075, 0.05, 0.28, 7, 0, 0, 0, b); for (const s of [1, -1]) m.poly([[0, 0, 0], [s * 0.32, 0.18, 0], [s * 0.27, 0.05, 0], [0, -0.08, 0], [0, 0, 0.05], [0, -0.08, 0.05]], [[0, 1, 2, 3], [3, 2, 1, 0], s > 0 ? [4, 1, 2, 5] : [5, 2, 1, 4]].map((q) => (s > 0 ? q : q)), 0, 0.28, 0, '#34557a'); m.pop();
      m.lathe([[0.025, 0], [0.035, 0.24], [0.12, 0.36], [0.17, 0.3], [0.1, 0.33]], 8, 0, 0.35, 0.22, '#e8f7fd', { glow: 0.25 }); m.pop(); m.cyl(0.58, 0.58, 0.012, 12, 0, -0.012, 0, '#cfeaf2', { glow: 0.05 }); break; }
    case 'sulphur': m.lathe([[0.52, -0.04], [0.42, 0.12], [0.3, 0.26], [0.2, 0.24], [0.001, 0.2]], 10, 0, 0, 0, '#a89a58', { jit: 0.1 }); m.cyl(0.21, 0.21, 0.02, 10, 0, 0.225, 0, '#c8e04a', { glow: 0.45 }); for (const [x, z, h, a] of [[0.3, 0.12, 0.34, 0.6], [-0.28, 0.16, 0.4, -0.7], [0.06, 0.36, 0.3, 0.1], [0.26, -0.22, 0.42, 2.2], [-0.2, -0.26, 0.36, 3.6], [-0.42, -0.04, 0.24, -1.6]] as const) { m.push(x, 0.02, z, a, 1, 0.25); m.lathe([[0.075, 0], [0.08, h * 0.6], [0.001, h]], 5, 0, 0, 0, '#ffe22e', { glow: 0.12, jit: 0.12 }); m.pop(); } for (const [x, y, r] of [[0, 0.4, 0.07], [0.05, 0.54, 0.09], [-0.02, 0.7, 0.07]] as const) m.ball(r, x, y, 0, '#f4f0d0', { seg: 6 }); break;
    case 'rubber': slab(0.46, '#7f9450'); for (const [x, z, s] of [[-0.2, -0.12, 1.1], [0.2, -0.02, 1]] as const) m.at(x, 0, z, 0, s, () => { m.cyl(0.085, 0.06, 0.56, 7, 0, 0, 0, '#d9c8aa'); for (let i = 0; i < 3; i++) m.tube([-0.075, 0.2 + i * 0.08, 0.055], [0.075, 0.15 + i * 0.08, 0.055], 0.012, '#7a4c2a'); m.box(0.02, 0.08, 0.02, 0, 0.12, 0.08, '#fffaf0'); m.lathe([[0.06, 0], [0.08, 0.1], [0.065, 0.09], [0.001, 0.08]], 8, 0, 0.01, 0.13, '#a9b4bb'); m.cyl(0.066, 0.066, 0.012, 8, 0, 0.085, 0.13, '#fffaf0', { glow: 0.1 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; m.push(0, 0.54, 0, a, 1, 0.85); m.poly([[-0.03, 0, 0], [0.03, 0, 0], [0.1, 0.22, 0.02], [0, 0.4, 0], [-0.1, 0.22, 0.02]], [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]], 0, 0, 0, i % 2 ? '#2f7a3f' : '#46974c'); m.pop(); } m.ball(0.1, 0, 0.62, 0, '#46974c'); }); m.cyl(0.12, 0.12, 0.08, 10, 0.06, 0, 0.34, '#2a2a2e'); m.cyl(0.055, 0.055, 0.082, 10, 0.06, 0, 0.34, '#7f9450'); break;
    case 'aluminium': slab(0.48, '#b0573f'); for (const [x, y, z] of [[-0.16, 0, 0], [0.16, 0, 0], [-0.16, 0, 0.17], [0.16, 0, 0.17], [0, 0.115, 0.03], [0, 0.115, 0.17], [0, 0.23, 0.1]] as const) m.box(0.3, 0.11, 0.14, x, y, z - 0.06, y ? '#f6fbff' : '#dfe9f0', { tx: 0.82, tz: 0.7, glow: 0.12, jit: 0.03 }); for (const [x, z, r] of [[-0.3, -0.26, 0.15], [-0.06, -0.32, 0.12], [0.3, -0.24, 0.14]] as const) m.ball(r, x, r * 0.6, z, '#c4623f', { jit: 0.12, seg: 6 }); break;
    case 'uranium': slab(0.46, '#4b4f47'); m.cyl(0.36, 0.2, 0.26, 7, 0, -0.02, 0, '#565c52', { jit: 0.1 }); gem(0, 0, 0.11, 0.62, '#8dff3c', 0, 0.08); gem(0.18, 0.08, 0.08, 0.44, '#6cf02c', 1.1, 0.4); gem(-0.18, 0.06, 0.085, 0.46, '#a8ff66', -1.1, 0.4); gem(0.02, 0.2, 0.07, 0.34, '#8dff3c', 0.1, 0.55); gem(-0.06, -0.2, 0.07, 0.36, '#6cf02c', 3.3, 0.4); m.push(0.34, 0, 0.26, -0.5); m.box(0.03, 0.26, 0.03, 0, 0, 0, '#5d4a3a'); m.poly([[-0.13, 0, 0], [0.13, 0, 0], [0, 0.23, 0]], [[0, 1, 2], [2, 1, 0]], 0, 0.2, 0.02, '#ffd22e', { glow: 0.2 }); m.ball(0.03, 0, 0.27, 0.025, '#23201f', { seg: 5 }); m.pop(); break;
  }
  return m;
}
export function horse(m: MB, c = '#8a5a35', armor?: string) {
  m.limb(0); m.box(0.12, 0.13, 0.32, 0, 0.16, 0, c, { jit: 0.04 }); if (armor) m.box(0.135, 0.1, 0.335, 0, 0.19, 0, armor);
  m.box(0.07, 0.17, 0.09, 0, 0.24, 0.17, c, { rx: 0.5 }); m.box(0.065, 0.08, 0.15, 0, 0.37, 0.25, armor ?? c, { rx: 0.25 }); m.box(0.025, 0.15, 0.05, 0, 0.28, 0.12, '#3a261a', { rx: 0.5 });
  m.box(0.03, 0.16, 0.035, 0, 0.13, -0.18, '#3a261a', { rx: 0.25 });
  for (const [x, z, l] of [[0.04, 0.12, LEG_A], [-0.04, 0.12, LEG_B], [0.04, -0.12, LEG_B], [-0.04, -0.12, LEG_A]] as const) { m.limb(l, x, 0.18, z); m.box(0.035, 0.18, 0.04, x, 0, z, c); }
  m.limb(0);
}
export function beast(m: MB, kind: 'wolf' | 'mammoth' | 'elephant' | 'elk' | 'camel' | 'deer', s = 1) {
  m.push(0, 0, 0, 0, s);
  const legs = (w: number, d: number, h: number, t: number, c: string) => { for (const [x, z, l] of [[w, d, LEG_A], [-w, d, LEG_B], [w, -d, LEG_B], [-w, -d, LEG_A]] as const) { m.limb(l, x, h, z); m.box(t, h, t, x, 0, z, c); } m.limb(0); };
  if (kind === 'wolf') { legs(0.045, 0.11, 0.14, 0.035, '#5d5a5a'); m.box(0.12, 0.12, 0.3, 0, 0.12, 0, '#77736f'); m.box(0.1, 0.1, 0.12, 0, 0.18, 0.19, '#8a8580'); m.box(0.05, 0.05, 0.09, 0, 0.18, 0.28, '#5d5a5a'); m.cone(0.025, 0.05, 4, 0.03, 0.28, 0.18, '#4a4747'); m.cone(0.025, 0.05, 4, -0.03, 0.28, 0.18, '#4a4747'); m.box(0.04, 0.04, 0.16, 0, 0.18, -0.21, '#6a6663', { rx: 0.4 }); }
  else if (kind === 'mammoth' || kind === 'elephant') {
    const c = kind === 'mammoth' ? '#6f4a31' : '#8d8c90', d = kind === 'mammoth' ? '#5a3a26' : '#7b7a7f'; legs(0.12, 0.17, 0.22, 0.1, d); m.ball(0.25, 0, 0.36, -0.02, c, { sz: 1.25, sy: 0.9, jit: 0.06 }); m.ball(0.15, 0, 0.46, 0.31, c, { jit: 0.06 }); if (kind === 'mammoth') m.ball(0.09, 0, 0.6, 0.27, d);
    m.limb(HEAD, 0, 0.42, 0.4); m.box(0.07, 0.17, 0.07, 0, 0.27, 0.45, c, { rx: -0.1 }); m.box(0.05, 0.15, 0.05, 0, 0.13, 0.47, d, { rx: 0.15 }); m.limb(0);
    for (const x of [0.08, -0.08]) { m.tube([x, 0.38, 0.41], [x * 1.5, 0.27, 0.56], 0.022, '#f3ead2'); m.tube([x * 1.5, 0.27, 0.56], [x * 1.2, 0.33, 0.68], 0.015, '#f3ead2'); } m.box(0.02, 0.17, 0.15, 0.16, 0.38, 0.26, d, { ry: 0.5 }); m.box(0.02, 0.17, 0.15, -0.16, 0.38, 0.26, d, { ry: -0.5 });
  } else if (kind === 'camel') { legs(0.05, 0.12, 0.24, 0.035, '#b98a53'); m.box(0.13, 0.13, 0.32, 0, 0.23, 0, '#cb9b62'); m.ball(0.08, 0, 0.39, -0.02, '#bf8f57'); m.box(0.05, 0.22, 0.06, 0, 0.3, 0.2, '#cb9b62', { rx: 0.4 }); m.box(0.06, 0.06, 0.13, 0, 0.48, 0.29, '#cb9b62'); }
  else { const c = kind === 'elk' ? '#8f6238' : '#b1793f'; legs(0.04, 0.1, 0.18, 0.03, '#6c4726'); m.box(0.11, 0.12, 0.28, 0, 0.17, 0, c); m.box(0.06, 0.14, 0.07, 0, 0.24, 0.16, c, { rx: 0.45 }); m.box(0.06, 0.06, 0.12, 0, 0.36, 0.22, c); m.box(0.05, 0.05, 0.02, 0, 0.24, -0.15, '#f1e4cd'); for (const x of [1, -1]) { m.tube([x * 0.02, 0.41, 0.19], [x * 0.11, 0.54, 0.15], 0.011, '#e4d3b2'); m.tube([x * 0.07, 0.48, 0.17], [x * 0.06, 0.57, 0.22], 0.009, '#e4d3b2'); m.tube([x * 0.11, 0.54, 0.15], [x * 0.1, 0.62, 0.2], 0.009, '#e4d3b2'); } }
  m.pop();
}
export function flagPole(m: MB, x: number, z: number, h: number, c: string, s = 1) { m.cyl(0.018 * s, 0.014 * s, h, 5, x, 0, z, '#7a5a3a'); m.ball(0.025 * s, x, h, z, '#f0c24a'); m.limb(FLAG, x, h, z); const w = 0.26 * s, g = 0.16 * s, v = h - 0.03 * s; for (let i = 0; i < 3; i++) m.poly([[(i * w) / 3, 0, 0], [((i + 1) * w) / 3, 0, 0], [((i + 1) * w) / 3, -g, 0], [(i * w) / 3, -g, 0]], [[0, 1, 2, 3], [3, 2, 1, 0]], x, v, z, c); m.limb(0); }
export function cloud(v: number): MB { const m = new MB(); const c = '#fff4e4'; m.ball(0.9, 0, 0, 0, c, { sy: 0.42, sx: 1.4, jit: 0.02, seg: 7 }); m.ball(0.65, 1, 0.05, 0.1, c, { sy: 0.45, jit: 0.02, seg: 7 }); m.ball(0.6, -1, -0.02, v ? 0.25 : -0.2, c, { sy: 0.4, jit: 0.02, seg: 7 }); m.ball(0.55, 0.3, 0.28, 0, '#ffffff', { sy: 0.5, jit: 0.02, seg: 7 }); return m; }
export function bird(): MB { const m = new MB(); m.box(0.03, 0.02, 0.12, 0, 0, 0, '#3d3a44'); for (const [x, l] of [[1, ARMR], [-1, ARML]] as const) { m.limb(l, 0, 0.01, 0); m.poly([[0, 0, 0.04], [x * 0.17, 0.03, -0.01], [x * 0.08, 0, -0.05], [0, 0, -0.03]], [[0, 1, 2, 3], [3, 2, 1, 0]], 0, 0.01, 0, '#4a4652'); } return m; }
const ARMR = 9, ARML = 10; // wings flap
