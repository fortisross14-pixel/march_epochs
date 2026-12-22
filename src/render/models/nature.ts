import { MB, FLAG, HEAD, LEG_A, LEG_B } from '../mb';

export type TreeKind = 'oak' | 'pine' | 'palm' | 'acacia' | 'cactus' | 'snowpine' | 'bush' | 'fern';
export function tree(k: TreeKind, v = 0): MB {
  const m = new MB(), T = '#6b4529';
  switch (k) {
    case 'oak': m.cyl(0.06, 0.04, 0.34, 5, 0, 0, 0, T); m.ball(0.27, 0, 0.5, 0, v ? '#7d9a35' : '#6d9033', { sy: 0.85, jit: 0.1 }); m.ball(0.2, 0.17, 0.4, 0.08, '#81a43c', { sy: 0.8, jit: 0.1 }); m.ball(0.18, -0.14, 0.42, -0.09, '#5f8230', { sy: 0.8, jit: 0.1 }); break;
    case 'pine': case 'snowpine': { m.cyl(0.05, 0.03, 0.22, 5, 0, 0, 0, T); const c = k === 'pine' ? ['#3f6b3a', '#4a7a41', '#5a8b49'] : ['#4a6f55', '#8fa9a0', '#eef4f5']; m.cone(0.28, 0.36, 6, 0, 0.16, 0, c[0], { jit: 0.09 }); m.cone(0.22, 0.32, 6, 0, 0.36, 0, c[1], { ry: 0.5, jit: 0.09 }); m.cone(0.15, 0.28, 6, 0, 0.56, 0, c[2], { jit: 0.09 }); break; }
    case 'palm': {
      m.tube([0, 0, 0], [0.05, 0.36, 0.02], 0.045, '#8a5f3a', 5); m.tube([0.05, 0.36, 0.02], [0.13, 0.72, 0.03], 0.036, '#94683f', 5);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + v, s = Math.sin(a), c = Math.cos(a); m.poly([[0, 0, 0], [s * 0.2 + c * 0.055, 0.07, c * 0.2 - s * 0.055], [s * 0.42, -0.08, c * 0.42], [s * 0.2 - c * 0.055, 0.07, c * 0.2 + s * 0.055]], [[0, 1, 2, 3], [3, 2, 1, 0]], 0.13, 0.72, 0.03, i % 2 ? '#5d8f36' : '#4c7f33', { jit: 0.1 }); }
      m.ball(0.035, 0.16, 0.69, 0.05, '#7a4a25'); break;
    }
    case 'acacia': m.tube([0, 0, 0], [0.04, 0.3, 0], 0.035, '#7b5434'); m.tube([0.04, 0.3, 0], [0.2, 0.46, 0.05], 0.025, '#7b5434'); m.tube([0.04, 0.3, 0], [-0.16, 0.44, -0.04], 0.025, '#7b5434'); m.ball(0.27, 0.12, 0.5, 0.04, '#8a9a3a', { sy: 0.28, jit: 0.1, seg: 7 }); m.ball(0.2, -0.17, 0.46, -0.05, '#7b8c34', { sy: 0.28, jit: 0.1 }); break;
    case 'cactus': m.cyl(0.055, 0.05, 0.4, 6, 0, 0, 0, '#5f8b4a'); m.tube([0, 0.16, 0], [0.13, 0.19, 0], 0.03, '#5f8b4a'); m.tube([0.13, 0.18, 0], [0.13, 0.32, 0], 0.03, '#6b9853'); m.tube([0, 0.22, 0], [-0.11, 0.25, 0], 0.025, '#5f8b4a'); m.tube([-0.11, 0.24, 0], [-0.11, 0.34, 0], 0.025, '#6b9853'); break;
    case 'bush': m.ball(0.13, 0, 0.08, 0, '#6f9238', { sy: 0.75, jit: 0.12 }); m.ball(0.1, 0.12, 0.06, 0.04, '#7fa440', { sy: 0.75, jit: 0.12 }); m.ball(0.08, -0.09, 0.05, 0.07, '#5d8031', { jit: 0.12 }); break;
    case 'fern': for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, s = Math.sin(a), c = Math.cos(a); m.poly([[0, 0, 0], [s * 0.1 + c * 0.03, 0.12, c * 0.1 - s * 0.03], [s * 0.2, 0.05, c * 0.2], [s * 0.1 - c * 0.03, 0.12, c * 0.1 + s * 0.03]], [[0, 1, 2, 3], [3, 2, 1, 0]], 0, 0, 0, i % 2 ? '#6d9a3c' : '#5a8434', { jit: 0.1 }); } break;
  }
  return m;
}
export function rock(kind: 'stone' | 'ore' | 'mountain' | 'snowmountain' | 'oil' | 'pebble'): MB {
  const m = new MB();
  const lump = (r: number, h: number, x: number, z: number, c: string, s = 5) => m.cyl(r, r * 0.55, h, s, x, -0.05, z, c, { ry: x * 9 + z * 5, jit: 0.1 });
  if (kind === 'stone') { lump(0.26, 0.3, 0, 0, '#a59c8f'); lump(0.17, 0.2, 0.26, 0.1, '#b5ab9c'); lump(0.14, 0.15, -0.2, 0.2, '#968d81'); }
  else if (kind === 'ore') { lump(0.27, 0.34, 0, 0, '#7f6a5d'); lump(0.17, 0.22, 0.24, -0.1, '#8d7566'); for (const [x, y, z] of [[0.12, 0.2, 0.17], [-0.15, 0.16, 0.14], [0.05, 0.3, 0.05], [0.27, 0.13, 0.02]] as const) m.ball(0.05, x, y, z, '#d9713f', { jit: 0.15 }); }
  else if (kind === 'oil') { m.cyl(0.42, 0.4, 0.03, 9, 0, 0, 0, '#2a2530'); m.ball(0.07, 0.1, 0.04, 0.08, '#3b3446', { sy: 0.6 }); m.ball(0.05, -0.14, 0.03, -0.05, '#3b3446', { sy: 0.6 }); lump(0.1, 0.12, 0.4, 0.12, '#8c7f72'); lump(0.08, 0.1, -0.38, -0.15, '#998b7c'); }
  else if (kind === 'pebble') { lump(0.09, 0.09, 0, 0, '#a89c8c'); lump(0.05, 0.05, 0.11, 0.05, '#b8ac9b'); }
  else { const snow = kind === 'snowmountain'; m.cyl(0.78, 0.3, 0.75, 6, 0, -0.35, 0, snow ? '#8b8580' : '#95806c', { jit: 0.1 }); m.cone(0.32, 0.5, 6, 0.02, 0.38, 0, snow ? '#f3f6f8' : '#b09a80', { ry: 0.3, jit: 0.07 }); m.cone(0.45, 0.62, 5, 0.42, -0.25, 0.25, snow ? '#97918b' : '#84705e', { jit: 0.1 }); m.cone(0.4, 0.55, 5, -0.4, -0.25, -0.2, snow ? '#a19b95' : '#a28c74', { ry: 0.6, jit: 0.1 }); }
  return m;
}
export function ruin(): MB { const m = new MB(), c = '#cdbfa2'; m.cyl(0.55, 0.55, 0.05, 10, 0, 0, 0, '#a99c80'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, h = [0.6, 0.35, 0.62, 0.2, 0.6, 0.45][i]; m.cyl(0.06, 0.05, h, 6, Math.sin(a) * 0.42, 0.04, Math.cos(a) * 0.42, c); } m.box(0.5, 0.08, 0.13, 0.21, 0.64, 0.36, c, { ry: 1.05 }); m.box(0.2, 0.2, 0.2, 0, 0.05, 0, '#e0b23f', { ry: 0.5, glow: 0.35 }); return m; }
export function lair(): MB { const m = new MB(); m.cyl(0.5, 0.25, 0.45, 6, 0, -0.05, -0.12, '#7b6d62', { jit: 0.1 }); m.box(0.28, 0.24, 0.16, 0, 0, 0.26, '#241d1b'); for (const [x, z, r] of [[0.3, 0.45, 0.4], [-0.32, 0.4, 1.4], [0.05, 0.55, 2]] as const) m.tube([x - 0.08, 0.03, z], [x + Math.cos(r) * 0.1, 0.05, z + Math.sin(r) * 0.1], 0.015, '#eee3cc'); m.ball(0.05, -0.2, 0.05, 0.52, '#eee3cc'); return m; }

