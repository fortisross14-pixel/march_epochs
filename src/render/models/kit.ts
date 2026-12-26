// Unpacks the parts sculpted in Blender (tools/kit.py). The game only picks colours and puts them together.
import * as THREE from 'three';
import { DATA, INDEX, MATS } from './kit.gen';
export interface Part { n: number; pos: Float32Array; nor: Float32Array; mat: Uint8Array; ao: Uint8Array; idx: Uint16Array; }
export type Paint = Partial<Record<(typeof MATS)[number], string>>;
const views = new Map<string, DataView>(), cache = new Map<string, Part>();
export function part(name: string): Part {
  let p = cache.get(name); if (!p) cache.set(name, (p = unpack(DATA, INDEX[name] ?? INDEX.w_horn))); return p;
}
export function unpack(data: string, at: [number, number, number, number]): Part {
  let buf = views.get(data)!; if (!buf) { const s = atob(data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); views.set(data, (buf = new DataView(b.buffer))); }
  const [o, n, ni, sc] = at, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), mat = new Uint8Array(n), ao = new Uint8Array(n), idx = new Uint16Array(ni);
  for (let i = 0; i < n; i++) { const q = o + i * 12; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = buf.getInt16(q + k * 2, true) * sc; nor[i * 3 + k] = buf.getInt8(q + 6 + k) / 127; } mat[i] = buf.getUint8(q + 9); ao[i] = buf.getUint8(q + 10); }
  for (let i = 0; i < ni; i++) idx[i] = buf.getUint16(o + n * 12 + i * 2, true);
  return { n, pos, nor, mat, ao, idx };
}
export const hasPart = (n: string) => n in INDEX;
const C = new THREE.Color(), BASE: Record<string, string> = { gold: '#eab53c', leather: '#86532f', dark: '#2b2830', white: '#f7f2e8', hair: '#3a2820', steel: '#cbd3da', wood: '#8f5f38', glow: '#6ff0ff', cream: '#f2e3c2', c1: '#a9713f', c2: '#5b4230', c3: '#ffc75c' };
/** Colours for one build, linear, indexed like MATS. */
export function palette(p: Paint): number[] { const o: number[] = []; for (const m of MATS) { C.set(p[m] ?? BASE[m] ?? '#cccccc'); o.push(C.r, C.g, C.b); } return o; }
export const GLOW = MATS.indexOf('glow'), GLOW2 = MATS.indexOf('c3');
