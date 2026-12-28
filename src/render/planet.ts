// The planet: terrain, sea, mist over the unknown, forests and rocks, borders, sky and clouds.
import * as THREE from 'three';
import type { Game } from '../sim/game';
import { DESERT, F_GAME, F_OIL, F_ORE, F_ROCK, F_RUIN, F_TREES, GRASS, ICE, JUNGLE, SAVANNA, SHALLOW, STEPPE, TAIGA, TUNDRA, WOODS } from '../sim/world';
import { disc } from '../sim/geo';
import { hash } from '../sim/rng';
import { RARES } from '../data/base';
import { CELL_GLSL, U, modelDepth, modelMaterial } from './mat';
import { grass, cloud, lair, rare, rock, ruin, tree, type TreeKind } from './models/nature';
import type { MB } from './mb';

/** Trunk or rock width by model, and tree sizes: a grown tree is about three times a man. */
const BULK: Record<string, number> = { oak: 0.07, pine: 0.09, snowpine: 0.09, palm: 0.06, acacia: 0.06, cactus: 0.12, stone: 0.36, ore: 0.37, rare: 0.34, mt: 0.62, mtS: 0.62, lair: 0.45 };
const TALL: Partial<Record<TreeKind, number>> = { oak: 1.25, pine: 1.2, snowpine: 1.15, palm: 1.12, acacia: 1.4, cactus: 1.2, bush: 0.85, fern: 0.95 };
export const LIFT = 1; // elevation scale
const COL: Record<number, string> = { [GRASS]: '#93a943', [WOODS]: '#7c9a3f', [JUNGLE]: '#5f9142', [SAVANNA]: '#bfa84c', [STEPPE]: '#b3ab5e', [DESERT]: '#e2bd78', [TAIGA]: '#86995a', [TUNDRA]: '#b3b093', [ICE]: '#eef3f6' };
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export class Planet {
  root = new THREE.Group(); R: number; cells: THREE.DataTexture; private vis: Float32Array; private data: Uint8Array; private W: number;
  private borders: THREE.Mesh | null = null; private clouds: { m: THREE.InstancedMesh; axis: THREE.Vector3; pos: THREE.Vector3; s: number; sp: number }[] = [];
  private chunks: { c: THREE.Vector3; m: THREE.Object3D[] }[] = []; private snowT = -1; plantMat = modelMaterial('plant'); plantDep = modelDepth('plant'); private featAt: Uint8Array; private shade: Uint8Array;
  sky!: THREE.Mesh; glow!: THREE.Mesh; water!: THREE.ShaderMaterial; ground!: THREE.MeshLambertMaterial; private revealAll = false;
  constructor(public g: Game) {
    const w = g.w; this.R = w.R; this.W = Math.ceil(Math.sqrt(w.n)); this.data = new Uint8Array(this.W * this.W * 4); this.vis = new Float32Array(w.n); this.featAt = w.feat.slice(); this.shade = new Uint8Array(w.n);
    this.cells = new THREE.DataTexture(this.data, this.W, this.W, THREE.RGBAFormat); this.cells.magFilter = this.cells.minFilter = THREE.NearestFilter; U.uCells.value = this.cells; U.uCellsW.value = this.W;
    this.terrain(); this.sea(); this.nature(); this.skyAndSpace(); this.makeClouds(); this.snap(); this.drawBorders(); this.drawRoads();
  }
  /** Ground height above sea level at a direction (0 at sea), from the cell under it and its neighbours. */
  height(x: number, y: number, z: number, c: number): number {
    const { p, nb } = this.g.w.geo, e = this.g.w.elev, R = this.R; let s = 0, t = 0;
    for (let k = -1; k < 6; k++) { const m = k < 0 ? c : nb[c * 6 + k]; if (m < 0) continue; const dx = (p[m * 3] - x) * R, dy = (p[m * 3 + 1] - y) * R, dz = (p[m * 3 + 2] - z) * R, d = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy + dz * dz) / 1.15), q = d * d; s += e[m] * q; t += q; }
    return t > 0 ? (s / t) * LIFT : e[c] * LIFT;
  }
  private terrain() {
    const { geo, elev, biome, rough, coast } = this.g.w, { p, tri, n } = geo, R = this.R;
    const mats = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); this.ground = mats;
    mats.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aC; attribute float aH; varying float vVis; varying float vSnow; varying float vH; varying vec3 vP; ${CELL_GLSL}`)
        .replace('#include <begin_vertex>', `vec4 c0 = cellAt(aC.x), c1 = cellAt(aC.y); vec4 cc = (c0 + c1) * 0.5; vVis = cc.r; vSnow = cc.g; vH = aH; vP = position; vec3 up = normalize(position); vec3 transformed = up * (length(position) - aH + mix(0.12, aH, smoothstep(0.15, 0.5, cc.r)));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vVis; varying float vSnow; varying float vH; varying vec3 vP; uniform vec3 uMist; uniform float uTime; ${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float nA = vn(vP * 1.7), nB = vn(vP * 6.5), nC = vn(vP * 0.45);
          diffuseColor.rgb *= 0.86 + nA * 0.16 + nB * 0.1 + nC * 0.08;
          float sand = 1.0 - smoothstep(0.055, 0.1, vH + (nA - 0.5) * 0.05); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.68, 0.42) * (0.92 + nB * 0.14), sand);
          float wet = 1.0 - smoothstep(-0.02, 0.03, vH); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.4, 0.28), wet * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), smoothstep(0.15, 0.6, vSnow + (nA - 0.5) * 0.35) * (1.0 - sand * 0.6) * 0.92);`)
        .replace('#include <opaque_fragment>', `
          float grey = dot(outgoingLight, vec3(0.33)); outgoingLight = mix(outgoingLight, vec3(grey) * vec3(0.62, 0.66, 0.82), (1.0 - smoothstep(0.6, 0.95, vVis)) * 0.5);
          float mn = vn(vP * 0.9 + vec3(uTime * 0.05, 0.0, uTime * 0.03)) * 0.6 + vn(vP * 2.4 - vec3(uTime * 0.07)) * 0.4;
          vec3 mist = uMist * (0.72 + mn * 0.5);
          outgoingLight = mix(mist, outgoingLight, smoothstep(0.18, 0.5, vVis + (mn - 0.5) * 0.22 * step(vVis, 0.49)));
          #include <opaque_fragment>`);
    };
    // Colour per cell, then split each triangle in four for softer coasts.
    const cc = new Float32Array(n * 3), k = new THREE.Color(), rk = new THREE.Color('#9b8771'), hi = new THREE.Color('#c0ab90'), sn = new THREE.Color('#f4f7f9'), sea = new THREE.Color('#b9a468');
    for (let i = 0; i < n; i++) {
      if (elev[i] <= 0) k.copy(sea); else { k.set(COL[biome[i]] ?? '#93a943'); const r = hash(i); k.offsetHSL((r - 0.5) * 0.02, (r - 0.5) * 0.06, (hash(i * 7 + 1) - 0.5) * 0.05); if (rough[i] === 1) k.lerp(rk, 0.55); if (rough[i] === 2) { k.copy(rk).lerp(hi, Math.min(1, elev[i] - 1)); if (elev[i] > 1.75 || Math.abs(p[i * 3 + 1]) > 0.72) k.lerp(sn, 0.85); } }
      if (coast[i]) k.lerp(sea, 0.12); cc[i * 3] = k.r; cc[i * 3 + 1] = k.g; cc[i * 3 + 2] = k.b;
    }
    // group triangles into patches so far sides can be skipped
    const seeds: THREE.Vector3[] = []; const NP = 90; for (let i = 0; i < NP; i++) { const y = 1 - (2 * (i + 0.5)) / NP, a = i * 2.39996, q = Math.sqrt(1 - y * y); seeds.push(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)); }
    const cellSeed = new Int16Array(n); for (let i = 0; i < n; i++) { let b = 0, bd = -2; for (let s = 0; s < NP; s++) { const v = seeds[s], d = v.x * p[i * 3] + v.y * p[i * 3 + 1] + v.z * p[i * 3 + 2]; if (d > bd) { bd = d; b = s; } } cellSeed[i] = b; }
    const buckets: number[][] = seeds.map(() => []); for (let t = 0; t < tri.length; t += 3) buckets[cellSeed[tri[t]]].push(t);
    buckets.forEach((list, s) => {
      if (!list.length) return;
      const vid = new Map<number, number>(), pos: number[] = [], nor: number[] = [], col: number[] = [], ac: number[] = [], ah: number[] = [], ix: number[] = [];
      const vert = (a: number, b: number) => {
        const key = a < b ? a * n + b : b * n + a; let v = vid.get(key); if (v !== undefined) return v;
        v = pos.length / 3; vid.set(key, v);
        let x = p[a * 3] + p[b * 3], y = p[a * 3 + 1] + p[b * 3 + 1], z = p[a * 3 + 2] + p[b * 3 + 2]; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
        let h = (elev[a] + elev[b]) / 2; const j = hash((a + b) * 31 + a * b); if (a !== b) { h += (j - 0.5) * (h > 0.7 ? 0.5 : h < 0.12 ? 0.16 : 0.05); if (elev[a] > 0 !== elev[b] > 0) h = (j - 0.45) * 0.2; }
        const d = R + h * LIFT; pos.push(x * d, y * d, z * d); nor.push(x, y, z); for (let q = 0; q < 3; q++) col.push((cc[a * 3 + q] + cc[b * 3 + q]) / 2); ac.push(a, b); ah.push(h * LIFT); return v;
      };
      for (const t of list) { const a = tri[t], b = tri[t + 1], c = tri[t + 2]; if (elev[a] < -0.9 && elev[b] < -0.9 && elev[c] < -0.9) { ix.push(vert(a, a), vert(b, b), vert(c, c)); continue; } const ab = vert(a, b), bc = vert(b, c), ca = vert(c, a), A = vert(a, a), B = vert(b, b), C = vert(c, c); ix.push(A, ab, ca, ab, B, bc, ca, bc, C, ab, bc, ca); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(ah, 1)); g.setIndex(ix);
      const m = new THREE.Mesh(g, mats); m.receiveShadow = true; m.castShadow = false; this.root.add(m); this.chunks[s] = { c: seeds[s], m: [m] };
    });
    this.cellSeed = cellSeed;
  }
  private cellSeed!: Int16Array;
  private sea() {
    const { geo, elev } = this.g.w, { p, tri, n } = geo, R = this.R, pos: number[] = [], dep: number[] = [], ac: number[] = [], ix: number[] = [], id = new Int32Array(n).fill(-1);
    const v = (i: number) => { if (id[i] < 0) { id[i] = dep.length; pos.push(p[i * 3] * R, p[i * 3 + 1] * R, p[i * 3 + 2] * R); dep.push(-elev[i]); ac.push(i); } return id[i]; };
    for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2]; if (Math.min(elev[a], elev[b], elev[c]) < 0.2) ix.push(v(a), v(b), v(c)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 1)); g.setIndex(ix);
    this.water = new THREE.ShaderMaterial({
      transparent: true, uniforms: { ...U, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, fog: true,
      vertexShader: `attribute float aD, aC; varying float vD, vVis; varying vec3 vP, vW; ${CELL_GLSL}\n#include <common>\n#include <fog_pars_vertex>\nvoid main(){ vD = aD; vVis = cellAt(aC).r; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vW = position; gl_Position = projectionMatrix * mvPosition; \n#include <fog_vertex>\n}`,
      fragmentShader: `uniform float uTime, uFar; uniform vec3 uMist, uSun; varying float vD, vVis; varying vec3 vP, vW; ${NOISE}\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){
        vec3 up = normalize(vP), V = normalize(cameraPosition - vW); float t = uTime;
        float n1 = vn(vP * 2.2 + vec3(t * 0.25, 0.0, t * 0.18)), n2 = vn(vP * 5.0 - vec3(t * 0.4, t * 0.2, 0.0)), n3 = vn(vP * 0.5);
        float d = clamp(vD / 1.9, 0.0, 1.0);
        vec3 col = mix(vec3(0.20, 0.60, 0.62), vec3(0.055, 0.25, 0.40), smoothstep(0.08, 0.75, d + (n3 - 0.5) * 0.18));
        col = mix(col, vec3(0.42, 0.78, 0.72), 1.0 - smoothstep(0.0, 0.22, vD));
        vec3 N = normalize(up + (vec3(n1, n2, n1 * n2 * 2.0) - 0.5) * mix(0.17, 0.05, uFar));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0); float sun = max(dot(up, uSun), 0.0);
        col *= 0.42 + 0.75 * smoothstep(-0.1, 0.7, sun); col = mix(col, vec3(0.98, 0.78, 0.68), fres * 0.5);
        vec3 H = normalize(uSun + V); col += vec3(1.0, 0.85, 0.6) * pow(max(dot(N, H), 0.0), 140.0) * 1.3;
        float crest = smoothstep(0.74, 0.8, n1 * 0.55 + n2 * 0.5) * (1.0 - uFar) * 0.25; col += crest;
        float w = sin(vD * 26.0 + t * 1.5 + n1 * 5.0), foam = smoothstep(0.35, 0.8, w) * (1.0 - smoothstep(0.02, 0.3, vD)) + (1.0 - smoothstep(-0.01, 0.045, vD + (n2 - 0.5) * 0.06)); col = mix(col, vec3(1.0, 0.97, 0.92), clamp(foam, 0.0, 1.0) * 0.72);
        float a = mix(0.72, 0.97, smoothstep(0.0, 0.5, vD)); a = max(a, clamp(foam, 0.0, 1.0) * 0.8);
        float gr = dot(col, vec3(0.33)); col = mix(col, vec3(gr) * vec3(0.62, 0.7, 0.9), (1.0 - smoothstep(0.6, 0.95, vVis)) * 0.45);
        float mn = vn(vP * 0.9 + vec3(t * 0.05, 0.0, t * 0.03)) * 0.6 + vn(vP * 2.4 - vec3(t * 0.07)) * 0.4; float m = smoothstep(0.18, 0.5, vVis + (mn - 0.5) * 0.22 * step(vVis, 0.49));
        col = mix(uMist * (0.72 + mn * 0.5) * (0.45 + 0.7 * smoothstep(-0.2, 0.7, sun)), col, m); a = mix(1.0, a, m);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    });
    const m = new THREE.Mesh(g, this.water); m.renderOrder = 1; m.frustumCulled = false; this.root.add(m);
  }
  private small = new Set<THREE.Object3D>(); private oil: THREE.Object3D[] = []; private oilOn = false;
  /** Black seeps mean nothing until somebody has a use for oil. */
  showOil(on: boolean) { if (on === this.oilOn) return; this.oilOn = on; for (const o of this.oil) o.visible = on; }
  get oilSeen() { return this.oilOn; }
  private nature() {
    const w = this.g.w, { p } = w.geo, R = this.R; const solid: [number, number, number, number][] = []; const lots = new Map<string, { mb: () => MB; by: Map<number, number[]> }>();
    const put = (key: string, mb: () => MB, c: number, dx: number, dz: number, s: number, ry: number, sink = 0, tall = 1) => { let l = lots.get(key); if (!l) lots.set(key, (l = { mb, by: new Map() })); const k = this.cellSeed[c]; let a = l.by.get(k); if (!a) l.by.set(k, (a = [])); a.push(c, dx, dz, s, ry, sink, tall); const bulk = BULK[/^[a-z]+S?/.exec(key)![0]]; if (bulk && w.land[c] >= 0) solid.push([c, dx, dz, bulk * s]); };
    for (let i = 0; i < w.n; i++) {
      const f = w.feat[i], b = w.biome[i], h = (k: number) => hash(i * 13 + k);
      if (w.land[i] < 0) { if (w.rare[i] >= 0) { const r = w.rare[i]; put('rare' + r, () => rare(RARES[r].id), i, 0, 0, 1.25, h(3) * 6.28); } continue; }
      if (w.rough[i] === 2) { if (h(1) < 0.8) { const snow = w.elev[i] > 1.35 || b === TAIGA || b === TUNDRA || b === ICE; const mv = Math.floor(h(9) * 3); put((snow ? 'mtS' : 'mt') + mv, () => rock(snow ? 'snowmountain' : 'mountain', mv), i, (h(2) - 0.5) * 0.35, (h(3) - 0.5) * 0.35, 0.9 + h(4) * 0.36, h(5) * 6.28, 0.12, 1.6 + h(6) * 0.35); } continue; }
      if (w.rare[i] >= 0) { const r = w.rare[i]; put('rare' + r, () => rare(RARES[r].id), i, 0, 0, 1.25, h(3) * 6.28); continue; }
      const kinds: TreeKind[] = b === JUNGLE ? ['palm', 'oak', 'fern'] : b === SAVANNA ? ['acacia', 'acacia', 'bush'] : b === DESERT ? ['palm', 'cactus'] : b === TAIGA ? ['pine', 'snowpine'] : b === TUNDRA || b === ICE ? ['snowpine'] : b === STEPPE ? ['oak', 'bush'] : ['oak', 'oak', 'pine'];
      if (f === F_TREES) { const k = b === SAVANNA || b === STEPPE ? 2 : 2 + (h(1) > 0.4 ? 1 : 0); for (let j = 0; j < k; j++) { const a = (j / k) * 6.283 + h(j) * 1.2, r = j === 0 ? 0.05 : 0.3 + h(j + 20) * 0.22, t = kinds[Math.floor(h(j + 40) * kinds.length)], v = h(j + 50) > 0.5 ? 1 : 0; put(t + (t === 'oak' || t === 'palm' ? v : ''), () => tree(t, v), i, Math.sin(a) * r, Math.cos(a) * r, TALL[t]! * (0.82 + h(j + 60) * 0.36), h(j + 70) * 6.28, 0, t === 'oak' || t === 'acacia' ? 1.18 : 1.1); } }
      else if (f === F_ROCK) put('stone', () => rock('stone'), i, 0, 0, 1.02 + h(2) * 0.3, h(3) * 6.28);
      else if (f === F_ORE) put('ore', () => rock('ore'), i, 0, 0, 1.02 + h(2) * 0.3, h(3) * 6.28);
      else if (f === F_OIL) put('oil', () => rock('oil'), i, 0, 0, 1.1, h(3) * 6.28);
      else if (f === F_RUIN) put('ruin', ruin, i, 0, 0, 1, h(3) * 6.28);
      else if (f !== F_GAME && w.rough[i] === 0) { // a little life between things
        if (b !== ICE) { const gc = b === DESERT ? '#c2a552' : b === SAVANNA || b === STEPPE ? '#c4ac48' : b === TUNDRA || b === TAIGA ? '#8f9a5c' : '#86a63c'; for (let j = 0; j < 2; j++) if (h(j + 80) < (b === DESERT ? 0.25 : 0.6)) put('grass' + gc, () => grass(gc), i, (h(j + 83) - 0.5) * 0.9, (h(j + 86) - 0.5) * 0.9, 0.9 + h(j + 89) * 0.7, h(j + 92) * 6.28); }
        if (h(5) < 0.045 && b !== DESERT && b !== ICE) put('bush', () => tree('bush'), i, (h(6) - 0.5) * 0.7, (h(7) - 0.5) * 0.7, 0.55 + h(8) * 0.4, h(9) * 6.28);
        else if (h(5) < 0.075) put('pebble', () => rock('pebble'), i, (h(6) - 0.5) * 0.7, (h(7) - 0.5) * 0.7, 0.8 + h(8) * 0.5, h(9) * 6.28);
        else if (h(5) < 0.085 && (b === DESERT || b === GRASS || b === SAVANNA)) { const t: TreeKind = b === DESERT ? 'cactus' : b === SAVANNA ? 'acacia' : 'oak'; put(t + (t === 'oak' ? '0' : ''), () => tree(t), i, (h(6) - 0.5) * 0.6, (h(7) - 0.5) * 0.6, (0.8 + h(8) * 0.3) * TALL[t]!, h(9) * 6.28); }
      }
    }
    for (const c of w.lairs) put('lair', lair, c, 0, 0, 1.1, hash(c) * 6.28); this.place(solid);
    const up = new THREE.Vector3(), q = new THREE.Quaternion(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), B = new THREE.Matrix4();
    for (const [key, l] of lots) {
      const base = l.mb().geo(); if (!/^(oak|pine|snowpine|palm|acacia|bush|fern|grass)/.test(key)) { const f = base.attributes.aData; for (let i = 0; i < f.count; i++) f.setX(i, 1); } // stone does not sway
      for (const [s, a] of l.by) {
        const g = base.clone(); for (const k of ['position', 'normal', 'color', 'aData']) g.setAttribute(k, base.attributes[k]); g.deleteAttribute('aPivot');
        const N = a.length / 7, im = new THREE.InstancedMesh(g, this.plantMat, N), ic = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          const [c, dx, dz, sc, ry, sink, tall] = a.slice(i * 7, i * 7 + 7); up.set(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]); t1.set(0, 1, 0).cross(up); if (t1.lengthSq() < 1e-3) t1.set(1, 0, 0).cross(up); t1.normalize(); t2.copy(t1).cross(up);
          const P = up.clone().addScaledVector(t1, dx / R).addScaledVector(t2, dz / R).normalize(), h = Math.max(w.land[c] < 0 ? -0.05 : 0.03, this.height(P.x, P.y, P.z, c)) - 0.02 - sink;
          B.makeBasis(t1, up, t2.clone()); q.setFromRotationMatrix(B); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)); m4.compose(P.multiplyScalar(R + h), q, new THREE.Vector3(sc, sc * tall, sc)); im.setMatrixAt(i, m4); ic[i] = c;
        }
        g.setAttribute('iCell', new THREE.InstancedBufferAttribute(ic, 1)); im.customDepthMaterial = this.plantDep; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.root.add(im); if (/^(grass|pebble|bush|fern)/.test(key)) { im.castShadow = key[0] !== 'g'; this.small.add(im); } if (key === 'oil') { im.visible = this.oilOn; this.oil.push(im); } this.chunks[s]?.m.push(im);
      }
    }
  }
  /** Things nobody can walk through: per cell, where they stand (three numbers each) and how wide they are. */
  private solids = new Map<number, number[]>();
  private place(solid: [number, number, number, number][]) {
    const { p } = this.g.w.geo, up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
    for (const [c, dx, dz, r] of solid) { up.set(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]); t1.set(0, 1, 0).cross(up); if (t1.lengthSq() < 1e-3) t1.set(1, 0, 0).cross(up); t1.normalize(); t2.copy(t1).cross(up); up.addScaledVector(t1, dx / this.R).addScaledVector(t2, dz / this.R).normalize(); let l = this.solids.get(c); if (!l) this.solids.set(c, (l = [])); l.push(up.x, up.y, up.z, r); }
  }
  /** How far someone at P, facing H, must step aside (sideways, in world units) to clear trunks, rocks, mountains and houses near cell c.
      Depends only on where they are, so a person walking past curves smoothly around. */
  aside(P: THREE.Vector3, H: THREE.Vector3, c: number, wide: number, houses = true): number {
    const g = this.g, { nb, p } = g.w.geo, R = this.R, sx = P.y * H.z - P.z * H.y, sy = P.z * H.x - P.x * H.z, sz = P.x * H.y - P.y * H.x, sl = Math.hypot(sx, sy, sz) || 1, hl = Math.hypot(H.x, H.y, H.z) || 1; let off = 0;
    for (let pass = 0; pass < 2; pass++) for (let k = -1; k < 6; k++) {
      const m = k < 0 ? c : nb[c * 6 + k]; if (m < 0) continue;
      const push = (x: number, y: number, z: number, r: number) => {
        const dx = (P.x - x) * R, dy = (P.y - y) * R, dz = (P.z - z) * R, a = Math.abs((dx * H.x + dy * H.y + dz * H.z) / hl), side = (dx * sx + dy * sy + dz * sz) / sl + off, q = (r + wide) * 1.06, t = a / (q * 1.75); if (t >= 1) return;
        const need = q * (1 - t * t * (3 - 2 * t)); if (Math.abs(side) < need) off += (side < 0 ? -need : need) - side;
      };
      if (g.bAt[m] > 0) { if (!g.wall[m] && houses && g.w.land[m] >= 0) { const b = g.blds.get(g.bAt[m]); if (b) push(p[m * 3], p[m * 3 + 1], p[m * 3 + 2], b.type === 'city' ? 1.12 : b.type === 'farm' ? 0.2 : 0.55); } continue; }
      if (this.gone(m)) continue; const l = this.solids.get(m); if (l) for (let i = 0; i < l.length; i += 4) push(l[i], l[i + 1], l[i + 2], l[i + 3]);
    }
    return Math.max(-1.3, Math.min(1.3, off));
  }
  /** Someone is under the trees here: the leaves turn see-through. */
  under(c: number, cam: THREE.Vector3) { const w = this.g.w, { nb, p } = w.geo, x = p[c * 3], y = p[c * 3 + 1], z = p[c * 3 + 2], l = cam.length(), d = (cam.x * x + cam.y * y + cam.z * z) / l; for (let k = -1; k < 6; k++) { const m = k < 0 ? c : nb[c * 6 + k]; if (m < 0 || w.feat[m] !== F_TREES) continue; if (k >= 0 && ((p[m * 3] - x) * cam.x + (p[m * 3 + 1] - y) * cam.y + (p[m * 3 + 2] - z) * cam.z) / l * this.R < 0.55 * Math.sqrt(Math.max(0, 1 - d * d))) continue; this.shade[m] = 1; } } // only the trees between them and the eye
  private skyAndSpace() {
    const R = this.R;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(R * 14, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uUp: U.uFocus, uFar: U.uFar, uSun: U.uSun, uTime: U.uTime }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uUp, uSun; uniform float uFar, uTime; varying vec3 vD; ${NOISE} void main(){ vec3 d = normalize(vD); float h = dot(d, uUp); vec3 sky = mix(vec3(1.0, 0.80, 0.64), vec3(0.70, 0.62, 0.83), smoothstep(-0.25, 0.25, h)); sky = mix(sky, vec3(0.45, 0.50, 0.80), smoothstep(0.2, 0.9, h)); sky += vec3(1.0, 0.7, 0.4) * pow(max(dot(d, uSun), 0.0), 8.0) * 0.35;
        vec3 sc = d * 190.0, sf = fract(sc) - 0.5; float s = step(0.9965, h31(floor(sc))) * (0.4 + 0.6 * h31(floor(sc) + 3.0)) * smoothstep(0.34, 0.05, length(sf)); float neb = vn(d * 2.5) * vn(d * 5.0 + 4.0); vec3 space = mix(vec3(0.045, 0.05, 0.11), vec3(0.20, 0.12, 0.27), neb * 1.5) + s; gl_FragColor = vec4(mix(sky, space, smoothstep(0.1, 0.75, uFar)), 1.0);
        #include <colorspace_fragment>
      }` }));
    this.sky.renderOrder = -10; this.root.add(this.sky);
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSun: U.uSun, uFar: U.uFar }, vertexShader: 'varying vec3 vN, vW; void main(){ vN = normalize(position); vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uSun; uniform float uFar; varying vec3 vN, vW; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(clamp(dot(-vN, V) * 1.9, 0.0, 1.0), 3.2); float s = 0.35 + 0.75 * smoothstep(-0.5, 0.8, dot(vN, uSun)); gl_FragColor = vec4(mix(vec3(0.55, 0.62, 1.0), vec3(1.0, 0.76, 0.6), smoothstep(-0.1, 0.9, dot(vN, uSun))) * f * s * uFar * 0.95, 1.0); }` }));
    this.glow.renderOrder = -5; this.root.add(this.glow);
  }
  private makeClouds() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false }); mat.fog = false;
    for (let v = 0; v < 2; v++) {
      const g = cloud(v).geo(), N = Math.round(this.R * 0.75), m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.renderOrder = 3; this.root.add(m);
      for (let i = 0; i < N; i++) { const r = (k: number) => hash(i * 17 + v * 991 + k), y = r(1) * 1.7 - 0.85, a = r(2) * 6.283, q = Math.sqrt(1 - y * y); this.clouds.push({ m, axis: new THREE.Vector3(r(5) * 0.4 - 0.2, 1, r(6) * 0.4 - 0.2).normalize(), pos: new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), s: 0.75 + r(3) * 1.1, sp: 0.0025 + r(4) * 0.003 }); }
    }
  }
  /** Visibility, snow and cleared woods per cell. Called a few times a second, eased. */
  private targets(i: number) { const g = this.g; return this.revealAll ? 1 : g.seen[i] ? 1 : g.explored[g.me][i] ? 0.6 : 0; }
  snap() { for (let i = 0; i < this.g.w.n; i++) this.vis[i] = this.targets(i); this.write(1); }
  reveal() { this.revealAll = true; }
  write(dt: number) {
    const g = this.g, w = g.w, k = Math.min(1, dt * 3.2), d = this.data, snow = Math.abs(g.t - this.snowT) > 1; if (snow) this.snowT = g.t;
    for (let i = 0; i < w.n; i++) {
      const v = this.vis[i], t = this.targets(i); if (v !== t) { this.vis[i] = Math.abs(t - v) < 0.01 ? t : v + (t - v) * k; d[i * 4] = this.vis[i] * 255; } else d[i * 4] = v * 255;
      if (snow) d[i * 4 + 1] = Math.min(255, (w.land[i] >= 0 || w.elev[i] > -0.4 ? g.winterAt(i) : 0) * 255);
      d[i * 4 + 2] = this.gone(i) ? 255 : 0; const z = d[i * 4 + 3], zt = this.shade[i] * 255; if (z !== zt) d[i * 4 + 3] = z < zt ? Math.min(zt, z + 60) : Math.max(zt, z - 40);
    }
    this.shade.fill(0);
    this.cells.needsUpdate = true;
  }
  private gone(i: number) { const f = this.featAt[i]; return this.g.bAt[i] > 0 && this.g.w.rough[i] < 2 || (f !== this.g.w.feat[i] && (f === F_TREES || f === F_ROCK || f === F_RUIN)); }
  visAt(c: number) { return this.vis[c]; }

  drawBorders() {
    const g = this.g, { nb, p } = g.w.geo, R = this.R, pos: number[] = [], col: number[] = [], ac: number[] = [], k = new THREE.Color(); if (this.borders) { this.root.remove(this.borders); this.borders.geometry.dispose(); }
    const el = (c: number) => Math.max(0.03, g.w.elev[c] * LIFT);
    const mid = (a: number, b: number, c: number): [number, number, number, number] => { let x = p[a * 3] + p[b * 3] + p[c * 3], y = p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1], z = p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]; const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, (el(a) + el(b) + el(c)) / 3]; };
    const lerp = (v: number[], c: number, t: number): [number, number, number, number] => [v[0] + (p[c * 3] - v[0]) * t, v[1] + (p[c * 3 + 1] - v[1]) * t, v[2] + (p[c * 3 + 2] - v[2]) * t, v[3] + (el(c) - v[3]) * t];
    for (let c = 0; c < g.w.n; c++) {
      const o = g.owner[c]; if (o < 0) continue; let cnt = 0; for (let e = 0; e < 6; e++) if (nb[c * 6 + e] >= 0) cnt++;
      for (let e = 0; e < cnt; e++) {
        const m = nb[c * 6 + e]; if (g.owner[m] === o) continue; const prev = nb[c * 6 + ((e + cnt - 1) % cnt)], next = nb[c * 6 + ((e + 1) % cnt)]; k.set(g.civ(o).color);
        const A = mid(c, m, prev), B = mid(c, m, next), pts = [lerp(A, c, 0.05), lerp(B, c, 0.05), lerp(B, c, 0.17), lerp(A, c, 0.17), lerp(B, c, 0.55), lerp(A, c, 0.55)], quad = (q: number[], al: number[]) => { for (const [i, z] of [[0, 0], [1, 1], [2, 2], [0, 0], [2, 2], [3, 3]]) { const v = pts[q[i]], h = R + v[3] + 0.045; pos.push(v[0] * h, v[1] * h, v[2] * h); col.push(k.r, k.g, k.b, al[z]); ac.push(c); } };
        quad([0, 1, 2, 3], [0.95, 0.95, 0.95, 0.95]); quad([3, 2, 4, 5], [0.42, 0.42, 0, 0]);
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 1));
    this.borders = new THREE.Mesh(geo, (this.bMat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, uniforms: U, vertexShader: `attribute float aC; varying vec4 vC; ${CELL_GLSL} void main(){ vC = color; vC.a *= smoothstep(0.35, 0.6, cellAt(aC).r); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z -= 0.0006 * gl_Position.w; }`, fragmentShader: `varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * 1.15, vC.a); \n#include <colorspace_fragment>\n }` })));
    this.borders.renderOrder = 2; this.borders.frustumCulled = false; this.root.add(this.borders);
  }
  private roads: THREE.Mesh | null = null;
  /** Roads follow the ground as ribbons: earth, then stone, then asphalt. Broken stretches turn to rubble. */
  drawRoads() {
    if (this.roads) { this.root.remove(this.roads); this.roads.geometry.dispose(); this.roads = null; } const g = this.g, { p } = g.w.geo, R = this.R, pos: number[] = [], col: number[] = [], ac: number[] = [], K = new THREE.Color(), D = new THREE.Vector3(), S = new THREE.Vector3(); if (!g.roads.length) return;
    for (const r of g.roads) {
      const A = g.cities.get(r.a), B = g.cities.get(r.b); if (!A || !B) continue; const age = g.nations[A.n].age, done = r.k >= 1, cells = r.cells.slice(0, Math.floor(r.k * r.cells.length + 1e-6)), C = [A.c, ...cells.filter((c) => c !== A.c && c !== B.c), ...(done ? [B.c] : [])]; if (C.length < 2) continue; const v = C.map((c) => new THREE.Vector3(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]));
      const curve = new THREE.CatmullRomCurve3(v, false, 'centripetal'), n = (C.length - 1) * 5, base = age <= 2 ? '#a98253' : age <= 5 ? '#b3a58c' : '#6f6c6a', wide = age <= 2 ? 0.13 : 0.16; let last: number[] | null = null, lc = C[0];
      for (let i = 0; i <= n; i++) {
        const f = (i / n) * (C.length - 1), c = C[Math.min(C.length - 1, Math.round(f))]; curve.getPoint(i / n, D).normalize(); curve.getTangent(i / n, S); const side = S.clone().cross(D).normalize(), cut = g.road[c] === 2, row: number[] = []; for (const [k, al] of [[-1.55, 0], [-1, 1], [1, 1], [1.55, 0]] as const) { const q = D.clone().addScaledVector(side, (k * wide) / R).normalize(), h = R + Math.max(0.03, this.height(q.x, q.y, q.z, c)) + 0.035; row.push(q.x * h, q.y * h, q.z * h, cut ? al * 0.35 : al * 0.92); }
        K.set(cut ? '#5d4a3c' : base); K.offsetHSL(0, 0, i % 2 ? 0.018 : -0.012); if (last) for (let k = 0; k < 3; k++) for (const [w, j] of [[0, k], [1, k], [1, k + 1], [0, k], [1, k + 1], [0, k + 1]] as const) { const s = w ? row : last; pos.push(s[j * 4], s[j * 4 + 1], s[j * 4 + 2]); col.push(K.r, K.g, K.b, s[j * 4 + 3]); ac.push(w ? c : lc); } last = row; lc = c;
      }
    }
    if (!pos.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 1)); this.roads = new THREE.Mesh(geo, this.bMat!); this.roads.renderOrder = 1; this.roads.frustumCulled = false; this.root.add(this.roads);
  }
  private bMat?: THREE.ShaderMaterial; private acc = 0;
  update(dt: number, cam: THREE.Vector3, far: number) {
    this.acc += dt; if (this.acc > 0.12) { this.write(this.acc); this.acc = 0; }
    const lim = this.R / cam.length(), a0 = Math.acos(Math.min(1, lim)) + 0.27, cd = cam.clone().normalize(), lc = Math.cos(Math.min(Math.PI, a0)); for (const c of this.chunks) if (c) { const v = c.c.dot(cd) > lc; for (const m of c.m) m.visible = v && (far < 0.25 || !this.small.has(m as THREE.InstancedMesh)) && (this.oilOn || !this.oil.includes(m)); }
    const m = new THREE.Matrix4(), up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(); const used = new Map<THREE.InstancedMesh, number>(); const near = cam.length() - this.R;
    for (const c of this.clouds) { c.pos.applyAxisAngle(c.axis, c.sp * dt); up.copy(c.pos); t1.set(0, 1, 0).cross(up).normalize(); t2.copy(t1).cross(up); const i = used.get(c.m) ?? 0; used.set(c.m, i + 1); const s = c.s * (near < 9 ? 0.0001 : Math.min(1, (near - 9) / 8)); m.makeBasis(t1.multiplyScalar(s), up.clone().multiplyScalar(s), t2.multiplyScalar(s)); m.setPosition(up.multiplyScalar(this.R + 4.6)); c.m.setMatrixAt(i, m); }
    for (const c of used.keys()) c.instanceMatrix.needsUpdate = true;
    this.sky.position.copy(cam); this.glow.visible = far > 0.02;
  }
  dispose() { this.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); this.cells.dispose(); }
  static F = { SHALLOW, disc };
}
