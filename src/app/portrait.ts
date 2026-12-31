// Pictures of the real 3D models for buttons. Drawn once each, a few per frame, then kept.
import { signal } from '@preact/signals';
import * as THREE from 'three';
import { CIVS } from '../data/civs';
import type { Line } from '../data/units';
import { modelMaterial } from '../render/mat';
import { buildingModel, wallScene } from '../render/models/buildings';
import { unitModel } from '../render/models/units';
export const ready = signal(0);
const done = new Map<string, string>(), wait: string[] = []; let r: THREE.WebGLRenderer | null = null, sc: THREE.Scene, cam: THREE.PerspectiveCamera, mat: THREE.Material, on = false; const S = 184;
/** Graphics cards sometimes drop a drawing area, and then draw nothing without a word. An empty picture is never kept: we start a new area and try again. */
const tries = new Map<string, number>(); class Blank extends Error {}
function drop() { const o = r; r = null; mat?.dispose(); try { o?.dispose(); o?.forceContextLoss(); } catch { /* already gone */ } }
const peek = document.createElement('canvas'); peek.width = peek.height = 16; const pk = peek.getContext('2d', { willReadFrequently: true });
function empty(c: HTMLCanvasElement) { if (!pk) return false; pk.clearRect(0, 0, 16, 16); pk.drawImage(c, 0, 0, 16, 16); const d = pk.getImageData(0, 0, 16, 16).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return false; return true; }
function init() {
  r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(S, S, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff0e6', '#9a8468', 2)); const s = new THREE.DirectionalLight('#ffdcae', 3.3); s.position.set(-3, 4, 3.4); s.castShadow = true; s.shadow.normalBias = 0.02; s.shadow.bias = -0.0008; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); sc.add(s); const rim = new THREE.DirectionalLight('#b9c8ff', 0.9); rim.position.set(3, 2, -3); sc.add(rim); cam = new THREE.PerspectiveCamera(22, 1, 0.05, 60); mat = modelMaterial();
}
function draw(key: string) {
  if (r?.getContext().isContextLost()) drop(); if (!r) init(); const [k, civ, a, b, c] = key.split('|'), m = k === 'u' ? unitModel(civ, a as Line, +b, +c) : k === 'w' ? wallScene(civ, a, +b) : buildingModel(civ, a, +b, a === 'space' ? 4 : a === 'city' ? 1 : 0, 0); const g = m.geo(), n = g.attributes.position.count; void n;
  const me = new THREE.Mesh(g, mat); me.castShadow = me.receiveShadow = true; sc.add(me); g.computeBoundingBox(); const bb = g.boundingBox!, ct = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); let rad = Math.max(sz.y * 0.62, Math.hypot(sz.x, sz.z) * 0.44) * (k === 'u' ? 1.02 : 0.92);
  const foot = k === 'u' && (a === 'inf' || a === 'sword' || a === 'ranged' || a === 'settler' || a === 'eng' || a === 'guer' || a === 'para' || a === 'spy' || (a === 'scout' && +b === 1)); if (foot) { const top = Math.max(0.52, Math.min(bb.max.y, 0.74)); ct.set(0.0, top / 2 - 0.005, 0.03); rad = top * 0.6; } if (a === 'general') { const top = Math.min(bb.max.y, 0.86); ct.set(0, top * 0.72, 0.04); rad = top * 0.42; } const el = k === 'u' ? (foot ? 0.2 : 0.42) : 0.62, az = k === 'u' ? 0.55 : 0.5, d = rad / Math.tan((11 * Math.PI) / 180); cam.position.set(ct.x + Math.sin(az) * Math.cos(el) * d, ct.y + Math.sin(el) * d, ct.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(ct); r!.setClearColor(0, 0); r!.render(sc, cam); const bad = r!.getContext().isContextLost() || empty(r!.domElement), url = bad ? '' : r!.domElement.toDataURL('image/webp', 0.9); sc.remove(me); g.dispose(); if (bad) throw new Blank(); done.set(key, url);
}
const held = new Set<string>(); // waiting for another try
const start = () => { if (!on) { on = true; requestAnimationFrame(pump); } };
function again(q: string) {
  const n = (tries.get(q) ?? 0) + 1; tries.set(q, n); drop();
  if (n > 4) { done.set(q, ''); setTimeout(() => { done.delete(q); tries.delete(q); ready.value++; }, 20000); return; } // show the plain symbol, and try afresh later
  held.add(q); setTimeout(() => { held.delete(q); wait.push(q); start(); }, 200 * n * n);
}
function pump() { const t = performance.now(); let k = 0; while (wait.length && performance.now() - t < 9) { const q = wait.shift()!; try { draw(q); tries.delete(q); } catch (e) { if (e instanceof Blank) { again(q); k++; break; } done.set(q, ''); } k++; } if (k) ready.value++; if (wait.length) requestAnimationFrame(pump); else on = false; }
export function portrait(key: string): string { void ready.value; const p = done.get(key); if (p !== undefined) return p; if (!wait.includes(key) && !held.has(key)) { wait.push(key); start(); } return ''; }
export const unitPic = (civ: number, line: Line, tier: number, uq: number) => portrait(`u|${CIVS[civ].id}|${line}|${Math.max(1, tier)}|${uq}`);
export const bldPic = (civ: number, type: string, age: number) => portrait(`b|${CIVS[civ].id}|${type}|${age}|0`);
export const wallPic = (civ: number, type: string, lv: number) => portrait(`w|${CIVS[civ].id}|${type}|${lv}|0`);
