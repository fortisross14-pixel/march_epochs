// Every unit in the game, built from chunky shapes. +Z is forward, ground is y = 0.
import { ARM_L, ARM_R, FLAG, LEG_A, LEG_B, MB, SPIN, WHEEL, mix, shade } from '../mb';
import { CIVS, type Helmet, type Look, type Shield, type Weapon } from '../../data/civs';
import type { Line } from '../../data/units';
import { beast, flagPole, horse } from './nature';
import { hasPart, palette, type Paint } from './kit';
import { aimed, bodyMan, type Kind } from './body';

const WOODC = '#8a5c38', DARKW = '#5d3d27', STEEL = '#cdd5db', IRON = '#8d97a0', BRONZE = '#d39a48', LEATHER = '#8b5a35', BLACK = '#33343c', GOLD = '#efc04a', CREAM = '#f3e6cb';
interface Fig { skin: string; team: string; body: string; pants: string; armor?: string; helmet: Helmet; hcol: string; weapon: Weapon; shield: Shield; cape?: boolean; bare?: boolean; skirt?: boolean; exo?: boolean; tier: number; ride?: boolean; pack?: boolean; civ: string; robe?: boolean; lam?: boolean; low?: boolean; mid?: boolean; line?: Line; own?: string; }

function helm(m: MB, h: Helmet, y: number, c: string, team: string, skin: string) {
  const r = 0.066;
  switch (h) {
    case 'none': m.ball(r * 1.02, 0, y + 0.02, -0.008, '#4a3020', { sy: 0.8 }); break;
    case 'band': m.ball(r * 1.02, 0, y + 0.02, -0.01, '#3f2a1e', { sy: 0.8 }); m.cyl(0.069, 0.069, 0.018, 6, 0, y + 0.012, 0, team); break;
    case 'feather': m.ball(r * 1.02, 0, y + 0.02, -0.01, '#2f201a', { sy: 0.8 }); m.cyl(0.069, 0.069, 0.018, 6, 0, y + 0.012, 0, GOLD); for (const x of [-0.03, 0, 0.03]) m.box(0.018, 0.12, 0.008, x, y + 0.045, -0.045, x ? team : '#f2f0e0', { rz: -x * 7, tx: 0.3 }); break;
    case 'leather': m.dome(0.074, 0.075, 6, 0, y + 0.008, 0, LEATHER); break;
    case 'crest': case 'corinth': m.dome(0.075, 0.085, 6, 0, y + 0.005, 0, c); if (h === 'corinth') m.box(0.1, 0.06, 0.03, 0, y - 0.045, 0.05, c); m.box(0.022, 0.06, 0.15, 0, y + 0.075, -0.015, team, { tz: 0.75 }); break;
    case 'roman': m.dome(0.075, 0.08, 6, 0, y + 0.005, 0, c); m.box(0.016, 0.06, 0.05, 0.062, y - 0.05, 0.02, c); m.box(0.016, 0.06, 0.05, -0.062, y - 0.05, 0.02, c); m.box(0.13, 0.05, 0.022, 0, y + 0.075, 0, '#c8322b', { tx: 0.7 }); break;
    case 'kettle': m.cyl(0.1, 0.07, 0.022, 8, 0, y + 0.01, 0, c); m.dome(0.066, 0.06, 8, 0, y + 0.03, 0, c); break;
    case 'great': m.cyl(0.074, 0.072, 0.13, 6, 0, y - 0.055, 0, c); m.box(0.085, 0.012, 0.01, 0, y + 0.018, 0.067, BLACK); m.box(0.02, 0.05, 0.05, 0, y + 0.075, 0, team); break;
    case 'nasal': m.cone(0.075, 0.115, 6, 0, y + 0.005, 0, c); m.box(0.014, 0.05, 0.012, 0, y - 0.025, 0.068, c); break;
    case 'samurai': m.dome(0.075, 0.07, 6, 0, y + 0.01, 0, c); m.cyl(0.115, 0.075, 0.035, 6, 0, y - 0.012, -0.012, shade(c, -0.05)); m.tube([0.015, y + 0.05, 0.06], [0.06, y + 0.14, 0.075], 0.008, GOLD); m.tube([-0.015, y + 0.05, 0.06], [-0.06, y + 0.14, 0.075], 0.008, GOLD); break;
    case 'turban': m.ball(0.083, 0, y + 0.035, -0.005, CREAM, { sy: 0.62, seg: 7 }); m.ball(0.02, 0, y + 0.055, 0.075, team); break;
    case 'turks': m.cyl(0.07, 0.062, 0.05, 6, 0, y + 0.01, 0, GOLD); m.box(0.085, 0.15, 0.06, 0, y + 0.05, -0.025, CREAM, { rx: -0.25 }); break;
    case 'fez': m.cyl(0.062, 0.05, 0.085, 7, 0, y + 0.015, 0, '#b3322c'); break;
    case 'morion': m.dome(0.072, 0.075, 7, 0, y + 0.01, 0, c); m.box(0.085, 0.014, 0.2, 0, y + 0.008, 0, c, { tx: 0.8 }); m.box(0.014, 0.04, 0.14, 0, y + 0.07, 0, c, { tz: 0.5 }); m.box(0.02, 0.07, 0.02, 0, y + 0.06, -0.08, team, { rx: -0.6 }); break;
    case 'tricorn': m.cone(0.13, 0.035, 3, 0, y + 0.018, 0.01, BLACK, { ry: Math.PI / 3 }); m.dome(0.062, 0.06, 6, 0, y + 0.025, 0, BLACK); m.ball(0.015, 0.05, y + 0.05, 0.045, team); break;
    case 'bicorne': m.box(0.2, 0.09, 0.05, 0, y + 0.02, 0, BLACK, { tx: 0.45 }); m.ball(0.018, 0, y + 0.06, 0.03, team); break;
    case 'bearskin': m.cyl(0.07, 0.065, 0.15, 7, 0, y + 0.012, 0, '#26242a'); m.dome(0.065, 0.03, 7, 0, y + 0.16, 0, '#26242a'); m.box(0.016, 0.06, 0.016, 0.07, y + 0.07, 0, team); break;
    case 'pickel': m.dome(0.075, 0.07, 6, 0, y + 0.008, 0, BLACK); m.cone(0.012, 0.055, 4, 0, y + 0.075, 0, GOLD); break;
    case 'kepi': m.cyl(0.07, 0.06, 0.075, 7, 0, y + 0.012, -0.004, team); m.box(0.08, 0.01, 0.045, 0, y + 0.012, 0.075, BLACK); m.ball(0.014, 0, y + 0.055, 0.062, GOLD); break;
    case 'brodie': m.cyl(0.108, 0.07, 0.02, 8, 0, y + 0.014, 0, c); m.dome(0.07, 0.035, 8, 0, y + 0.03, 0, c); break;
    case 'steel': m.dome(0.08, 0.08, 7, 0, y, 0, c); m.cyl(0.086, 0.08, 0.02, 7, 0, y - 0.008, 0, shade(c, -0.06)); break;
    case 'exo': m.ball(0.083, 0, y + 0.012, 0, c, { seg: 7 }); m.box(0.105, 0.035, 0.03, 0, y - 0.004, 0.062, '#6ff0ff', { glow: 0.8 }); break;
    case 'fur': m.cyl(0.082, 0.078, 0.06, 7, 0, y + 0.005, 0, '#5d4634'); m.dome(0.07, 0.03, 7, 0, y + 0.065, 0, team); break;
    case 'eagle': m.ball(0.084, 0, y + 0.02, -0.01, '#f3ead6', { sy: 1 }); m.cone(0.024, 0.07, 4, 0, y + 0.02, 0.07, GOLD, { rx: 1.5 }); for (const x of [-0.045, 0, 0.045]) m.box(0.02, 0.1, 0.01, x, y + 0.06, -0.06, team, { rz: -x * 6 }); break;
    case 'jaguar': m.ball(0.084, 0, y + 0.02, -0.01, '#e0a53d'); m.cone(0.022, 0.035, 4, 0.045, y + 0.075, 0, '#b57d25'); m.cone(0.022, 0.035, 4, -0.045, y + 0.075, 0, '#b57d25'); m.box(0.06, 0.02, 0.05, 0, y + 0.01, 0.07, '#f6e2b0'); break;
    case 'cone': m.cone(0.08, 0.1, 7, 0, y + 0.006, 0, c); m.ball(0.013, 0, y + 0.11, 0, team); m.cyl(0.085, 0.082, 0.018, 7, 0, y, 0, LEATHER); break;
    case 'straw': case 'gat': m.cone(0.15, 0.075, 8, 0, y + 0.012, 0, h === 'gat' ? BLACK : '#dcb96c'); break;
    case 'plume': m.dome(0.074, 0.075, 6, 0, y + 0.006, 0, c); m.ball(0.045, 0, y + 0.09, -0.05, team, { sy: 0.8, sz: 1.5 }); break;
    case 'nemes': m.ball(0.083, 0, y + 0.012, -0.012, GOLD, { sy: 0.62, seg: 6 }); m.box(0.16, 0.022, 0.14, 0, y - 0.004, -0.004, team, { tx: 0.95 }); m.box(0.03, 0.1, 0.05, 0.068, y - 0.09, 0.02, team); m.box(0.03, 0.1, 0.05, -0.068, y - 0.09, 0.02, team); break;
    case 'wings': m.dome(0.074, 0.08, 6, 0, y + 0.006, 0, c); break;
    case 'beret': m.ball(0.082, 0.015, y + 0.04, 0, team, { sy: 0.4 }); break;
  }
  void skin; void beast;
}
const f2 = (t: number, a: string, b: string) => (t === 1 ? a : b), TOOLS: Weapon[] = ['hammer', 'hatchet', 'pick', 'hoe'];
function weapon(m: MB, w: Weapon, x: number, y: number, z: number, team: string, ride = false, tier = 2) {
  const g = (a: number, c: string) => m.box(0.028, 0.045, a, x, y, z + a * 0.24, c);
  switch (w) {
    case 'club': m.tube([x, y - 0.03, z], [x, y + 0.13, z + 0.08], 0.012, WOODC); m.cyl(0.02, 0.034, 0.09, 5, x, y + 0.11, z + 0.07, DARKW, { rx: 0.5 }); break;
    case 'spear': case 'pike': case 'lance': case 'halberd': case 'javelin': {
      const L = w === 'pike' ? 0.86 : w === 'javelin' ? 0.42 : w === 'lance' ? 0.6 : 0.56;
      if (ride && w !== 'javelin') { m.tube([x, y, z - 0.14], [x, y + 0.05, z + L - 0.12], 0.011, WOODC); m.cone(0.022, 0.08, 4, x, y + 0.05, z + L - 0.13, STEEL, { rx: 1.5 }); if (w === 'lance') m.box(0.004, 0.05, 0.1, x, y + 0.02, z + L - 0.25, team); }
      else { m.cyl(0.011, 0.01, L, 5, x, y - L * 0.36, z, WOODC); m.cone(0.024, 0.08, 4, x, y + L * 0.64, z, w === 'javelin' ? '#b9b1a4' : STEEL); if (w === 'halberd') m.box(0.012, 0.09, 0.1, x, y + L * 0.5, z + 0.03, STEEL, { tz: 0.6 }); }
      break;
    }
    case 'sword': m.box(0.014, 0.2, 0.034, x, y + 0.02, z + 0.02, STEEL, { rx: 0.45, tz: 0.6 }); m.box(0.07, 0.014, 0.024, x, y + 0.02, z + 0.005, GOLD); break;
    case 'greatsword': m.box(0.018, 0.4, 0.045, x, y + 0.02, z + 0.03, STEEL, { rx: 0.35, tz: 0.6 }); m.box(0.12, 0.018, 0.024, x, y + 0.02, z, GOLD); break;
    case 'katana': m.box(0.012, 0.27, 0.026, x, y + 0.02, z + 0.03, '#e8eef2', { rx: 0.6, tz: 0.6 }); m.box(0.035, 0.012, 0.035, x, y + 0.015, z + 0.005, GOLD); break;
    case 'scimitar': m.box(0.012, 0.13, 0.034, x, y + 0.02, z + 0.02, STEEL, { rx: 0.35 }); m.box(0.012, 0.11, 0.042, x, y + 0.12, z + 0.075, STEEL, { rx: 0.85, tz: 0.3 }); break;
    case 'axe': m.cyl(0.011, 0.011, 0.26, 5, x, y - 0.06, z, WOODC); m.box(0.014, 0.09, 0.09, x, y + 0.12, z + 0.035, STEEL, { tz: 0.5 }); break;
    case 'macana': m.box(0.034, 0.24, 0.05, x, y + 0.01, z + 0.02, WOODC, { rx: 0.45 }); for (let i = 0; i < 3; i++) m.box(0.012, 0.03, 0.09, x, y + 0.08 + i * 0.06, z + 0.045 + i * 0.03, BLACK, { rx: 0.45 }); break;
    case 'bow': case 'longbow': { const r = w === 'longbow' ? 0.23 : 0.17; m.tube([x, y - r, z - 0.02], [x, y - r * 0.4, z + 0.06], 0.011, DARKW); m.tube([x, y - r * 0.4, z + 0.06], [x, y + r * 0.4, z + 0.06], 0.013, DARKW); m.tube([x, y + r * 0.4, z + 0.06], [x, y + r, z - 0.02], 0.011, DARKW); m.tube([x, y - r, z - 0.02], [x, y + r, z - 0.02], 0.004, CREAM); break; }
    case 'crossbow': g(0.24, WOODC); m.tube([x - 0.1, y + 0.03, z + 0.1], [x, y + 0.03, z + 0.17], 0.011, DARKW); m.tube([x + 0.1, y + 0.03, z + 0.1], [x, y + 0.03, z + 0.17], 0.011, DARKW); break;
    case 'musket': case 'rifle': g(0.2, DARKW); m.box(0.016, 0.018, w === 'musket' ? 0.34 : 0.27, x, y + 0.026, z + 0.13, IRON); m.box(0.008, 0.008, 0.08, x, y + 0.028, z + (w === 'musket' ? 0.34 : 0.29), STEEL); break;
    case 'pistol': m.box(0.02, 0.03, 0.1, x, y + 0.02, z + 0.05, BLACK); break;
    case 'launcher': m.cyl(0.03, 0.03, 0.46, 7, x, y + 0.03, z - 0.14, '#5f6b3f', { rx: Math.PI / 2 }); m.cone(0.045, 0.12, 7, x, y + 0.03, z + 0.32, '#8a8f6a', { rx: Math.PI / 2 }); m.box(0.02, 0.06, 0.03, x, y - 0.03, z + 0.05, BLACK); break;
    case 'mg': g(0.22, BLACK); m.cyl(0.024, 0.02, 0.26, 6, x, y + 0.02, z + 0.2, IRON, { rx: Math.PI / 2 }); m.box(0.06, 0.05, 0.05, x - 0.04, y - 0.02, z + 0.06, '#6e6d47'); break;
    case 'plasma': m.box(0.045, 0.06, 0.26, x, y, z + 0.08, '#e6ebee'); m.box(0.028, 0.028, 0.1, x, y + 0.015, z + 0.24, '#6ff0ff', { glow: 0.9 }); break;
    case 'rail': m.box(0.04, 0.05, 0.2, x, y, z + 0.03, '#454b58'); m.box(0.012, 0.03, 0.36, x + 0.015, y + 0.01, z + 0.27, STEEL); m.box(0.012, 0.03, 0.36, x - 0.015, y + 0.01, z + 0.27, STEEL); m.box(0.014, 0.012, 0.3, x, y + 0.02, z + 0.26, '#ffc75c', { glow: 0.9 }); break;
    // tools, a little larger than life so they read from above
    case 'hammer': m.cyl(0.013, 0.012, 0.25, 5, x, y - 0.05, z, WOODC); m.box(0.062, 0.06, 0.13, x, y + 0.17, z, f2(tier, '#9a938a', '#5b6069')); break;
    case 'hatchet': m.cyl(0.013, 0.012, 0.27, 5, x, y - 0.06, z, WOODC); m.box(0.02, 0.085, 0.11, x, y + 0.14, z + 0.045, f2(tier, '#9a938a', STEEL), { tz: 0.7 }); break;
    case 'pick': m.cyl(0.013, 0.012, 0.28, 5, x, y - 0.06, z, WOODC); m.tube([x, y + 0.2, z], [x, y + 0.15, z + 0.13], 0.017, f2(tier, '#c9b79a', IRON)); m.tube([x, y + 0.2, z], [x, y + 0.15, z - 0.13], 0.017, f2(tier, '#c9b79a', IRON)); break;
    case 'hoe': m.cyl(0.012, 0.012, 0.36, 5, x, y - 0.1, z, WOODC); m.box(0.075, 0.018, 0.085, x, y + 0.25, z + 0.04, f2(tier, '#9a938a', IRON), { rx: 0.35 }); break;
    case 'sling': m.tube([x, y, z], [x + 0.03, y + 0.17, z - 0.05], 0.006, CREAM); m.ball(0.022, x + 0.03, y + 0.18, z - 0.05, '#8c8479'); break;
  }
}
const TWO: Weapon[] = ['crossbow', 'musket', 'rifle', 'mg', 'plasma', 'rail', 'launcher', 'greatsword', 'pike', 'halberd'];
function low(m: MB, f: Fig) {
  const hip = f.ride ? 0 : 0.15, sh = hip + 0.165, big = f.exo ? 1.18 : 1;
  if (!f.ride) for (const [x, l] of [[0.042, LEG_A], [-0.042, LEG_B]] as const) { m.limb(l, x, hip + 0.02, 0); m.box(0.055 * big, 0.13, 0.06 * big, x, 0.03, 0, f.bare ? f.skin : f.pants, { tx: 1.05 }); m.box(0.06 * big, 0.035, 0.085, x, 0, 0.012, f.exo ? '#444b57' : f.tier < 2 ? f.skin : DARKW); }
  else for (const s of [1, -1]) m.box(0.045, 0.13, 0.06, s * 0.075, -0.1, 0.03, f.pants, { rz: s * 0.2 });
  m.limb(0);
  m.box(0.15 * big, 0.17, 0.1 * big, 0, hip, 0, f.bare ? f.skin : f.body, { tx: 1.12 });
  if (f.bare) m.box(0.155, 0.05, 0.105, 0, hip, 0, f.body);
  if (f.skirt || f.tier === 1) m.box(0.175, 0.07, 0.125, 0, hip - 0.045, 0, f.tier === 1 ? f.body : f.team, { tx: 0.85, tz: 0.85 });
  if (f.armor) { m.box(0.163 * big, 0.12, 0.115 * big, 0, hip + 0.05, 0, f.armor, { tx: 1.1 }); m.box(0.162, 0.024, 0.114, 0, hip + 0.02, 0, LEATHER); }
  if (f.tier >= 5 && f.tier <= 6 && !f.armor) { m.box(0.02, 0.17, 0.11, 0.03, hip + 0.005, 0.0, CREAM, { rz: 0.45 }); }
  m.box(0.166 * big, 0.022, 0.118 * big, 0, hip + 0.012, 0, f.team); // sash in the nation's colour
  if (f.cape) m.box(0.16, 0.24, 0.016, 0, hip - 0.06, -0.075, f.team, { rx: 0.14, tx: 0.8 });
  if (f.pack) { m.ball(0.085, 0, hip + 0.1, -0.1, '#c79f63', { sy: 1.1 }); m.cyl(0.03, 0.03, 0.18, 6, -0.0, hip + 0.18, -0.1, f.team, { rz: Math.PI / 2 }); }
  if (f.exo) { m.box(0.1, 0.13, 0.06, 0, hip + 0.05, -0.085, '#535b68'); m.box(0.06, 0.02, 0.02, 0, hip + 0.06, -0.12, '#6ff0ff', { glow: 0.9 }); for (const s of [1, -1]) m.ball(0.052, s * 0.105, sh + 0.005, 0, f.team); }
  m.box(0.1, 0.105, 0.1, 0, sh + 0.022, 0, f.skin, { tx: 0.95, jit: 0.02 }); // head
  m.box(0.014, 0.014, 0.006, 0.022, sh + 0.075, 0.05, '#2b2021'); m.box(0.014, 0.014, 0.006, -0.022, sh + 0.075, 0.05, '#2b2021');
  if (f.helmet === 'great' || f.helmet === 'exo') m.box(0.09, 0.05, 0.02, 0, sh + 0.02, 0.045, f.hcol);
  helm(m, f.helmet, sh + 0.095, f.hcol, f.team, f.skin);
  const two = TWO.includes(f.weapon), sleeve = f.bare ? f.skin : f.exo ? '#dfe5e8' : f.body;
  // right arm and weapon
  m.limb(ARM_R, 0.1 * big, sh - 0.02, 0);
  m.box(0.045 * big, 0.1, 0.05 * big, 0.105 * big, sh - 0.1, 0.012, sleeve); m.box(0.04, 0.045, 0.08, 0.105 * big, sh - 0.115, 0.05, f.skin);
  if (f.weapon === 'bow' || f.weapon === 'longbow') { m.limb(ARM_L, -0.1, sh - 0.02, 0); weapon(m, f.weapon, -0.1, sh - 0.075, 0.12, f.team); m.limb(0); m.box(0.045, 0.15, 0.05, 0.04, sh - 0.12, -0.085, LEATHER, { rz: 0.3 }); }
  else weapon(m, f.weapon, 0.105 * big, sh - 0.09, 0.1, f.team, f.ride, f.tier);
  m.limb(two ? ARM_R : ARM_L, two ? 0.1 : -0.1 * big, sh - 0.02, 0);
  if (two) m.tube([-0.09 * big, sh - 0.03, 0.02], [0.07, sh - 0.08, 0.19], 0.024, sleeve); else { m.box(0.045 * big, 0.1, 0.05 * big, -0.105 * big, sh - 0.1, 0.012, sleeve); m.box(0.04, 0.045, 0.08, -0.105 * big, sh - 0.115, 0.05, f.skin); }
  const sx = -0.125, sy = sh - 0.09, sz = 0.085;
  if (!two) switch (f.shield) {
    case 'hide': m.cyl(0.095, 0.095, 0.018, 6, sx, sy, sz, '#b98a57', { rx: Math.PI / 2, ry: 0 }); break;
    case 'round': m.cyl(0.105, 0.1, 0.02, 9, sx, sy, sz, f.team, { rx: Math.PI / 2 }); m.ball(0.03, sx, sy + 0.01, sz + 0.018, BRONZE); break;
    case 'hoplon': m.cyl(0.13, 0.115, 0.026, 10, sx, sy, sz, BRONZE, { rx: Math.PI / 2 }); m.cyl(0.08, 0.08, 0.01, 10, sx, sy + 0.01, sz + 0.018, f.team, { rx: Math.PI / 2 }); break;
    case 'scutum': m.box(0.16, 0.25, 0.024, sx + 0.02, sy - 0.12, sz, f.team); m.box(0.025, 0.25, 0.03, sx + 0.02, sy - 0.12, sz, GOLD); m.ball(0.026, sx + 0.02, sy, sz + 0.02, GOLD); break;
    case 'oval': m.ball(0.1, sx, sy, sz, f.team, { sy: 1.4, sz: 0.2, seg: 8 }); m.box(0.02, 0.22, 0.02, sx, sy - 0.11, sz + 0.016, GOLD); break;
    case 'kite': m.box(0.14, 0.12, 0.022, sx, sy - 0.02, sz, f.team); m.poly([[-0.07, 0, -0.011], [0.07, 0, -0.011], [0.07, 0, 0.011], [-0.07, 0, 0.011], [0, -0.13, 0]], [[3, 4, 2], [1, 4, 0], [2, 4, 1], [0, 4, 3]], sx, sy - 0.02, sz, f.team); m.box(0.02, 0.13, 0.026, sx, sy - 0.03, sz, CREAM); m.box(0.14, 0.02, 0.026, sx, sy + 0.04, sz, CREAM); break;
    case 'tower': m.box(0.17, 0.32, 0.022, sx + 0.02, sy - 0.17, sz, f.team); break;
  }
  m.limb(0);
}