export function rare(id: string): MB {
  const m = new MB();
  switch (id) {
    case 'marble': m.box(0.4, 0.3, 0.3, 0, 0, 0, '#f6f1e8', { ry: 0.3 }); m.box(0.26, 0.24, 0.24, 0.3, 0, 0.15, '#ebe4d8', { ry: 0.9 }); m.box(0.22, 0.2, 0.2, -0.05, 0.3, 0, '#fffaf0', { ry: 0.1 }); break;
    case 'ivory': beast(m, 'elephant', 0.8); break;
    case 'horses': m.at(-0.18, 0, 0, 0.6, 0.95, () => horse(m, '#8a5a35')); m.at(0.22, 0, 0.12, -0.5, 0.95, () => horse(m, '#c9a27a')); break;
    case 'furs': for (const [x, z, r] of [[0, 0, 0.4], [0.3, 0.12, 2]] as const) m.at(x, 0, z, r, 1, () => { m.ball(0.11, 0, 0.11, 0, '#8a6242', { sz: 1.5 }); m.ball(0.07, 0, 0.17, 0.17, '#9a7150'); m.box(0.07, 0.02, 0.18, 0, 0.05, -0.22, '#5b3f2a'); }); break;
    case 'spices': for (const [x, z, c] of [[0, 0, '#e2662f'], [0.25, 0.1, '#e8a52f'], [-0.2, 0.17, '#c23c2a']] as const) { m.ball(0.12, x, 0.11, z, '#5f8a38', { jit: 0.1 }); for (let i = 0; i < 4; i++) m.ball(0.035, x + Math.sin(i * 1.7) * 0.1, 0.17 + (i % 2) * 0.04, z + Math.cos(i * 1.7) * 0.1, c); } break;
    case 'silk': m.at(0, 0, 0, 0, 1, () => { m.cyl(0.05, 0.04, 0.3, 5, 0, 0, 0, '#6b4529'); m.ball(0.24, 0, 0.42, 0, '#8fb24a', { sy: 0.8, jit: 0.1 }); for (let i = 0; i < 6; i++) m.ball(0.04, Math.sin(i * 1.05) * 0.21, 0.36 + (i % 3) * 0.07, Math.cos(i * 1.05) * 0.21, '#fbf1f6'); }); break;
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
export function animal(k: 'wolf' | 'mammoth' | 'deer'): MB { const m = new MB(); beast(m, k, k === 'mammoth' ? 1.15 : 1); return m; }
export function flagPole(m: MB, x: number, z: number, h: number, c: string, s = 1) { m.cyl(0.018 * s, 0.014 * s, h, 5, x, 0, z, '#7a5a3a'); m.ball(0.025 * s, x, h, z, '#f0c24a'); m.limb(FLAG, x, h, z); const w = 0.26 * s, g = 0.16 * s, v = h - 0.03 * s; for (let i = 0; i < 3; i++) m.poly([[(i * w) / 3, 0, 0], [((i + 1) * w) / 3, 0, 0], [((i + 1) * w) / 3, -g, 0], [(i * w) / 3, -g, 0]], [[0, 1, 2, 3], [3, 2, 1, 0]], x, v, z, c); m.limb(0); }
export function cloud(v: number): MB { const m = new MB(); const c = '#fff4e4'; m.ball(0.9, 0, 0, 0, c, { sy: 0.42, sx: 1.4, jit: 0.02, seg: 7 }); m.ball(0.65, 1, 0.05, 0.1, c, { sy: 0.45, jit: 0.02, seg: 7 }); m.ball(0.6, -1, -0.02, v ? 0.25 : -0.2, c, { sy: 0.4, jit: 0.02, seg: 7 }); m.ball(0.55, 0.3, 0.28, 0, '#ffffff', { sy: 0.5, jit: 0.02, seg: 7 }); return m; }
export function bird(): MB { const m = new MB(); m.box(0.03, 0.02, 0.12, 0, 0, 0, '#3d3a44'); for (const [x, l] of [[1, ARMR], [-1, ARML]] as const) { m.limb(l, 0, 0.01, 0); m.poly([[0, 0, 0.04], [x * 0.17, 0.03, -0.01], [x * 0.08, 0, -0.05], [0, 0, -0.03]], [[0, 1, 2, 3], [3, 2, 1, 0]], 0, 0.01, 0, '#4a4652'); } return m; }
const ARMR = 9, ARML = 10; // wings flap
