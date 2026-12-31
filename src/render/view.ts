// Draws the game: reads the simulation, never changes it.
import { STORM_R } from '../data/mastery';
import * as THREE from 'three';
import type { Game } from '../sim/game';
import { IX } from '../sim/game';
import type { Building, Ev, Unit } from '../sim/types';
import { atSea, spotted } from '../sim/combat';
import { disc, nearest, dist } from '../sim/geo';
import { hash } from '../sim/rng';
import { BLD } from '../data/buildings';
import { CIVS } from '../data/civs';
import { LINES, type Line } from '../data/units';
import { Batch, U, modelDepth, modelMaterial } from './mat';
import { Planet } from './planet';
import { Rig } from './camera';
import { FX, type ShotKind } from './fx';
import { aims, animal, unitModel, transport, chute } from './models/units';
import { Crews } from './crew';
import { buildingModel, scaffold } from './models/buildings';
import { jammed } from '../sim/future';
import { sacked } from '../sim/raid';
import { fieldModel } from './models/field';
import { DUG_IN, knowsOf } from '../sim/field';
import { bird, hoard } from './models/nature';
import type { MB } from './mb';
import { F_GAME } from '../sim/world';
import { isWall, ringOf } from '../sim/works';

interface UV { p: THREE.Vector3; q: THREE.Vector3; off: number[]; c: number; h: THREE.Vector3; ph: number; walk: number; atk: number; ad: number; aim: number; flash: number; n: number; key: string; seen: number; lift: number; alt: number; vis: boolean; born: number; }
interface BV { born: number; done: number; flash: number; hp: number; known: boolean; smoke: number; m: THREE.Matrix4; pos: THREE.Vector3; ang: number; }
interface Corpse { key: string; m: THREE.Matrix4; t: number; seed: number; }
const LAY: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-0.17, 0], [0.17, 0]], 3: [[0, 0.24], [-0.24, -0.16], [0.24, -0.16]], 4: [[-0.17, 0.16], [0.17, 0.16], [-0.17, -0.16], [0.17, -0.16]] };
const onFoot = (key: string) => /^.\|\w+\|(inf|sword|ranged|settler|eng|guer|para|spy|hack)\|/.test(key);
/** Drawn size by kind of unit. A man stands about a third as tall as a tree, and below the eaves of a house. */
const SZ = 0.76, sizeOf = (key: string) => (/\|general\|/.test(key) ? 0.9 : /\|(ship|capital|sub|carrier)\||^t/.test(key) ? 1.08 : /\|siege\||\|(cav|light)\|[78]/.test(key) ? 0.92 : /\|supply\|/.test(key) ? 0.72 : SZ);
export const WORKER = 0.68;
const D1 = new THREE.Vector3(), S1 = new THREE.Vector3(), X = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), UP = new THREE.Vector3(), M = new THREE.Matrix4(), N4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), YAX = new THREE.Vector3(0, 1, 0);
export const cellDir = (g: Game, c: number, o = new THREE.Vector3()) => o.set(g.w.geo.p[c * 3], g.w.geo.p[c * 3 + 1], g.w.geo.p[c * 3 + 2]);

