// Pictures of the real 3D models for buttons. Drawn once each, a few per frame, then kept.
import { signal } from '@preact/signals';
import * as THREE from 'three';
import { CIVS } from '../data/civs';
import type { Line } from '../data/units';
import { modelMaterial } from '../render/mat';
import { buildingModel } from '../render/models/buildings';
import { fieldModel } from '../render/models/field';
import { MB } from '../render/mb';
import { unitModel } from '../render/models/units';
export const ready = signal(0);
const done = new Map<string, string>(), wait: string[] = []; let r: THREE.WebGLRenderer | null = null, sc: THREE.Scene, cam: THREE.PerspectiveCamera, mat: THREE.Material, on = false; const S = 184;
function init() {
  r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(S, S, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff0e6', '#9a8468', 2)); const s = new THREE.DirectionalLight('#ffdcae', 3.3); s.position.set(-3, 4, 3.4); s.castShadow = true; s.shadow.normalBias = 0.02; s.shadow.bias = -0.0008; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); sc.add(s); const rim = new THREE.DirectionalLight('#b9c8ff', 0.9); rim.position.set(3, 2, -3); sc.add(rim); cam = new THREE.PerspectiveCamera(22, 1, 0.05, 60); mat = modelMaterial();
}
/** Three cells of a field work in a row, for its button. */
function strip(civ: string, kind: string) { const m = new MB(); for (const x of [-1, 0, 1]) m.at(x, 0, 0, 0, 1, () => m.absorb(fieldModel(civ, kind, 0))); if (kind === 'trench' || kind === 'wire') for (const x of [-0.5, 0.5]) m.at(x, 0, 0, 0, 1, () => m.absorb(fieldModel(civ, kind, 1))); return m; }
function draw(key: string) {
  if (!r) init(); const [k, civ, a, b, c] = key.split('|'), m = k === 'u' ? unitModel(civ, a as Line, +b, +c) : k === 'f' ? strip(civ, a) : buildingModel(civ, a, +b, a === 'space' ? 4 : a === 'city' ? 1 : 0, 0); const g = m.geo(), n = g.attributes.position.count; void n;
  const me = new THREE.Mesh(g, mat); me.castShadow = me.receiveShadow = true; sc.add(me); g.computeBoundingBox(); const bb = g.boundingBox!, ct = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); let rad = Math.max(sz.y * 0.62, Math.hypot(sz.x, sz.z) * 0.44) * (k === 'u' ? 1.02 : 0.92);
  const foot = k === 'u' && (a === 'inf' || a === 'sword' || a === 'ranged' || a === 'settler' || a === 'eng' || a === 'guer' || a === 'para' || a === 'spy' || (a === 'scout' && +b === 1)); if (foot) { const top = Math.max(0.52, Math.min(bb.max.y, 0.74)); ct.set(0.0, top / 2 - 0.005, 0.03); rad = top * 0.6; } if (a === 'general') { const top = Math.min(bb.max.y, 0.86); ct.set(0, top * 0.72, 0.04); rad = top * 0.42; } const el = k === 'u' ? (foot ? 0.2 : 0.42) : 0.62, az = k === 'u' ? 0.55 : 0.5, d = rad / Math.tan((11 * Math.PI) / 180); cam.position.set(ct.x + Math.sin(az) * Math.cos(el) * d, ct.y + Math.sin(el) * d, ct.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(ct); r!.setClearColor(0, 0); r!.render(sc, cam); done.set(key, r!.domElement.toDataURL('image/webp', 0.9)); sc.remove(me); g.dispose();
}
function pump() { const t = performance.now(); let k = 0; while (wait.length && performance.now() - t < 9) { const q = wait.shift()!; try { draw(q); } catch { done.set(q, ''); } k++; } if (k) ready.value++; if (wait.length) requestAnimationFrame(pump); else on = false; }
export function portrait(key: string): string { void ready.value; const p = done.get(key); if (p !== undefined) return p; if (!wait.includes(key)) { wait.push(key); if (!on) { on = true; requestAnimationFrame(pump); } } return ''; }
export const unitPic = (civ: number, line: Line, tier: number, uq: number) => portrait(`u|${CIVS[civ].id}|${line}|${Math.max(1, tier)}|${uq}`);
export const fieldPic = (civ: number, kind: string) => portrait(`f|${CIVS[civ].id}|${kind}`);
export const bldPic = (civ: number, type: string, age: number) => portrait(`b|${CIVS[civ].id}|${type}|${age}|0`);
