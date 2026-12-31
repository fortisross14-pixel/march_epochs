// The way each civilization builds: roofs, homes, its great hall, and small things for the yard.
import { MB, mix, shade } from '../mb';
import type { Arch, Roof } from '../../data/civs';

export const WOODC = '#8a5c38', DARKW = '#5d3d27', DOOR = '#4a3226', GOLD = '#efc04a', GLASS = '#8fd0e6', NEON = '#6ff0ff', WHITE = '#eef2f3', STONEC = '#b9afa0', DIRT = '#b18d62', BRICK = '#b0573f', CONC = '#c9c6bd', WARM = '#ffcf7a';
export interface C { A: Arch; age: number; T: string; m: MB; }

/** A gabled roof laid in overlapping courses. Ridge along z. */
export function gableR(m: MB, W: number, h: number, D: number, x: number, y: number, z: number, col: string, wall: string, n = W > 0.42 ? 4 : 3) {
  const p = W / 2, q = D / 2, t = 0.02 + W * 0.02, end = shade(col, -0.1), i2 = q - Math.min(0.045, D * 0.08);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = p * (1 - i / n), b = p * (1 - (i + 1) / n), e = (h * i) / n, f = (h * (i + 1)) / n, V: [number, number, number][] = [[s * a, e, -q], [s * a, e, q], [s * a, e + t, q], [s * a, e + t, -q], [s * b, f + t * 0.35, q], [s * b, f + t * 0.35, -q], [s * b, f - t * 0.6, q], [s * b, f - t * 0.6, -q]], w = (o: number[]) => (s > 0 ? o : [...o].reverse());
    m.poly(V, [w([3, 2, 4, 5])], x, y, z, shade(col, i % 2 ? 0.035 : -0.01)); m.poly(V, [w([0, 1, 2, 3]), w([1, 6, 4, 2]), w([7, 0, 3, 5])], x, y, z, end);
  }
  m.poly([[-p, 0, -q], [p, 0, -q], [p, 0, q], [-p, 0, q]], [[0, 1, 2, 3]], x, y, z, end); m.box(0.03 + W * 0.05, 0.03 + W * 0.02, D * 1.03, x, y + h - 0.005, z, end);
  m.poly([[-p, 0, -i2], [p, 0, -i2], [p, 0, i2], [-p, 0, i2], [0, h, -i2], [0, h, i2]], [[3, 2, 5], [1, 0, 4]], x, y, z, wall);
}
/** A hipped roof in courses, with a ridge of length k*d. */
export function hipR(m: MB, W: number, h: number, D: number, x: number, y: number, z: number, col: string, k = 0.45, n = W > 0.42 ? 4 : 3) {
  const t = 0.02 + W * 0.02, end = shade(col, -0.1), at = (i: number) => { const u = Math.min(0.985, i / n); return [(W / 2) * (1 - u), (D / 2) * (1 - u + k * u)]; };
  for (let i = 0; i < n; i++) { const [a, c] = at(i), [b, d] = at(i + 1), e = (h * i) / n, f = (h * (i + 1)) / n + t * 0.35, R = (p: number, q: number, v: number): [number, number, number][] => [[-p, v, -q], [p, v, -q], [p, v, q], [-p, v, q]], V = [...R(a, c, e), ...R(a, c, e + t), ...R(b, d, f)]; m.poly(V, [[7, 6, 10, 11], [5, 4, 8, 9], [6, 5, 9, 10], [4, 7, 11, 8], [11, 10, 9, 8]], x, y, z, shade(col, i % 2 ? 0.035 : -0.01)); m.poly(V, [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [0, 1, 2, 3]], x, y, z, end); }
}
export function roof(c: C, w: number, d: number, y: number, x = 0, z = 0, kind: Roof = c.A.roof, col = c.A.roofC, k = 1) {
  const { m, A } = c, W = w * 1.18, D = d * 1.18, lo = Math.min(w, d);
  switch (kind) {
    case 'gable': gableR(m, W, w * 0.66 * k, D, x, y, z, col, A.wall); break;
    case 'tile': hipR(m, W, w * 0.38 * k, D, x, y, z, col, 0.5); break;
    case 'hip': hipR(m, W, w * 0.5 * k, D, x, y, z, col, 0.4); break;
    case 'mansard': m.box(w * 1.08, w * 0.34, d * 1.08, x, y, z, col, { tx: 0.72, tz: 0.78 }); m.box(w * 0.2, w * 0.16, 0.03, x, y + 0.02, z + d * 0.52, A.wall); m.hip(w * 0.78, w * 0.12, d * 0.84, x, y + w * 0.34, z, shade(col, -0.05), 0.6); break;
    case 'pagoda': m.box(w * 1.55, 0.03, d * 1.55, x, y - 0.012, z, A.trim, { tx: 0.93, tz: 0.93 }); m.lathe([[lo * 1.12, 0], [lo * 0.68, w * 0.16], [lo * 0.2, w * 0.4]], 4, x, y, z, col); m.hip(w * 0.5, w * 0.16, d * 0.62, x, y + w * 0.3, z, shade(col, 0.03), 0.75); for (const s of [1, -1]) m.ball(0.022, x, y + w * 0.47, z + s * d * 0.24, GOLD); break;
    case 'dome': m.box(w * 1.06, 0.035, d * 1.06, x, y, z, A.trim); m.dome(lo * 0.42, lo * 0.46 * k, 8, x, y + 0.03, z, col); m.ball(0.02, x, y + lo * 0.46 * k + 0.045, z, GOLD); break;
    case 'onion': m.hip(W, w * 0.3, D, x, y, z, mix(col, '#6b4a36', 0.5), 0.5); m.cyl(lo * 0.14, lo * 0.14, lo * 0.4, 7, x, y + w * 0.1, z, A.wall); onion(m, lo * 0.22, x, y + w * 0.1 + lo * 0.4, z, col); break;
    case 'flat': m.box(w * 1.05, 0.045, d * 1.05, x, y, z, A.trim); m.box(w * 0.86, 0.02, d * 0.86, x, y + 0.03, z, col); m.box(w * 0.3, w * 0.22, d * 0.3, x - w * 0.22, y + 0.03, z - d * 0.2, A.wall); break;
    case 'step': m.box(w * 1.08, 0.05, d * 1.08, x, y, z, A.trim); m.box(w * 0.8, 0.09, d * 0.8, x, y + 0.05, z, A.wall); m.box(w * 0.55, 0.08, d * 0.55, x, y + 0.14, z, col); break;
    case 'thatch': hipR(m, w * 1.3, w * 0.68, d * 1.25, x, y - 0.03, z, col, 0.45, 3); break;
    case 'stave': gableR(m, W, w * 0.95 * k, D, x, y, z, col, A.wall); for (const s of [1, -1]) { m.tube([x - w * 0.09, y + w * 0.86, z + s * D * 0.5], [x + w * 0.1, y + w * 1.12, z + s * D * 0.52], 0.013, A.trim); m.tube([x + w * 0.09, y + w * 0.86, z + s * D * 0.5], [x - w * 0.1, y + w * 1.12, z + s * D * 0.52], 0.013, A.trim); } break;
    case 'cone': m.cone(lo * 0.78, w * 0.55, 9, x, y, z, col); m.cyl(0.03, 0.03, 0.05, 5, x, y + w * 0.5, z, A.trim); break;
  }
}
export const onion = (m: MB, r: number, x: number, y: number, z: number, c: string) => { m.lathe([[r * 0.72, 0], [r, r * 0.5], [r * 0.9, r * 0.95], [r * 0.42, r * 1.55], [0.001, r * 2.1]], 8, x, y, z, c); m.ball(r * 0.13, x, y + r * 2.15, z, GOLD); };
export const wins = (m: MB, w: number, d: number, y: number, n: number, col: string, glow = 0, h = 0.06, ww = 0.045) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); for (const s of [1, -1]) m.box(ww, h, 0.012, x, y, (s * d) / 2, col, { glow }); } for (const s of [1, -1]) m.box(0.012, h, ww, (s * w) / 2, y, 0, col, { glow }); };

