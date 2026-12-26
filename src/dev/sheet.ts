// Contact sheet for looking at models while building them. Not part of the game.
import * as THREE from 'three';
import { Batch, modelMaterial, U } from '../render/mat';
import { animal, unitModel, transport } from '../render/models/units';
import { buildingModel, scaffold } from '../render/models/buildings';
import { rare, rock, ruin, lair, tree, type TreeKind } from '../render/models/nature';
import { CIVS } from '../data/civs';
import { RARES } from '../data/base';
import { BUILDINGS } from '../data/buildings';
import type { Line } from '../data/units';
import type { MB } from '../render/mb';
const q = new URLSearchParams(location.search), mode = q.get('m') ?? 'units', civ = q.get('civ') ?? 'england', age = +(q.get('age') ?? 4);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; document.body.append(r.domElement); document.body.style.margin = '0';
const sc = new THREE.Scene(); sc.background = new THREE.Color('#d9c6d8'); sc.add(new THREE.HemisphereLight('#ffe9e0', '#8f7f6a', 1.7)); const sun = new THREE.DirectionalLight('#ffd9a0', 3.2); sun.position.set(-6, 9, 5); sun.castShadow = true; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sc.add(sun);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8a95c' })); fl.receiveShadow = true; fl.position.y = -0.02; sc.add(fl);
const items: MB[] = []; let cols = 8, gap = 1;
const L: Line[] = ['inf', 'ranged', 'cav', 'siege', 'scout', 'general', 'settler', 'supply', 'ship'];
if (mode === 'units') { cols = 8; gap = 1.15; for (const l of L) for (let t = 1; t <= 8; t++) items.push(unitModel(civ, l, t, CIVS.find((c) => c.id === civ)!.units.findIndex((u) => u.line === l && u.tiers.includes(t)))); }
else if (mode === 'unique') { cols = 8; gap = 1.1; for (const c of CIVS) c.units.forEach((u, i) => items.push(unitModel(c.id, u.line, u.tiers[0], i))); }
else if (mode === 'close') { cols = 7; gap = 0.62; const at = (c: string, l: Line, t: number, u = -1) => items.push(unitModel(c, l, t, u)); at('rome', 'inf', 3, 0); at('greece', 'inf', 3, 0); at('norse', 'inf', 3, 0); at('egypt', 'ranged', 2); at('japan', 'inf', 4, 0); at('england', 'ranged', 4, 0); at('france', 'inf', 6, 1); at('aztec', 'inf', 2, 0); at('aztec', 'inf', 4, 1); at('inca', 'inf', 1); at('america', 'inf', 7, 1); at('china', 'inf', 8); at('mongols', 'cav', 3, 0); at('france', 'cav', 4, 0); }
else if (mode === 'tunic') { const lod = +(q.get('lod') ?? 0), from = +(q.get('from') ?? 0); cols = 8; gap = 0.8; for (const c of CIVS.slice(from, from + 8)) for (const t of [2, 3]) for (const [l, u] of [['inf', -1], ['sword', -1], ['ranged', -1], ['settler', t === 2 ? -3 : -1]] as [Line, number][]) items.push(unitModel(c.id, l, t, u, undefined, lod === 2, lod === 1)); }
else if (mode === 'moves') { cols = 1; gap = 7; }
else if (mode === 'air') { cols = 6; gap = 1.6; for (const t of [7, 8]) for (const l of ['fighter', 'bomber', 'nuke'] as Line[]) items.push(unitModel(civ, l, t, -1)); for (const t of [2, 4, 6, 8]) items.push(transport(t, '#d3423a')); }
else if (mode === 'blds') { cols = 7; gap = 2.1; for (const b of BUILDINGS) items.push(buildingModel(civ, b.id, Math.max(age, b.age), b.id === 'space' ? 4 : 1, 2)); }
else if (mode === 'cities') { cols = 5; gap = 3; for (const c of CIVS) items.push(buildingModel(c.id, 'city', age, 1)); }
else if (mode === 'temples') { cols = 7; gap = 1.7; for (const c of CIVS) items.push(buildingModel(c.id, 'temple', age, 1)); }
else if (mode === 'ages') { cols = 4; gap = 3; for (let a = 1; a <= 8; a++) items.push(buildingModel(civ, 'city', a, 1)); }
else { cols = 8; gap = 1.3; for (const t of ['oak', 'pine', 'palm', 'acacia', 'cactus', 'snowpine', 'bush', 'fern'] as TreeKind[]) items.push(tree(t)); for (const k of ['stone', 'ore', 'mountain', 'snowmountain', 'oil', 'pebble'] as const) items.push(rock(k)); items.push(ruin(), lair()); for (const x of RARES) items.push(rare(x.id)); items.push(unitModel(civ, 'beast', 1, -1), unitModel(civ, 'beast', 2, -1), animal('deer'), scaffold()); }
const mat = modelMaterial(); const rows = Math.ceil(items.length / cols); let tris = 0;
items.forEach((b, i) => { const g = b.geo(); tris += b.idx.length / 3; const n = g.attributes.position.count; g.setAttribute('iAnim', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.position.set((i % cols - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - (rows - 1) / 2) * gap); m.rotation.y = 0.45; sc.add(m); });
const w = cols * gap, h = rows * gap, cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.1, 200), d = Math.max(h * 0.86, w / cam.aspect) / 2 / Math.tan((10 * Math.PI) / 180) + 1; cam.position.set(0, d * 0.72, d * 0.69); cam.lookAt(0, 0.1, 0); U.uTime.value = 0.4; r.render(sc, cam); if (mode === 'moves') { // rows: spear, axe, bow, hammer, walk. columns: moments
  const lod = +(q.get('lod') ?? 0), M = new THREE.Matrix4(); cam.position.set(0, 3.4, 13); cam.lookAt(0, 1.75, 0); cam.fov = 21; cam.updateProjectionMatrix(); sc.background = new THREE.Color('#cfd8dc'); fl.visible = false;
  ([['inf', 2, -1], ['sword', 2, -1], ['ranged', 2, -1], ['settler', 2, -3], ['ranged', 2, -1]] as [Line, number, number][]).forEach(([l, t, u], r2) => { const b = new Batch(sc, unitModel(civ, l, t, u, undefined, lod === 2, lod === 1).geo(), mat, null); b.begin(); for (let i = 0; i < 9; i++) { const k = i / 8; M.makeRotationY(0.85).setPosition((i - 4) * 0.68, (4 - r2) * 0.72, 0); b.add(M, r2 === 4 ? k * 6.28 : 0, r2 === 4 ? 1 : 0, r2 === 4 ? 0 : r2 === 2 ? (i ? -Math.exp(-(i - 1) / 7 * 7) : 0) : r2 === 3 ? 1.001 + k * 0.99 : i ? k : 0, 0, 0, 0); } b.end(); }); r.render(sc, cam);
}
document.title = 'ready ' + tris / items.length;
