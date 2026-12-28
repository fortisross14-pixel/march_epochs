// Draws a campaign chapter's map as a flat picture, to check coasts, towns and distances. Usage: see scripts/mission.mjs maps
import fs from 'node:fs';
import { Game } from '../src/sim/game';
import { chapterOf, missionSettings } from '../src/sim/mission';
import type { Atlas } from '../src/sim/atlas';
import { nearest, dist } from '../src/sim/geo';
const [out, ...ids] = process.argv.slice(2);
const BIO = ['1c3f66', '3f7fa6', '7fa83e', '5c8434', '2f7a3b', 'c9ae4a', 'b9ac5a', 'e0c272', '6f9468', 'b9b89a', 'eef2f4'].map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
for (const id of ids) {
  const g = new Game(missionSettings(id, 'medium')); g.headless = true; g.begin(); const w = g.w as Atlas, W = 700, H = 460, px = Buffer.alloc(W * H * 3); let h = 0;
  const parts = chapterOf(id)!.ch.map.parts, lo0 = parts.length > 1 ? 0 : (parts[0].on?.[0] ?? 0); const span = parts.length > 1 ? Math.PI : (parts[0].th ?? 1.1) * 1.12;
  const mid = parts.length > 1 ? 0 : Math.asin(w.geo.p[w.starts[0] * 3 + 1]) * 0; void mid;
  const y0 = parts.length > 1 ? 0 : (parts[0].on?.[1] ?? Math.max(-50, Math.min(50, (parts[0].coast ? 0 : parts[0].at![1])))) ; void y0;
  // an orthographic look from above the middle of the towns, or the whole globe unrolled
  const c0 = w.starts[0], P = w.geo.p; let C = [P[c0 * 3], P[c0 * 3 + 1], P[c0 * 3 + 2]]; if (parts.length === 1) { const all = Object.values(w.place); C = [0, 1, 2].map((k) => all.reduce((s, c) => s + P[c * 3 + k], 0)); const l = Math.hypot(...C); C = C.map((v) => v / l); }
  const el = Math.hypot(C[2], C[0]), E = [C[2] / el, 0, -C[0] / el], N = [C[1] * E[2] - C[2] * E[1], C[2] * E[0] - C[0] * E[2], C[0] * E[1] - C[1] * E[0]];
  const dir = (i: number, j: number) => { if (parts.length > 1) { const a = ((i / W) * 2 - 1) * Math.PI + (lo0 * Math.PI) / 180, l = (1 - (j / H) * 2) * 1.2; return [Math.cos(l) * Math.sin(a), Math.sin(l), Math.cos(l) * Math.cos(a)]; } const x = ((i - W / 2) / (H / 2)) * Math.sin(Math.min(1.35, span)), y = -((j - H / 2) / (H / 2)) * Math.sin(Math.min(1.35, span)), r = x * x + y * y; if (r >= 1) return null; const z = Math.sqrt(1 - r); return [0, 1, 2].map((k) => E[k] * x + N[k] * y + C[k] * z); };
  const cols = g.nations.slice(0, g.count).map((_, i) => [1, 3, 5].map((k) => parseInt(g.civ(i).color.slice(k, k + 2), 16)));
  const cellAt = new Int32Array(W * H).fill(-1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const d = dir(i, j), k = (j * W + i) * 3; if (!d) continue; h = nearest(w.geo, d[0], d[1], d[2], h); cellAt[j * W + i] = h; let c = BIO[w.biome[h]].slice(); if (w.rough[h] === 2) c = [110, 92, 80]; else if (w.rough[h] === 1) c = c.map((v) => v * 0.78); if (w.feat[h] === 1) c = c.map((v, q) => v * (q === 1 ? 0.75 : 0.6)); if (w.rare[h] >= 0) c = [255, 0, 255]; if (w.feat[h] === 4) c = [40, 20, 60]; const o = g.owner[h]; if (o >= 0) c = c.map((v, q) => v * 0.55 + cols[o][q] * 0.45); px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; }
  const marks: [string, number, number][] = []; for (const [name, c] of Object.entries(w.place)) { const at = cellAt.indexOf(c); if (at >= 0) marks.push([name, at % W, Math.floor(at / W)]); }
  fs.writeFileSync(`${out}/${id}.rgb`, px); fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ W, H, marks, title: `${id} ${chapterOf(id)!.ch.title}  land ${w.landCells}` }));
  const T = [...g.cities.values()]; for (let a = 0; a < T.length; a++) for (let b = 0; b < a; b++) { const d = dist(w.geo, T[a].c, T[b].c); if (d < 11) console.log(id, 'close towns', T[a].name, T[b].name, d.toFixed(1)); }
  const wet = Object.entries(w.place).filter(([k, c]) => !k.startsWith('~') && w.land[c] < 0); if (wet.length) console.log(id, 'places in water:', wet.map((x) => x[0]).join(', '));
}