// ── sculpted figures ─────────────────────────────────────────────────────────────────────────
const HELMET: Partial<Record<Helmet, string>> = { pickel: 'h_steel', wings: 'h_plume' };
const OPEN: Helmet[] = ['none', 'band', 'feather']; // hats that show the hair
const GRIP: Partial<Record<Weapon, string>> = { greatsword: 'w_great', halberd: 'w_spear' };
const HAIR: Record<string, string> = { norse: '#d9a24a', england: '#7a4a2a', germany: '#c08a45', russia: '#8a5f38', america: '#6a4227', france: '#5a3825' };
const BEARD = ['norse', 'persia', 'greece', 'russia', 'ottoman', 'egypt'], TASH = ['england', 'france', 'germany', 'mongols', 'china', 'spain', 'india'];
function torso(f: Fig): string {
  const R = REGION[f.civ]; if (f.exo) return 't_exo'; if (f.tier === 7) return 't_modern'; if (f.bare) return 't_bare'; if (f.tier === 1) return 't_fur';
  if (f.armor && !(f.tier === 6)) return f.lam || R === 'east' || R === 'orient' || R === 'steppe' || R === 'nile' ? 't_lamellar' : 't_plate';
  if (f.tier >= 5) return f.robe ? 't_robe' : 't_coat'; return f.robe ? 't_robe' : 't_tunic';
}
/** Which of the six sculpted men wears this. */
const far = (a: string, b: string) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) > 120;
function manOf(f: Fig): Kind {
  if (f.tier === 8) return 'future'; if (f.tier === 7) return 'modern'; if (f.tier === 1 || f.bare) return 'tribal'; if (f.tier === 6) return 'jacket';
  if (f.tier >= 4 && f.armor && f.weapon !== 'crossbow' && f.weapon !== 'bow') return 'armour'; return f.tier === 5 ? 'jacket' : 'tunic';
}
function figure(m: MB, f: Fig) {
  const kind = manOf(f), lod = f.low ? 2 : f.mid ? 1 : 0, work = f.line === 'settler', own = f.own, R = REGION[f.civ], T = f.team, hair = HAIR[f.civ] ?? '#2c1f1c'; if (work && ['crest', 'leather', 'nasal', 'cone'].includes(f.helmet)) f.helmet = 'none'; // war helmets stay at the barracks
  const paint: Paint = { skin: f.skin, team: T, hair, hcol: f.hcol, body: own ?? T, armor: f.armor ?? STEEL, leather: '#7c4a28', c1: '#a9713f', pants: f.pants };
  if (kind === 'tunic') Object.assign(paint, { cream: own ? T : '#efddb4', armor: f.armor ?? '#d9a441', c1: work ? '#8a5a34' : '#a9713f' });
  else if (kind === 'tribal') Object.assign(paint, { body: T, pants: R === 'nile' || R === 'andes' ? '#c79a5b' : R === 'north' || R === 'steppe' ? '#6b5747' : '#7a5030', c1: '#d9766d' });
  else if (kind === 'armour') Object.assign(paint, { leather: '#4b3a30' });
  else if (kind === 'jacket') Object.assign(paint, work ? { body: '#e9dcc0', cream: T, pants: '#7a5a3c', c2: '#4a3628' } : { cream: own && far(own, T) ? T : f.tier === 5 ? '#7c4a28' : '#f2e8d2', c2: f.tier === 5 ? '#4a3225' : '#2f2c33' });
  else if (kind === 'modern') Object.assign(paint, work ? { armor: '#f08a2c', pants: '#566a86', leather: '#5a4030' } : { armor: shade(f.body, -0.12), pants: f.body, leather: '#5a4030' });
  else Object.assign(paint, { armor: f.armor && f.armor !== '#cfd7dc' ? f.armor : '#e6ebee', c2: '#3b414d' });
  const hat = f.helmet === 'none' ? '' : HELMET[f.helmet] ?? 'h_' + f.helmet, bald = kind === 'future' || kind === 'modern', mask = ['exo', 'great', 'corinth'].includes(f.helmet);
  m.push(0, f.ride ? -0.125 : 0, 0);
  bodyMan(m, { kind, paint, team: T, hair, hcol: f.hcol, variant: f.armor ? 'chest' : work && !f.pack ? 'apron' : 'plain', helmet: f.helmet, hat: hasPart(hat) ? hat : '', open: OPEN.includes(f.helmet), hairdo: R === 'east' ? 'hair_bun' : f.tier === 1 || f.civ === 'norse' || R === 'andes' || R === 'steppe' ? 'hair_long' : 'hair_short', beard: !bald && kind !== 'tribal' && !mask && (BEARD.includes(f.civ) || (work && R !== 'east' && f.tier < 6)), tash: !bald && !mask && f.tier >= 4 && TASH.includes(f.civ), weapon: f.weapon, shield: f.shield, pack: f.pack, cape: f.cape, ride: f.ride, mood: kind !== 'tunic' ? 0 : f.line === 'sword' ? 1 : f.line === 'inf' ? 0.5 : work ? -0.35 : 0.15 }, lod,
    (g, y) => helm(g, f.helmet, y, f.hcol, T, f.skin), (g) => weapon(g, f.weapon, 0, 0, 0, T, false, f.tier));
  m.pop();
}
/** A four-legged animal from the kit, legs split so they walk. */
function quad(m: MB, body: string, legPart: string, w: number, zf: number, zb: number, top: number, pal: number[]) { m.kit(body, pal); for (const [x, z, l] of [[w, zf, LEG_A], [-w, zf, LEG_B], [w, zb, LEG_B], [-w, zb, LEG_A]] as const) { m.limb(l, x, top, z); m.push(x, 0, z); m.kit(legPart, pal); m.pop(); } m.limb(0); }
export function steed(m: MB, c: string, kit: string | false, T: string, armor = '#cbd3da') { const pal = palette({ c1: c, c2: shade(c, c > '#c' ? -0.18 : -0.12), team: T, armor }); quad(m, 'horse', 'horse_leg', 0.042, 0.125, -0.13, 0.22, pal); if (kit) m.kit(kit, pal); if (kit === 'horse_armor') m.kit('horse_kit', pal); }
export function creature(m: MB, k: 'wolf' | 'mammoth' | 'elephant' | 'elk' | 'deer' | 'camel', T = '#ffffff') {
  if (k === 'wolf') quad(m, 'wolf', 'wolf_leg', 0.034, 0.1, -0.09, 0.15, palette({ c1: '#7d7c80', c2: '#4d4a50', cream: '#d9d2c6' }));
  else if (k === 'mammoth') quad(m, 'mammoth', 'mammoth_leg', 0.09, 0.13, -0.15, 0.3, palette({ c1: '#7a4c2f', c2: '#5a3520' }));
  else if (k === 'elephant') quad(m, 'elephant', 'elephant_leg', 0.09, 0.13, -0.15, 0.3, palette({ c1: '#9b979c', c2: '#e8dfd0', team: T }));
  else if (k === 'camel') quad(m, 'camel', 'camel_leg', 0.045, 0.11, -0.13, 0.28, palette({ c1: '#cf9d60', c2: '#a87643' }));
  else quad(m, 'elk', 'elk_leg', 0.038, 0.1, -0.1, 0.22, palette(k === 'elk' ? { c1: '#8f5f36', c2: '#5e3d24' } : { c1: '#c08144', c2: '#efdcc0', cream: '#f1e4cd' }));
}