export function hut(c: C, r: number) {
  const { m, A, T } = c;
  switch (A.hut) {
    case 'teepee': m.cone(r, r * 1.9, 7, 0, 0, 0, '#d9bf94', { jit: 0.09 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; m.tube([Math.sin(a) * r * 0.12, r * 1.75, Math.cos(a) * r * 0.12], [-Math.sin(a) * r * 0.22, r * 2.2, -Math.cos(a) * r * 0.22], 0.01, DARKW); } m.cone(r * 0.4, r * 0.85, 3, 0, 0, r * 0.62, DOOR); m.cyl(r * 0.64, r * 0.57, 0.04, 7, 0, r * 0.7, 0, T); break;
    case 'round': m.cyl(r * 0.8, r * 0.76, r * 0.62, 8, 0, 0, 0, A.wall === '#b9ac97' ? '#a99c88' : '#c4a274'); m.cone(r * 1.12, r * 1.05, 8, 0, r * 0.52, 0, '#c9a356', { jit: 0.1 }); m.box(r * 0.4, r * 0.5, 0.05, 0, 0, r * 0.76, DOOR); m.ball(0.03, 0, r * 1.58, 0, T); break;
    case 'long': m.box(r * 1.25, r * 0.5, r * 1.9, 0, 0, 0, '#a57a4e'); m.gable(r * 1.6, r * 0.95, r * 2.1, 0, r * 0.45, 0, '#b8924e', '#8d6238', { jit: 0.1 }); m.box(r * 0.4, r * 0.5, 0.04, 0, 0, r * 0.96, DOOR); m.box(0.04, 0.1, 0.02, 0, r * 0.7, r * 1.06, T); break;
    case 'yurt': m.cyl(r * 0.92, r * 0.92, r * 0.6, 10, 0, 0, 0, '#efe4cd'); m.cone(r * 1.02, r * 0.5, 10, 0, r * 0.58, 0, '#d8c8a6'); m.cyl(r * 0.935, r * 0.935, r * 0.12, 10, 0, r * 0.42, 0, T); m.box(r * 0.42, r * 0.5, 0.05, 0, 0, r * 0.88, '#a8482f'); m.cyl(r * 0.18, r * 0.14, 0.05, 7, 0, r * 1, 0, DARKW); break;
    case 'mud': m.box(r * 1.5, r * 0.85, r * 1.35, 0, 0, 0, mix(A.wall, '#b9834f', 0.35), { tx: 0.88, tz: 0.88 }); m.box(r * 1.36, 0.03, r * 1.22, 0, r * 0.84, 0, '#a67444'); m.box(r * 0.36, r * 0.5, 0.05, 0, 0, r * 0.65, DOOR); for (const s of [1, -1]) m.tube([s * r * 0.4, r * 0.72, r * 0.5], [s * r * 0.4, r * 0.72, r * 0.8], 0.012, DARKW); m.box(r * 0.5, 0.02, r * 0.3, 0, r * 0.58, r * 0.76, T, { rx: 0.25 }); break;
    case 'stilt': for (const x of [1, -1]) for (const z of [1, -1]) m.cyl(0.02, 0.02, r * 0.4, 5, x * r * 0.55, 0, z * r * 0.55, DARKW); m.box(r * 1.35, 0.04, r * 1.35, 0, r * 0.32, 0, WOODC); m.box(r * 1.05, r * 0.5, r * 1.05, 0, r * 0.36, 0, '#d3ad74'); m.hip(r * 1.75, r * 0.95, r * 1.75, 0, r * 0.8, 0, '#b8914a', 0.4, { jit: 0.1 }); m.box(r * 0.3, r * 0.4, 0.03, 0, r * 0.36, r * 0.53, DOOR); m.box(r * 0.3, 0.02, r * 0.45, 0, r * 0.14, r * 0.8, WOODC, { rx: 0.6 }); break;
  }
}
/** One home. f: floors. */
export function house(c: C, x: number, z: number, ry: number, w: number, d: number, f = 1) {
  const { m, A, age, T } = c; m.push(x, 0, z, ry);
  if (age === 1) hut(c, w * 0.62);
  else if (age <= 5) {
    const h = w * 0.62 * (f + (age - 2) * 0.12), body = age === 2 ? mix(A.wall, '#c79a63', 0.35) : A.wall;
    m.box(w, h, d, 0, 0, 0, body); if (A.roof === 'pagoda') { m.box(w * 1.1, 0.03, d * 1.1, 0, 0, 0, STONEC); for (const s of [1, -1]) for (const q of [1, -1]) m.box(0.022, h, 0.022, s * w * 0.5, 0, q * d * 0.5, A.trim); }
    if (A.beams) { for (const s of [1, -1]) for (const q of [1, 0, -1]) { m.box(0.022, h, 0.016, q * w * 0.48, 0, s * d * 0.5, A.trim); } for (const s of [1, -1]) m.box(w, 0.022, 0.016, 0, h * 0.5, s * d * 0.5, A.trim); m.box(0.016, 0.022, d, w * 0.5, h * 0.5, 0, A.trim); m.box(0.016, 0.022, d, -w * 0.5, h * 0.5, 0, A.trim); }
    m.box(w * 0.24, Math.min(h * 0.62, 0.15), 0.02, 0, 0, d * 0.5, A.arches ? A.trim : DOOR); if (A.arches) m.cyl(w * 0.12, w * 0.12, 0.02, 8, 0, Math.min(h * 0.62, 0.15) - 0.01, d * 0.5, A.trim, { rx: Math.PI / 2 });
    wins(m, w, d, h * 0.52, 2, '#5a4a40', 0.0, 0.055, 0.04); if (f > 1) wins(m, w, d, h * 0.76, 2, WARM, 0.35, 0.05, 0.04);
    if (age === 2 && A.roof !== 'flat' && A.roof !== 'cone') roof(c, w, d, h, 0, 0, A.roof === 'pagoda' || A.roof === 'step' ? A.roof : 'thatch', A.roof === 'pagoda' || A.roof === 'step' ? A.roofC : '#c59c54'); else roof(c, w, d, h);
    if (age >= 4 && (A.roof === 'gable' || A.roof === 'mansard' || A.roof === 'tile')) m.box(0.05, 0.14, 0.05, w * 0.28, h + w * 0.2, -d * 0.2, STONEC);
  } else if (age === 6) {
    const h = w * 0.85 * f, b = mix(A.wall, BRICK, 0.6); m.box(w, h, d, 0, 0, 0, b); for (let i = 0; i < f + 1; i++) wins(m, w, d, h * (0.18 + (i * 0.75) / (f + 1)), 3, WARM, 0.45, 0.06, 0.038); m.box(w * 1.04, 0.022, d * 1.04, 0, h * 0.5, 0, A.trim);
    roof(c, w, d, h, 0, 0, A.roof === 'thatch' || A.roof === 'cone' ? 'hip' : A.roof === 'stave' ? 'gable' : A.roof, A.roof === 'thatch' ? '#8a6a4a' : A.roofC, 0.8); m.box(0.06, 0.2, 0.06, w * 0.3, h + 0.02, -d * 0.25, BRICK);
  } else if (age === 7) {
    const h = w * (1.2 + f * 0.75); m.box(w, h, d, 0, 0, 0, mix(A.wall, WHITE, 0.4)); for (let i = 0; i < 2 + f * 2; i++) m.box(w * 1.02, h * 0.075, d * 1.02, 0, h * (0.1 + (i * 0.86) / (2 + f * 2)), 0, i % 3 === 1 ? GLASS : '#5d8ea6', { glow: i % 3 === 1 ? 0.25 : 0.06 }); m.box(w * 1.06, 0.03, d * 1.06, 0, h, 0, A.roofC); m.box(w * 0.35, 0.07, d * 0.35, w * 0.1, h + 0.03, 0, CONC);
  } else { const h = w * (0.9 + f * 0.7); m.cyl(w * 0.52, w * 0.58, h, 9, 0, 0, 0, WHITE); m.cyl(w * 0.6, w * 0.6, 0.03, 9, 0, h * 0.4, 0, NEON, { glow: 0.8 }); if (f > 1) m.cyl(w * 0.61, w * 0.61, 0.03, 9, 0, h * 0.72, 0, A.roofC, { glow: 0.2 }); m.dome(w * 0.58, w * 0.42, 9, 0, h, 0, f % 2 ? '#9fdccf' : mix(A.roofC, WHITE, 0.35), { glow: 0.12 }); }
  void T; m.pop();
}
export function shrine(c: C, s: number) { // the civ's great hall, about 1 unit wide at s = 1
  const { m, A, T, age } = c; m.push(0, 0, 0, 0, s); const w = A.wall, R = A.roofC, t = A.trim;
  switch (A.shrine) {
    case 'colonnade': m.box(1, 0.06, 0.84, 0, 0, 0, '#e5dcc9'); m.box(0.92, 0.06, 0.76, 0, 0.06, 0, '#efe7d6'); m.box(0.5, 0.42, 0.42, 0, 0.12, 0, w); for (let i = 0; i < 5; i++) for (const q of [1, -1]) m.cyl(0.042, 0.036, 0.42, 7, -0.36 + i * 0.18, 0.12, q * 0.3, '#fbf8ef'); for (const q of [1, -1]) m.cyl(0.042, 0.036, 0.42, 7, q * 0.36, 0.12, 0, '#fbf8ef'); m.box(0.86, 0.06, 0.72, 0, 0.54, 0, '#f1ead9'); m.push(0, 0.6, 0, Math.PI / 2); m.gable(0.76, 0.2, 0.92, 0, 0, 0, R, '#f6f0e2'); m.pop(); break;
    case 'steppyramid': for (let i = 0; i < 5; i++) { m.box(1.08 - i * 0.19, 0.14, 1.08 - i * 0.19, 0, i * 0.14, 0, i % 2 ? w : mix(w, '#b99a6a', 0.35), { tx: 0.94, tz: 0.94 }); } m.box(0.24, 0.72, 0.08, 0, 0.0, 0.42, '#f3e6c8', { rx: -0.66 }); m.box(0.3, 0.17, 0.24, 0, 0.7, 0, w); m.box(0.34, 0.08, 0.28, 0, 0.87, 0, R); m.box(0.09, 0.12, 0.02, 0, 0.7, 0.125, DOOR); break;
    case 'pylon': m.box(1, 0.05, 0.9, 0, 0, 0, '#d9bd85'); m.box(0.7, 0.36, 0.5, 0, 0.05, -0.12, w); for (const q of [1, -1]) { m.box(0.36, 0.66, 0.2, q * 0.28, 0.05, 0.27, w, { tx: 0.8, tz: 0.7 }); m.box(0.31, 0.04, 0.16, q * 0.28, 0.71, 0.27, t); m.box(0.05, 0.3, 0.01, q * 0.28, 0.2, 0.365, R === '#d8b377' ? T : R, { rx: -0.09 }); } m.box(0.2, 0.34, 0.1, 0, 0.05, 0.27, DOOR); m.cyl(0.035, 0.022, 0.72, 4, 0.46, 0.0, 0.5, '#e8c98f'); m.cone(0.03, 0.08, 4, 0.46, 0.72, 0.5, GOLD, { glow: 0.3 }); break;
    case 'pagoda': { m.box(0.98, 0.08, 0.98, 0, 0, 0, STONEC); const n = age >= 4 ? 4 : 3; let y = 0.08; for (let i = 0; i < n; i++) { const k = 0.62 - i * 0.11; m.box(k, 0.19, k, 0, y, 0, w); for (const a of [1, -1]) for (const b of [1, -1]) m.box(0.035, 0.19, 0.035, (a * k) / 2, y, (b * k) / 2, t); m.box(k * 0.3, 0.12, 0.02, 0, y, k / 2, i ? '#6b4a36' : DOOR); y += 0.19; m.lathe([[k * 1.12, 0], [k * 0.82, 0.05], [k * 0.4, 0.12]], 4, 0, y, 0, R); y += 0.085; } m.cone(0.03, 0.24, 6, 0, y + 0.02, 0, GOLD); break; }
    case 'mosque': m.box(0.86, 0.05, 0.86, 0, 0, 0, '#e2d3b5'); m.box(0.7, 0.32, 0.66, 0, 0.05, 0, w); m.box(0.22, 0.3, 0.04, 0, 0.05, 0.335, t); m.cyl(0.11, 0.11, 0.045, 9, 0, 0.32, 0.335, t, { rx: Math.PI / 2 }); m.box(0.12, 0.2, 0.05, 0, 0.05, 0.34, DOOR); m.cyl(0.27, 0.27, 0.08, 9, 0, 0.37, 0, w); onion(m, 0.27, 0, 0.44, 0, R); for (const [x, z] of [[0.42, 0.4], [-0.42, 0.4]] as const) { m.cyl(0.05, 0.04, 0.82, 7, x, 0, z, w); m.cyl(0.065, 0.065, 0.03, 7, x, 0.6, z, t); m.cone(0.05, 0.15, 7, x, 0.82, z, R); } for (const q of [1, -1]) m.dome(0.12, 0.13, 7, q * 0.24, 0.37, 0.2, R); break;
    case 'cathedral': m.box(0.5, 0.42, 0.86, 0, 0, -0.04, w); m.gable(0.56, 0.32, 0.9, 0, 0.42, -0.04, R, w); m.box(0.84, 0.34, 0.24, 0, 0, -0.16, w); m.push(0, 0.34, -0.16, Math.PI / 2); m.gable(0.3, 0.22, 0.88, 0, 0, 0, R, w); m.pop(); for (const q of [1, -1]) { m.box(0.2, 0.74, 0.2, q * 0.2, 0, 0.42, w); m.cone(0.16, 0.36, 4, q * 0.2, 0.74, 0.42, R); m.box(0.05, 0.13, 0.01, q * 0.2, 0.5, 0.525, DOOR); } m.cyl(0.08, 0.08, 0.02, 10, 0, 0.42, 0.53, '#e58f5a', { rx: Math.PI / 2, glow: 0.35 }); m.box(0.12, 0.2, 0.02, 0, 0, 0.53, DOOR); for (let i = 0; i < 3; i++) for (const q of [1, -1]) m.box(0.012, 0.16, 0.05, q * 0.255, 0.17, -0.36 + i * 0.26, '#7ab6d6', { glow: 0.3 }); break;
    case 'stupa': m.box(0.94, 0.07, 0.94, 0, 0, 0, '#e8d2b2'); m.cyl(0.42, 0.42, 0.1, 10, 0, 0.07, 0, w); m.dome(0.38, 0.38, 10, 0, 0.17, 0, R); m.box(0.13, 0.08, 0.13, 0, 0.53, 0, GOLD); m.cone(0.07, 0.3, 7, 0, 0.6, 0, GOLD); for (const [x, z] of [[0.38, 0.38], [-0.38, 0.38], [0.38, -0.38], [-0.38, -0.38]] as const) { m.cyl(0.055, 0.05, 0.3, 7, x, 0.07, z, w); m.dome(0.065, 0.08, 7, x, 0.37, z, R); } m.box(0.16, 0.2, 0.05, 0, 0.07, 0.42, DOOR); break;
    case 'onion': m.box(0.7, 0.36, 0.7, 0, 0, 0, w); m.box(0.74, 0.04, 0.74, 0, 0.36, 0, t); m.cyl(0.13, 0.13, 0.36, 8, 0, 0.38, 0, w); onion(m, 0.18, 0, 0.72, 0, GOLD); [['#3f9a63', 0.22, 0.22], ['#d9483b', -0.22, 0.22], ['#3d79c2', 0.22, -0.22], ['#e08a35', -0.22, -0.22]].forEach(([k, x, z]) => { m.cyl(0.08, 0.08, 0.2, 7, +x, 0.38, +z, w); onion(m, 0.115, +x, 0.57, +z, k as string); }); m.box(0.15, 0.2, 0.03, 0, 0, 0.36, DOOR); m.push(0, 0.2, 0.36); m.gable(0.24, 0.12, 0.06, 0, 0, 0, t); m.pop(); break;
    case 'mudmosque': m.box(0.8, 0.4, 0.62, 0, 0, 0, w, { tx: 0.92, tz: 0.88 }); for (const x of [-0.28, 0, 0.28]) { m.box(0.16, x ? 0.6 : 0.8, 0.16, x, 0, 0.26, w, { tx: 0.62, tz: 0.62 }); m.cone(0.05, 0.12, 5, x, x ? 0.6 : 0.8, 0.26, shade(w, 0.05)); for (let i = 0; i < 3; i++) m.tube([x - 0.12, 0.22 + i * 0.15, 0.3], [x + 0.12, 0.22 + i * 0.15, 0.3], 0.01, DARKW); } for (const x of [-0.36, -0.12, 0.12, 0.36]) m.cone(0.04, 0.1, 5, x, 0.4, -0.22, shade(w, 0.05)); m.box(0.1, 0.18, 0.02, 0, 0, 0.345, DOOR); break;
    case 'stave': { m.box(0.72, 0.05, 0.92, 0, 0, 0, STONEC); let y = 0.05; [[0.6, 0.82, 0.2], [0.42, 0.6, 0.18], [0.24, 0.34, 0.16]].forEach(([a, b, h]) => { m.box(a, h, b, 0, y, 0, w); m.hip(a * 1.35, 0.2, b * 1.25, 0, y + h, 0, R, 0.6); y += h + 0.08; }); m.cone(0.06, 0.24, 5, 0, y + 0.06, 0, R); for (const q of [1, -1]) m.tube([0, y - 0.05, q * 0.2], [0, y + 0.1, q * 0.3], 0.014, t); m.box(0.13, 0.17, 0.02, 0, 0.05, 0.42, t); break; }
    case 'ger': m.cyl(0.46, 0.46, 0.3, 12, 0, 0, 0, '#f5eddc'); m.cone(0.52, 0.3, 12, 0, 0.29, 0, '#e4d5b2'); m.cyl(0.468, 0.468, 0.07, 12, 0, 0.21, 0, T); m.cyl(0.47, 0.47, 0.03, 12, 0, 0.05, 0, t); m.box(0.18, 0.24, 0.05, 0, 0, 0.45, '#a8482f'); m.ball(0.05, 0, 0.61, 0, GOLD); for (const a of [0.6, -0.6, 2.5, -2.5]) m.at(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62, 0, 1, () => { m.cyl(0.014, 0.012, 0.6, 5, 0, 0, 0, DARKW); m.box(0.07, 0.16, 0.01, 0.035, 0.42, 0, T); }); break;
    case 'sunstone': for (let i = 0; i < 3; i++) m.box(1 - i * 0.2, 0.11, 0.9 - i * 0.18, 0, i * 0.11, 0, i % 2 ? shade(w, 0.05) : w, { jit: 0.08 }); m.box(0.46, 0.3, 0.36, 0, 0.33, -0.05, w, { tx: 0.88, tz: 0.88 }); m.hip(0.6, 0.26, 0.5, 0, 0.62, -0.05, R, 0.5, { jit: 0.1 }); m.cyl(0.14, 0.14, 0.03, 12, 0, 0.42, 0.16, GOLD, { rx: Math.PI / 2, glow: 0.4 }); m.box(0.2, 0.34, 0.1, 0, 0, 0.42, '#d6cbb7', { rx: -0.5 }); break;
    case 'chapel': m.box(0.48, 0.38, 0.72, 0, 0, -0.08, w); m.gable(0.58, 0.24, 0.8, 0, 0.38, -0.08, R, w); m.box(0.24, 0.72, 0.24, 0, 0, 0.36, w); m.box(0.28, 0.03, 0.28, 0, 0.5, 0.36, t); m.box(0.1, 0.13, 0.25, 0, 0.55, 0.36, '#6b4a36'); m.cone(0.2, 0.3, 4, 0, 0.72, 0.36, R); m.ball(0.022, 0, 1.03, 0.36, GOLD); m.box(0.12, 0.19, 0.02, 0, 0, 0.485, DOOR); break;
  }
  m.pop();
}
export const pad = (m: MB, r: number, c = DIRT, n = 11) => m.cyl(r * 1.06, r * 0.95, 0.14, n, 0, -0.122, 0, c, { jit: 0.02 });
export const crate = (m: MB, x: number, z: number, s = 0.11) => m.box(s, s, s, x, 0, z, '#b8874f', { ry: x * 7 });
export const barrel = (m: MB, x: number, z: number, c = '#8a5c38') => m.cyl(0.05, 0.05, 0.12, 7, x, 0, z, c);
export const logs = (m: MB, x: number, z: number, ry = 0) => m.at(x, 0, z, ry, 1, () => { for (const [a, b] of [[-0.06, 0.04], [0.06, 0.04], [0, 0.13]] as const) { m.cyl(0.05, 0.05, 0.38, 7, a, b + 0.0 - 0.19 + 0.0, 0, '#9a6a40', { rx: Math.PI / 2 }); } });