export interface Ghost { type: string; c: number; ok: boolean; }
export class View {
  scene = new THREE.Scene(); r: THREE.WebGLRenderer; rig: Rig; planet: Planet; fx: FX; sun = new THREE.DirectionalLight('#ffd6a0', 3.4); hemi = new THREE.HemisphereLight('#ffe6e2', '#9a8468', 1.75); fog = new THREE.Fog('#e9c3b6', 10, 80);
  units = new Map<number, UV>(); private blds = new Map<number, BV>(); private batches = new Map<string, Batch>(); private mat = modelMaterial(); private dep = modelDepth(); private corpses: Corpse[] = [];
  sel = new Set<number>(); selB = 0; hover = 0; ghost: Ghost | null = null; marks: { c: number; col: string; r?: number }[] = []; range: { c: number; r: number; col: string } | null = null; time = 0; quality = 2; speed = 1; fps = 60; private ghostM: THREE.Mesh | null = null; private ghostKey = '';
  private herd: { c: number; k: 'deer'; a: number }[] = []; private birds: { ax: THREE.Vector3; p: THREE.Vector3; sp: number; n: number }[] = []; canvas: HTMLCanvasElement; onSound: (k: string, p: THREE.Vector3, v?: number, pitch?: number) => void = () => {};
  constructor(public g: Game, canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.planet = new Planet(g); this.scene.add(this.planet.root); this.rig = new Rig(g.R, (d) => this.ground(d)); this.fx = new FX(this.scene); this.scene.fog = this.fog;
    this.sun.castShadow = true; this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0006; this.scene.add(this.sun, this.sun.target, this.hemi);
    for (let i = 0; i < g.w.n; i++) if (g.w.feat[i] === F_GAME) this.herd.push({ c: i, k: 'deer', a: hash(i) * 6 });
    for (let i = 0; i < 9; i++) { const p = new THREE.Vector3(hash(i) - 0.5, hash(i + 9) - 0.5, hash(i + 18) - 0.5).normalize(); this.birds.push({ p, ax: new THREE.Vector3(hash(i + 3) - 0.5, hash(i + 5) - 0.5, hash(i + 7) - 0.5).cross(p).normalize(), sp: 0.03 + hash(i + 30) * 0.02, n: 4 + Math.floor(hash(i + 40) * 4) }); }
    for (const b of g.blds.values()) this.addB(b, true);
    this.setQuality(2); this.resize();
  }
  private hint = 0;
  ground(d: THREE.Vector3) { this.hint = nearest(this.g.w.geo, d.x, d.y, d.z, this.hint); return Math.max(0, this.planet.height(d.x, d.y, d.z, this.hint)); }
  setQuality(q: number) { this.quality = q; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [0.75, 1, 1.5, 2][q])); const s = [1024, 1024, 2048, 3072][q]; this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); (this.sun.shadow as { map: unknown }).map = null; this.sun.castShadow = q > 0; this.resize(); }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.rig.cam.aspect = w / h; }
  batch(key: string): Batch {
    if (key[0] === 'u') key = (this.simple ? 'v' : this.crowd && onFoot(key) ? 'm' : 'u') + key.slice(1);
    let b = this.batches.get(key); if (b) return b; const m = this.model(key); let sh: [number, number, number] | undefined;
    if ((key[0] === 'u' || key[0] === 'm') && onFoot(key)) { const n = m.idx.length, far = this.model('v' + key.slice(1)); m.absorb(far); sh = [n, n, far.idx.length]; }
    b = new Batch(this.scene, m.geo(), this.mat, this.dep, 16, sh); this.batches.set(key, b); return b;
  }
  model(key: string): MB {
    const [k, a, b, c, d] = key.split('|');
    if (k === 'u' || k === 'v' || k === 'm') return unitModel(a, b as Line, +c, +d, undefined, k === 'v', k === 'm'); if (k === 'b') { const [type, age, lvl, ex] = [b, +c, +d.split(',')[0], +d.split(',')[1]]; return buildingModel(a, type, age, lvl, ex); } if (k === 't') return transport(+b, a); if (k === 'chute') return chute(a); if (k === 'a') return animal(a as 'deer'); if (k === 'scaf') return scaffold(); if (k === 'hoard') return hoard(); if (k === 'f') return fieldModel(a, b, +c); return bird();
  }
  unitKey(u: Unit) { return u.line === 'beast' ? `u|england|beast|${u.mhp > 260 ? 2 : 1}|-1` : `u|${CIVS[this.g.nations[u.n].civ].id}|${u.line}|${u.tier}|${u.uq}`; }
  bldKey(b: Building) { const g = this.g, n = g.nations[b.n], city = b.type === 'city' ? g.cities.get(b.id) : null, lvl = city ? city.lvl - 1 : b.type === 'space' ? Math.max(0, n.flight >= 0 ? 0 : n.space) : b.lv - 1, wonder = b.type.startsWith('w_') || b.type === 'un'; return `b|${CIVS[n.civ].id}|${b.type}|${wonder ? Math.max(BLD[b.type].age, 4) : n.age}|${lvl},${b.type === 'post' ? g.w.rare[b.c] : -1}`; }
  frame(d: THREE.Vector3, hx: number, hy: number, hz: number, h: number, s: number, out: THREE.Matrix4) { UP.copy(d).normalize(); T2.set(hx, hy, hz).addScaledVector(UP, -(hx * UP.x + hy * UP.y + hz * UP.z)).normalize(); T1.crossVectors(UP, T2); out.makeBasis(T1, UP, T2); out.scale(X.set(s, s, s)); const R = this.g.R + h; out.setPosition(UP.x * R, UP.y * R, UP.z * R); return out; }
  private addB(b: Building, old = false) {
    const g = this.g, d = cellDir(g, b.c), v: BV = { born: old ? -9 : this.time, done: b.prog >= 1 ? -9 : 0, flash: 0, hp: b.hp, known: b.n === g.me || (old && !!g.seen[b.c]), smoke: hash(b.id), m: new THREE.Matrix4(), pos: new THREE.Vector3(), ang: 0 };
    let h: THREE.Vector3; if (b.type === 'dock') { h = new THREE.Vector3(); for (let k = 0; k < 6; k++) { const m = g.w.geo.nb[b.c * 6 + k]; if (m >= 0 && g.w.land[m] < 0) h.add(cellDir(g, m).sub(d)); } if (h.lengthSq() < 1e-8) h.set(0, -1, 0); } else { h = new THREE.Vector3(0, -1, 0).addScaledVector(d, d.y); if (h.lengthSq() < 1e-6) h.set(1, 0, 0); h.normalize().applyAxisAngle(d, b.type === 'city' ? 0 : (hash(b.id * 3) - 0.5) * 0.9); }
    const lift = g.w.land[b.c] < 0 ? 0.02 : Math.max(0.05, this.planet.height(d.x, d.y, d.z, b.c)) + 0.035; this.frame(d, h.x, h.y, h.z, lift, 1, v.m); v.pos.copy(d).multiplyScalar(g.R + lift); this.blds.set(b.id, v); return v;
  }
  posOf(id: number): THREE.Vector3 | null { const u = this.units.get(id); if (u) return u.p.clone().multiplyScalar(this.g.R + u.alt); const b = this.blds.get(id); return b ? b.pos : null; }
  cellPos(c: number, h = 0.06) { const d = cellDir(this.g, c); return d.multiplyScalar(this.g.R + Math.max(0.02, this.g.w.elev[c]) + h); }
  /** React to what happened in the simulation. */
  events(evs: Ev[]) {
    const g = this.g, near = (p: THREE.Vector3) => p.distanceTo(this.rig.cam.position) < 70;
    for (const e of evs) {
      if (e.k === 'verb') { const seen = this.all || e.n === g.me || g.seen[e.c]; if (seen && near(this.cellPos(e.c))) { if (e.id === 'burn') { this.onSound?.('boom', this.cellPos(e.c), 0.5); for (const x of disc(g.w.geo, e.c, 2.2)) if (g.soil[x] & 1) { const p = this.cellPos(x, 0.3); this.fx.puff(p, { n: 5, c: '#ff9a3d', s: 0.17, v: 0.35, up: 1.3, life: 0.9, smoke: false }); this.fx.puff(p, { n: 3, c: '#4d4642', s: 0.3, v: 0.3, up: 1.1, life: 2.6 }); } } else if (e.id === 'orbit' || e.id === 'airlift') { for (let i = 0; i < 9; i++) this.fx.puff(this.cellPos(e.c, 0.3 + i * 0.7), { n: 2, c: e.id === 'orbit' ? '#ffd9a0' : '#fff4dc', s: 0.22, v: 0.3, up: 0.2, life: 1 + i * 0.12, smoke: e.id !== 'orbit' }); this.fx.wave(this.cellPos(e.c, 0.1), '#ffe08a', 3, 0.9); } else if (e.id === 'tame' || e.id === 'pilgrim' || e.id === 'radio' || e.id === 'callup' || e.id === 'print' || e.id === 'finish') this.fx.wave(this.cellPos(e.c, 0.1), '#ffe08a', 2.4, 0.9); else this.fx.ping(this.cellPos(e.c, 0.1), '#ffe08a', 1.4); } }
      if (e.k === 'shot') {
        const a = this.posOf(e.from), b = this.posOf(e.to); const uv = this.units.get(e.from), src = g.units.get(e.from); if (!a || !b) continue; const cv = nearest(g.w.geo, e.x, e.y, e.z, src?.c ?? this.hint); if (!g.seen[cv] || !near(a)) continue;
        const L = e.line, t = e.tier, horse = L === 'cav' || L === 'light', boat = L === 'ship' || L === 'capital' || L === 'sub' || L === 'carrier', gun = L === 'drone' || L === 'hack' || L === 'guer' || L === 'para' || (L === 'inf' || L === 'light') && t >= 6 || L === 'light' && t === 5 || L === 'sword' && t >= 7 || L === 'ranged' && t >= 5 || L === 'cav' && t >= 7 || L === 'siege' && t >= 5 || boat && t >= 5 || L === 'fighter';
        const uq = src && src.uq >= 0 ? g.civ(src.n).units[src.uq] : null, wp = uq?.look.weapon; const shooty = L !== 'beast' && L !== 'general' && L !== 'scout' && (L === 'ranged' || L === 'siege' && t > 2 || L === 'tower' || boat || L === 'fighter' || L === 'bomber' || gun || (horse && (wp === 'bow' || L === 'light' && t === 4 && !uq || uq?.look.mount === 'chariot')) || L === 'cav' && t === 2 && !uq || L === 'inf' && t >= 5 && wp !== 'katana' && wp !== 'greatsword');
        if (uv) { uv.ad = L === 'siege' ? 0.9 : 0.5; uv.atk = gun || aims(uv.key.slice(2)) ? -1 : 1; }
        const hitV = () => { const v = this.units.get(e.to) ?? this.blds.get(e.to); if (v) v.flash = 1; };
        const from = a.clone().multiplyScalar(1 + (L === 'tower' ? 0.85 : L === 'siege' ? 0.4 : 0.26) / g.R), to = b.clone().multiplyScalar(1 + 0.2 / g.R);
        if (!shooty) { hitV(); if (Math.random() < 0.6) this.fx.puff(to, { n: 2, c: '#ffe9c0', s: 0.045, v: 0.9, up: 0.6, life: 0.25, smoke: false }); this.onSound('clash', a); continue; }
        const kind: ShotKind = L === 'bomber' ? 'bomb' : L === 'siege' ? (uq?.look.walker === 'organ' ? 'rocket' : t <= 4 ? 'stone' : t <= 6 ? 'ball' : t === 7 ? 'rocket' : 'plasma') : L === 'sub' ? 'rocket' : boat ? (t <= 4 ? 'arrow' : t <= 7 ? 'ball' : 'rail') : L === 'tower' ? (t <= 4 ? 'arrow' : t <= 6 ? 'ball' : t === 7 ? 'bullet' : 'plasma') : horse ? (t >= 8 ? 'plasma' : L === 'cav' && t === 7 ? 'ball' : t >= 5 ? 'bullet' : 'arrow') : L === 'inf' && t === 7 ? 'rocket' : t >= 8 ? (L === 'ranged' ? 'rail' : 'plasma') : gun || t >= 5 ? 'bullet' : 'arrow';
        const big = L === 'siege' || L === 'bomber' || L === 'sub' || (L === 'ship' || L === 'capital') && t >= 5 || L === 'inf' && t === 7 || L === 'cav' && t === 7;
        const vol = L === 'inf' && t === 7 ? 1 : L === 'inf' || L === 'sword' || L === 'ranged' || horse && t < 7 ? Math.min(3, uv?.n ?? 1) : uq?.look.walker === 'organ' || L === 'siege' && t === 7 ? 4 : L === 'capital' ? 5 : L === 'ship' ? 3 : 1;
        for (let i = 0; i < vol; i++) { const j = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(vol > 1 ? 0.42 : 0); this.fx.shoot(from.clone().add(j), to.clone().add(j.clone().multiplyScalar(0.8)), kind, i ? undefined : () => { hitV(); if (big) { this.fx.boom(to, L === 'siege' && t <= 4 ? 0.45 : L === 'bomber' ? 1.5 : 0.8); this.onSound('boom', to, L === 'bomber' ? 1 : 0.6); if (this.rig.cam.position.distanceTo(to) < 22) this.rig.shake = Math.min(0.5, this.rig.shake + 0.12); } }); }
        if (gun) { this.fx.puff(from, { n: big ? 4 : 2, c: '#efe6d8', s: big ? 0.16 : 0.07, v: 0.3, up: 0.25, life: 0.6 }); if (big || Math.random() < 0.5) this.fx.puff(from, { n: 1, c: '#ffdf80', s: big ? 0.17 : 0.08, v: 0, up: 0, life: 0.09, smoke: false }); }
        this.onSound(big && gun ? 'cannon' : kind === 'arrow' ? 'bow' : kind === 'stone' ? 'sling' : kind === 'plasma' || kind === 'rail' ? 'zap' : 'gun', a);
      } else if (e.k === 'die') {
        const v = this.units.get(e.id); if (v) { if (v.vis) { this.fall(v, v.n, 0); const p = v.p.clone().multiplyScalar(g.R + v.alt + 0.1); const mach = v.alt > 1 || /\|(cav|light|siege|ship|capital|sub|carrier)\|[78]/.test(v.key); if (mach || LINES[e.line].domain === 'sea') this.fx.boom(p, 1); else this.fx.puff(p, { n: 4, c: '#cbb391', s: 0.13, v: 0.4, up: 0.3 }); this.onSound(mach ? 'boom' : 'fall', p); } this.units.delete(e.id); }
      } else if (e.k === 'raze') { const v = this.blds.get(e.id); if (v) { if (g.seen[e.c]) { for (let i = 0; i < 4; i++) this.fx.puff(v.pos.clone().add(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), { n: 6, c: i % 2 ? '#8d7a68' : '#c5ad8c', s: 0.32, v: 1, up: 0.9, life: 1.6 }); this.onSound('raze', v.pos); } this.blds.delete(e.id); } }
      else if (e.k === 'placed') { const b = g.blds.get(e.id); if (b) { const v = this.addB(b); v.born = this.time; if (e.n === g.me) { this.fx.puff(v.pos, { n: 9, c: '#cdb48c', s: 0.2, v: 1.1, up: 0.25, life: 0.8 }); this.onSound('place', v.pos); } } }
      else if (e.k === 'built') { const v = this.blds.get(e.id); if (v) { v.done = this.time; if (g.seen[e.c]) { this.fx.puff(v.pos, { n: 10, c: '#efe0c4', s: 0.2, v: 1.3, up: 0.4, life: 0.8 }); if (e.n === g.me) { this.fx.wave(v.pos.clone().multiplyScalar(1 + 0.08 / g.R), '#ffe2a0', 1.5); this.onSound('built', v.pos); if (BLD[e.type].cat === 'wonder' && g.t > 2) { this.crews.party(e.id, e.c); for (let i = 0; i < 3; i++) this.fx.puff(v.pos.clone().multiplyScalar(1 + 0.7 / g.R), { n: 14, c: i ? '#ffd45e' : '#fff3cf', s: 0.08, v: 1.5 + i * 0.4, up: 3 + i, life: 1.5 + i * 0.25, smoke: false, g: 4 }); this.fx.wave(v.pos.clone().multiplyScalar(1 + 0.1 / g.R), '#ffd877', 6, 1.5); } } } } }
      else if (e.k === 'found' ) { for (const b of g.blds.values()) if (!this.blds.has(b.id)) this.addB(b); }
      else if (e.k === 'capture') { const c = g.cities.get(e.city); if (c) { const p = this.cellPos(c.c); this.fx.wave(p, g.civ(e.n).color, 4, 1.2); this.onSound('capture', p); } }
      else if (e.k === 'age') { for (const b of g.bldsOf[e.n]) if (g.seen[b.c]) { const v = this.blds.get(b.id); if (v) { v.done = this.time + hash(b.id) * 0.9; this.fx.puff(v.pos, { n: 5, c: '#ffe9b8', s: 0.16, v: 1, up: 1, life: 1 }); if (b.type === 'city') this.fx.wave(v.pos.clone().multiplyScalar(1 + 0.1 / g.R), '#ffd877', 7, 1.6); } } }
      else if (e.k === 'nuke') { const a = this.cellPos(e.from), b = this.cellPos(e.c); this.fx.shoot(a, b, 'nuke', () => { this.rig.shake = 1; for (let i = 0; i < 9; i++) { this.fx.puff(b.clone().multiplyScalar(1 + (i * 0.45) / g.R), { n: 5, c: i < 3 ? '#fff0b0' : i < 6 ? '#ff9a4d' : '#7a6a70', s: i > 5 ? 1.1 : 0.6, v: i > 5 ? 1.7 : 0.5, up: 0.6, life: 2.6, smoke: i > 2 }); } this.fx.wave(b, '#fff0c0', 7, 1.4); this.onSound('nuke', b, 1); }); }
      else if (e.k === 'missile') { const a = this.cellPos(e.from), b = this.cellPos(e.c, 0.2); this.fx.shoot(a, b, 'nuke', () => { this.rig.shake = Math.min(0.7, this.rig.shake + 0.5); this.fx.boom(b, 2.4); for (let i = 0; i < 4; i++) this.fx.puff(b, { n: 6, c: i < 2 ? '#ffb45a' : '#6f6468', s: 0.5, v: 1.2, up: 0.9, life: 1.6, smoke: i > 1 }); this.onSound('boom', b, 1); }); }
      else if (e.k === 'level' || e.k === 'upgraded') { const v = this.blds.get(e.k === 'level' ? g.cities.get(e.city)?.b ?? 0 : e.id); if (v) { v.done = this.time; const c = e.k === 'level' ? g.cities.get(e.city)!.c : e.c; if (g.seen[c]) { this.fx.puff(v.pos, { n: 8, c: '#ffe9b8', s: 0.18, v: 1.2, up: 0.7, life: 0.9 }); if (e.n === g.me) { this.fx.wave(v.pos.clone().multiplyScalar(1 + 0.08 / g.R), '#ffd877', e.k === 'level' ? 5 : 1.8); this.onSound('built', v.pos); } } } }
      else if (e.k === 'launch') { const s = g.bldsOf[e.n].find((b) => b.type === 'space'); if (s) { const p = this.cellPos(s.c, 0.5); this.fx.shoot(p, p.clone().multiplyScalar(2.2), 'nuke'); for (let i = 0; i < 6; i++) this.fx.puff(p, { n: 8, c: '#fff2e0', s: 0.4, v: 2, up: 0.3, life: 2.2 }); this.rig.shake = 0.6; this.onSound('nuke', p, 0.5); } }
      else if (e.k === 'ruin' && e.n === g.me) { const p = this.cellPos(e.c, 0.3); this.fx.puff(p, { n: 12, c: '#ffd45e', s: 0.07, v: 1.4, up: 2.4, life: 0.9, smoke: false, g: 4 }); this.onSound('coin', p); }
      else if (e.k === 'field') { this.fieldsT = 0; if (g.seen[e.c] && near(this.cellPos(e.c))) { const p = this.cellPos(e.c, 0.15); if (e.boom) { this.fx.boom(p, e.f === 'mine' ? 1.3 : 0.7); this.onSound('boom', p, e.f === 'mine' ? 0.9 : 0.4); } else if (e.on && (e.f !== 'mine' || e.n === g.me)) this.fx.puff(p, { n: 5, c: '#a9835a', s: 0.12, v: 0.8, up: 0.6, life: 0.6 }); } }
      else if (e.k === 'hid') { if (e.n === g.me || g.seen[e.c]) this.fx.puff(this.cellPos(e.c, 0.3), { n: 6, c: '#8b8478', s: 0.13, v: 0.6, up: 0.4, life: 0.6 }); }
      else if (e.k === 'shield') { if (g.seen[e.c]) this.fx.wave(this.cellPos(e.c, 0.3), e.on ? '#8ff3ff' : '#ff8a6a', e.on ? 1.3 : 4.2, e.on ? 0.4 : 1.1); }
      else if (e.k === 'jam') { if (g.seen[e.c]) this.fx.wave(this.cellPos(e.c, 0.25), '#7ff3ff', 1, 0.5); }
      else if (e.k === 'scorch') { if (g.explored[g.me][e.c]) this.fx.wave(this.cellPos(e.c, 0.2), '#ff7a3a', 5, 1.4); }
      else if (e.k === 'spy') { if (g.seen[e.c] && e.what === 'sabotage') this.fx.boom(this.cellPos(e.c, 0.4), 1.2); }
      else if (e.k === 'ambush') { if (g.seen[e.c]) this.fx.wave(this.cellPos(e.c, 0.15), '#ffb03a', 2.2, 0.8); }
      else if (e.k === 'territory') this.planet.drawBorders();
      else if (e.k === 'roads') this.planet.drawRoads();
      else if (e.k === 'wallbit') { this.wallT = 0; if (g.seen[e.c]) { this.fx.puff(this.cellPos(e.c, 0.25), { n: 5, c: '#e6d2ac', s: 0.13, v: 0.8, up: 0.6, life: 0.7 }); this.onSound('place', this.cellPos(e.c), 0.5); } }
      else if (e.k === 'walls') { this.wallT = 0; const c = g.cities.get(e.city); if (c && g.seen[c.c]) for (const b of g.bldsOf[c.n]) if (b.city === c.id && isWall(b.type)) this.fx.puff(this.cellPos(b.c, 0.3), { n: 3, c: '#efe0c4', s: 0.15, v: 0.7, up: 0.4, life: 0.7 }); if (c && e.n === g.me) this.onSound('built', this.cellPos(c.c)); }
      else if (e.k === 'hero' && e.c >= 0 && (e.n === g.me || g.seen[e.c])) { const p = this.cellPos(e.c, 0.15); this.fx.wave(p, e.what === 'fell' ? '#ff7a62' : '#ffd877', e.what === 'fell' ? 5 : 2.6, 1.1); if (e.what === 'level') this.fx.puff(p, { n: 12, c: '#ffd45e', s: 0.07, v: 1.2, up: 2.2, life: 0.9, smoke: false, g: 3 }); }
      else if (e.k === 'item' && e.how !== 'made' && e.c >= 0 && (e.n === g.me || g.seen[e.c])) { const p = this.cellPos(e.c, 0.3); this.fx.puff(p, { n: 16, c: '#ffd45e', s: 0.08, v: 1.6, up: 2.6, life: 1, smoke: false, g: 4 }); this.fx.wave(p, '#ffd877', 3, 1); this.onSound('coin', p); }
    }
  }
  private fall(v: UV, from: number, to: number) { const l = LAY[Math.min(4, Math.max(1, v.seen))]; for (let i = to; i < from; i++) { const o = l[i] ?? [0, 0]; this.member(v, o, 0, M, i); if (this.corpses.length < 160) this.corpses.push({ key: v.key, m: M.clone(), t: 0, seed: i }); } }
  private count() { const lim = [40, 90, 150, 260][this.quality]; let n = 0; for (const [k, b] of this.batches) if ('uvm'.includes(k[0]) && onFoot(k)) n += b.last; this.men = n; this.crowd = n > (this.crowd ? lim * 0.75 : lim); }
  private member(v: UV, o: [number, number], y: number, out: THREE.Matrix4, i = -1) { this.frame(v.p, v.h.x, v.h.y, v.h.z, v.alt + y, sizeOf(v.key), out); if (o[0] || o[1]) { out.multiply(N4.makeTranslation(o[0], 0, o[1])); if (i >= 0) { const e = out.elements, l = Math.hypot(e[12], e[13], e[14]); D1.set(e[12] / l, e[13] / l, e[14] / l); this.shift(D1, v.h, v, i, 0.07, this.step); out.setPosition(D1.multiplyScalar(l)); } } return out; }
  private step = 0;
  /** Moves a person sideways around whatever stands in the way, easing so nobody jumps. */
  private shift(P: THREE.Vector3, H: THREE.Vector3, v: UV, i: number, wide: number, dt: number) { const want = this.planet.aside(P, H, v.c, wide); v.off[i] += (want - v.off[i]) * Math.min(1, dt * 9 * Math.max(1, this.speed)); if (Math.abs(v.off[i]) > 0.002) this.sidestep(P, H, v.off[i]); }
  sidestep(P: THREE.Vector3, H: THREE.Vector3, k: number) { S1.crossVectors(P, H).normalize(); P.addScaledVector(S1, k / this.g.R).normalize(); }

  /** A small picture of the whole planet, for the Chronicle. */
  photo(w = 360, h = 220): string {
    const rig = this.rig, was = [rig.dist, rig.want], sel = this.sel, cp = this.g.capital(this.g.me); this.planet.snap(); rig.dist = rig.want = this.g.R * 2.55; if (cp) rig.jump(this.cellPos(cp.c, 0).normalize()); this.sel = new Set(); this.render(0.02, 1, true);
    const src = this.r.domElement, c = document.createElement('canvas'); c.width = w; c.height = h; const k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k; c.getContext('2d')!.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); rig.dist = was[0]; rig.want = was[1]; this.sel = sel; return c.toDataURL('image/jpeg', 0.82);
  }
  render(dt: number, speed: number, paused: boolean) {
    const g = this.g, R = g.R; this.time += dt; this.speed = paused ? 0 : speed; U.uTime.value = this.time; const rig = this.rig; rig.update(dt); const f = rig.focus, far = rig.far;
    // light: always a low warm sun from one side of where you look
    const e1 = new THREE.Vector3(0, 1, 0).addScaledVector(f, -f.y); if (e1.lengthSq() < 0.02) e1.copy(rig.north); e1.normalize(); const e2 = new THREE.Vector3().crossVectors(e1, f), sd = new THREE.Vector3().addScaledVector(f, 0.62 + far * 0.1).addScaledVector(e2, -0.72 - far * 0.35).addScaledVector(e1, 0.28 + far * 0.25).normalize();
    U.uSun.value.copy(sd); U.uFocus.value.copy(rig.cam.position).normalize(); U.uFar.value = far; const P = f.clone().multiplyScalar(R + 0.3), ext = Math.min(R * 0.95, 7 + rig.dist * 0.92); this.sun.target.position.copy(P); this.sun.position.copy(P).addScaledVector(sd, ext * 2.2); this.hemi.position.copy(f);
    const sc = this.sun.shadow.camera; if (Math.abs(sc.right - ext) > ext * 0.04) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = ext * 4.5; sc.updateProjectionMatrix(); } this.sun.shadow.intensity = 1 - far * 0.6;
    this.fog.near = rig.dist * 1.05 + 5 + far * 200; this.fog.far = rig.dist * 1.6 + 38 + far * 600; this.fog.color.set('#e8c2b8');
    this.planet.update(dt, rig.cam.position, far);
    for (const b of this.batches.values()) b.begin(); this.fx.begin(); this.simple = rig.dist > (this.quality > 1 ? 24 : 18); this.count();
    const cd = rig.cam.position.clone().normalize(), lim = Math.cos(Math.min(2.6, Math.acos(Math.min(1, R / rig.cam.position.length())) + 0.12)); const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(rig.cam.projectionMatrix, rig.cam.matrixWorldInverse)), sph = new THREE.Sphere(new THREE.Vector3(), 2.6);
    const inView = (p: THREE.Vector3, r = 2.6) => { if ((p.x * cd.x + p.y * cd.y + p.z * cd.z) / p.length() < lim) return false; sph.center.copy(p); sph.radius = r; return fr.intersectsSphere(sph); };
    if (this.speed) for (const c of g.cities.values()) if (c.ash > g.t && (g.seen[c.c] || c.n === g.me) && Math.random() < dt * 7) { const D = disc(g.w.geo, c.c, 4.5), x = D[Math.floor(Math.random() * D.length)]; if (g.w.land[x] >= 0 && !g.bAt[x]) { const p = this.cellPos(x, 0.1); if (inView(p)) { this.fx.puff(p, { n: 1, c: '#443f44', s: 0.2, v: 0.15, up: 0.9, life: 2.2 }); this.fx.puff(p, { n: 1, c: '#ff8a3a', s: 0.11, v: 0.2, up: 0.4, life: 0.5, smoke: false }); } } }
    if (this.speed) for (const s of g.storms) { const D = disc(g.w.geo, s.c, STORM_R); if (inView(this.cellPos(s.c), 5)) for (let i = 0; i < 3; i++) { const x = D[Math.floor(Math.random() * D.length)]; if (i === 0 && Math.random() < dt * 9) this.fx.puff(this.cellPos(x, 3.1), { n: 1, c: '#7d8698', s: 0.34, v: 0.25, up: 0.03, life: 1.1 }); this.fx.puff(this.cellPos(x, 1.6 * Math.random()), { n: 2, c: '#bfe0ff', s: 0.045, v: 0.15, up: -3.4, life: 0.4, smoke: false }); if (Math.random() < dt * 2.2) for (let k = 0; k < 9; k++) this.fx.puff(this.cellPos(x, 0.1 + k * 0.28), { n: 1, c: '#fff3c0', s: 0.12, v: 0.05, up: 0, life: 0.22, smoke: false }); } }
    this.drawBuildings(dt, inView); this.drawWalls(dt, inView); this.drawFields(dt, inView); this.drawHoards(dt, inView); this.drawUnits(dt, inView); if (rig.dist < 42) this.life(dt, inView);
    for (const m of this.marks) this.fx.disc(this.cellPos(m.c, 0.05), m.r ?? 0.42, m.col); if (this.range) this.fx.ring(this.cellPos(this.range.c, 0.3), this.range.r, this.range.col);
    this.fx.update(dt, this.speed); this.drawGhost(); this.fx.end(); for (const b of this.batches.values()) b.end();
    this.r.render(this.scene, rig.cam); this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
  }
  // ───────────── town walls: a post on every cell and stretches between neighbours
  private walls: { key: string; m: THREE.Matrix4; b: number; o: number }[] = []; private wallSig = -1; private wallT = 0;
  private buildWalls() {
    const g = this.g, R = g.R; let sig = 0; for (const b of g.blds.values()) if (isWall(b.type)) sig = (Math.imul(sig, 31) + b.id * 7 + b.lv * 3 + b.n + b.type.length * 101) | 0; if (sig === this.wallSig) return; this.wallSig = sig; this.walls = [];
    const h = (c: number) => { const d = cellDir(g, c, S1); return Math.max(0.04, this.planet.height(d.x, d.y, d.z, c)); }, at = (c: number) => cellDir(g, c).multiplyScalar(R + h(c));
    const wall = (c: number, n: number) => { const b = g.bAt[c] ? g.blds.get(g.bAt[c]) : null; return b && isWall(b.type) && b.n === n ? b : null; }, nb = g.w.geo.nb;
    for (const b of g.blds.values()) {
      if (!isWall(b.type)) continue; const city = g.cities.get(b.city); if (!city) continue; if (!this.blds.has(b.id)) this.addB(b, true); const c = b.c, mid = cellDir(g, city.c), civ = CIVS[g.nations[b.n].civ].id, key = (t: string, x: number) => `b|${civ}|${t}|4|${b.lv - 1},${x}`, A = at(c), up = cellDir(g, c), tie: number[] = [], stop: number[] = [];
      for (let k = 0; k < 6; k++) { const m = nb[c * 6 + k]; if (m < 0) continue; if (wall(m, b.n)) tie.push(m); else if ((g.bAt[m] > 0 && !g.wall[m] || g.w.rough[m] === 2) && g.w.land[m] >= 0) stop.push(m); }
      // a loose end leans on the house or the mountain beside it
      const side = (m: number) => cellDir(g, m).sub(up).normalize(), ends = tie.slice(); while (ends.length < 2 && stop.length) { let i = 0; if (ends.length) { const e = side(ends[0]); let v = 9; stop.forEach((m, k) => { const q = side(m).dot(e); if (q < v) { v = q; i = k; } }); if (v > 0.3) break; } ends.push(stop.splice(i, 1)[0]); }
      const out = up.clone().sub(mid); if (ends.length > 1) { let p = ends[0], q = ends[1], v = 9; for (const x of ends) for (const y of ends) if (x !== y) { const d = side(x).dot(side(y)); if (d < v) { v = d; p = x; q = y; } } const t = cellDir(g, p).sub(cellDir(g, q)), o = new THREE.Vector3().crossVectors(t, up); out.copy(o.dot(out) < 0 ? o.negate() : o); } else if (ends.length) { const o = new THREE.Vector3().crossVectors(side(ends[0]), up); out.copy(o.dot(out) < 0 ? o.negate() : o); }
      const M0 = new THREE.Matrix4(); this.frame(up, out.x, out.y, out.z, h(c), 1, M0); this.walls.push({ key: key(b.type, 0), m: M0, b: b.id, o: b.id });
      for (const m of ends) {
        const o = wall(m, b.n); if (o && m < c) continue; const B = at(m), D = B.clone().sub(A), L = D.length(), s = b.type === 'gate' ? 0.42 / L : 0, e = o ? (o.type === 'gate' ? 1 - 0.42 / L : 1) : 0.62; if (e - s < 0.08) continue; const lo = o && o.lv < b.lv ? o.lv : b.lv;
        const P = A.clone().addScaledVector(D, s), Q = A.clone().addScaledVector(D, e), X2 = Q.clone().sub(P), C = P.clone().add(Q).multiplyScalar(0.5), U2 = C.clone().normalize(), Z = new THREE.Vector3().crossVectors(X2, U2).normalize(), O = C.clone().normalize().sub(mid); if (Z.dot(O) < 0) { Z.negate(); X2.negate(); } this.walls.push({ key: `b|${civ}|wall|4|${lo - 1},1`, m: new THREE.Matrix4().makeBasis(X2, U2, Z).setPosition(C), b: b.id, o: o ? o.id : b.id });
      }
    }
  }
  private drawWalls(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.g; this.wallT -= dt; if (this.wallT <= 0) { this.wallT = 0.3; this.buildWalls(); } if (this.rig.far > 0.5) return;
    for (const w of this.walls) {
      const b = g.blds.get(w.b), o = w.o === w.b ? b : g.blds.get(w.o), v = this.blds.get(w.b); if (!b || !o || !v || !v.known || !inView(X.setFromMatrixPosition(w.m).clone(), 0.9)) continue; const bat = this.batch(w.key), p = Math.min(b.prog, o.prog); bat.add(w.m, 0, p < 1 ? -(0.04 + p * bat.top) : 0, 0, 0.5, v.flash * 0.5, g.seen[b.c] || this.all ? 0 : 1);
    }
  }
  // ───────────── trenches, wire, traps and mines
  private works: { key: string; m: THREE.Matrix4; c: number }[] = []; private worksKnown = new Set<number>(); private fieldsT = 0;
  private buildFields() {
    const g = this.g, me = g.me, R = g.R, nb = g.w.geo.nb; this.works = []; const mine = (n: number) => CIVS[g.nations[n].civ].id;
    for (const c of this.worksKnown) if (!g.field.has(c)) this.worksKnown.delete(c); for (const F of g.field.values()) if ((this.all || F.n === me || g.seen[F.c]) && (this.all || knowsOf(g, me, F))) this.worksKnown.add(F.c);
    const h = (d: THREE.Vector3, c: number) => Math.max(0.03, this.planet.height(d.x, d.y, d.z, c)) + 0.03, at = (c: number) => { const d = cellDir(g, c); return d.multiplyScalar(R + h(d, c)); };
    const put = (key: string, c: number, H: THREE.Vector3) => { const d = cellDir(g, c), m = new THREE.Matrix4(); this.frame(d, H.x, H.y, H.z, h(d, c), 1, m); this.works.push({ key, m, c }); };
    for (const c of this.worksKnown) {
      const F = g.field.get(c)!, civ = mine(F.n), key = (p: number) => `f|${civ}|${F.k}|${p}`, d = cellDir(g, c), H = new THREE.Vector3(hash(c) - 0.5, hash(c + 1) - 0.5, hash(c + 2) - 0.5).addScaledVector(d, -0.1); if (F.k === 'mine' || F.k === 'trap') { put(key(0), c, H); continue; }
      const same = (m: number) => { const q = m >= 0 && this.worksKnown.has(m) ? g.field.get(m) : null; return !!q && q.k === F.k && q.n === F.n; }, A = at(c); let first = true;
      for (let i = 0; i < 6; i++) {
        const m = nb[c * 6 + i]; if (m < 0) continue; const to = cellDir(g, m).sub(d); if (!same(m)) { if (F.k === 'trench' || (F.k === 'canal' && g.w.land[m] >= 0)) put(key(2), c, to); if (F.k !== 'canal' || g.w.land[m] >= 0) continue; } if (first) { first = false; put(key(0), c, to.clone().cross(d)); } if (m < c && g.w.land[m] >= 0) continue;
        const B = at(m), D = B.clone().sub(A), C = A.clone().add(B).multiplyScalar(0.5), U2 = C.clone().normalize(), Z = new THREE.Vector3().crossVectors(D, U2).normalize(); this.works.push({ key: key(1), m: new THREE.Matrix4().makeBasis(D, U2, Z).setPosition(C), c });
      }
      if (first) put(key(0), c, H);
    }
    if (this.ashes) for (let c = 0; c < g.soil.length; c++) if (g.soil[c] & 1 && !g.bAt[c] && !g.fk[c] && !g.road[c] && !g.w.feat[c] && (this.all || g.explored[me][c])) put(`f|${mine(me)}|ash|0`, c, new THREE.Vector3(hash(c) - 0.5, hash(c + 1) - 0.5, hash(c + 2) - 0.5).addScaledVector(cellDir(g, c), -0.1));
    for (const x of g.digs) if (x.n === me) for (const c of x.cells.slice(x.at)) put(`f|${mine(me)}|peg|0`, c, new THREE.Vector3(0, 1, 0.1));
  }
  private ashes = false;
  private drawFields(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.g; this.fieldsT -= dt; if (this.fieldsT <= 0) { this.fieldsT = 0.5; this.ashes = this.ashes || g.soil.some((v) => (v & 1) > 0); if (g.field.size || g.digs.length || this.works.length || this.ashes) this.buildFields(); } if (this.rig.far > 0.4) return;
    for (const w of this.works) if (inView(X.setFromMatrixPosition(w.m).clone(), 0.9)) this.batch(w.key).add(w.m, 0, 0, 0, 0.5, 0, g.seen[w.c] || this.all ? 0 : 1);
  }
  /** Chests nobody has opened yet. */
  private drawHoards(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.g; if (this.rig.far > 0.5) return; for (const h of g.hoards) { if (!g.explored[g.me][h.c] && !this.all) continue; const p = this.cellPos(h.c, 0); if (!inView(p)) continue; const d = cellDir(g, h.c), n = new THREE.Vector3(0, -1, 0).addScaledVector(d, d.y); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); this.frame(d, n.x, n.y, n.z, Math.max(0.05, this.planet.height(d.x, d.y, d.z, h.c)), 1, M); this.batch('hoard').add(M, 0, 0, 0, 0, 0, g.seen[h.c] || this.all ? 0 : 1); if (this.speed && Math.random() < dt * 2.2) this.fx.puff(this.cellPos(h.c, 0.4), { n: 1, c: '#ffe08a', s: 0.04, v: 0.35, up: 0.8, life: 0.8, smoke: false }); }
  }
  private drawBuildings(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.g;
    for (const b of g.blds.values()) {
      let v = this.blds.get(b.id); if (!v) v = this.addB(b); if (g.seen[b.c] || b.n === g.me || this.all) v.known = true; if (b.hp < v.hp - 0.5) v.flash = Math.max(v.flash, 0.5); v.hp = b.hp; v.flash = Math.max(0, v.flash - dt * 5);
      if (isWall(b.type)) { if (this.speed && b.prog >= 1 && b.hp < b.mhp * 0.6 && v.known && (v.smoke -= dt) <= 0) { v.smoke = 0.35; if (inView(v.pos)) this.fx.puff(v.pos.clone().multiplyScalar(1 + 0.4 / g.R), { n: 1, c: '#6a6064', s: 0.13, v: 0.15, up: 0.7, life: 1.3 }); } continue; }
      if (!v.known || !inView(v.pos)) continue; const dim = g.seen[b.c] || this.all ? 0 : 1; let sy = 1, sx = 1;
      const bat = this.batch(this.bldKey(b)); let cut = 0; const big = b.type === 'city' ? 1.75 : 1;
      if (b.prog < 1 || b.crew) { const q = this.time - (v.born ?? -9), pop = q < 0.5 ? Math.exp(-q * 8) * Math.cos(q * 20) * 0.45 : 0; this.batch('scaf').add(M.copy(v.m).scale(X.set(big * (1 + pop * 0.45), Math.max(1, Math.min(2.6, bat.top / 0.72)) * (1 - pop), big * (1 + pop * 0.45))), 0, 0, 0, 0, 0, dim); }
      if (b.prog < 1) { cut = 0.05 + b.prog * bat.top; } else { const k = this.time - v.done; if (k >= 0 && k < 0.7) { const s = Math.exp(-k * 6) * Math.cos(k * 22) * 0.22; sy = 1 - s; sx = 1 + s * 0.6; } }
      M.copy(v.m); if (sy !== 1 || sx !== 1) M.scale(X.set(sx, sy, sx)); bat.add(M, this.time * 5, -cut, 0, hash(b.id), v.flash * 0.45, dim);
      if (!dim && this.speed && sacked(g, b) && Math.random() < dt * 5) { const p = v.pos.clone().add(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.9)).multiplyScalar(1 + 0.22 / g.R); this.fx.puff(p, { n: 1, c: '#ff9a3d', s: 0.12, v: 0.2, up: 0.8, life: 0.5, smoke: false }); this.fx.puff(p, { n: 1, c: '#4c464c', s: 0.16, v: 0.15, up: 1, life: 1.6 }); }
      if (dim || !this.speed && b.prog >= 1) continue; v.smoke -= dt; if (v.smoke <= 0) {
        const hurt = 1 - b.hp / b.mhp, age = g.nations[b.n].age; v.smoke = hurt > 0.3 && b.prog >= 1 ? 0.12 : 0.55 + Math.random() * 0.3;
        if (b.prog < 1) this.fx.puff(v.pos, { n: 1, c: '#d8c49e', s: 0.09, v: 0.5, up: 0.4, life: 0.6 }); else if (hurt > 0.3) { const p = v.pos.clone().add(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)).multiplyScalar(1 + 0.4 / g.R); this.fx.puff(p, { n: 1, c: '#4c464c', s: 0.17, v: 0.15, up: 0.8, life: 1.7 }); if (hurt > 0.55) this.fx.puff(p, { n: 1, c: '#ff9a3d', s: 0.13, v: 0.2, up: 0.7, life: 0.45, smoke: false }); }
        else if (this.rig.dist < 30 && (b.type === 'city' && age <= 6 || b.type === 'house' && age > 3 && age < 8 || (b.type === 'foundry' || b.type === 'refinery') && age < 8 || b.type === 'hunt')) { const o = new THREE.Vector3(b.type === 'foundry' ? (age >= 6 ? 0.5 : -0.3) : b.type === 'city' ? 0 : 0.1, b.type === 'foundry' ? (age >= 6 ? 1.2 : 0.92) : b.type === 'hunt' ? 0.2 : b.type === 'city' ? (age === 1 ? 0.25 : 1) : 0.55, b.type === 'city' && age === 1 ? 0.62 : -0.15).applyMatrix4(v.m); if (b.type !== 'city' || age === 1 || age === 6) this.fx.puff(o, { n: 1, c: b.type === 'foundry' || b.type === 'refinery' ? '#6d666c' : '#e9ddd2', s: b.type === 'foundry' ? 0.13 : 0.075, v: 0.08, up: 0.42, life: 1.9 }); }
      }
    }
    if (this.selB) { const b = g.blds.get(this.selB), v = b && this.blds.get(b.id); if (b && v) { this.fx.ring(v.pos.clone().multiplyScalar(1 + 0.07 / g.R), b.type === 'city' ? 1.55 : 0.95, b.n === g.me ? '#ffe9b0' : '#ff8f7a'); if (b.rally >= 0) { this.fx.ring(this.cellPos(b.rally), 0.32, '#ffe9b0'); } } }
  }
  all = false; // spectators and the end screen see everything
  simple = false; crowd = false; men = 0; // people drawn last frame: a big battle switches to lighter soldiers
  private drawUnits(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    this.step = dt; const g = this.g, R = g.R, sm = 1 - Math.exp(-dt * 11 * Math.max(1, this.speed)), W = new THREE.Vector3();
    for (const u of g.units.values()) {
      const key = u.sky >= 1 ? `u|${CIVS[g.nations[u.n].civ].id}|bomber|${Math.max(7, u.tier)}|-1` : this.unitKey(u), dom = u.sky >= 1 ? 'air' : LINES[u.line].domain; let v = this.units.get(u.id); if (!v) this.units.set(u.id, (v = { p: new THREE.Vector3(u.x, u.y, u.z), q: new THREE.Vector3(u.x, u.y, u.z), off: [0, 0, 0, 0, 0], c: u.c, h: new THREE.Vector3(u.hx, u.hy, u.hz), ph: hash(u.id) * 6, walk: 0, atk: 0, ad: 0, aim: 0, flash: 0, n: 9, key, seen: 1, lift: 0, alt: 0.1, vis: false, born: this.time }));
      if (v.key !== key) { if (v.vis) this.fx.puff(v.p.clone().multiplyScalar(R + v.alt), { n: 5, c: '#ffe9b8', s: 0.12, v: 0.8, up: 0.9 }); v.key = key; }
      const dx = Math.hypot(u.x - v.q.x, u.y - v.q.y, u.z - v.q.z) * R; if (dx > 5) v.q.set(u.x, u.y, u.z); else v.q.lerp(X.set(u.x, u.y, u.z), sm).normalize(); v.h.lerp(X.set(u.hx, u.hy, u.hz), sm * 0.8); v.c = u.c; v.p.copy(v.q); const walks = dom === 'land' && !atSea(g, u) && !u.down && !u.sky; if (walks) { this.shift(v.p, v.h, v, 4, 0.16, dt); this.planet.under(u.c, this.rig.cam.position); }
      const seen = this.all || (g.seen[u.c] && (spotted(g, u, g.me))) || u.n === g.me, deck = u.down && !g.blds.has(u.home); v.vis = false; if (u.in) { v.n = 9; continue; } const sea = dom === 'land' && atSea(g, u); const alt = u.down ? Math.max(0.05, this.planet.height(v.p.x, v.p.y, v.p.z, u.c)) + (deck ? 0.26 : 0.09) : dom === 'air' ? 2.3 : sea || dom === 'sea' ? 0.02 + Math.sin(this.time * 1.6 + u.id) * 0.025  : Math.max(0.02, this.planet.height(v.p.x, v.p.y, v.p.z, u.c)) - (g.fk[u.c] === 1 && DUG_IN.includes(u.line) ? 0.09 : 0) + (u.sky > 0 && u.sky < 1 ? u.sky * 2.2 : 0); v.alt += (alt - v.alt) * (dom === 'air' ? sm * 0.3 : Math.min(1, sm * 1.6));
      W.copy(v.p).multiplyScalar(R + v.alt); if (!seen || !inView(W)) continue; v.vis = true;
      const squad = sea || dom === 'air' ? 1 : (u.line === 'cav' || u.line === 'light') && (u.tier >= 7 || u.uq >= 0 && ['elephant', 'tank'].includes(g.civ(u.n).units[u.uq].look.mount ?? '') || u.line === 'cav' && u.tier === 2) ? 1 : LINES[u.line].squad; v.seen = squad;
      const n = Math.max(1, Math.ceil((u.hp / u.mhp) * squad - 0.02)); if (n < v.n && v.n <= squad) this.fall(v, v.n, n); v.n = n;
      if (jammed(g, u) && this.speed && Math.random() < dt * 9) this.fx.puff(W.clone().multiplyScalar(1 + 0.3 / R), { n: 2, c: '#7ff3ff', s: 0.06, v: 0.8, up: 0.5, life: 0.35, smoke: false });
      const go = u.mv && this.speed > 0 ? 1 : 0; v.walk += (go - v.walk) * Math.min(1, dt * 9); const mach = u.line === 'cav' || u.line === 'light' || u.line === 'supply' || u.line === 'scout'; v.ph += dt * this.speed * go * g.speedOf(u) * (mach ? 6.4 : 9.5);
      let atk = 0; if (v.ad > 0) { v.ad -= dt * Math.max(0.7, this.speed); const D = u.line === 'siege' ? 0.9 : 0.5, k = 1 - Math.max(0, v.ad) / D; atk = v.atk > 0 ? Math.max(0.001, k) : -Math.exp(-k * 7); } v.flash = Math.max(0, v.flash - dt * 6);
      if (aims(v.key.slice(2))) { v.aim += ((u.tgt && !u.mv ? 1 : 0) - v.aim) * Math.min(1, dt * 7); if (atk <= 0) atk = Math.min(atk, -0.035 * v.aim); } // bows and guns stay up while there is a target
      const busy = u.line === 'eng' && !u.mv && g.t - u.dig < 1.5;
      const b = this.batch(sea ? `t|${g.nations[u.n]?.civ !== undefined && u.n < g.count ? g.civ(u.n).color : '#888888'}|${Math.min(8, u.tier)}` : v.key), lay = LAY[Math.min(4, squad)], sp = u.form === 2 || u.form === 3 ? 0.8 : u.form === 1 ? 1.35 : 1;
      if (dom === 'air') { const idle = 1 - v.walk; v.lift += dt * 0.9 * (this.speed ? 1 : 0); this.frame(v.p, v.h.x, v.h.y, v.h.z, v.alt, u.down ? 0.62 : 1.05, M); if (u.down) { const i = u.id % 6; M.multiply(N4.makeTranslation(deck ? -0.12 : (i % 3) * 0.72 - 0.72, 0, deck ? (i % 4) * 0.5 - 0.75 : i < 3 ? 0.68 : -0.62)); M.multiply(N4.makeRotationY(0.4)); } else if (idle > 0.02) { const a = v.lift * 1.3 + u.id; M.multiply(N4.makeTranslation(Math.cos(a) * 1.3 * idle, Math.sin(a * 0.7) * 0.1, Math.sin(a) * 1.3 * idle)); M.multiply(N4.makeRotationY(-a * idle)); M.multiply(N4.makeRotationZ(0.35 * idle)); } b.add(M, v.ph, 0, atk, hash(u.id), v.flash, 0); }
      else for (let i = 0; i < n; i++) { const o = lay[i] ?? [0, 0]; this.member(v, [o[0] * sp + (squad > 1 ? (hash(u.id * 5 + i) - 0.5) * 0.06 : 0), o[1] * sp + (squad > 1 ? (hash(u.id * 7 + i) - 0.5) * 0.06 : 0)], 0, M, walks ? i : -1); if (u.rout > 0) M.multiply(N4.makeRotationX(0.18)); const born = this.time - v.born; if (born < 0.35) { const s = 0.3 + 0.7 * (born / 0.35); M.scale(X.set(s, s, s)); } if (u.sky > 0) this.batch(`chute|${g.civ(u.n).color}`).add(M, 0, 0, 0, hash(u.id + i), 0, 0); b.add(M, v.ph + i * 1.3, v.walk, busy ? 1.001 + ((this.time * 1.1 * Math.max(1, this.speed) + hash(u.id + i)) % 0.998) : atk > 0 ? Math.min(1, Math.max(0.001, atk - i * 0.07)) : atk, hash(u.id + i), v.flash, 0); }
      if (v.walk > 0.5 && !sea && dom === 'land' && this.rig.dist < 26 && Math.random() < dt * (mach ? 4 : 1.2)) this.fx.puff(v.p.clone().multiplyScalar(R + v.alt + 0.03), { n: 1, c: '#d8c49a', s: 0.07, v: 0.2, up: 0.2, life: 0.7 });
      if ((sea || dom === 'sea') && v.walk > 0.5 && Math.random() < dt * 9) this.fx.puff(v.p.clone().multiplyScalar(R + 0.02).addScaledVector(v.h, -0.6), { n: 1, c: '#ffffff', s: 0.08, v: 0.25, up: 0.05, life: 0.9 });
      const s = this.sel.has(u.id); if (s || this.hover === u.id) this.fx.ring(v.p.clone().multiplyScalar(R + (dom === 'air' ? Math.max(0.05, this.planet.height(v.p.x, v.p.y, v.p.z, u.c)) : v.alt) + 0.05), dom === 'sea' || dom === 'air' || sea ? 0.46 : squad > 1 ? 0.36 : 0.34, u.n === g.me ? (s ? '#d9ffb0' : '#ffffff') : g.hostile(g.me, u.n) ? '#ff7a62' : '#ffe08a');
    }
    for (const id of this.units.keys()) if (!g.units.has(id)) this.units.delete(id);
    for (let i = this.corpses.length - 1; i >= 0; i--) { const c = this.corpses[i]; c.t += dt; if (c.t > 2.4) { this.corpses.splice(i, 1); continue; } const k = Math.min(1, c.t / 0.45), sink = c.t > 1.6 ? (c.t - 1.6) * 0.35 : 0; M.copy(c.m).multiply(N4.makeTranslation(0, 0.03 - sink, 0)).multiply(N4.makeRotationX(-(k * k) * 1.5)); this.batch(c.key).add(M, 0, 0, 0, c.seed, 0, k * 0.6); }
  }
  /** Workers, caravans, deer and birds: nobody commands them, they just live here. */
  crews = new Crews(this);
  private life(dt: number, inView: (p: THREE.Vector3, r?: number) => boolean) {
    const g = this.g, R = g.R, P = new THREE.Vector3(), H = new THREE.Vector3(), t = g.t;
    if (this.rig.dist < 30) for (const b of g.blds.values()) {
      if (b.prog < 1 || !b.workers || b.type === 'silo' || !g.seen[b.c]) continue; const v = this.blds.get(b.id)!, city = g.cities.get(b.city); if (!city || !inView(v.pos, 6)) continue; const n = g.nations[b.n], key = `u|${CIVS[n.civ].id}|settler|${n.age}|-2`, a = cellDir(g, b.c), c = cellDir(g, city.c), L = dist(g.w.geo, b.c, city.c); if (L > 12) continue;
      for (let i = 0; i < Math.min(2, b.workers); i++) { const per = L * 2.3 + 7, k = ((t + i * per * 0.5 + hash(b.id + i) * per) % per) / per, go = k < 0.42 ? k / 0.42 : k < 0.5 ? 1 : k < 0.92 ? 1 - (k - 0.5) / 0.42 : 0; if (go <= 0.02 || go >= 0.98) continue; const s = 0.9 / L + go * (1 - 1.7 / L); P.copy(c).lerp(a, s).normalize(); H.copy(a).sub(c).multiplyScalar(k < 0.5 ? 1 : -1).normalize(); const off = (hash(b.id * 3 + i) - 0.5) * 0.4; X.crossVectors(P, H).normalize(); P.addScaledVector(X, off / R).normalize(); this.sidestep(P, H, this.planet.aside(P, H, nearest(g.w.geo, P.x, P.y, P.z, b.c), 0.07, false)); const cell = nearest(g.w.geo, P.x, P.y, P.z, b.c); if (g.w.land[cell] < 0 || g.w.rough[cell] === 2 || (g.bAt[cell] && cell !== b.c && cell !== city.c)) continue; this.frame(P, H.x, H.y, H.z, Math.max(0.04, this.planet.height(P.x, P.y, P.z, cell)), WORKER, M); this.batch(key).add(M, t * 8 + i, 1, 0, 0, 0, 0); }
    }
    this.crews.update(dt, inView);
    for (const N of g.nations) if (N.alive) for (const r of N.routes) {
      const A = g.cities.get(r.a), B = g.cities.get(r.b); if (!A || !B) continue; const a = cellDir(g, A.c), b = cellDir(g, B.c), L = dist(g.w.geo, A.c, B.c); for (let i = 0; i < 2; i++) { const per = L * 2.2, k = ((t + (i * per) / 2 + r.a * 7) % per) / per, go = k < 0.5 ? k * 2 : 2 - k * 2; P.copy(a).lerp(b, 0.02 + go * 0.96).normalize(); if (P.angleTo(a) * R < 1.4 || P.angleTo(b) * R < 1.4) continue; const cell = nearest(g.w.geo, P.x, P.y, P.z, this.hint); if (!g.seen[cell] && !this.all || g.bAt[cell] || g.w.rough[cell] === 2) continue; X.copy(P).multiplyScalar(R); if (!inView(X)) continue; H.copy(b).sub(a).multiplyScalar(k < 0.5 ? 1 : -1).normalize(); const sea = g.w.land[cell] < 0, c = g.civ(N.id); this.frame(P, H.x, H.y, H.z, sea ? 0.02 : Math.max(0.04, this.planet.height(P.x, P.y, P.z, cell)), sea ? 0.85 : 0.68, M); this.batch(sea ? `t|${c.color}|${N.age}` : `u|${c.id}|supply|${N.age}|-1`).add(M, t * 7, 1, 0, 0, 0, 0); }
    }
    for (const d of this.herd) { if (g.w.feat[d.c] !== F_GAME || !g.explored[g.me][d.c]) continue; cellDir(g, d.c, P); X.copy(P).multiplyScalar(R); if (!inView(X)) continue; const e1 = T1.set(0, 1, 0).cross(P).normalize().clone(), e2 = new THREE.Vector3().crossVectors(P, e1); for (let i = 0; i < 3; i++) { const q = Math.floor(t / 7 + i * 0.37), k = Math.min(1, ((t / 7 + i * 0.37) % 1) * 3), pt = (n: number): [number, number] => [(hash(d.c * 7 + i * 31 + n) - 0.5) * 0.85, (hash(d.c * 11 + i * 17 + n) - 0.5) * 0.85], A = pt(q), B = pt(q + 1), x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k; P.copy(cellDir(g, d.c)).addScaledVector(e1, x / R).addScaledVector(e2, z / R).normalize(); H.copy(e1).multiplyScalar(B[0] - A[0]).addScaledVector(e2, B[1] - A[1]); this.frame(P, H.x, H.y, H.z, Math.max(0.05, this.planet.height(P.x, P.y, P.z, d.c)), 0.52, M); this.batch('a|deer').add(M, t * 9, k < 1 && this.speed ? 1 : 0, 0, i, 0, g.seen[d.c] ? 0 : 1); } }
    for (const b of this.birds) { b.p.applyAxisAngle(b.ax, b.sp * dt); H.crossVectors(b.ax, b.p); for (let i = 0; i < b.n; i++) { const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2); P.copy(b.p).addScaledVector(b.ax, (s * 0.42) / R).addScaledVector(H, (-Math.abs(s) * 0.36) / R).normalize(); X.copy(P).multiplyScalar(R + 3.2); if (!inView(X)) continue; this.frame(P, H.x, H.y, H.z, 3.2 + Math.sin(this.time + i) * 0.1, 1.5, M); this.batch('bird').add(M, 0, 0, 0, i * 0.31, 0, 0); } }
    void QQ; void YAX;
  }
  private drawGhost() {
    const G = this.ghost; if (!G) { if (this.ghostM) this.ghostM.visible = false; return; } const g = this.g, n = g.nations[g.me], key = `b|${CIVS[n.civ].id}|${G.type}|${n.age}|0,${G.type === 'post' ? g.w.rare[G.c] : -1}`;
    if (key !== this.ghostKey) { if (this.ghostM) { this.scene.remove(this.ghostM); this.ghostM.geometry.dispose(); } this.ghostKey = key; this.ghostM = new THREE.Mesh(this.model(key).geo(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); this.ghostM.matrixAutoUpdate = false; this.ghostM.renderOrder = 7; this.scene.add(this.ghostM); }
    const m = this.ghostM!, d = cellDir(g, G.c), h = new THREE.Vector3(0, -1, 0).addScaledVector(d, d.y); if (h.lengthSq() < 1e-6) h.set(1, 0, 0); this.frame(d, h.x, h.y, h.z, Math.max(0.05, g.w.elev[G.c]) + 0.05 + Math.sin(this.time * 5) * 0.02, 1, m.matrix); m.matrixWorldNeedsUpdate = true; m.visible = true; const mt = m.material as THREE.MeshLambertMaterial; mt.emissive.set(G.ok ? '#1d4a18' : '#8a1410'); mt.color.set(G.ok ? '#ffffff' : '#ff9a8a'); this.fx.ring(this.cellPos(G.c, 0.09), G.type === 'city' ? 1.5 : 0.9, G.ok ? '#c8ff9a' : '#ff6a55');
  }
  /** Screen position of a world point; null when behind the planet. */
  project(p: THREE.Vector3): { x: number; y: number; d: number } | null { const c = this.rig.cam.position, R = this.g.R - 0.4, d = X.copy(p).sub(c), L = d.length(); d.divideScalar(L); const b = c.dot(d), q = b * b - (c.lengthSq() - R * R); if (q > 0 && -b - Math.sqrt(q) < L - 0.8 && -b - Math.sqrt(q) > 0) return null; const v = p.clone().project(this.rig.cam); if (v.z > 1) return null; return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, d: L }; }
  dispose() { this.planet.dispose(); for (const b of this.batches.values()) b.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}
export { IX };