export function animal(k: 'wolf' | 'mammoth' | 'deer'): MB { const m = new MB(); m.push(0, 0, 0, 0, k === 'mammoth' ? 1.15 : 1); creature(m, k); return m.pop(); }

type Region = 'west' | 'med' | 'east' | 'nile' | 'orient' | 'steppe' | 'andes' | 'north';
const REGION: Record<string, Region> = { england: 'west', france: 'west', spain: 'med', germany: 'west', rome: 'med', greece: 'med', norse: 'north', russia: 'north', ottoman: 'orient', egypt: 'nile', persia: 'orient', india: 'orient', china: 'east', japan: 'east', korea: 'east', mongols: 'steppe', mali: 'nile', aztec: 'andes', inca: 'andes', america: 'west' };
const HELM: Record<Region, Helmet[]> = { // tier 1..6
  west: ['none', 'leather', 'nasal', 'kettle', 'morion', 'kepi'], med: ['none', 'crest', 'crest', 'kettle', 'morion', 'kepi'], east: ['band', 'straw', 'cone', 'cone', 'straw', 'kepi'], nile: ['band', 'nemes', 'turban', 'turban', 'turban', 'fez'],
  orient: ['band', 'cone', 'turban', 'cone', 'turban', 'fez'], steppe: ['none', 'fur', 'cone', 'cone', 'fur', 'fur'], andes: ['feather', 'feather', 'feather', 'feather', 'morion', 'kepi'], north: ['none', 'fur', 'nasal', 'nasal', 'fur', 'fur'],
};
const HM = ['', LEATHER, BRONZE, IRON, STEEL, STEEL, '#444a55', '#6f7150', '#dfe5e8'];
export function lookFor(civ: string, line: Line, tier: number, uq: number): { fig: Fig; look: Look } {
  const c = CIVS.find((x) => x.id === civ)!, look = uq >= 0 ? c.units[uq].look : {}, R = REGION[civ], team = c.color, t = tier;
  const sw = line === 'sword', inf = line === 'inf' || sw, rng = line === 'ranged', lt = line === 'light', cav = line === 'cav' || lt;
  const helmet: Helmet = look.helmet ?? (t === 7 ? (civ === 'england' ? 'brodie' : civ === 'france' || civ === 'america' && rng ? 'beret' : 'steel') : t === 8 ? 'exo' : sw && t === 6 ? 'bearskin' : cav && !lt && t === 4 && R !== 'andes' ? (R === 'west' || R === 'med' ? 'great' : HELM[R][3]) : line === 'general' ? (t >= 5 && t <= 6 ? 'bicorne' : t === 1 ? 'feather' : 'plume') : rng && t <= 3 ? (t === 1 ? 'none' : HELM[R][1] === 'crest' ? 'band' : HELM[R][1]) : HELM[R][t - 1]);
  const weapon: Weapon = look.weapon ?? (line === 'general' ? (t >= 7 ? 'pistol' : 'sword') : line === 'scout' || line === 'settler' ? 'none' : sw ? (['club', 'axe', 'sword', 'greatsword', 'sword', 'musket', 'mg', 'plasma'] as Weapon[])[t - 1] : lt ? (['spear', 'spear', 'javelin', 'bow', 'pistol', 'scimitar', 'none', 'none'] as Weapon[])[t - 1] : inf ? (['club', 'spear', 'spear', 'pike', 'pike', 'musket', 'launcher', 'plasma'] as Weapon[])[t - 1] : rng ? (['javelin', 'bow', 'bow', 'crossbow', 'musket', 'rifle', 'mg', 'rail'] as Weapon[])[t - 1] : (['spear', 'spear', 'sword', 'lance', 'sword', 'lance', 'none', 'none'] as Weapon[])[t - 1]);
  const shield: Shield = look.shield ?? (sw ? (['hide', 'round', 'round', 'none', 'round', 'none', 'none', 'none'] as Shield[])[t - 1] : inf && t === 1 ? 'hide' : inf && t === 2 ? 'round' : inf && t === 3 ? 'oval' : cav && !lt && (t === 3 || t === 4) ? (t === 4 ? 'kite' : 'round') : 'none');
  const body = look.body ?? (t === 1 ? '#9c6b40' : t === 7 ? ({ west: '#8a8257', med: '#8d8a62', north: '#7c7a52', east: '#7b8055', nile: '#c2a36b', orient: '#b7976a', steppe: '#87804f', andes: '#7f8250' })[R] : t === 8 ? '#e4e9ec' : t === 6 ? team : (rng || line === 'settler' || line === 'scout' ? mix(CREAM, team, 0.12) : mix(team, '#3f2f2a', 0.12)));
  const pants = t === 1 ? '#7a5030' : t === 7 ? shade(body, -0.08) : t === 8 ? '#4a515e' : t === 6 ? (R === 'nile' ? '#c8452f' : '#e9e2d2') : mix(team, '#3f2f2a', 0.7);
  const armor = look.armor ?? (inf || (cav && !lt) ? (t === 3 ? BRONZE : t === 4 || (t === 5 && R !== 'east') ? STEEL : undefined) : line === 'general' && t >= 3 && t <= 5 ? GOLD : undefined);
  return { look, fig: { skin: c.skin, team, body, pants, armor: t === 8 && !look.armor ? '#cfd7dc' : armor, helmet, hcol: look.helmet === 'corinth' ? BRONZE : look.helmet === 'samurai' ? '#2f3542' : HM[t], weapon, shield, cape: look.cape ?? line === 'general', bare: look.bare ?? (t === 1 && (R === 'andes' || R === 'nile')), skirt: look.skirt ?? (t >= 2 && t <= 3 && R !== 'steppe' && R !== 'north'), exo: t === 8, tier: t, civ, line, own: look.body, lam: look.helmet === 'samurai', robe: line === 'settler' || line === 'scout' || (rng || line === 'general') && (R === 'orient' || R === 'nile' || R === 'east') } };
}
const wheel = (m: MB, x: number, y: number, z: number, r: number, c = WOODC) => { if (c !== '#6a655c') { m.limb(WHEEL, x, y, z); m.push(x, y, z); m.scaled(0.13, r, r); m.kit('wheel', { wood: c, steel: c === '#38363a' ? '#26252a' : '#5f5a5a' }); m.pop(); m.limb(0); return; } m.limb(WHEEL, x, y, z); m.cyl(r, r, 0.035, 9, x, y, z, c, { rz: Math.PI / 2 }); m.cyl(r * 0.6, r * 0.6, 0.04, 4, x, y, z, shade(c, -0.12), { rz: Math.PI / 2 }); m.cyl(r * 0.22, r * 0.22, 0.06, 5, x, y, z, IRON, { rz: Math.PI / 2 }); m.limb(0); };
const tracks = (m: MB, w: number, len: number, h: number) => { for (const s of [1, -1]) { m.poly([[-0.055, 0, -len * 0.42], [0.055, 0, -len * 0.42], [0.055, 0, len * 0.42], [-0.055, 0, len * 0.42], [-0.055, h, -len / 2], [0.055, h, -len / 2], [0.055, h, len / 2], [-0.055, h, len / 2]], [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]], s * w, 0, 0, '#3c3a38'); for (let i = -2; i <= 2; i++) wheel(m, s * (w + 0.045), h * 0.45, (i * len) / 6.2, h * 0.34, '#6a655c'); } };

