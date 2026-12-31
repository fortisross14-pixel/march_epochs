// Dev only: every building (or rare resource) side by side, seen from the angle and distance of play. /tools/sheet/?civ=england&age=4&cols=6&px=150&t=mill,mine or &rare=1
import * as THREE from 'three';
import { RARES } from '../../src/data/base';
import { BUILDINGS } from '../../src/data/buildings';
import { modelMaterial } from '../../src/render/mat';
import { buildingModel } from '../../src/render/models/buildings';
import { rare } from '../../src/render/models/nature';
import { unitModel } from '../../src/render/models/units';
const Q = new URLSearchParams(location.search), age = +(Q.get('age') ?? 4), civs = (Q.get('civ') ?? 'england').split(','), cols = +(Q.get('cols') ?? 7), px = +(Q.get('px') ?? 180), sp = +(Q.get('sp') ?? 2.1), lvl = +(Q.get('lvl') ?? 0);
const types = Q.get('t')?.split(',') ?? BUILDINGS.filter((b) => b.age <= age && b.id !== 'wall' && b.id !== 'gate' && b.id !== 'camp').map((b) => b.id), list = Q.has('rare') ? RARES.map((r) => () => rare(r.id)) : civs.flatMap((c) => types.map((t) => () => buildingModel(c, t, age, lvl, t === 'space' ? 4 : -1)));
const rows = Math.ceil(list.length / cols), W = cols * px, H = Math.ceil(rows * px * 0.86) + 20, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(+(Q.get('dpr') ?? 1)); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; document.body.append(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color('#93a052'); sc.add(new THREE.HemisphereLight('#ffe6e2', '#9a8468', 1.75)); const s = new THREE.DirectionalLight('#ffd6a0', 3.4); s.position.set(-14, 18, 10); s.castShadow = true; s.shadow.normalBias = 0.03; s.shadow.mapSize.set(4096, 4096); Object.assign(s.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 80 }); sc.add(s);
const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: '#8f9f4c' })); gr.rotation.x = -Math.PI / 2; gr.position.y = -0.01; gr.receiveShadow = true; sc.add(gr);
const mat = modelMaterial(), tilt = 0.86, vs = (rows * sp * Math.cos(tilt)) , zs = sp / Math.cos(tilt) * 0.86; void vs; let tri = 0; const tris: string[] = [];
const add = (g: THREE.BufferGeometry, x: number, z: number, k = 1) => { const m = new THREE.Mesh(g, mat); m.position.set(x, 0, z); m.scale.setScalar(k); m.castShadow = m.receiveShadow = true; sc.add(m); };
list.forEach((f, i) => { const g = f().geo(), n = g.index!.count / 3; tri += n; tris.push(`${Q.has('rare') ? RARES[i].id : types[i % types.length]}:${n}`); add(g, ((i % cols) - (cols - 1) / 2) * sp, (Math.floor(i / cols) - (rows - 1) / 2) * zs, Q.has('rare') ? 1.25 : 1); });
add(unitModel(civs[0], 'inf', age).geo(), -((cols - 1) / 2) * sp + sp * 0.42, -((rows - 1) / 2) * zs + 0.5);
const h = (rows * zs * Math.cos(tilt)) / 2 + 0.25, cam = new THREE.OrthographicCamera((-cols * sp) / 2, (cols * sp) / 2, ((cols * sp) / 2) * (H / W), (-(cols * sp) / 2) * (H / W), 0.1, 200); void h; cam.position.set(0, Math.cos(tilt) * 60 + 0.3, Math.sin(tilt) * 60); cam.lookAt(0, 0.3, 0); r.render(sc, cam); (window as unknown as { done: string }).done = `${tri} ${tris.join(' ')}`;
