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

export function rare(id: string): MB {
  const m = new MB();
  switch (id) {
    case 'marble': m.box(0.4, 0.3, 0.3, 0, 0, 0, '#f6f1e8', { ry: 0.3 }); m.box(0.26, 0.24, 0.24, 0.3, 0, 0.15, '#ebe4d8', { ry: 0.9 }); m.box(0.22, 0.2, 0.2, -0.05, 0.3, 0, '#fffaf0', { ry: 0.1 }); break;
    case 'ivory': m.push(0, 0, 0, 0.5, 0.78); creature(m, 'elephant'); m.pop(); break;
    case 'horses': m.at(-0.18, 0, 0, 0.6, 0.95, () => steed(m, '#8a5030', false, '#fff')); m.at(0.24, 0, 0.12, -0.5, 0.95, () => steed(m, '#d8b78e', false, '#fff')); break;
    case 'furs': for (const [x, z, r] of [[0, 0, 0.4], [0.3, 0.12, 2]] as const) m.at(x, 0, z, r, 1, () => { m.ball(0.11, 0, 0.11, 0, '#8a6242', { sz: 1.5 }); m.ball(0.07, 0, 0.17, 0.17, '#9a7150'); m.box(0.07, 0.02, 0.18, 0, 0.05, -0.22, '#5b3f2a'); }); break;
    case 'spices': for (const [x, z, c] of [[0, 0, '#e2662f'], [0.25, 0.1, '#e8a52f'], [-0.2, 0.17, '#c23c2a']] as const) { m.ball(0.12, x, 0.11, z, '#5f8a38', { jit: 0.1 }); for (let i = 0; i < 4; i++) m.ball(0.035, x + Math.sin(i * 1.7) * 0.1, 0.17 + (i % 2) * 0.04, z + Math.cos(i * 1.7) * 0.1, c); } break;
    case 'silk': m.at(0, 0, 0, 0, 1, () => { m.kit('n_oak0', { c1: '#8fb24a', c2: '#b3cd62', c3: '#6d8e38', wood: '#7a4f30' }); for (let i = 0; i < 6; i++) m.ball(0.04, Math.sin(i * 1.05) * 0.21, 0.36 + (i % 3) * 0.07, Math.cos(i * 1.05) * 0.21, '#fbf1f6'); }); break;
    case 'gems': for (const [x, z, h, c] of [[0, 0, 0.36, '#43d1c0'], [0.15, 0.06, 0.25, '#6fe3d4'], [-0.13, 0.08, 0.22, '#35b3b8'], [0.03, -0.14, 0.2, '#8cf0e2']] as const) { m.cyl(0.07, 0.07, h * 0.7, 6, x, 0, z, c, { rx: x, rz: -x * 2, glow: 0.25 }); m.cone(0.07, h * 0.35, 6, x, h * 0.68, z, c, { glow: 0.25 }); } break;
    case 'whales': m.ball(0.3, 0, 0.04, 0, '#4f6d8c', { sz: 1.9, sy: 0.6 }); m.box(0.4, 0.04, 0.16, 0, 0.12, -0.62, '#5d7d9e', { rx: -0.5 }); m.cyl(0.02, 0.09, 0.3, 5, 0, 0.18, 0.25, '#dff2fa'); break;
    case 'sulphur': m.cyl(0.42, 0.4, 0.04, 8, 0, 0, 0, '#d8c65a'); for (const [x, z, h] of [[0, 0, 0.28], [0.2, 0.1, 0.18], [-0.18, 0.05, 0.16]] as const) m.cone(0.13, h, 5, x, 0.02, z, '#f0de45', { jit: 0.1 }); break;
    case 'rubber': for (const [x, z] of [[-0.15, 0], [0.18, 0.1]] as const) { m.cyl(0.055, 0.045, 0.5, 6, x, 0, z, '#cdb99a'); m.ball(0.2, x, 0.6, z, '#3f7a3c', { sy: 0.7, jit: 0.1 }); m.cyl(0.05, 0.06, 0.07, 6, x, 0.12, z + 0.08, '#f2ede2'); } break;
    case 'aluminium': for (const [x, z, s] of [[0, 0, 1], [0.24, 0.1, 0.7], [-0.2, 0.14, 0.6]] as const) m.box(0.26 * s, 0.24 * s, 0.24 * s, x, 0, z, '#cfdae2', { ry: x * 6, tx: 0.7, tz: 0.7, glow: 0.08 }); break;
    case 'uranium': m.cyl(0.26, 0.13, 0.3, 5, 0, 0, 0, '#5c6357', { jit: 0.1 }); for (const [x, y, z] of [[0.1, 0.24, 0.12], [-0.12, 0.2, 0.1], [0, 0.33, -0.02], [0.18, 0.1, -0.05]] as const) m.ball(0.055, x, y, z, '#9dff5c', { glow: 0.9 }); break;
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