function tank(m: MB, team: string, c: string) {
  tracks(m, 0.2, 0.78, 0.17); m.box(0.4, 0.13, 0.72, 0, 0.12, 0, c, { tx: 0.8, tz: 0.86 }); m.box(0.3, 0.13, 0.3, 0, 0.25, -0.04, shade(c, 0.03), { tx: 0.72, tz: 0.72 }); m.box(0.305, 0.03, 0.305, 0, 0.275, -0.04, team);
  m.cyl(0.028, 0.022, 0.46, 6, 0, 0.08, 0.32, shade(c, -0.1), { rx: Math.PI / 2 }); m.push(0, 0.24, 0); m.pop(); m.cyl(0.028, 0.024, 0.44, 6, 0, 0.095, 0.32, shade(c, -0.08), { rx: Math.PI / 2 }); m.cyl(0.05, 0.05, 0.03, 7, 0.05, 0.38, -0.07, shade(c, -0.05)); m.tube([-0.1, 0.36, -0.14], [-0.1, 0.62, -0.16], 0.005, BLACK);
}
const AIMS = new Map<string, boolean>();
/** Does this unit shoot from the shoulder or draw a bow? key: civ|line|tier|uq */
export function aims(key: string): boolean { let a = AIMS.get(key); if (a === undefined) { const [c, l, t, u] = key.split('|'); a = l === 'hack' || l === 'guer' || l === 'para' || ['inf', 'sword', 'ranged', 'cav', 'light'].includes(l) && !((l === 'cav' || l === 'light') && +t >= 7) && aimed(lookFor(c, l as Line, +t, +u).fig.weapon); AIMS.set(key, a); } return a; }
export function unitModel(civ: string, line: Line, tier: number, uq: number, team?: string, far = false, mid = false): MB {
  if (line === 'spy') { const m = new MB(), { fig } = lookFor(civ, 'ranged', Math.min(tier, 6), -1); fig.low = far; fig.mid = mid; if (team) fig.team = team; Object.assign(fig, { helmet: tier <= 6 ? 'tricorn' : 'band', hcol: '#26282e', weapon: 'none', shield: 'none', armor: undefined, body: '#2f3340', pants: '#26282e', cape: true, pack: false, skirt: false, bare: false }); figure(m, fig); return m; }
  if (line === 'hack') { const m = new MB(), { fig } = lookFor(civ, 'ranged', 8, -1); fig.low = far; fig.mid = mid; if (team) fig.team = team; Object.assign(fig, { helmet: 'band', weapon: 'launcher', shield: 'none', pack: true, skirt: false, bare: false }); figure(m, fig); return m; }
  if (line === 'para') { const m = new MB(), { fig } = lookFor(civ, 'sword', tier, -1); fig.low = far; fig.mid = mid; if (team) fig.team = team; Object.assign(fig, { helmet: tier === 8 ? 'exo' : 'steel', weapon: tier === 8 ? 'plasma' : 'rifle', shield: 'none', pack: true, skirt: false, bare: false }); figure(m, fig); return m; }
  if (line === 'guer') { const m = new MB(), { fig } = lookFor(civ, 'ranged', tier, -1); fig.low = far; fig.mid = mid; if (team) fig.team = team; Object.assign(fig, { helmet: tier === 5 ? 'straw' : tier === 8 ? 'band' : 'beret', hcol: '#4d4a35', weapon: tier === 5 ? 'musket' : 'rifle', shield: 'none', armor: undefined, body: tier === 8 ? '#3d4348' : '#6d6846', pants: '#4a4436', cape: true, pack: false, skirt: false, bare: false }); figure(m, fig); return m; }
  const eng = line === 'eng', m = new MB(), { fig, look } = lookFor(civ, eng ? 'inf' : line, tier, eng ? -1 : uq); if (eng) { fig.weapon = 'pick'; fig.pack = true; fig.shield = 'none'; line = 'inf'; } fig.low = far; fig.mid = mid; if (team) fig.team = team; const T = fig.team;
  if (line === 'inf' || line === 'sword' || line === 'ranged' || line === 'settler') { if (line === 'settler') { fig.pack = uq > -2; if (uq < -2) fig.weapon = TOOLS[-3 - uq]; fig.helmet = tier >= 6 ? 'kepi' : ['morion', 'kettle'].includes(fig.helmet) ? 'straw' : fig.helmet; if (uq === -3 && tier >= 6 || tier >= 7) { fig.helmet = 'steel'; fig.hcol = '#f0b429'; } } figure(m, fig); return m; }
  if (line === 'light' && tier >= 7 && uq < 0) { // armored car, skimmer
    const c = tier === 8 ? '#dfe5e8' : '#8a8257'; if (tier === 7) for (const z of [0.22, -0.22]) for (const s of [1, -1]) wheel(m, s * 0.16, 0.08, z, 0.08, '#38363a'); else { m.box(0.26, 0.04, 0.66, 0, 0.1, 0, '#6ff0ff', { glow: 0.8 }); for (const s of [1, -1]) m.box(0.16, 0.03, 0.2, s * 0.22, 0.14, -0.2, T, { tx: 0.6 }); }
    m.box(0.27, 0.13, 0.62, 0, 0.1, 0, c, { tx: 0.8, tz: 0.8 }); m.box(0.18, 0.09, 0.2, 0, 0.23, -0.04, shade(c, 0.04), { tx: 0.7, tz: 0.7 }); m.box(0.185, 0.025, 0.205, 0, 0.25, -0.04, T); m.cyl(0.02, 0.015, 0.3, 6, 0, 0.125, 0.18, BLACK, { rx: Math.PI / 2 }); return m;
  }
  const rider = (y: number, z = -0.02) => { m.push(0, y, z); figure(m, { ...fig, ride: true, skirt: false }); m.pop(); };
  const nag = (c: string, k: string) => { if (far) { horse(m, c, k === 'horse_armor' ? STEEL : T); } else steed(m, c, k, T, fig.armor && fig.armor !== BRONZE ? fig.armor : '#cbd3da'); };
  if (line === 'cav' || line === 'light' || line === 'scout' || line === 'general') {
    let mt = look.mount ?? (line === 'light' ? 'horse' : tier === 7 ? (line === 'cav' ? 'tank' : 'tank') : tier === 8 ? 'hover' : tier === 1 ? (line === 'cav' ? 'elk' : undefined) : tier === 2 && line === 'cav' ? 'chariot' : 'horse');
    if (uq >= 0 && line === 'scout') mt = undefined; if (line === 'general' && tier === 1) mt = undefined;
    if (line !== 'cav' && line !== 'light' && tier >= 7 && !(line === 'scout' && uq >= 0)) { // staff car, buggy, skimmer
      const c = tier === 8 ? '#dfe5e8' : '#8a8257'; if (tier === 7) for (const [x, z] of [[0.15, 0.2], [-0.15, 0.2], [0.15, -0.2], [-0.15, -0.2]] as const) wheel(m, x, 0.075, z, 0.075, '#38363a'); else m.box(0.3, 0.04, 0.6, 0, 0.09, 0, '#6ff0ff', { glow: 0.7 });
      m.box(0.28, 0.11, 0.62, 0, 0.1, 0, c, { tz: 0.92 }); m.box(0.27, 0.06, 0.2, 0, 0.21, 0.19, shade(c, -0.04), { tz: 0.7 }); m.box(0.26, 0.1, 0.015, 0, 0.21, 0.08, '#a9d3df', { rx: -0.25 }); rider(0.24, -0.06); if (line === 'general') flagPole(m, -0.12, -0.28, 0.62, T, 0.9); return m;
    }
    if (!mt) { figure(m, { ...fig, weapon: line === 'scout' ? 'javelin' : fig.weapon }); if (line === 'general') flagPole(m, -0.16, -0.1, 0.72, T, 1); return m; }
    switch (mt) {
      case 'tank': tank(m, T, look.body ?? '#8a8558'); return m;
      case 'hover': m.box(0.44, 0.05, 0.72, 0, 0.12, 0, '#6ff0ff', { glow: 0.8, tx: 1.05, tz: 1.05 }); m.box(0.48, 0.12, 0.8, 0, 0.17, 0, '#dbe2e6', { tx: 0.66, tz: 0.72 }); m.box(0.3, 0.12, 0.3, 0, 0.28, -0.06, '#c6d0d6', { tx: 0.6, tz: 0.6 }); m.box(0.5, 0.03, 0.3, 0, 0.2, -0.16, T); for (const s of [0.05, -0.05]) m.box(0.028, 0.028, 0.46, s, 0.33, 0.28, '#59616f'); m.box(0.02, 0.02, 0.08, 0.05, 0.334, 0.53, '#6ff0ff', { glow: 1 }); return m;
      case 'chariot': m.push(0, 0, 0.18); m.push(0.115, 0, 0.16, 0, 0.92); nag('#8a5030', 'horse_kit'); m.pop(); m.push(-0.115, 0, 0.16, 0, 0.92); nag('#d6b58c', 'horse_kit'); m.pop(); m.pop(); wheel(m, 0.19, 0.12, -0.24, 0.12, '#b98a4c'); wheel(m, -0.19, 0.12, -0.24, 0.12, '#b98a4c'); m.box(0.3, 0.05, 0.24, 0, 0.11, -0.24, WOODC); m.box(0.3, 0.13, 0.03, 0, 0.15, -0.12, T); m.box(0.03, 0.12, 0.22, 0.14, 0.15, -0.24, T); m.box(0.03, 0.12, 0.22, -0.14, 0.15, -0.24, T); m.tube([0, 0.15, -0.12], [0, 0.2, 0.3], 0.013, WOODC); rider(0.2, -0.26); return m;
      case 'elephant': m.push(0, 0, 0, 0, 1.1); creature(m, 'elephant', T); m.pop(); m.box(0.42, 0.16, 0.34, 0, 0.46, -0.05, T, { tx: 0.6 }); m.box(0.425, 0.03, 0.35, 0, 0.45, -0.05, GOLD); m.box(0.32, 0.13, 0.28, 0, 0.62, -0.06, '#a8662f', { tx: 1.12, tz: 1.12 }); m.box(0.38, 0.026, 0.34, 0, 0.745, -0.06, GOLD); rider(0.68, -0.08); return m;
      case 'elk': m.push(0, 0, 0, 0, 1.12); creature(m, 'elk'); m.pop(); rider(0.375); return m;
      case 'camel': creature(m, 'camel'); rider(0.47, -0.05); return m;
      default: nag(line === 'general' ? '#efe6d6' : ['#8a5030', '#5f3a28', '#b87a45', '#46332c'][(civ.length + tier) % 4], line === 'cav' && (tier === 4 || fig.armor === '#cfd6dd') ? 'horse_armor' : 'horse_kit'); rider(line === 'cav' && tier === 4 ? 0.385 : 0.375); if (line === 'general') flagPole(m, -0.13, -0.12, 0.92, T, 1); return m;
    }
  }
  if (line === 'supply') {
    if (tier >= 7) { for (const [x, z] of [[0.15, 0.26], [-0.15, 0.26], [0.15, -0.16], [-0.15, -0.16], [0.15, -0.32], [-0.15, -0.32]] as const) wheel(m, x, 0.075, z, 0.075, '#38363a'); m.box(0.3, 0.06, 0.8, 0, 0.09, 0, '#5b5945'); m.box(0.29, 0.2, 0.2, 0, 0.14, 0.28, '#8a8257', { tz: 0.8 }); m.box(0.27, 0.08, 0.02, 0, 0.23, 0.375, '#a9d3df'); m.box(0.32, 0.24, 0.48, 0, 0.15, -0.14, '#b7ad7c', { tx: 0.8 }); m.box(0.325, 0.05, 0.12, 0, 0.24, -0.14, T); return m; }
    m.push(0, 0, 0.32); nag('#9a6a42', 'horse_kit'); m.pop(); for (const s of [1, -1]) { wheel(m, s * 0.17, 0.1, -0.05, 0.1); wheel(m, s * 0.17, 0.1, -0.36, 0.1); } m.box(0.3, 0.09, 0.5, 0, 0.1, -0.2, WOODC, { tx: 1.1 }); m.dome(0.2, 0.22, 8, 0, 0.19, -0.2, CREAM); m.cyl(0.18, 0.18, 0.4, 8, 0, 0.05, -0.2, CREAM, { rx: Math.PI / 2 }); m.box(0.37, 0.04, 0.06, 0, 0.2, -0.2, T); return m;
  }
  if (line === 'siege') return siege(m, T, tier, look), m;
  if (line === 'ship') return ship(m, T, tier, look), m;
  if (line === 'fighter') {
    if (tier >= 8) { m.poly([[0, 0, 0.5], [0.09, 0, 0.05], [0.42, 0, -0.32], [0.1, 0, -0.4], [-0.1, 0, -0.4], [-0.42, 0, -0.32], [-0.09, 0, 0.05], [0, 0.11, -0.05]], [[0, 1, 7], [1, 2, 7], [2, 3, 7], [3, 4, 7], [4, 5, 7], [5, 6, 7], [6, 0, 7], [0, 6, 5, 4, 3, 2, 1]], 0, 0, 0, '#dde3e7'); m.box(0.06, 0.03, 0.14, 0, 0.07, 0.05, '#33424f'); m.box(0.4, 0.012, 0.06, 0, 0.03, -0.28, T); for (const s of [0.06, -0.06]) m.cyl(0.03, 0.025, 0.05, 6, s, 0, -0.42, '#6ff0ff', { rx: Math.PI / 2, glow: 1 }); }
    else { const c = uq >= 0 ? '#e9ecdf' : '#8f9a76'; m.cyl(0.07, 0.03, 0.62, 7, 0, -0.28, -0.05, c, { rx: -Math.PI / 2 }); m.box(0.95, 0.022, 0.17, 0, 0, 0.06, c, { tz: 0.8 }); m.box(0.34, 0.018, 0.1, 0, 0.03, -0.33, c); m.box(0.018, 0.14, 0.11, 0, 0.03, -0.33, T, { tz: 0.5 }); for (const s of [0.36, -0.36]) m.box(0.12, 0.028, 0.172, s, 0, 0.06, T); m.dome(0.045, 0.06, 6, 0, 0.05, 0.02, '#a9d3df'); m.limb(SPIN, 0, 0.02, 0.28); m.box(0.3, 0.03, 0.012, 0, 0.005, 0.28, BLACK); m.box(0.03, 0.3, 0.012, 0, -0.13, 0.28, BLACK); m.limb(0); }
    return m;
  }
  if (line === 'drone') { for (const [x, y, z] of [[0, 0.06, 0.3], [0.32, 0, 0.02], [-0.32, 0.02, 0.04], [0.16, 0.1, -0.3], [-0.18, 0.05, -0.28]] as const) { m.box(0.12, 0.05, 0.16, x, y, z, '#e3e9ec', { tz: 0.7 }); m.box(0.05, 0.02, 0.03, x, y + 0.01, z + 0.085, '#6ff0ff', { glow: 1 }); m.box(0.122, 0.015, 0.05, x, y + 0.04, z - 0.03, T); for (const a of [1, -1]) for (const b of [1, -1]) { m.tube([x, y + 0.03, z], [x + a * 0.1, y + 0.05, z + b * 0.1], 0.008, '#4c545e'); m.cyl(0.05, 0.05, 0.008, 6, x + a * 0.1, y + 0.055, z + b * 0.1, '#9fb0ba'); } } return m; }
  if (line === 'bomber') {
    if (tier >= 8) { m.poly([[0, 0, 0.42], [0.9, 0, -0.2], [0.72, 0, -0.3], [0.4, 0, -0.14], [0, 0, -0.34], [-0.4, 0, -0.14], [-0.72, 0, -0.3], [-0.9, 0, -0.2], [0, 0.13, 0.02]], [[0, 1, 8], [1, 2, 3, 8], [3, 4, 8], [4, 5, 8], [5, 6, 7, 8], [7, 0, 8], [0, 7, 6, 5, 4, 3, 2, 1]], 0, 0, 0, '#474d59'); m.box(0.5, 0.012, 0.05, 0, 0.045, -0.1, T); }
    else { m.cyl(0.1, 0.05, 0.95, 7, 0, -0.42, -0.08, '#8f9a76', { rx: -Math.PI / 2 }); m.ball(0.09, 0, 0.03, 0.42, '#a9d3df'); m.box(1.5, 0.03, 0.22, 0, 0.03, 0.08, '#8f9a76', { tz: 0.8 }); m.box(0.55, 0.02, 0.13, 0, 0.05, -0.5, '#8f9a76'); m.box(0.02, 0.2, 0.14, 0, 0.05, -0.5, T, { tz: 0.6 }); for (const s of [0.25, 0.5, -0.25, -0.5]) { m.cyl(0.04, 0.035, 0.18, 6, s, -0.05, 0.15, '#6d765a', { rx: Math.PI / 2 }); m.limb(SPIN, s, 0.04, 0.26); m.box(0.2, 0.022, 0.01, s, 0.03, 0.26, BLACK); m.limb(0); } for (const s of [0.66, -0.66]) m.box(0.12, 0.036, 0.222, s, 0.03, 0.08, T); }
    return m;
  }
  if (line === 'beast') { m.push(0, 0, 0, 0, tier > 1 ? 1.15 : 1.05); creature(m, tier > 1 ? 'mammoth' : 'wolf'); m.pop(); return m; }
  if (line === 'capital') { if (tier === 5 || tier === 6 || tier === 8) { m.push(0, 0, 0, 0, tier === 8 ? 1.4 : 1.18); ship(m, T, tier, look, true); if (tier === 8) for (let i = 0; i < 6; i++) { m.box(0.05, 0.05, 0.07, i % 2 ? 0.04 : -0.04, 0.13, 0.02 + Math.floor(i / 2) * 0.09, '#5a6470'); m.box(0.03, 0.055, 0.04, i % 2 ? 0.04 : -0.04, 0.13, 0.02 + Math.floor(i / 2) * 0.09, '#6ff0ff', { glow: 0.8 }); } m.pop(); } else battleship(m, T); return m; }
  if (line === 'sub') { const c = tier === 6 ? '#5b4a3a' : tier === 7 ? '#4a5560' : '#2f3644'; m.cyl(0.1, 0.1, 0.8, 8, 0, -0.38, 0, c, { rx: Math.PI / 2 }); m.cyl(0.1, 0.04, 0.16, 8, 0, -0.06, 0.48, c, { rx: Math.PI / 2 }); m.cone(0.1, 0.26, 8, 0, -0.11, -0.53, c, { rx: -Math.PI / 2 }); m.box(0.1, 0.16, 0.24, 0, 0.08, 0.05, shade(c, 0.06), { tx: 0.8, tz: 0.8 }); m.box(0.102, 0.03, 0.2, 0, 0.17, 0.05, T); m.tube([0, 0.22, 0.1], [0, 0.4, 0.1], 0.008, BLACK); m.box(0.02, 0.02, 0.05, 0, 0.39, 0.12, BLACK); m.box(0.34, 0.015, 0.08, 0, 0.03, -0.5, shade(c, -0.05)); if (tier === 8) m.box(0.05, 0.012, 0.5, 0, 0.1, -0.12, '#6ff0ff', { glow: 0.9 }); return m; }
  if (line === 'carrier') { const c = tier === 8 ? '#dbe2e6' : '#7d8a96'; hull(m, 0.5, 0.24, 2.0, -0.06, c, 0.4); m.box(0.66, 0.05, 1.86, 0, 0.18, 0, '#4c545e'); m.box(0.02, 0.008, 1.5, -0.05, 0.232, 0, '#f3f0e4'); for (let i = 0; i < 5; i++) m.box(0.12, 0.008, 0.02, -0.05, 0.233, -0.6 + i * 0.3, '#f3f0e4'); m.box(0.12, 0.24, 0.34, 0.25, 0.22, 0.05, shade(c, 0.05), { tx: 0.8, tz: 0.8 }); m.box(0.125, 0.04, 0.3, 0.25, 0.36, 0.05, tier === 8 ? '#6ff0ff' : '#39444f', { glow: tier === 8 ? 0.8 : 0 }); m.tube([0.25, 0.44, 0.05], [0.25, 0.72, 0.05], 0.01, '#4c545e'); m.box(0.67, 0.03, 0.2, 0, 0.17, 0.7, T); m.box(0.67, 0.03, 0.2, 0, 0.17, -0.7, T); flagPole(m, 0.25, -0.2, 0.6, T, 0.7); return m; }
  if (line === 'missile') { m.cyl(0.07, 0.07, 0.8, 8, 0, 0, 0, '#dfe5e8'); m.cone(0.07, 0.2, 8, 0, 0.8, 0, T); for (let i = 0; i < 4; i++) { m.box(0.015, 0.14, 0.14, Math.sin(i * 1.571) * 0.1, 0, Math.cos(i * 1.571) * 0.1, '#5d6670', { ry: i * 1.571, tz: 0.3 }); m.box(0.012, 0.08, 0.1, Math.sin(i * 1.571) * 0.09, 0.52, Math.cos(i * 1.571) * 0.09, '#5d6670', { ry: i * 1.571, tz: 0.4 }); } return m; }
  if (line === 'nuke') { m.cyl(0.1, 0.1, 0.8, 8, 0, 0, 0, '#e8ecef'); m.cone(0.1, 0.24, 8, 0, 0.8, 0, '#d2452f'); for (let i = 0; i < 4; i++) m.box(0.02, 0.2, 0.16, Math.sin(i * 1.571) * 0.12, 0, Math.cos(i * 1.571) * 0.12, T, { ry: i * 1.571, tz: 0.3 }); return m; }
  return m;
}
function siege(m: MB, T: string, tier: number, look: Look) {
  if (look.walker === 'organ') { wheel(m, 0.2, 0.15, 0, 0.15); wheel(m, -0.2, 0.15, 0, 0.15); m.box(0.3, 0.24, 0.3, 0, 0.18, 0.02, '#9a4a2f', { rx: -0.35 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m.cyl(0.022, 0.022, 0.06, 5, -0.1 + i * 0.067, 0.25 + j * 0.07, 0.19 - j * 0.03, i % 2 ? GOLD : CREAM, { rx: 1.2 }); m.tube([0.1, 0.18, -0.1], [0.08, 0.05, -0.5], 0.016, WOODC); m.tube([-0.1, 0.18, -0.1], [-0.08, 0.05, -0.5], 0.016, WOODC); m.box(0.31, 0.03, 0.05, 0, 0.42, -0.05, T); return; }
  switch (tier) {
    case 1: case 2: for (const z of [0.25, -0.25]) for (const s of [1, -1]) wheel(m, s * 0.2, 0.08, z, 0.08); m.box(0.34, 0.05, 0.72, 0, 0.08, 0, WOODC); for (const z of [0.3, -0.3]) for (const s of [1, -1]) m.box(0.035, 0.3, 0.035, s * 0.14, 0.1, z, DARKW); m.gable(0.46, 0.2, 0.8, 0, 0.4, 0, T, DARKW); m.limb(ARM_R, 0, 0.45, 0); m.cyl(0.055, 0.055, 0.9, 7, 0, -0.18, 0.1, '#7a5232', { rx: Math.PI / 2 }); m.cyl(0.07, 0.05, 0.12, 7, 0, 0.2, 0.55, IRON, { rx: Math.PI / 2 }); m.limb(0); break;
    case 3: for (const z of [0.2, -0.22]) for (const s of [1, -1]) wheel(m, s * 0.19, 0.09, z, 0.09); for (const s of [1, -1]) { m.box(0.05, 0.07, 0.66, s * 0.13, 0.1, 0, WOODC); m.box(0.045, 0.28, 0.06, s * 0.13, 0.16, 0.08, WOODC); } m.box(0.32, 0.05, 0.05, 0, 0.42, 0.1, DARKW); m.box(0.3, 0.05, 0.06, 0, 0.12, -0.28, T); m.limb(ARM_R, 0, 0.18, 0.02); m.tube([0, 0.18, 0.02], [0, 0.3, -0.38], 0.022, '#a4703f', 5); m.ball(0.06, 0, 0.32, -0.38, '#8c8479'); m.limb(0); break;
    case 4: for (const s of [1, -1]) { m.box(0.045, 0.05, 0.7, s * 0.17, 0.02, 0, WOODC); m.tube([s * 0.17, 0.05, 0.24], [s * 0.05, 0.62, 0], 0.024, WOODC); m.tube([s * 0.17, 0.05, -0.24], [s * 0.05, 0.62, 0], 0.024, WOODC); } m.box(0.38, 0.05, 0.06, 0, 0.03, 0.3, T); m.box(0.38, 0.05, 0.06, 0, 0.03, -0.3, T); m.limb(ARM_R, 0, 0.62, 0); m.tube([0, 0.5, 0.26], [0, 0.98, -0.55], 0.024, '#a4703f', 5); m.box(0.17, 0.17, 0.17, 0, 0.27, 0.25, '#7b7166'); m.tube([0, 0.98, -0.55], [0, 0.72, -0.62], 0.006, CREAM); m.ball(0.05, 0, 0.7, -0.62, '#8c8479'); m.limb(0); break;
    case 5: wheel(m, 0.17, 0.15, 0.05, 0.15); wheel(m, -0.17, 0.15, 0.05, 0.15); m.box(0.13, 0.08, 0.56, 0, 0.12, -0.18, WOODC, { rx: 0.18 }); m.box(0.34, 0.03, 0.04, 0, 0.15, 0.05, T); m.lathe([[0.04, 0], [0.085, 0.02], [0.085, 0.14], [0.07, 0.16], [0.065, 0.46], [0.08, 0.48], [0.08, 0.54], [0.045, 0.54], [0.045, 0.4]], 8, 0, 0.2, -0.14, '#b98a42', { rx: 1.36 }); break;
    case 6: wheel(m, 0.2, 0.16, 0, 0.16, '#6d5a42'); wheel(m, -0.2, 0.16, 0, 0.16, '#6d5a42'); m.box(0.36, 0.2, 0.02, 0, 0.14, 0.1, mix('#7d7f5c', T, 0.35), { rx: -0.2 }); m.cyl(0.045, 0.032, 0.62, 7, 0, 0.0, 0.2, '#5d6670', { rx: 1.3 }); m.box(0.09, 0.1, 0.24, 0, 0.17, -0.06, '#4c545e'); m.tube([0.05, 0.14, -0.08], [0.12, 0.02, -0.52], 0.02, '#6f7150'); m.tube([-0.05, 0.14, -0.08], [-0.12, 0.02, -0.52], 0.02, '#6f7150'); break;
    case 7: for (const z of [0.3, 0.02, -0.26]) for (const s of [1, -1]) wheel(m, s * 0.17, 0.085, z, 0.085, '#38363a'); m.box(0.32, 0.07, 0.84, 0, 0.1, 0, '#6f7150'); m.box(0.31, 0.2, 0.2, 0, 0.17, 0.3, '#86855a', { tz: 0.8 }); m.box(0.28, 0.07, 0.02, 0, 0.27, 0.395, '#a9d3df'); m.box(0.36, 0.2, 0.5, 0, 0.24, -0.14, '#75764f', { rx: -0.38 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) m.cyl(0.032, 0.032, 0.03, 6, -0.125 + i * 0.083, 0.4 + j * 0.08, 0.1 - j * 0.03, BLACK, { rx: 1.2 }); m.box(0.365, 0.05, 0.08, 0, 0.28, -0.2, T, { rx: -0.38 }); break;
    default: for (const [x, z, l] of [[0.24, 0.2, LEG_A], [-0.24, 0.2, LEG_B], [0.24, -0.22, LEG_B], [-0.24, -0.22, LEG_A]] as const) { m.limb(l, x * 0.7, 0.42, z * 0.7); m.tube([x * 0.7, 0.42, z * 0.7], [x * 1.4, 0.3, z * 1.4], 0.035, '#59616f', 5); m.tube([x * 1.4, 0.32, z * 1.4], [x * 1.5, 0, z * 1.5], 0.028, '#8b95a1', 5); m.box(0.1, 0.03, 0.1, x * 1.5, 0, z * 1.5, '#444b57'); } m.limb(0); m.box(0.36, 0.17, 0.48, 0, 0.38, 0, '#dbe2e6', { tx: 0.75, tz: 0.8 }); m.box(0.37, 0.04, 0.3, 0, 0.43, -0.02, T); m.cyl(0.055, 0.045, 0.62, 7, 0, 0.32, 0.26, '#59616f', { rx: 1.4 }); m.ball(0.05, 0, 0.66, 0.55, '#ffc75c', { glow: 1 }); m.box(0.14, 0.05, 0.02, 0, 0.45, 0.24, '#6ff0ff', { glow: 0.9 });
  }
}
const hull = (m: MB, w: number, h: number, l: number, y: number, c: string, bow = 0.35) => m.poly([[-w * 0.3, 0, -l * 0.42], [w * 0.3, 0, -l * 0.42], [w * 0.3, 0, l * 0.22], [0, 0, l * 0.36], [-w * 0.3, 0, l * 0.22], [-w / 2, h, -l / 2], [w / 2, h, -l / 2], [w / 2, h, l * bow * 0.6], [0, h * 1.12, l / 2], [-w / 2, h, l * bow * 0.6]], [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5], [1, 0, 5, 6], [2, 1, 6, 7], [3, 2, 7, 8], [4, 3, 8, 9], [0, 4, 9, 5]], 0, y, 0, c);
const sail = (m: MB, w: number, h: number, y: number, z: number, c: string, stripe?: string) => { m.poly([[-w / 2, 0, 0], [w / 2, 0, 0], [w * 0.42, h, 0], [-w * 0.42, h, 0], [-w / 2, h * 0.1, 0.0], [0, h * 0.45, h * 0.28]], [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 0, 5], [5, 1, 0], [5, 2, 1], [5, 3, 2], [5, 0, 3]], 0, y, z, c, { jit: 0.02 }); if (stripe) m.box(w * 0.5, h * 0.16, 0.012, 0, y + h * 0.42, z + h * 0.24, stripe); };
function battleship(m: MB, T: string) {
  hull(m, 0.48, 0.24, 2.0, -0.06, '#6d7883', 0.42); m.box(0.44, 0.02, 1.5, 0, 0.18, -0.08, '#a38a63'); m.box(0.32, 0.14, 0.62, 0, 0.18, -0.06, '#8b98a3', { tx: 0.9 }); m.box(0.22, 0.2, 0.24, 0, 0.32, 0.08, '#a7b3bd', { tz: 0.8 }); m.box(0.21, 0.04, 0.02, 0, 0.42, 0.185, '#39444f'); m.box(0.12, 0.16, 0.12, 0, 0.5, 0.06, '#93a0ab'); for (const z of [-0.12, -0.28]) m.cyl(0.055, 0.05, 0.22, 7, 0, 0.3, z, '#4c545e'); m.tube([0, 0.64, 0.06], [0, 0.92, 0.04], 0.012, '#4c545e'); m.box(0.24, 0.03, 0.012, 0, 0.78, 0.05, '#4c545e');
  for (const [z, y, d] of [[0.62, 0.18, 1], [0.38, 0.25, 1], [-0.6, 0.18, -1]] as const) { m.cyl(0.13, 0.13, y - 0.16, 8, 0, 0.17, z, '#5d6670'); m.box(0.24, 0.09, 0.2, 0, y, z, '#7d8a96', { tx: 0.85, tz: 0.75 }); for (const s of [0.07, 0, -0.07]) m.cyl(0.018, 0.014, 0.34, 5, s, y + 0.05, z + d * 0.08, '#39444f', { rx: d * 1.5 }); }
  m.box(0.485, 0.03, 0.4, 0, 0.08, 0.05, T); flagPole(m, 0, -0.92, 0.42, T, 0.8);
}
function ship(m: MB, T: string, tier: number, look: Look, cap = false) {
  if (look.ship === 'long') { hull(m, 0.36, 0.17, 1.3, -0.05, '#7a4d2c', 0.5); m.tube([0, 0.1, 0.6], [0, 0.42, 0.72], 0.03, '#7a4d2c'); m.ball(0.05, 0, 0.45, 0.74, GOLD); m.tube([0, 0.1, -0.6], [0, 0.36, -0.7], 0.025, '#7a4d2c'); m.cyl(0.02, 0.016, 0.8, 5, 0, 0.05, 0, DARKW); sail(m, 0.62, 0.45, 0.32, 0.02, CREAM, T); for (let i = -2; i <= 2; i++) for (const s of [1, -1]) m.cyl(0.055, 0.055, 0.015, 7, s * 0.19, 0.1, i * 0.17, i % 2 ? T : GOLD, { rz: Math.PI / 2 }); return; }
  if (look.ship === 'turtle') { hull(m, 0.5, 0.2, 1.15, -0.05, '#7a4d2c', 0.6); m.hip(0.56, 0.24, 1, 0, 0.15, 0, '#4d6a58', 0.7); for (let i = -3; i <= 3; i++) for (const s of [0.1, -0.1]) m.cone(0.016, 0.07, 4, s, 0.27, i * 0.11, STEEL); m.tube([0, 0.15, 0.5], [0, 0.42, 0.66], 0.045, '#4d8a63'); m.box(0.1, 0.09, 0.17, 0, 0.4, 0.7, '#5aa274'); m.cyl(0.018, 0.015, 0.7, 5, 0, 0.2, -0.05, DARKW); sail(m, 0.5, 0.36, 0.5, -0.03, CREAM, T); return; }
  if (tier <= 3) { hull(m, 0.34, 0.17, 1.25, -0.05, '#8a5c38', 0.5); m.cone(0.045, 0.18, 5, 0, 0.0, 0.58, BRONZE, { rx: 1.6 }); m.box(0.345, 0.03, 0.8, 0, 0.09, -0.12, T); m.cyl(0.02, 0.016, 0.7, 5, 0, 0.05, 0.05, DARKW); sail(m, 0.55, 0.38, 0.32, 0.07, CREAM, T); for (let i = -3; i <= 2; i++) for (const s of [1, -1]) m.tube([s * 0.15, 0.08, i * 0.15], [s * 0.36, -0.03, i * 0.15 - 0.05], 0.009, '#c79f63'); }
  else if (tier === 4) { hull(m, 0.44, 0.24, 1.1, -0.06, '#7a4d2c', 0.5); m.box(0.4, 0.13, 0.26, 0, 0.17, -0.4, '#8a5c38', { tx: 1.1 }); m.box(0.3, 0.1, 0.18, 0, 0.18, 0.32, '#8a5c38', { tx: 1.15 }); m.cyl(0.024, 0.018, 0.85, 5, 0, 0.1, 0, DARKW); sail(m, 0.68, 0.5, 0.4, 0.02, CREAM, T); flagPole(m, 0, -0.5, 0.55, T, 0.7); }
  else if (tier === 5 && !cap) { hull(m, 0.42, 0.26, 1.05, -0.06, '#7f5230', 0.5); m.box(0.38, 0.16, 0.26, 0, 0.19, -0.38, '#94643c', { tx: 0.92 }); m.box(0.28, 0.1, 0.16, 0, 0.2, 0.32, '#94643c'); m.box(0.425, 0.03, 0.8, 0, 0.12, -0.08, T); for (const [z, h] of [[0.26, 0.7], [-0.1, 0.9]] as const) { m.cyl(0.02, 0.014, h, 5, 0, 0.14, z, DARKW); sail(m, 0.56, h * 0.5, 0.32, z + 0.02, CREAM, z < 0 ? T : undefined); } m.tube([0, 0.2, 0.46], [0, 0.36, 0.74], 0.012, DARKW); flagPole(m, 0, -0.48, 0.7, T, 0.7); }
  else if (tier === 5) { hull(m, 0.46, 0.3, 1.35, -0.07, '#6d4427', 0.5); m.box(0.47, 0.035, 1, 0, 0.13, -0.14, GOLD); m.box(0.42, 0.2, 0.3, 0, 0.22, -0.5, '#7f5230', { tx: 0.9 }); for (let i = -2; i <= 2; i++) for (const s of [1, -1]) m.box(0.04, 0.035, 0.05, s * 0.21, 0.08, i * 0.16 - 0.08, BLACK); for (const [z, h] of [[0.3, 0.85], [-0.05, 1], [-0.42, 0.75]] as const) { m.cyl(0.022, 0.015, h, 5, 0, 0.15, z, DARKW); sail(m, 0.6, h * 0.36, 0.33, z + 0.02, CREAM); sail(m, 0.46, h * 0.26, 0.33 + h * 0.4, z + 0.02, CREAM, z === -0.05 ? T : undefined); } m.tube([0, 0.24, 0.6], [0, 0.42, 0.95], 0.014, DARKW); flagPole(m, 0, -0.62, 0.85, T, 0.8); }
  else if (tier === 6 && !cap) { hull(m, 0.36, 0.22, 1.2, -0.06, '#5b4231', 0.5); m.box(0.34, 0.02, 0.9, 0, 0.15, -0.05, '#a37a4d'); m.cyl(0.055, 0.05, 0.34, 7, 0, 0.16, -0.06, '#2f3238'); m.cyl(0.057, 0.056, 0.05, 7, 0, 0.42, -0.06, T); for (const s of [1, -1]) { m.limb(WHEEL, s * 0.2, 0.1, -0.05); m.cyl(0.13, 0.13, 0.05, 9, s * 0.2, 0.1, -0.05, '#8a4a35', { rz: Math.PI / 2 }); m.limb(0); } for (const z of [0.32, -0.36]) { m.cyl(0.018, 0.013, 0.62, 5, 0, 0.14, z, DARKW); sail(m, 0.42, 0.3, 0.34, z + 0.02, CREAM); } flagPole(m, 0, -0.54, 0.4, T, 0.7); }
  else if (tier === 6) { hull(m, 0.42, 0.2, 1.4, -0.06, '#4b5159', 0.55); m.box(0.4, 0.02, 1, 0, 0.13, -0.08, '#a37a4d'); m.box(0.3, 0.14, 0.5, 0, 0.14, -0.05, '#737b84', { tx: 0.85 }); m.cyl(0.07, 0.06, 0.34, 7, 0, 0.26, -0.1, '#2f3238'); m.cyl(0.072, 0.07, 0.06, 7, 0, 0.44, -0.1, T); for (const z of [0.36, -0.42]) { m.cyl(0.1, 0.09, 0.09, 8, 0, 0.14, z, '#5d6670'); m.cyl(0.022, 0.018, 0.28, 6, 0, 0.05, z + (z > 0 ? 0.18 : -0.18), BLACK, { rx: z > 0 ? 1.5 : -1.5 }); } flagPole(m, 0, -0.62, 0.42, T, 0.8); }
  else if (tier === 7) { hull(m, 0.36, 0.2, 1.7, -0.06, '#7d8a96', 0.4); m.box(0.24, 0.13, 0.5, 0, 0.14, -0.05, '#93a0ab', { tx: 0.9 }); m.box(0.18, 0.13, 0.2, 0, 0.27, 0.06, '#a7b3bd', { tz: 0.8 }); m.box(0.17, 0.035, 0.02, 0, 0.33, 0.155, '#39444f'); m.cyl(0.05, 0.045, 0.16, 7, 0, 0.26, -0.18, '#5d6670'); m.tube([0, 0.4, 0.02], [0, 0.72, 0], 0.01, '#4c545e'); m.box(0.16, 0.05, 0.01, 0, 0.55, 0, '#4c545e'); for (const z of [0.44, -0.5]) { m.box(0.13, 0.08, 0.15, 0, 0.14, z, '#6d7883', { tx: 0.8, tz: 0.7 }); m.cyl(0.014, 0.012, 0.24, 5, 0, 0.07, z + (z > 0 ? 0.17 : -0.17), '#39444f', { rx: z > 0 ? 1.45 : -1.45 }); } m.box(0.365, 0.03, 0.3, 0, 0.08, 0.05, T); flagPole(m, 0, -0.78, 0.36, T, 0.7); }
  else { m.poly([[-0.3, 0, -0.7], [0.3, 0, -0.7], [0, 0, 0.95], [-0.14, 0.24, -0.62], [0.14, 0.24, -0.62], [0, 0.17, 0.4]], [[0, 2, 5, 3], [2, 1, 4, 5], [1, 0, 3, 4], [3, 5, 4], [0, 1, 2]], 0, -0.03, 0, '#dbe2e6'); m.box(0.2, 0.18, 0.28, 0, 0.18, -0.3, '#c6d0d6', { tx: 0.5, tz: 0.6 }); m.box(0.14, 0.02, 0.7, 0, 0.17, 0.05, '#ffc75c', { glow: 0.8, tx: 0.4 }); m.box(0.62, 0.02, 0.1, 0, 0.0, -0.6, '#6ff0ff', { glow: 0.8 }); m.box(0.32, 0.03, 0.16, 0, 0.1, -0.5, T); }
}
/** What land troops float on when they cross water. */
/** An open parachute, to hang over a soldier's head. */
export function chute(T: string): MB { const m = new MB(); m.dome(0.26, 0.17, 8, 0, 0.72, 0, T); m.dome(0.265, 0.05, 8, 0, 0.72, 0, CREAM); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; m.tube([Math.cos(a) * 0.24, 0.74, Math.sin(a) * 0.24], [0, 0.34, 0], 0.006, CREAM); } return m; }
export function transport(tier: number, T: string): MB {
  const m = new MB();
  if (tier <= 3) { hull(m, 0.4, 0.15, 0.95, -0.06, '#8a5c38', 0.5); m.cyl(0.018, 0.014, 0.55, 5, 0, 0.05, 0, DARKW); sail(m, 0.42, 0.3, 0.26, 0.02, CREAM, T); }
  else if (tier <= 5) { hull(m, 0.46, 0.22, 1.1, -0.06, '#7a4d2c', 0.5); m.box(0.36, 0.1, 0.2, 0, 0.15, -0.4, '#8a5c38'); m.cyl(0.022, 0.016, 0.8, 5, 0, 0.1, 0, DARKW); sail(m, 0.6, 0.46, 0.36, 0.02, CREAM, T); }
  else if (tier <= 7) { hull(m, 0.42, 0.22, 1.25, -0.06, tier === 6 ? '#4f3b33' : '#6d7883', 0.45); m.box(0.28, 0.15, 0.3, 0, 0.15, -0.3, '#efe6d2'); m.cyl(0.05, 0.045, 0.24, 7, 0, 0.29, -0.3, T); m.box(0.3, 0.1, 0.4, 0, 0.15, 0.14, '#b7ad7c'); }
  else { m.box(0.5, 0.05, 0.9, 0, 0.02, 0, '#6ff0ff', { glow: 0.7 }); m.box(0.54, 0.16, 1, 0, 0.07, 0, '#dbe2e6', { tx: 0.7, tz: 0.75 }); m.box(0.55, 0.03, 0.3, 0, 0.1, -0.2, T); }
  return m;
}
export { FLAG };
