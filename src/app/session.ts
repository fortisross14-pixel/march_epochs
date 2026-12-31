// One match in progress: runs the clock, turns mouse and keys into orders, and tells the interface what happened.
import { signal } from '@preact/signals';
import * as THREE from 'three';
import { ADMIN, AGES, KNOW, RARES, RES_DEFS, type Bag } from '../data/base';
import { BLD, BUILDINGS, LEVELS, SPACE_PARTS, type BCat } from '../data/buildings';
import { DECREE, GOV, PROJ } from '../data/policy';
import { AIR_REACH, LINES, type Line } from '../data/units';
import { TECHS } from '../data/techs';
import { atSea, canHit } from '../sim/combat';
import { TREATY_NAME } from '../sim/diplomacy';
import { disc, dist, nearest } from '../sim/geo';
import { F_GAME, F_OIL, F_ORE, F_ROCK, F_RUIN, F_TREES } from '../sim/world';
import { DT, NOBODY, type Game } from '../sim/game';
import { meta, toSave } from '../sim/save';
import type { Building, Ev, Hero, Unit, Mark } from '../sim/types';
import { CIVS } from '../data/civs';
import { ARMY_MAX, ITEM, WALLS, WAR, faceOf, itemArt } from '../data/heroes';
import { armyOf, canJoin, heroOf, heroUnit, join, leave } from '../sim/heroes';
import { isWall } from '../sim/works';
import { jobAt, risk, scorch, whyNotScorch, whyNotSpy } from '../sim/spies';
import { canSquare, canVolley } from '../sim/future';
import { JUMP_REACH, boarding, jump, whyNotJump } from '../sim/raid';
import { ROOM, canHide, hideout, leaveB } from '../sim/hide';
import { digCells, dropField, fieldCost, fieldsOf, startDig, startLine, whyNotField } from '../sim/field';
import { dropWall, wallCells, wallLineCost, whyNotStep } from '../sim/ramparts';
import { isWallKind, WALL_LINE, WALL_TOOL, type WallKind } from '../data/walls';
import { owned, record } from './chronicle';
import type { HeirloomId } from '../data/heirlooms';
import { cityAt, landPrice, siteAt } from '../sim/late';
import { EXPLORE_R, HELP_R, RADIO_R, STORM_R } from '../data/mastery';
import { mark } from '../sim/standing';
import { TURNING, turningArt } from '../data/turning';
import { BURN_R, CAMP_R, MASTERY, masteryArt } from '../data/mastery';
import { mastered, openAge, use, whyNotUse, wildAt } from '../sim/mastery';
import { WAYS, FIELD, FIELD_MAX, LINE_MAX, type FieldKind } from '../data/field';
import { View, cellDir } from '../render/view';
import { audio } from '../audio/audio';
import { Overlay } from './overlay';
import { saveSlot, settings } from './store';
import { finished } from './progress';
import { beds, lodging, newHome } from '../sim/homes';

export interface Fix { text: string; label?: string; act?: () => void; t: number; }
export interface Toast { id: number; text: string; icon: string; tone: 'info' | 'good' | 'bad'; c: number; at: number; n?: number; art?: [string, number]; }
export type Panel = '' | 'tech' | 'nations' | 'economy' | 'victory' | 'court' | 'heroes' | 'mastery' | 'menu';
export type Mode = { k: 'none' } | { k: 'build'; type: string } | { k: 'amove' } | { k: 'found' } | { k: 'nuke'; b: number } | { k: 'missile'; b: number } | { k: 'jump' } | { k: 'dig'; f: FieldKind | WallKind | 'fill' | 'raze' } | { k: 'verb'; id: string };
const YOU = 'You';
/** News about what a Mastery did carries its picture. */
const DEEDS: Record<string, string> = { prayer: 'pilgrim', 'two-coins': 'hire', spyglass: 'explore', 'scroll-unfurled': 'buy', 'rally-the-troops': 'callup', 'radio-tower': 'radio', 'robot-golem': 'print', 'meteor-impact': 'orbit', 'cargo-crate': 'aid', 'pirate-flag': 'pirate', 'lightning-storm': 'storm', 'burning-tree': 'burn', 'old-wagon': 'pack', 'coins-pile': 'tribute', 'scroll-quill': 'selltech', teacher: 'school', kneeling: 'vassal' };
const way = (k: keyof typeof WAYS): [string, number] => ['ways', WAYS[k]];
const LATE_R: Record<string, number> = { explore: EXPLORE_R, airlift: HELP_R, radio: RADIO_R, storm: STORM_R, orbit: 2 };
/** A discovery took minutes, so its message waits until you have a moment to look. */
const stay = (t: Toast) => (t.art?.[0] === 'tech' ? 25000 : 9000);
export class Session {
  tick = signal(0); toasts = signal<Toast[]>([]); panel = signal<Panel>(''); mode = signal<Mode>({ k: 'none' }); banner = signal<{ kind: 'age' | 'war' | 'vote' | 'wonder'; a: number; b?: number; w?: string; t: number } | null>(null);
  /** Heirlooms this match has just earned. */ earned = signal<HeirloomId[]>([]);
  turnOpen = signal(false); /** The page between two ages. */ agePage = signal<{ a: number; was: Mark; saved: boolean | null } | null>(null);
  /** "You can't", with what is missing and a way to get it. */
  fix = signal<Fix | null>(null);
  /** Campaign: the briefing is open, someone speaks, the goal being explained. */
  story = signal(false); said = signal<{ who: string; text: string; t: number } | null>(null); private lines: { who: string; text: string }[] = []; private saidT = 0; log: { who: string; text: string }[] = []; goal = '';
  tab = signal<BCat | 'walls'>('economy'); armed = signal(false); focusN = signal(-1); over = signal(false);
  v: View; ov: Overlay; sel = new Set<number>(); selB = 0; look = 0; // look: a rival unit being inspected
  speed = 1; paused = false; alertC = -1; private acc = 0; private last = 0; private raf = 0; private uiT = 0; private ovT = 0; private tid = 1; private autoT = 0; private slow = 0; private off: (() => void)[] = [];
  mouse = { x: -1, y: -1, in: false }; box: { x0: number; y0: number; x1: number; y1: number } | null = null; private down: { x: number; y: number; b: number; t: number; shift: boolean } | null = null; private keys = new Set<string>(); private lastClick = { t: 0, line: '' }; hoverC = -1; hoverId = 0; private lastWarn = 0; private hurtAt = new Map<string, number>(); moved = 0; zoomed = 0; idleI = 0;
  constructor(public g: Game, public canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.v = new View(g, canvas); this.ov = new Overlay(this, overlay); this.v.setQuality(settings.value.quality); this.v.planet.snap(); this.v.onSound = (k, p, vol, pitch) => { const d = p.distanceTo(this.v.rig.cam.position); if (d < 60) { const s = this.v.project(p); audio.play(k, (vol ?? 1) * Math.min(1, 14 / d), s ? (s.x / innerWidth) * 2 - 1 : 0, pitch); } };
    const c = g.capital(g.me)?.c ?? g.byNation[g.me][0]?.c; if (c !== undefined) this.v.rig.jump(cellDir(g, c), 34); if (g.mission && g.t < 1) this.story.value = true; this.v.rig.want = 13; this.oil(false); this.listen(); this.bump();
  }
  bump() { this.tick.value++; }
  begin() { this.story.value = false; this.last = performance.now(); this.v.rig.want = 13; audio.play('page'); this.bump(); }
  hush() { this.saidT = 0; this.talk(performance.now()); }
  /** One voice at a time, long enough to read. */
  private talk(t: number) { if (this.said.value && t < this.saidT) return; const n = this.lines.shift(); if (!n) { if (this.said.value) this.said.value = null; return; } this.said.value = { ...n, t }; this.saidT = t + 3500 + n.text.length * 62; audio.play('page', 0.7); }
  get groups() { return this.g.groups; }
  get n() { return this.g.nations[this.g.me]; }
  start() { this.last = performance.now(); const f = (t: number) => { this.raf = requestAnimationFrame(f); this.frame(t); }; this.raf = requestAnimationFrame(f); }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.v.dispose(); }
  private frame(t: number) {
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; const g = this.g;
    this.camera(); const run = !this.paused && !this.over.value && !this.story.value && !this.agePage.value && this.panel.value !== 'menu' && !(this.g.mission && this.panel.value === 'victory');
    if (run) { this.acc += dt * this.speed; let k = 0; const t0 = performance.now(); while (this.acc >= DT && k < 10 && performance.now() - t0 < 14) { g.step(); this.acc -= DT; k++; } if (this.acc > 1) this.acc = 0; }
    const ev = g.drain(); if (ev.length) { this.v.events(ev); this.handle(ev); }
    this.hover(); this.v.sel = this.sel; this.v.selB = this.selB || (this.look && g.blds.has(this.look) ? this.look : 0); this.v.hover = this.hoverId; this.v.render(dt, this.speed, !run);
    if (t - this.ovT > 24) { this.ovT = t; this.ov.draw(dt); }
    if (t - this.uiT > 220) { this.uiT = t; this.clean(); if (g.mission) { if (run) this.talk(t); if ((this.moved > 8 && this.zoomed > 0) || g.t > 75) g.mission.s.v.cam = 1; } const cp = g.capital(g.me); if (cp && run && g.t > 30) { const w = g.winterAt(cp.c); if (w > 0.12 && this.wasW <= 0.12 && this.n.age < 6) this.alert('winter', cp.c); this.wasW = w; if (this.n.idle > 2 && this.n.idle > this.n.pop * 0.12 && (this.n.auto || (this.n.idle > 5 && this.n.jobs.every((j, i) => j >= this.n.slots[i])))) this.alert('jobs', cp.c); } this.bump(); audio.mood(this.n.age, [...g.byNation[g.me]].some((u) => g.t - u.hit < 6), g.winterAt(this.focusCell())); }
    if (run && g.t - this.autoT > 150) { this.autoT = g.t; if (g.t > 60) void this.save('auto'); }
    if (settings.value.autoQ && document.visibilityState === 'visible') { this.slow = this.v.fps < 26 ? this.slow + dt : Math.max(0, this.slow - dt); if (this.slow > 5 && this.v.quality > 0) { this.slow = 0; this.v.setQuality(this.v.quality - 1); this.v.fps = 45; } }
  }
  private clean() { for (const i of this.sel) if (!this.g.units.has(i)) this.sel.delete(i); if (this.selB && this.g.blds.get(this.selB)?.n !== this.g.me) this.selB = 0; if (this.look && !this.g.units.has(this.look) && !this.g.blds.has(this.look)) this.look = 0; const now = performance.now(); if (this.toasts.value.some((x) => now - x.at > stay(x))) this.toasts.value = this.toasts.value.filter((x) => now - x.at <= stay(x)); if (this.fix.value && now - this.fix.value.t > 7000) this.fix.value = null; if (this.banner.value && now - this.banner.value.t > (this.banner.value.kind === 'age' ? 6500 : 5000)) this.banner.value = null; }
  focusCell() { const f = this.v.rig.focus; return nearest(this.g.w.geo, f.x, f.y, f.z, this.hoverC < 0 ? 0 : this.hoverC); }
  async save(id = 'auto') { if (this.g.s.field) return true; if (id === 'auto' && this.g.mission) id = 'camp'; /* a campaign never overwrites a single player autosave */ return saveSlot({ id, ...meta(this.g) }, toSave(this.g)); }
  private homes = 0; private sure = { key: '', t: 0 };
  toast(text: string, icon: string, tone: Toast['tone'] = 'info', c = -1, n?: number, art?: [string, number]) { if (!art && DEEDS[icon]) art = ['deeds', masteryArt(DEEDS[icon])]; const old = this.toasts.value; if (old.some((x) => x.text === text && performance.now() - x.at < 4000)) return; this.toasts.value = [...old, { id: this.tid++, text, icon, tone, c, at: performance.now(), n, art }].slice(-5); }
  warn(text: string) { const t = performance.now(); if (t - this.lastWarn < 250) return; this.lastWarn = t; audio.play('no'); this.ov.note(text); }
  /** Says what is in the way and offers one click that solves it. */
  offer(text: string, label?: string, act?: () => void) { audio.play('no'); this.fix.value = { text, label, act, t: performance.now() }; this.bump(); }
  private done(why: string) { if (why) return this.offer(why); audio.play('aye'); this.fix.value = null; this.bump(); }
  /** Not enough of something: buy it, send people for it, or place the building that makes it. */
  short(cost: Bag, what: string) {
    const g = this.g, n = this.n, me = g.me, miss = cost.map((v, i) => Math.max(0, Math.ceil(v - n.res[i]))), r = miss.reduce((a, v, i) => (v / RES_DEFS[i].value > miss[a] / RES_DEFS[a].value ? i : a), 0), R = RES_DEFS[r]; if (!miss[r]) return; const low = R.name.toLowerCase(), text = `${what} needs ${miss.map((v, i) => (v ? `${v} more ${RES_DEFS[i].name.toLowerCase()}` : '')).filter(Boolean).join(' and ')}`;
    if (r !== ADMIN && g.bldsOf[me].some((b) => b.type === 'market' && b.prog >= 1)) {
      const from = g.goods(n).filter((i) => i !== r && (i !== KNOW || g.mission) && !miss[i]).map((i) => ({ i, pay: Math.ceil(miss[r] / g.exchangeRate(me, i, r) / 5) * 5 })).filter((x) => n.res[x.i] - cost[x.i] >= x.pay + 40).sort((a, b) => (n.res[b.i] - cost[b.i] - b.pay) / RES_DEFS[b.i].value - (n.res[a.i] - cost[a.i] - a.pay) / RES_DEFS[a.i].value)[0];
      if (from) return this.offer(text, `Buy ${miss[r]} ${low} for ${from.pay} ${RES_DEFS[from.i].name.toLowerCase()}`, () => this.done(g.exchange(me, from.i, r, from.pay) ? '' : 'The Market cannot do that now'));
    }
    if (!n.auto && n.jobs[r] < n.slots[r] && g.free(n) > 0) { const k = Math.min(3, g.free(n), n.slots[r] - n.jobs[r]); return this.offer(text, `Send ${k} to ${r === ADMIN ? 'the offices' : low}`, () => { let w = ''; for (let i = 0; i < k && !w; i++) w = g.setJobs(n, r, 1); this.done(w === NOBODY ? '' : w); }); }
    const d = BUILDINGS.find((x) => x.res === r && g.unlocked(me, x) && g.can(me, g.buildCost(me, x.id))); if (d && n.jobs[r] >= n.slots[r]) return this.offer(text, `Place a ${g.bName(me, d.id)}`, () => { this.fix.value = null; this.tab.value = d.cat; this.setBuild(d.id); });
    this.offer(text);
  }
  /** People go where you point. Shift sends five. */
  sendTo(b: Building, many = false) {
    const g = this.g; let k = 0, w = ''; for (; k < (many ? 5 : 1) && !w; k++) w = g.sendTo(b);
    if (w && k < 2) { if (w === NOBODY) return this.offer(w, 'Take one off the busiest job', () => { const x = g.callUp(this.n) || g.sendTo(b); this.done(x); this.hail(b); }); return this.warn(w); }
    this.hail(b); audio.play('aye'); this.bump();
  }
  private hail(b: Building) { this.v.fx.ping(this.v.cellPos(b.c), '#ffe08a', 1.1); }
  go(c: number, d?: number) { if (c >= 0) this.v.rig.flyTo(cellDir(this.g, c), d); }
  name(n: number) { return n === this.g.me ? YOU : this.g.civ(n).name; }
  private handle(evs: Ev[]) {
    const g = this.g, me = g.me, met = (n: number) => n === me || g.pair(me, n).met, nm = (n: number) => (met(n) ? g.civ(n).name : 'An unknown nation'), lo = (n: number) => nm(n).replace(/^The /, 'the ').replace(/^An /, 'an ');
    for (const e of evs) switch (e.k) {
      case 'grow': if (e.n === me) { const x = [...g.cities.values()].find((q) => q.c === e.c); if (x) { const at = newHome(g, x); this.v.crews.arrive(at, () => { this.ov.float(at, '+1 citizen', '#c8ff9a'); }); } } break;
      case 'built': if (e.n === me) { const d = BLD[e.type]; if (e.type === 'house' && g.t > 2) { const b = g.blds.get(e.id), x = b && g.cities.get(b.city), k = Math.min(4, lodging(g, me).get(e.id) ?? 0); if (x) for (let i = 0; i < k; i++) this.v.crews.arrive(e.c, () => {}, x.c, i * 0.7); } if (e.type === 'house' && g.t > 2 && settings.value.hints && this.homes++ < 2) this.toast(`Homes ready: room for ${beds(g, g.blds.get(e.id)!)} more. People will come by themselves`, 'house', 'good', e.c); if (e.type !== 'house' && g.t > 2) this.toast(`${g.bName(me, e.type)} finished${!this.n.auto && d.slots && d.res !== undefined ? `: ${d.slots} jobs open` : ''}`, d.icon, 'good', e.c, undefined, e.type === 'bunker' || e.type === 'shield' ? way(e.type) : undefined); if (d.cat === 'wonder' && g.t > 2) this.marvel(e.type, e.c); } else if (BLD[e.type].cat === 'wonder' && g.t > 2) this.toast(`${nm(e.n)} completed the ${BLD[e.type].name}`, BLD[e.type].icon, 'bad', met(e.n) ? e.c : -1, e.n); break;
      case 'route': { const c = g.cities.get(e.b); if (c && !g.s.field) this.toast(`Caravans to ${c.name} bring ${RES_DEFS[e.r].name.toLowerCase()}`, 'chart', 'good', c.c, c.n); break; }
      case 'tech': if (e.n === me) { const next = this.n.tech >= 0 ? this.n.tech : this.n.techQ[0], T = TECHS[e.tech]; this.toast(`${T.name} learned${T.unlock?.length ? `. You can build: ${T.unlock.map((u) => BLD[u].name).join(', ')}` : ''}${next === undefined ? '. Choose what to study next' : ''}`, T.icon, 'good', -1, undefined, ['tech', e.tech]); audio.play('tech'); } break;
      case 'age': if (e.n === me) { this.oil(true); if (g.mission || g.win) { this.banner.value = { kind: 'age', a: e.age, t: performance.now() }; audio.play('age'); void this.save('auto'); } else { const was = this.n.mark ?? mark(g, this.n); this.n.mark = mark(g, this.n); this.banner.value = null; this.agePage.value = { a: e.age, was, saved: null }; void this.save('auto').then((ok) => { if (this.agePage.value) this.agePage.value = { ...this.agePage.value, saved: ok }; }); } } else if (met(e.n)) this.toast(`${nm(e.n)} entered the ${AGES[e.age - 1].name}`, 'hourglass', 'info', -1, e.n); break;
      case 'met': if (e.a === me || e.b === me) { const o = e.a === me ? e.b : e.a; this.toast(`You met ${lo(o)}`, g.civ(o).emblem, 'info', g.capital(o)?.c ?? -1, o); audio.play('meet'); } break;
      case 'war': if (e.a === me || e.b === me) { this.banner.value = { kind: 'war', a: e.a, b: e.b, t: performance.now() }; audio.play('war'); } else if (met(e.a) && met(e.b)) this.toast(`${nm(e.a)} declared war on ${lo(e.b)}`, 'crossed-swords', 'info', -1, e.a); break;
      case 'peace': if (e.a === me || e.b === me) { this.toast(`Peace with ${lo(e.a === me ? e.b : e.a)}`, 'peace-dove', 'good'); audio.play('meet'); } break;
      case 'treaty': if (e.a === me || e.b === me) this.toast(`${TREATY_NAME[e.t]} ${e.on ? 'signed with' : 'ended with'} ${lo(e.a === me ? e.b : e.a)}`, 'scroll-unfurled', e.on ? 'good' : 'bad', -1, e.a === me ? e.b : e.a); break;
      case 'offer': if (e.offer.to === me) audio.play('offer'); break;
      case 'reply': this.toast(`${nm(e.from)}: “${e.why}”`, g.civ(e.from).emblem, e.ok ? 'good' : 'bad', -1, e.from); break;
      case 'capture': if (e.from === me) { this.toast(`${nm(e.n)} captured ${g.cities.get(e.city)?.name ?? 'your city'}`, 'broken-wall', 'bad', g.cities.get(e.city)?.c ?? -1, e.n, ['war', WAR.broken]); this.alertC = g.cities.get(e.city)?.c ?? -1; audio.play('lost'); } else if (e.n === me) { this.toast(`${g.cities.get(e.city)?.name} is yours`, 'crown', 'good', g.cities.get(e.city)?.c ?? -1, undefined, ['war', WAR.keep]); audio.play('win'); } break;
      case 'found': if (e.n === me && g.t > 2) this.toast(`${g.cities.get(e.city)?.name} founded`, 'village', 'good', g.cities.get(e.city)?.c ?? -1); break;
      case 'ruin': if (e.n === me) this.ov.float(e.c, `+${Math.round(e.amt)} ${RES_DEFS[e.res].name}`, RES_DEFS[e.res].color); break;
      case 'out': this.toast(e.n === me ? 'Your nation has fallen' : `${nm(e.n)} fell`, 'tombstone', 'info', -1, e.n); break;
      case 'vote': this.banner.value = { kind: 'vote', a: 0, t: performance.now() }; audio.play('meet'); break;
      case 'project': { const p = PROJ[e.id]; if (e.n === me) { this.toast(`${p.name} learned`, p.icon, 'good', e.c); audio.play('tech'); } else if (p.big && met(e.n)) this.toast(`${nm(e.n)} finished work on ${p.name.replace(/^The /, 'the ')}`, p.icon, p.id === 'bomb' ? 'bad' : 'info', -1, e.n); break; }
      case 'level': if (e.n === me) this.toast(`${g.cities.get(e.city)?.name} is now a ${LEVELS[e.lvl - 1].name}`, 'village', 'good', g.cities.get(e.city)?.c ?? -1); break;
      case 'upgraded': if (e.n === me) this.toast(`${g.bName(me, e.type)} improved to level ${e.lv}`, BLD[e.type].icon, 'good', e.c); break;
      case 'gov': if (e.n === me) { this.toast(`${GOV[e.id].name} proclaimed`, GOV[e.id].icon, 'good'); audio.play('win', 0.6); } else if (met(e.n)) this.toast(`${nm(e.n)} became a ${GOV[e.id].name.toLowerCase()}`.replace(' a e', ' an e'), GOV[e.id].icon, 'info', -1, e.n); break;
      case 'decree': if (e.n === me) { this.toast(`${DECREE[e.id].name} begins`, DECREE[e.id].icon, 'good'); audio.play('horn'); } break;
      case 'council': { const who = e.n === me ? 'You' : nm(e.n); if (e.call) { this.toast(e.n === me ? 'Your council meets in a minute. Win friends now' : `${who} called a world council. It votes in a minute`, 'round-table', e.n === me ? 'good' : 'bad', -1, e.n); audio.play('offer'); } else if (!e.ok) this.toast(`The council chose nobody. ${who} had ${e.yes} of ${e.need} votes`, 'round-table', 'info', -1, e.n); break; }
      case 'missile': if (g.seen[e.c] || e.n === me) this.toast(`${nm(e.n)} fired a guided missile`, 'missile-launcher', e.n === me ? 'info' : 'bad', e.c, e.n); break;
      case 'nuke': this.toast(`${nm(e.n)} launched an atomic missile`, 'missile-launcher', 'bad', e.c, e.n); break;
      case 'spacepart': this.toast(`${nm(e.n)} finished the ${SPACE_PARTS[e.part].name}`, SPACE_PARTS[e.part].icon, e.n === me ? 'good' : 'bad', -1, e.n); break;
      case 'launch': this.toast(e.n === me ? 'The colony ship is on its way' : `${nm(e.n)} launched a colony ship`, 'rocket', e.n === me ? 'good' : 'bad', g.bldsOf[e.n].find((b) => b.type === 'space')?.c ?? -1, e.n); break;
      case 'ecolead': this.toast(e.on ? `${nm(e.n)} took the economic lead. ${Math.round(g.ecoTime(e.n) / 60)} minutes to victory` : `${nm(e.n)} lost the economic lead`, 'chart', e.on === (e.n === me) ? 'good' : 'bad', -1, e.n); break;
      case 'spy': { const bn = g.bName(e.from, e.type), ct = nm(e.from); if (e.n === me) { const done = { tech: `Your spy stole ${TECHS[e.tech]?.name} from ${ct}`, know: `Your spy stole ${e.amt} knowledge from ${ct}`, sabotage: `Your spy wrecked the ${bn} of ${ct}`, unrest: `Your spy stirred up trouble in ${ct}`, caught: `${ct} caught your spy` }[e.what]; this.toast(done, 'spy', e.what === 'caught' ? 'bad' : 'good', e.c, undefined, way(e.what === 'sabotage' ? 'sabotage' : 'spy')); audio.play(e.what === 'caught' ? 'alert' : 'ready'); } else if (e.from === me) { const got = { tech: `Someone stole the secret of ${TECHS[e.tech]?.name} from your ${bn}`, know: `Someone stole ${e.amt} knowledge from your ${bn}`, sabotage: `Sabotage! Your ${bn} is damaged and stands idle`, unrest: 'Someone is stirring up trouble in your city', caught: `You caught a spy from ${nm(e.n)}` }[e.what]; this.toast(got, 'spy', e.what === 'caught' ? 'good' : 'bad', e.c, undefined, way(e.what === 'sabotage' ? 'sabotage' : 'spy')); audio.play(e.what === 'caught' ? 'ready' : 'alert'); } break; }
      case 'sniffed': if (e.n === me) { this.toast('Your spy found guerrillas hiding in a building', 'hooded-figure', 'good', e.c, undefined, way('guer')); this.ov.pulse(e.c); } break;
      case 'scorch': { const ct = g.cities.get(e.city)?.name ?? 'the city'; if (e.n === me || g.explored[me][e.c]) this.toast(e.n === me ? `The fields of ${ct} burn. Invaders will starve there` : `${nm(e.n)} burned the fields of ${ct}`, 'burning-forest', 'bad', e.c, e.n, way('scorch')); break; }
      case 'raid': { const what = `${e.amt} ${RES_DEFS[e.res].name.toLowerCase()}`; if (e.from === me) { this.toast(`Raiders plundered your ${g.bName(me, e.type)} and took ${what}. Work stops for a minute`, 'torch', 'bad', e.c, undefined, way('raid')); this.alertC = e.c; this.ov.pulse(e.c); audio.play('alert'); } else if (e.n === me) { this.ov.float(e.c, `+${what}`, '#ffcf6a'); audio.play('ready', 0.6); } break; }
      case 'blockade': { const ct = g.cities.get(e.city)?.name ?? 'the city'; if (e.from === me) { this.toast(e.on ? `Enemy ships closed the harbor of ${ct}. No fishing, no trade by sea` : `The harbor of ${ct} is open again`, 'anchor', e.on ? 'bad' : 'good', e.c, undefined, way('blockade')); if (e.on) { this.alertC = e.c; audio.play('alert'); } } else if (e.n === me) this.toast(e.on ? `Your fleet closed the harbor of ${ct}` : `${ct} can sail again`, 'anchor', e.on ? 'good' : 'info', e.c, undefined, way('blockade')); break; }
      case 'jump': if (e.n !== me && g.hostile(me, e.n) && g.owner[e.c] === me) { this.toast('Enemy paratroopers are coming down in your land', 'parachute', 'bad', e.c, undefined, way('jump')); this.alertC = e.c; this.ov.pulse(e.c); audio.play('alert'); } break;
      case 'hint': if (e.n === me) { this.toast(`Shots from inside your ${g.bName(me, g.blds.get(e.id)?.type ?? 'house')}. Someone is hiding there`, 'hooded-figure', 'bad', e.c, undefined, way('guer')); this.alertC = e.c; this.ov.pulse(e.c); audio.play('alert'); } break;
      case 'ambush': if (e.from === me) this.alert('ambush', e.c); else if (e.n === me) this.ov.float(e.c, 'Ambush!', '#ffcf6a'); break;
      case 'nogate': if (e.n === me) this.toast(`${g.cities.get(e.city)?.name ?? 'Your town'} is closed in. Add a gate so your people can get out`, 'medieval-gate', 'bad', g.cities.get(e.city)?.c ?? -1); break;
      case 'dug': if (isWallKind(e.f)) { if (e.n === me && (e.m > 1 || e.f === 'wtower')) this.toast(`${WALL_TOOL[e.f].name} finished`, e.f === 'wtower' ? 'watchtower' : 'stone-wall', 'good', e.c); } else if (e.n === me && e.m > 1) this.toast(`${FIELD[e.f].name} finished`, FIELD[e.f].icon, 'good', e.c, undefined, e.f === 'canal' ? undefined : way(e.f)); break;
      case 'shield': if (e.n === me && !e.on) { this.toast('Your energy shield is empty. It needs a quiet moment to fill up', 'energy-shield', 'bad', e.c, undefined, way('shield')); audio.play('alert'); } break;
      case 'jam': { const u = g.units.get(e.id), b = g.blds.get(e.id); if (e.n !== me && (u ?? b)?.n === me && g.t > this.jamT) { this.jamT = g.t + 25; this.toast(`Enemy hackers froze your ${u ? g.unitName(me, u.line, u.tier, u.uq) : g.bName(me, b!.type)}`, 'virus', 'bad', e.c, undefined, way('jam')); } break; }
      case 'field': if (e.boom && e.f === 'mine' && e.n === me && g.seen[e.c]) this.toast('One of your mines went off', 'mine-explosion', 'good', e.c); else if (e.boom && e.f === 'mine' && e.n !== me && g.byNation[me].some((u) => dist(g.w.geo, u.c, e.c) < 1.3)) this.alert('mine', e.c); break;
      case 'walls': if (e.n === me) { const c = g.cities.get(e.city)!; this.toast(e.fresh ? `${c.name} has its ${WALLS[e.lvl - 1].name}` : `The walls of ${c.name} are whole again`, 'stone-wall', 'good', c.c, undefined, ['war', WAR.wall + e.lvl - 1]); } break;
      case 'road': if (e.n === me) { const a = g.cities.get(e.a), b = g.cities.get(e.b); if (a && b) this.toast(e.on ? `The road from ${a.name} to ${b.name} is open` : `Enemies cut the road from ${a.name} to ${b.name}`, 'stone-path', e.on ? 'good' : 'bad', e.on ? a.c : g.roads.find((r) => r.a === e.a && r.b === e.b)?.cells.find((c) => g.road[c] === 2) ?? a.c, undefined, ['war', WAR.road]); } break;
      case 'fate': { if (e.f === 'vassal') { if (e.n === me) this.toast(`${g.cities.get(e.city)?.name} keeps its ruler and owes you troops`, 'kneeling', 'good', g.cities.get(e.city)?.c ?? -1); break; } if (e.f === 'tribute') break; const pic: [string, number] = ['war', e.f === 'loot' ? WAR.loot : WAR.free], c = g.cities.get(e.city)?.name ?? 'the city'; if (e.n === me) this.toast(e.f === 'loot' ? `${c} was looted` : `${c} now belongs to ${lo(e.to)}`, e.f === 'loot' ? 'open-treasure-chest' : 'peace-dove', 'good', -1, undefined, pic); else if (met(e.n) && (e.from === me || e.to === me || g.explored[me][g.cities.get(e.city)?.c ?? 0])) this.toast(e.f === 'loot' ? `${nm(e.n)} looted ${c}` : e.to === me ? `${nm(e.n)} gave ${c} back to you` : `${nm(e.n)} gave ${c} to ${lo(e.to)}`, e.f === 'loot' ? 'open-treasure-chest' : 'peace-dove', e.to === me ? 'good' : e.from === me ? 'bad' : 'info', -1, e.n, pic); break; }
      case 'hero': { const h = g.nations[e.n].heroes.find((x) => x.id === e.id); if (!h) break; const pic: [string, number] = ['commanders', faceOf(CIVS[g.nations[e.n].civ].id, g.nations[e.n].civ, h.name)]; if (e.n === me) { const T = { hired: [`${h.name} is ready to lead`, 'good'], level: [`${h.name} reached level ${h.lv}${h.lv === 2 || h.lv === 4 ? ' and can carry one more object' : ''}`, 'good'], fell: [`${h.name} was wounded and is out of the fight`, 'bad'], back: [`${h.name} is back`, 'good'] }[e.what] as [string, Toast['tone']]; this.toast(T[0], 'overlord-helm', T[1], e.c, undefined, pic); if (e.what === 'level') { this.ov.float(e.c, `Level ${h.lv}`, '#ffd36b'); audio.play('win', 0.5); } else if (e.what === 'fell') audio.play('lost', 0.6); } else if (e.what === 'fell' && e.by === me) { this.toast(`You defeated ${h.name} of ${lo(e.n)}`, 'overlord-helm', 'good', e.c, undefined, pic); audio.play('win', 0.6); } break; }
      case 'item': { const d = ITEM[e.item], pic: [string, number] = ['objects', itemArt(e.item)]; if (e.n === me) { this.toast(e.how === 'found' ? `Treasure found: ${d.name}` : e.how === 'made' ? `${d.name} is ready. Give it to a commander` : `You won the ${d.name}`, d.icon, 'good', e.c, undefined, pic); if (e.how !== 'made') audio.play('win', 0.7); else audio.play('built'); } else if (e.how === 'taken' && e.from === me) this.toast(`${nm(e.n)} took the ${d.name}`, d.icon, 'bad', e.c, e.n, pic); else if (e.how === 'found' && met(e.n)) this.toast(`${nm(e.n)} found the ${d.name}`, d.icon, 'info', -1, e.n, pic); break; }
      case 'turning': if (e.n === me) { const d = TURNING[e.id], cp = g.capital(me)?.c ?? -1, pic: [string, number] = ['turning', turningArt(e.id)];
        if (e.what === 'news') { this.turnOpen.value = true; audio.play('horn'); } else if (e.what === 'hit') { this.turnOpen.value = false; this.toast(`${d.name}. ${e.ans === 'pay' ? 'You were ready' : d.now}`, d.icon, e.ans === 'pay' ? 'good' : 'bad', cp, undefined, pic); audio.play(e.ans === 'pay' ? 'meet' : 'alert'); }
        else if (e.what === 'kill') { this.toast(e.id === 'winter' ? `A giant fell. ${e.amt} food for everybody` : `One band beaten. They leave ${e.amt} food behind`, d.icon, 'good', cp, undefined, pic); audio.play('ready'); } else if (e.what === 'revolt') { this.toast(`${g.cities.get(e.amt!)?.name} is in revolt over the new faith`, d.icon, 'bad', g.cities.get(e.amt!)?.c ?? cp, undefined, pic); audio.play('alert', 0.7); } else if (e.what === 'loss') this.ov.float(e.amt!, '−1 citizen', '#ff9a86'); else if (e.what === 'sent') { this.toast(e.id === 'machines' ? 'Machines without a master are walking toward your towns' : 'Thousands of strangers are walking toward your towns', e.id === 'machines' ? 'robot-antennas' : 'walking-boot', 'bad', cp, undefined, pic); this.alertC = cp; audio.play('alert'); } else if (e.what === 'end') { this.toast(`${d.name} is over`, d.icon, 'good', cp, undefined, pic); audio.play('meet'); } } break;
      case 'count': this.toast(`${e.n === me ? 'You left' : e.n >= 0 && met(e.n) ? `${nm(e.n)} left` : e.n >= 0 ? 'Somebody left' : 'Time is running out in'} the last age. The world is counted in ${Math.max(1, Math.round((e.at - g.t) / 60))} minutes`, 'hourglass', 'info', -1, undefined, ['turning', 15]); audio.play('alert', 0.7); break;
      case 'league': { const A = e.against === me ? 'you' : lo(e.against); if (e.what === 'form') { this.toast(`Some nations formed a league against ${A}`, 'round-table', e.against === me ? 'bad' : 'info', -1, undefined, ['turning', 13]); audio.play(e.against === me ? 'war' : 'offer', 0.7); } else if (e.what === 'leave' && e.against === me) this.toast(`${nm(e.n)} left the league against you`, 'round-table', 'good', -1, e.n, ['turning', 13]); else if (e.what === 'join' && e.n === me) this.toast(`You joined the league against ${A}`, 'round-table', 'good', -1, undefined, ['turning', 13]); else if (e.what === 'end' && (e.against === me || g.league === null)) this.toast(`The league against ${A} is over`, 'round-table', e.against === me ? 'good' : 'info', -1, undefined, ['turning', 13]); break; }
      case 'mastery': { const d = MASTERY[e.id]; if (e.n === me) { this.toast(`${d.name}: you can now ${d.act.charAt(0).toLowerCase()}${d.act.slice(1)}`, d.icon, 'good', -1, undefined, ['deeds', masteryArt(e.id)]); audio.play('win', 0.6); } else if (met(e.n)) this.toast(`${nm(e.n)} chose ${d.name}`, d.icon, 'info', -1, e.n, ['deeds', masteryArt(e.id)]); break; }
      case 'verb': if (e.n === me) { if (e.id === 'pilgrim') { this.toast(`${e.m} ${e.m === 1 ? 'pilgrim' : 'pilgrims'} came to stay`, 'prayer', 'good', e.c); audio.play('ready'); } else if (e.id === 'hire') { this.toast('The company is here. Mind the wages', 'two-coins', 'good', e.c); audio.play('horn'); } else if (e.id === 'tame') { this.ov.float(e.c, 'Tamed', '#c8ff9a'); audio.play('ready'); }
        else if (e.id === 'explore') { this.toast(`The expedition is home with ${e.m} food and ${e.m} knowledge`, 'spyglass', 'good', e.c); audio.play('meet'); } else if (e.id === 'trains') this.ov.float(e.c, `${e.m} ${e.m === 1 ? 'squad' : 'squads'} arrived`, '#c8ff9a'); else if (e.id === 'buy') { this.toast(`${g.cities.get(e.m)?.name} is yours. Everybody signed`, 'scroll-unfurled', 'good', e.c); audio.play('coin'); } else if (e.id === 'callup') { this.toast('Four citizens put on uniforms', 'rally-the-troops', 'good', e.c); audio.play('horn'); }
        else if (e.id === 'airlift') { this.ov.float(e.c, 'Supplies', '#c8ff9a'); audio.play('ready'); } else if (e.id === 'radio') { this.toast(e.m ? 'An enemy squad joined you' : 'They listened, and lost heart', 'radio-tower', 'good', e.c); audio.play('meet'); } else if (e.id === 'print') { this.toast('Four made workers are ready', 'robot-golem', 'good', e.c); audio.play('ready'); } else if (e.id === 'orbit') { this.toast('The marines are down', 'meteor-impact', 'good', e.c); audio.play('horn'); } else if (e.id === 'storm') audio.play('boom', 0.6); else if (e.id === 'aid') { this.toast(`${nm(e.m)} will remember your help`, 'cargo-crate', 'good', -1, e.m); audio.play('meet'); } else if (e.id === 'caught') this.toast(`${nm(e.m)} found out who sent the privateers`, 'pirate-flag', 'bad', -1, e.m); }
        else if (e.m === me && e.id === 'pirate') { this.toast('Ships without a flag are robbing your traders', 'pirate-flag', 'bad'); audio.play('alert', 0.7); } else if (e.m === me && e.id === 'caught') this.toast(`The privateers were sent by ${lo(e.n)}`, 'pirate-flag', 'bad', -1, e.n); else if (e.m === me && e.id === 'aid') this.toast(`${nm(e.n)} sent you aid`, 'cargo-crate', 'good', -1, e.n); else if (e.id === 'storm' && g.owner[e.c] === me) { this.toast(`${nm(e.n)} sent a storm over your land`, 'lightning-storm', 'bad', e.c, e.n); this.alertC = e.c; audio.play('alert'); } else if (e.id === 'orbit' && g.owner[e.c] === me) { this.toast(`${nm(e.n)} dropped soldiers from orbit`, 'meteor-impact', 'bad', e.c, e.n); this.alertC = e.c; audio.play('alert'); } else if (e.id === 'burn' && g.owner[e.c] === me) { this.toast(`${nm(e.n)} set your woods on fire`, 'burning-tree', 'bad', e.c, e.n); this.alertC = e.c; audio.play('alert'); } break;
      case 'moved': if (e.n === me) { this.toast(`${g.cities.get(e.city)?.name} stands in its new place`, 'old-wagon', 'good', e.c); audio.play('built'); } break;
      case 'tribute': if (e.from === me || e.to === me) this.toast(e.on ? (e.to === me ? `${nm(e.from)} will pay you tribute` : `You pay tribute to ${lo(e.to)}, and there is peace`) : e.to === me ? `${nm(e.from)} stopped paying tribute` : `You no longer pay tribute to ${lo(e.to)}`, 'coins-pile', e.on === (e.to === me) ? 'good' : 'bad', -1, e.to === me ? e.from : e.to); break;
      case 'lesson': if (e.from === me) { this.toast(`${nm(e.to)} learned ${TECHS[e.tech].name} from you and paid ${e.amt} ${RES_DEFS[e.res].name.toLowerCase()}`, 'scroll-quill', 'good', -1, e.to); audio.play('coin'); } else if (e.to === me) this.toast(`${nm(e.from)} taught you ${TECHS[e.tech].name}`, 'scroll-quill', 'good', -1, e.from); break;
      case 'copied': if (e.n === me) this.toast(`You copied ${TECHS[e.tech].name}${e.gave >= 0 ? `. They copied ${TECHS[e.gave].name}` : ''}`, 'teacher', 'good', -1, e.from); else if (e.from === me) this.toast(`${nm(e.n)} copied ${TECHS[e.tech].name} from you${e.gave >= 0 ? `. You got ${TECHS[e.gave].name}` : ''}`, 'teacher', 'info', -1, e.n); break;
      case 'lured': this.toast(`${e.m} ${e.m === 1 ? 'citizen' : 'citizens'} of ${g.cities.get(e.city)?.name} left for ${lo(e.by)}`, 'prayer', 'bad', g.cities.get(e.city)?.c ?? -1, e.by); break;
      case 'levy': if (e.n === me) this.toast(`${g.cities.get(e.city)?.name} sent you a squad`, 'kneeling', 'good', e.c); break;
      case 'quit': if (e.n === me) { this.toast('The hired company left. No food for wages', 'two-coins', 'bad'); audio.play('lost', 0.6); } break;
      case 'alert': if (e.n === me) this.alert(e.kind, e.c); break;
      case 'trained': if (e.n === me) audio.play('ready', 0.5); break;
      case 'say': if (e.who === '!') { this.toast(e.text, 'hazard-sign', 'bad'); audio.play('horn'); this.log.push(e); } else { this.lines.push(e); this.log.push(e); } if (this.log.length > 40) this.log.shift(); break;
      case 'goal': { const G = g.mission!.def.goals.find((x) => x.id === e.id)!; if (e.what === 'done') { this.toast(G.t, 'check-mark', 'good'); audio.play('tech'); if (!g.win) void this.save('auto'); } else if (e.what === 'missed') this.toast(`Too late: ${G.t}`, 'hourglass', 'bad'); else for (const k of G.mark ? (Array.isArray(G.mark) ? G.mark : [G.mark]) : []) this.ov.pulse(g.mission!.at(k)); break; }
      case 'win': { const had = owned(); if (g.mission && e.win.kind === 'mission') finished(g.mission.s.id, g.s.diff, g.t); this.said.value = null; this.over.value = true; this.v.all = true; this.v.planet.reveal(); if (!g.mission || (e.win.kind === 'mission' && g.mission.index === g.mission.camp.chapters.length - 1)) { let pic: string | undefined; try { pic = this.v.photo(); } catch { /* no picture then */ } this.earned.value = record(g, had, pic); } audio.play(e.win.n === me && e.win.kind !== 'defeat' ? 'win' : 'lost'); this.panel.value = ''; break; }
    }
  }
  private jamT = 0;
  private oil(say: boolean) { const g = this.g; if (this.n.age < BLD.oilwell.age || this.v.planet.oilSeen) return; this.v.planet.showOil(true); if (!say) return; const at = [...g.w.feat.keys()].filter((c) => g.w.feat[c] === F_OIL && g.explored[g.me][c] && !g.bAt[c]), own = at.filter((c) => g.owner[c] === g.me); this.toast(at.length ? `Black seeps have a use now: ${own.length ? `${own.length} oil ${own.length > 1 ? 'fields' : 'field'} in your land` : `${at.length} oil ${at.length > 1 ? 'fields' : 'field'} known, none in your land`}` : 'Black seeps have a use now. Find some oil', 'oil-pump', 'good', own[0] ?? at[0] ?? -1); }
  private alert(kind: string, c: number) {
    const now = this.g.t, T = { attack: ['Under attack', 'crossed-swords', 14], starve: ['Your people are starving', 'meat', 40], winter: ['Winter is coming. Farms will slow', 'snowflake-2', 60], pop: ['No room to grow. Build homes', 'house', 75], idle: ['Your scout has nothing left to find by land', 'spyglass', 30], jobs: ['People have no work. Build more workplaces', 'person', 90], crash: ['An aircraft had nowhere to land', 'jet-fighter', 10], ambush: ['Ambush! They were waiting in the woods', 'hidden', 14], mine: ['You walked into a minefield. Send Engineers first', 'minefield', 20], rout: ['Your troops are fleeing', 'run', 18] }[kind] as [string, string, number]; if (!T) return;
    if (now - (this.hurtAt.get(kind) ?? -999) < T[2]) return; this.hurtAt.set(kind, now); const bad = kind === 'attack' || kind === 'starve' || kind === 'rout' || kind === 'mine' || kind === 'ambush'; this.toast(T[0], T[1], bad ? 'bad' : 'info', c, undefined, kind === 'ambush' || kind === 'mine' ? way(kind) : undefined); if (kind === 'attack' || kind === 'rout') { this.alertC = c; this.ov.pulse(c); audio.play('alert'); }
  }

  // ───────────── input
  private on<K extends keyof WindowEventMap>(el: EventTarget, k: K | string, f: (e: never) => void, o?: AddEventListenerOptions) { el.addEventListener(k, f as EventListener, o); this.off.push(() => el.removeEventListener(k, f as EventListener, o)); }
  private listen() {
    const c = this.canvas; this.on(window, 'resize', () => this.v.resize()); this.on(c, 'contextmenu', (e: MouseEvent) => e.preventDefault());
    this.on(window, 'keydown', (e: KeyboardEvent) => this.key(e)); this.on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code)); this.on(window, 'blur', () => { this.keys.clear(); this.down = null; this.box = null; });
    this.on(c, 'wheel', (e: WheelEvent) => { e.preventDefault(); const p = this.dirAt(e.clientX, e.clientY); this.zoomed++; this.v.rig.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 24 : 1))) * 0.0042), p); }, { passive: false });
    const touches = new Map<number, { x: number; y: number }>(); let pinch = 0;
    this.on(c, 'pointerdown', (e: PointerEvent) => { audio.unlock(); c.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; if (touches.size > 1) { this.down = null; return; } } this.mouse = { x: e.clientX, y: e.clientY, in: true }; this.down = { x: e.clientX, y: e.clientY, b: e.button, t: performance.now(), shift: e.shiftKey }; if (this.mode.value.k === 'dig' && e.button === 0) { this.line = []; this.trace(this.cellAt(e.clientX, e.clientY)); } (document.activeElement as HTMLElement)?.blur?.(); });
    this.on(c, 'pointermove', (e: PointerEvent) => {
      const px = this.mouse.x, py = this.mouse.y; this.mouse = { x: e.clientX, y: e.clientY, in: true };
      if (e.pointerType === 'touch' && !(this.mode.value.k === 'dig' && touches.size < 2)) {
        const o = touches.get(e.pointerId); if (!o) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); const T = [...touches.values()];
        if (T.length > 1) { const d = Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y); if (pinch) this.v.rig.zoom(pinch / d); pinch = d; return; }
        if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 9) this.down.b = 1; if (this.down?.b === 1) this.drag(e.clientX - o.x, e.clientY - o.y); return;
      }
      if (!this.down) return; if (this.down.b === 1) this.drag(e.clientX - px, e.clientY - py);
      else if (this.down.b === 0 && this.mode.value.k === 'dig') this.trace(this.cellAt(e.clientX, e.clientY));
      else if (this.down.b === 0 && this.mode.value.k === 'none' && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) this.box = { x0: this.down.x, y0: this.down.y, x1: e.clientX, y1: e.clientY };
    });
    this.on(c, 'pointerup', (e: PointerEvent) => { touches.delete(e.pointerId); const d = this.down, bx = this.box; this.down = null; this.box = null; if (!d) return; if (bx) return this.boxSelect(bx, d.shift); if (this.mode.value.k === 'dig' && d.b === 0) return this.digLine(e.shiftKey); if (d.b === 1) return; this.click(e.clientX, e.clientY, d.b, e.shiftKey, e.ctrlKey || e.metaKey, e.pointerType === 'touch'); });
    this.on(c, 'pointerleave', () => { this.mouse.in = false; }); this.on(c, 'pointerenter', () => { this.mouse.in = true; });
  }
  // ───────────── drawing a line of field works
  line: number[] = [];
  /** Follows the pointer from cell to cell. Going back along the line takes it back. */
  private trace(c: number) {
    if (c < 0) return; const L = this.line, g = this.g, M = this.mode.value, wall = M.k === 'dig' && (isWallKind(M.f) || M.f === 'raze'), max = wall ? WALL_LINE : LINE_MAX, back = L.indexOf(c); if (M.k === 'dig' && (M.f === 'wgate' || M.f === 'wtower')) { this.line = [c]; return this.showLine(); } if (wall && back === 0 && L.length > 8) return this.showLine(); if (back >= 0) { L.length = back + 1; return this.showLine(); } let at = L[L.length - 1] ?? c; if (!L.length) L.push(c);
    for (let k = 0; at !== c && k < 40 && L.length < max; k++) { let b = -1, bv = 1e9; for (let i = 0; i < 6; i++) { const m = g.w.geo.nb[at * 6 + i]; if (m < 0) continue; const d = dist(g.w.geo, m, c); if (d < bv) { bv = d; b = m; } } if (b < 0) break; at = b; if (!L.includes(b)) L.push(b); } this.showLine();
  }
  private digOk(c: number) { const M = this.mode.value; if (M.k !== 'dig') return false; if (M.f === 'raze') { const b = this.g.blds.get(this.g.bAt[c]); return !!b && b.n === this.g.me && isWall(b.type) || this.g.digs.some((d) => d.n === this.g.me && isWallKind(d.k) && d.cells.indexOf(c) >= d.at); } if (isWallKind(M.f)) return !whyNotStep(this.g, this.g.me, M.f, c); return M.f === 'fill' ? this.g.field.get(c)?.n === this.g.me || this.g.digs.some((d) => d.n === this.g.me && d.cells.indexOf(c) >= d.at) : !whyNotField(this.g, this.g.me, M.f, c); }
  private showLine() { this.v.marks = this.line.map((c) => ({ c, col: this.digOk(c) ? '#c8ff9a' : '#ff7a62', r: 0.4 })); }
  private digLine(more: boolean) {
    const M = this.mode.value, g = this.g; if (M.k !== 'dig') return; const L = this.line; this.line = []; this.v.marks = []; if (!L.length) return;
    if (M.f === 'fill') { let k = 0; for (const c of L) if (this.digOk(c)) { k++; dropField(g, c); for (const d of g.digs) if (d.n === g.me) d.cells = d.cells.filter((x, i) => i < d.at || x !== c); } if (!k) return this.warn('Nothing of yours to fill in here'); audio.play('place'); if (!more) this.setMode({ k: 'none' }); return this.bump(); }
    if (M.f === 'raze') { let k = 0; for (const c of L) { if (dropWall(g, g.me, c)) k++; for (const d of [...g.digs]) if (d.n === g.me && isWallKind(d.k) && d.cells.indexOf(c) >= d.at) { k++; wallLineCost(g, g.me, d.k, [c]).forEach((v, i) => (this.n.res[i] += v * 0.8)); d.cells = d.cells.filter((x) => x !== c); if (d.at >= d.cells.length) g.digs = g.digs.filter((x) => x !== d); } } if (!k) return this.warn('No wall of yours here'); audio.play('place'); if (!more) this.setMode({ k: 'none' }); return this.bump(); }
    const r = isWallKind(M.f) ? startLine(g, g.me, M.f, L) : startDig(g, g.me, M.f, L); if (typeof r === 'string') { if (r === 'Not enough resources' && isWallKind(M.f)) return this.short(wallLineCost(g, g.me, M.f, wallCells(g, g.me, M.f, L)), WALL_TOOL[M.f].name); return this.warn(r); } audio.play('place'); if (!r.crew && !r.eng && g.owner[r.cells[0]] === g.me && !g.byNation[g.me].some((u) => u.line === 'eng')) this.warn(g.free(this.n) ? isWallKind(r.k) ? 'Builders will come when another site is done' : 'Diggers will come when another site is done' : isWallKind(r.k) ? 'Marked, but nobody is free to build' : 'Marked, but nobody is free to dig'); if (!more) this.setMode({ k: 'none' }); this.bump();
  }
  setDig(f: FieldKind | WallKind | 'fill' | 'raze') { const M = this.mode.value; if (M.k === 'dig' && M.f === f) return this.setMode({ k: 'none' }); this.setMode({ k: 'dig', f }); if (!this.army().some((u) => u.line === 'eng')) this.sel.clear(); this.selB = 0; audio.play('click'); this.bump(); }
  private drag(dx: number, dy: number) { const k = (this.v.rig.dist * 0.72) / innerHeight; this.v.rig.pan(-dx * k, dy * k * 1.15); this.moved++; }
  private camera() {
    const K = this.keys, has = (...c: string[]) => c.some((x) => K.has(x)), typing = this.armed.value; let x = 0, y = 0;
    if (has('ArrowLeft') || (!typing && has('KeyA'))) x--; if (has('ArrowRight') || (!typing && has('KeyD'))) x++; if (has('ArrowUp') || (!typing && has('KeyW'))) y++; if (has('ArrowDown') || (!typing && has('KeyS'))) y--;
    if (settings.value.edge && this.mouse.in && !this.box) { const m = this.mouse, w = innerWidth, h = innerHeight; if (m.x < 6) x--; if (m.x > w - 6) x++; if (m.y < 6) y++; if (m.y > h - 6) y--; }
    if (x || y) this.moved++; const f = has('ShiftLeft', 'ShiftRight') ? 1.9 : 1; this.v.rig.push(x * f, y * f); this.v.rig.turn(typing ? 0 : (has('KeyQ') ? 1 : 0) - (has('KeyE') ? 1 : 0));
  }
  key(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || this.over.value) return; const k = e.code; if (e.metaKey || (e.ctrlKey && !/^Digit/.test(k))) return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault(); if (this.agePage.value) { if (['Escape', 'Enter', 'Space'].includes(k) && !e.repeat) { this.agePage.value = null; audio.play('page'); this.bump(); } return; } if (k === 'Escape') { if (!e.repeat) this.escape(); return; }
    if (this.panel.value === 'menu') return; if (this.armed.value && /^Key/.test(k) && !e.repeat) { const l = k.slice(3), d = Object.values(BLD).find((b) => b.key === l); if (l !== 'B' || d) { this.armed.value = false; if (d) { if (!this.g.unlocked(this.g.me, d)) this.warn('Not available yet'); else { this.tab.value = d.cat; this.setBuild(d.id); } } return; } }
    this.keys.add(k); if (e.repeat) return;
    const D = /^Digit(\d)$/.exec(k); if (D) { const i = +D[1]; e.preventDefault(); if (e.shiftKey || e.ctrlKey || e.altKey) this.setGroup(i); else this.pickGroup(i); return; }
    const pan = (p: Panel) => { this.panel.value = this.panel.value === p ? '' : p; audio.play('page'); };
    switch (k) {
      case 'KeyB': this.selB = 0; this.sel.clear(); this.look = 0; this.armed.value = true; this.panel.value = ''; this.bump(); break;
      case 'KeyT': pan('tech'); break; case 'KeyN': pan('nations'); break; case 'KeyM': pan('economy'); break; case 'KeyV': pan('victory'); break; case 'KeyK': pan('court'); break; case 'KeyJ': pan('heroes'); break; case 'KeyO': if (!this.g.mission) pan('mastery'); break; case 'KeyU': this.cmd(this.army().some((u) => !u.led && !u.hero) ? 'join' : 'leave'); break;
      case 'KeyH': { const c = this.g.capital(this.g.me); if (c) this.go(c.c, 15); break; } case 'Space': if (this.alertC >= 0) this.go(this.alertC, 14); else { const c = this.g.capital(this.g.me); if (c) this.go(c.c, 15); } break;
      case 'KeyP': this.togglePause(); break; case 'Equal': case 'NumpadAdd': this.setSpeed(1); break; case 'Minus': case 'NumpadSubtract': this.setSpeed(-1); break;
      case 'KeyF': if (this.army().length) this.setMode({ k: 'amove' }); break; case 'KeyX': this.cmd('stop'); break; case 'KeyC': this.cmd('stance'); break; case 'KeyG': this.cmd('form'); break;
      case 'KeyR': this.cmd('rally'); break; case 'KeyZ': this.cmd('march'); break; case 'Tab': case 'Period': this.nextIdle(); break; case 'KeyL': this.allArmy(); break;
      case 'Delete': if (this.selB && this.g.blds.get(this.selB)?.type !== 'city') { this.g.demolish(this.selB); this.selB = 0; } else if (this.sel.size) this.cmd('home'); break;
    }
    this.bump();
  }
  escape() { if (this.mode.value.k !== 'none') return this.setMode({ k: 'none' }); if (this.armed.value) { this.armed.value = false; return; } if (this.panel.value) { this.panel.value = ''; return; } if (this.sel.size || this.selB || this.look) { this.clear(); return; } this.panel.value = 'menu'; }
  togglePause() { this.paused = !this.paused; audio.play('click'); this.bump(); }
  static SPEEDS = [0.5, 1, 2, 4];
  setSpeed(d: number) { const S = Session.SPEEDS, i = S.indexOf(this.speed); this.speed = S[Math.max(0, Math.min(S.length - 1, i + d))]; this.paused = false; audio.play('click'); this.bump(); }
  setMode(m: Mode) { this.mode.value = m; this.line = []; this.armed.value = false; this.v.ghost = null; this.v.marks = []; this.v.range = null; this.marksFor = -1; this.canvas.style.cursor = m.k === 'none' ? '' : 'crosshair'; }
  /** A Mastery's button: some want a place, some a line, some a nation, some just happen. */
  verb(id: string) {
    const g = this.g, d = MASTERY[id], M = this.mode.value; if (M.k === 'verb' && M.id === id) return this.setMode({ k: 'none' }); if (d.use === 'line') return this.setDig('canal');
    if (d.use === 'fate') { this.ov.note('Take a city, then choose Vassal'); audio.play('click'); return; } if (d.use === 'nations') { this.panel.value = this.panel.value === 'nations' ? '' : 'nations'; audio.play('page'); return; }
    const w = whyNotUse(g, g.me, id); if (w) return this.warn(w); if (d.use === 'now') { const r = use(g, g.me, id, -1, [this.selB]); if (r) return this.warn(r); audio.play('order'); return this.bump(); } this.setMode({ k: 'verb', id }); if (id !== 'camp' && id !== 'trains') this.sel.clear(); this.selB = 0; audio.play('click'); this.bump();
  }
  setBuild(t: string) { if (this.mode.value.k === 'build' && (this.mode.value as { type: string }).type === t) return this.setMode({ k: 'none' }); this.setMode({ k: 'build', type: t }); this.selB = 0; this.sel.clear(); audio.play('click'); this.bump(); }
  clear() { this.sel.clear(); this.selB = 0; this.look = 0; this.bump(); }
  select(ids: number[], add = false) { if (!add) this.sel.clear(); ids.forEach((i) => this.sel.add(i)); this.selB = 0; this.look = 0; this.bump(); if (ids.length) audio.play('select', 0.6); }
  selectB(id: number) { this.sel.clear(); this.selB = id; this.look = 0; audio.play('select', 0.6); this.bump(); }
  units() { return [...this.sel].map((i) => this.g.units.get(i)).filter((u): u is Unit => !!u); }
  army() { return this.units().filter((u) => !LINES[u.line].civilian); }
  idle() { return this.g.byNation[this.g.me].filter((u) => u.o.k === 'idle' && !u.tgt && (LINES[u.line].civilian || u.line === 'scout') && u.line !== 'supply'); }
  /** Gives a number to whoever is selected. Without a number, the first free one. A squad belongs to one group at a time. */
  setGroup(i = 0) {
    const us = this.units().filter((u) => u.line !== 'settler').map((u) => u.id); if (!us.length) return this.warn('Select some troops first'); const live = (k: number) => this.groups[k].some((x) => this.g.units.has(x)); if (!i) i = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((k) => !live(k) || this.groups[k].every((x) => !this.g.units.has(x) || us.includes(x))) ?? 9;
    for (let k = 0; k < 10; k++) this.groups[k] = this.groups[k].filter((x) => !us.includes(x) && this.g.units.has(x)); this.groups[i] = us; audio.play('ready', 0.6); this.ov.note(`Group ${i}: press ${i} to select them`); this.bump();
  }
  pickGroup(i: number) { const ids = this.groups[i].filter((u) => this.g.units.has(u)); if (!ids.length) return this.warn(`Group ${i} is empty. Shift + ${i} fills it`); const same = ids.length === this.sel.size && ids.every((u) => this.sel.has(u)); this.select(ids); if (same) this.go(this.g.units.get(ids[0])!.c); }
  /** A commander and everyone who follows. */
  pickHero(h: Hero) { const u = heroUnit(this.g, h); if (!u) return; const ids = [u.id, ...armyOf(this.g, this.g.me, h.id).map((x) => x.id)], same = this.sel.has(u.id) && ids.length === this.sel.size; this.select(ids); if (same) this.go(u.c); }
  nextIdle() { const l = this.idle(); if (!l.length) { this.warn('No scouts or settlers are waiting'); return; } const u = l[this.idleI++ % l.length]; this.select([u.id]); this.go(u.c); }
  allArmy() { this.select(this.g.byNation[this.g.me].filter((u) => !LINES[u.line].civilian && u.line !== 'scout' && LINES[u.line].domain === 'land').map((u) => u.id)); }
  cmd(k: string) {
    const g = this.g, us = this.units(), ids = us.map((u) => u.id); if (!us.length) return; audio.play('click');
    if (k === 'stop') g.stop(ids); else if (k === 'stance') { const s = ((us[0].stance + 1) % 3) as 0 | 1 | 2; us.forEach((u) => (u.stance = s)); } else if (k === 'form') { const s = ((us[0].form + 1) % (us.some((u) => canSquare(u) || canVolley(u)) ? 4 : 3)) as 0 | 1 | 2 | 3; us.forEach((u) => (u.form = s)); }
    else if (k === 'explore') g.order(ids.filter((i) => g.units.get(i)!.line === 'scout'), 'explore', us[0].c); else if (k === 'amove') this.setMode({ k: 'amove' }); else if (k === 'found') this.setMode({ k: 'found' });
    else if (k === 'home') { const ids = us.filter((u) => !u.hero && !u.load && !u.in && !u.sky).map((u) => u.id), key = ids.join(), t = performance.now(), what = ids.length === 1 ? 'this squad' : `these ${ids.length} squads`; if (!ids.length) return; if (this.sure.key === key && t - this.sure.t < 5000) { this.g.dismiss(ids); this.sure.key = ''; this.clear(); audio.play('order'); } else { this.sure = { key, t }; this.toast(`Press again to send ${what} home for good`, 'village'); audio.play('click'); } }
    else if (k === 'join') { const list = us.filter((u) => canJoin(u) && !u.led); if (!list.length) return; const own = us.find((u) => u.hero), H = own ? heroOf(g, g.me, own.hero) : this.n.heroes.filter((h) => heroUnit(g, h) && armyOf(g, g.me, h.id).length < ARMY_MAX).sort((a, b) => dist(g.w.geo, heroUnit(g, a)!.c, list[0].c) - dist(g.w.geo, heroUnit(g, b)!.c, list[0].c))[0]; if (!H) return this.warn(this.n.heroes.length ? 'Every army is full' : 'You have no commander yet'); const k2 = join(g, H, g.me, list.map((u) => u.id)); if (!k2) return this.warn(`${H.name} leads ${ARMY_MAX} squads already`); this.toast(`${k2} ${k2 > 1 ? 'squads follow' : 'squad follows'} ${H.name}`, 'three-friends', 'good', -1, undefined, ['war', WAR.army]); }
    else if (k === 'hide') { let k = 0; for (const u of us) if (u.line === 'guer' && !u.in) { const b = hideout(g, u); if (b) { g.order([u.id], 'hide', b.c, b.id); this.v.fx.ping(this.v.cellPos(b.c), '#c8ff9a'); k++; } } if (!k) return this.warn('No building to hide in nearby. Only in your own land, or land taken from you'); audio.play('order'); }
    else if (k === 'jump') { const P = us.filter((u) => u.line === 'para' && !u.sky); if (P.length && !P.some((u) => boarding(g, u) >= 0)) return this.warn('They board at an airbase or a carrier. Bring them close first'); this.setMode({ k: 'jump' }); }
    else if (k === 'comeout') { for (const u of us) if (u.in) leaveB(g, u); audio.play('order'); }
    else if (k === 'leave') { leave(g, ids); } else if (k === 'rally' || k === 'march') { const G = us.filter((u) => u.line === 'general'); if (!G.length) return; const ok = G.filter((u) => u.ab <= g.t); if (!ok.length) return this.warn(`Ready in ${Math.ceil(G[0].ab - g.t)} s`); g.ability(ok.map((u) => u.id), k); for (const u of ok) { const p = this.v.posOf(u.id); if (p) this.v.fx.wave(p.clone().multiplyScalar(1 + 0.1 / g.R), k === 'rally' ? '#ffd877' : '#a8e6ff', 6, 1); } audio.play('horn'); }
    this.bump();
  }

  /** Burn the fields of a city. Asked twice, because nothing brings them back. */
  private burnAt = [0, -9]; burn(id: number) { const c = this.g.cities.get(id); if (!c) return; const w = whyNotScorch(this.g, c); if (w) return this.warn(w); const t = performance.now() / 1000; if (this.burnAt[0] !== id || t - this.burnAt[1] > 4) { this.burnAt = [id, t]; return this.warn(`Click again to burn every workplace of ${c.name}`); } this.burnAt = [0, -9]; scorch(this.g, c); audio.play('alert'); this.bump(); }

  // ───────────── the pointer
  dirAt(x: number, y: number) { return this.v.rig.pick((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); }
  cellAt(x: number, y: number) { const d = this.dirAt(x, y); return d ? nearest(this.g.w.geo, d.x, d.y, d.z, Math.max(0, this.hoverC)) : -1; }
  unitAt(x: number, y: number): Unit | null {
    let b: Unit | null = null, m = 1e9; const r = Math.max(15, Math.min(34, 420 / this.v.rig.dist));
    for (const u of this.g.units.values()) { const v = this.v.units.get(u.id); if (!v?.vis && !(u.in && u.n === this.g.me)) continue; const p = this.v.project(u.in ? this.v.cellPos(u.c, 1.35) : v!.p.clone().multiplyScalar(this.g.R + v!.alt + 0.25)); if (!p) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < r && d < m) { m = d; b = u; } } return b;
  }
  bldAt(c: number): Building | null { if (c < 0) return null; const g = this.g, id = g.bAt[c]; if (id) return g.blds.get(id) ?? null; for (const x of disc(g.w.geo, c, 1.4)) { const b = g.bAt[x] ? g.blds.get(g.bAt[x]) : null; if (b && !isWall(b.type) && (dist(g.w.geo, x, c) < 0.9 || b.type === 'city')) return b; } return null; }
  known(b: Building) { return b.n === this.g.me || !!this.g.explored[this.g.me][b.c]; }
  /** A wonder is finished: look at it, unless something more urgent is going on. */
  private marvel(type: string, c: number) { const g = this.g; audio.play('wonder'); this.banner.value = { kind: 'wonder', a: g.me, w: type, t: performance.now() }; if (![...g.byNation[g.me]].some((u) => g.t - u.hit < 6) && this.mode.value.k === 'none' && !this.panel.value) this.go(c, 9); }
  private wasW = 1; private marksFor = -1; private hovT = 0;
  private hover() {
    const m = this.mouse, g = this.g, M = this.mode.value; const now = performance.now(); if (now - this.hovT < 30) return; this.hovT = now;
    const c = m.in ? this.cellAt(m.x, m.y) : -1; if (c >= 0) this.hoverC = c; this.hoverId = 0;
    if (M.k === 'build') { if (c >= 0) { const best = this.snap(M.type, c); this.v.ghost = { type: M.type, c: best, ok: !g.whyNotBuild(g.me, M.type, best) && g.can(g.me, g.buildCost(g.me, M.type)) }; const d = BLD[M.type]; this.v.range = d.range ? { c: best, r: d.range, col: '#ffd98a' } : null; const f = this.focusCell(); if (f !== this.marksFor) { this.marksFor = f; this.v.marks = []; for (const x of disc(g.w.geo, f, Math.min(15, 6 + this.v.rig.dist * 0.4))) if (g.owner[x] === g.me && !g.whyNotBuild(g.me, M.type, x)) { const r = d.need === 'flat' || d.need === 'coast' ? 1 : g.richness(g.me, d, x); this.v.marks.push({ c: x, col: r > 0.85 ? '#a5e86a' : r > 0.55 ? '#ffe08a' : '#ffa15a', r: 0.4 }); } } } }
    else if (M.k === 'found') { if (c >= 0) this.v.ghost = { type: 'city', c, ok: !g.whyNotCity(g.me, c) }; } else if (M.k === 'nuke' || M.k === 'missile') { if (c >= 0) this.v.range = { c, r: M.k === 'nuke' ? 6 : 2, col: '#ff6a4a' }; }
    else { const w = this.units().find((u) => AIR_REACH[u.line]), h = w ? g.homeCell(w) : -1; this.v.range = w && h >= 0 ? { c: h, r: g.reach(w), col: '#a8e6ff' } : null; }
    if (M.k === 'jump') { const u = this.units().find((x) => x.line === 'para' && !x.sky && boarding(g, x) >= 0); if (!u) return this.setMode({ k: 'none' }); this.v.range = { c: u.c, r: JUMP_REACH, col: '#a8e6ff' }; this.v.marks = c >= 0 ? [{ c, col: whyNotJump(g, u, c) ? '#ff7a62' : '#c8ff9a', r: 0.8 }] : []; return; }
    if (M.k === 'verb') {
      if (c < 0) return; const w = whyNotUse(g, g.me, M.id, c); if (M.id === 'pack' || M.id === 'colony' || M.id === 'camp') { this.v.ghost = { type: M.id === 'camp' ? 'camp' : 'city', c, ok: !w }; this.v.range = M.id === 'camp' ? { c, r: CAMP_R, col: '#ffd98a' } : null; } else if (M.id === 'burn') { this.v.range = { c, r: BURN_R, col: w ? '#ff7a62' : '#ffb35a' }; this.v.marks = disc(g.w.geo, c, BURN_R).filter((x) => g.w.feat[x] === F_TREES).map((x) => ({ c: x, col: w ? '#ff7a62' : '#ffb35a', r: 0.4 })); }
      else if (LATE_R[M.id]) this.v.range = { c, r: LATE_R[M.id], col: w ? '#ff7a62' : '#c8ff9a' }; else if (M.id === 'finish') { const b = siteAt(g, g.me, c); this.v.marks = [{ c: b?.c ?? c, col: w ? '#ff7a62' : '#c8ff9a', r: b ? 1.1 : 0.5 }]; } else if (M.id === 'buy' || M.id === 'trains') { const x = cityAt(g, c, (y) => (M.id === 'buy') !== (y.n === g.me)); this.v.marks = [{ c: x?.c ?? c, col: w ? '#ff7a62' : '#c8ff9a', r: x ? 1.6 : 0.5 }]; }
      else { const u = wildAt(g, g.me, c); this.v.marks = [{ c: u?.c ?? c, col: w ? '#ff7a62' : '#c8ff9a', r: 0.6 }]; } return;
    }
    if (M.k === 'dig') { if (this.line.length) this.showLine(); else this.v.marks = c >= 0 ? [{ c, col: this.digOk(c) ? '#c8ff9a' : '#ff7a62', r: 0.4 }] : []; return; }
    if (M.k !== 'build' && M.k !== 'found' && M.k !== 'nuke' && M.k !== 'missile' && m.in && !this.box) { const u = this.unitAt(m.x, m.y); if (u) this.hoverId = u.id; const foe = u ? g.hostile(g.me, u.n) : (() => { const b = this.bldAt(c); return b ? g.hostile(g.me, b.n) && this.known(b) : false; })(); this.canvas.style.cursor = foe && this.sel.size ? 'crosshair' : u ? 'pointer' : M.k === 'amove' ? 'crosshair' : ''; }
  }
  /** Placement helps a little: slides to the nearest legal, richest cell. */
  private snap(type: string, c: number) { const g = this.g; if (!g.whyNotBuild(g.me, type, c)) return c; let b = c, v = -1; for (const x of disc(g.w.geo, c, 1.6)) if (!g.whyNotBuild(g.me, type, x)) { const s = g.richness(g.me, BLD[type], x) - dist(g.w.geo, x, c) * 0.3; if (s > v) { v = s; b = x; } } return b; }
  /** What the town under the pointer would cost. */
  private price() { const x = this.hoverC >= 0 ? cityAt(this.g, this.hoverC, (y) => y.n !== this.g.me) : null; return x ? `Buy ${x.name} for ${landPrice(this.g, this.g.me, x).map((v, r) => (v ? `${v} ${RES_DEFS[r].name.toLowerCase()}` : '')).filter(Boolean).join(', ')}` : ''; }
  why(): string { const M = this.mode.value, g = this.g; if (M.k === 'verb') return (this.hoverC >= 0 && whyNotUse(g, g.me, M.id, this.hoverC)) || (M.id === 'buy' && this.price()) || MASTERY[M.id].act;
    if (M.k === 'dig') {
      if (M.f === 'raze') return 'Drag over your own wall to take it down';
      if (isWallKind(M.f)) { const one = M.f === 'wgate' || M.f === 'wtower', at = this.line.length ? this.line : one && this.hoverC >= 0 ? [this.hoverC] : []; if (!at.length) return (this.hoverC >= 0 && whyNotStep(g, g.me, M.f, this.hoverC)) || 'Press and drag to draw the wall. Go all the way round to close it'; const cs = wallCells(g, g.me, M.f, at); if (!cs.length) return whyNotStep(g, g.me, M.f, at[at.length - 1]); const c = wallLineCost(g, g.me, M.f, cs); return `${WALL_TOOL[M.f].name}${one ? '' : `, ${cs.length} step${cs.length > 1 ? 's' : ''}`}: ${c.map((v, i) => (v ? `${v} ${RES_DEFS[i].name.toLowerCase()}` : '')).filter(Boolean).join(', ')}${g.can(g.me, c) ? '' : '. Too expensive'}`; }
      if (M.f === 'fill') return 'Drag over your own works to fill them in'; if (!this.line.length) return (this.hoverC >= 0 && whyNotField(g, g.me, M.f, this.hoverC)) || 'Press and drag to draw the line';
      const k = digCells(g, g.me, M.f, this.line).length; if (!k) return fieldsOf(g, g.me) >= FIELD_MAX ? `${FIELD_MAX} works is all you can look after` : whyNotField(g, g.me, M.f, this.line[0]); const c = fieldCost(g, g.me, M.f, k); return `${FIELD[M.f].name}, ${k} step${k > 1 ? 's' : ''}: ${c.map((v, i) => (v ? `${v} ${RES_DEFS[i].name.toLowerCase()}` : '')).filter(Boolean).join(', ')}${g.can(g.me, c) ? '' : '. Too expensive'}`;
    } if (M.k === 'build' && this.v.ghost) { const w = g.whyNotBuild(g.me, M.type, this.v.ghost.c); if (w) return w; if (!g.can(g.me, g.buildCost(g.me, M.type))) return 'Not enough resources'; const d = BLD[M.type]; if (d.need === 'rare') { const r = RARES[g.w.rare[this.v.ghost.c]]; return r ? `Claims ${r.name}` : ''; } return d.res !== undefined && d.need !== 'flat' && d.need !== 'coast' && d.need !== 'oil' ? `Yield ${Math.round(g.richness(g.me, d, this.v.ghost.c) * 100)}%` : ''; } if (M.k === 'found' && this.v.ghost) return g.whyNotCity(g.me, this.v.ghost.c) || 'Found a city here'; if (M.k === 'jump') { const u = this.units().find((x) => x.line === 'para' && !x.sky && boarding(g, x) >= 0); return u ? whyNotJump(g, u, this.hoverC) || 'Drop them here' : ''; } if (M.k === 'amove') return 'Attack toward…'; if (M.k === 'nuke' || M.k === 'missile') return 'Choose a target'; return this.what(); }
  /** Rest the pointer on something and it says what it is good for. */
  private what(): string {
    const c = this.hoverC, g = this.g, w = g.w, m = this.mouse; if (c !== this.restC || Math.hypot(m.x - this.restX, m.y - this.restY) > 6) { this.restC = c; this.restX = m.x; this.restY = m.y; this.restT = performance.now(); return ''; }
    if (performance.now() - this.restT < 550 || c < 0 || this.hoverId || this.box || this.mode.value.k !== 'none' || !g.explored[g.me][c]) return ''; if (g.bAt[c]) { const b = this.bldAt(c); if (!b || b.n !== g.me || this.sel.size || isWall(b.type) || !this.takes(b)) return ''; const site = b.prog < 1 || b.up >= 0 || b.type === 'city'; return `Right-click to send ${site ? `a builder (${b.crew} of ${g.crewMax(b)})` : `a worker (${b.workers} of ${g.slotsOf(b)})`}`; } const near = disc(w.geo, c, 1), at = (f: number) => w.feat[c] === f || (!w.feat[c] && near.some((x) => w.feat[x] === f && !g.bAt[x])), later = (a: number) => (this.n.age < a ? ` from the ${AGES[a - 1].name}` : '');
    if (g.hoards.some((h) => h.c === c)) return 'A treasure. Send a squad'; if (w.rare[c] >= 0) { const r = RARES[w.rare[c]]; return `${r.name}: place a Trading House on it${later(r.age)}`; } if (g.lairs.some((l) => l.c === c)) return 'A den of beasts'; if (w.land[c] < 0) return ''; if (w.rough[c] === 2) return 'Mountains. Nobody can cross';
    if (at(F_RUIN)) return 'Ruins. Send a squad to search them'; if (this.v.planet.oilSeen && at(F_OIL)) return 'An oil seep: place an Oil Well on it'; if (at(F_ORE)) return `Ore: place an Iron Mine close by${later(BLD.mine.age)}`; if (at(F_ROCK)) return 'Rocks: place a Quarry close by'; if (at(F_GAME)) return 'Deer: place a Hunting Camp close by'; return at(F_TREES) ? 'Woods: place a Lumber Camp close by' : '';
  }
  private restC = -1; private restX = 0; private restY = 0; private restT = 0;
  private boxSelect(b: { x0: number; y0: number; x1: number; y1: number }, add: boolean) {
    const [x0, x1] = [Math.min(b.x0, b.x1), Math.max(b.x0, b.x1)], [y0, y1] = [Math.min(b.y0, b.y1), Math.max(b.y0, b.y1)], g = this.g, hit: Unit[] = [];
    for (const u of g.byNation[g.me]) { const v = this.v.units.get(u.id); if (!v?.vis) continue; const p = this.v.project(v.p.clone().multiplyScalar(g.R + v.alt + 0.2)); if (p && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) hit.push(u); }
    const arm = hit.filter((u) => !LINES[u.line].civilian); this.select((arm.length ? arm : hit).map((u) => u.id), add);
  }
  click(x: number, y: number, b: number, shift: boolean, ctrl: boolean, touch: boolean) {
    const g = this.g, M = this.mode.value, c = this.cellAt(x, y); if (this.armed.value) this.armed.value = false;
    if (b === 2) { if (M.k !== 'none') return this.setMode({ k: 'none' }); return this.command(x, y, c, ctrl, shift); } if (c < 0) { this.clear(); return; }
    if (M.k === 'build') { const at = this.snap(M.type, c), w = g.whyNotBuild(g.me, M.type, at); if (w) return this.warn(w); if (!g.can(g.me, g.buildCost(g.me, M.type))) return this.short(g.buildCost(g.me, M.type), g.bName(g.me, M.type)); const nb = g.build(g.me, M.type, at); if (nb && !nb.crew) { if (g.free(this.n)) this.warn('Builders will come when another site is done'); else this.offer('Placed, but nobody is free to build it', 'Free a worker', () => this.done(g.callUp(this.n))); } this.marksFor = -1; if (!shift) this.setMode({ k: 'none' }); this.bump(); return; }
    if (M.k === 'verb') { const w = use(g, g.me, M.id, c, [...this.sel]); if (w) return this.warn(w); this.v.fx.ping(this.v.cellPos(c), '#ffd36b'); audio.play('order'); this.setMode({ k: 'none' }); return this.bump(); }
    if (M.k === 'amove') { g.order([...this.sel], 'amove', c); this.v.fx.ping(this.v.cellPos(c), '#ff8a5a'); audio.play('order'); if (!shift) this.setMode({ k: 'none' }); return; }
    if (M.k === 'found') { const s = this.units().find((u) => u.line === 'settler'), w = g.whyNotCity(g.me, c); if (w) return this.warn(w); if (s) { g.order([s.id], 'found', c); this.v.fx.ping(this.v.cellPos(c), '#c8ff9a'); audio.play('order'); } return this.setMode({ k: 'none' }); }
    if (M.k === 'jump') { const w = jump(g, this.units().filter((u) => u.line === 'para'), c); if (w) return this.warn(w); this.v.fx.ping(this.v.cellPos(c), '#a8e6ff'); audio.play('order'); return this.setMode({ k: 'none' }); }
    if (M.k === 'nuke') { const s = g.blds.get(M.b); if (s) g.nukeAt(g.me, s, c); return this.setMode({ k: 'none' }); }
    if (M.k === 'missile') { const s = g.blds.get(M.b), w = s ? g.missileAt(g.me, s, c) : ''; if (w) return this.warn(w); return this.setMode({ k: 'none' }); }
    const pl = this.ov.hit(x, y); if (pl) { const city = g.cities.get(pl); if (city) { if (city.n === g.me) this.selectB(city.b); else { this.clear(); this.look = city.b; } this.bump(); return; } }
    const u = this.unitAt(x, y);
    if (u && u.n === g.me) { const now = performance.now(), dbl = now - this.lastClick.t < 360 && this.lastClick.line === u.line; this.lastClick = { t: now, line: u.line }; if (dbl || ctrl) return this.select(g.byNation[g.me].filter((o) => o.line === u.line && this.v.units.get(o.id)?.vis).map((o) => o.id), shift); if (shift && this.sel.has(u.id)) { this.sel.delete(u.id); return this.bump(); } return u.hero && !shift ? this.pickHero(heroOf(g, g.me, u.hero)!) : this.select([u.id], shift); }
    if (touch && this.sel.size) return this.command(x, y, c, false);
    if (u) { this.clear(); this.look = u.id; return this.bump(); }
    const bl = this.bldAt(c); if (bl && this.known(bl)) { if (bl.n === g.me) return this.selectB(bl.id); this.clear(); this.look = bl.id; return this.bump(); }
    this.clear();
  }
  /** A place of ours that people can be sent to. */
  private takes(b: Building) { const c = b.type === 'city' ? this.g.cities.get(b.id) : null; return b.prog < 1 && b.type !== 'city' || b.up >= 0 || !!c && (c.up >= 0 || !!c.job) || BLD[b.type].res !== undefined; }
  private command(x: number, y: number, c: number, ctrl: boolean, shift = false) {
    const g = this.g; if (c < 0) return;
    if (!this.sel.size) { const to = this.bldAt(c), own = this.selB ? g.blds.get(this.selB) : null; if (to && to.n === g.me && !isWall(to.type) && this.takes(to) && !(own && own.id !== to.id && own.type !== 'city' && BLD[own.type].trains)) return this.sendTo(to, shift); }
    if (this.selB) { const b = g.blds.get(this.selB); if (b && BLD[b.type].trains) { b.rally = this.bldAt(c)?.id === b.id ? -1 : c; if (b.rally >= 0) this.v.fx.ping(this.v.cellPos(c), '#ffe9b0'); audio.play('order'); } return this.bump(); }
    const us = this.units(); if (!us.length) return; const ids = us.map((u) => u.id), t = this.unitAt(x, y), bl = this.bldAt(c); if (!g.explored[g.me][c] && !us.some((u) => u.line === 'scout')) { /* marching into the unknown is allowed */ }
    if (us.every((u) => AIR_REACH[u.line])) { const w = us[0], h = g.homeCell(w); if (h >= 0 && dist(g.w.geo, h, c) > g.reach(w) && !(bl?.type === 'airbase' && bl.n === g.me)) return this.warn('Out of reach. Move them to a closer airbase'); if (us.every((u) => u.down && u.fuel < 0.9)) this.ov.note('Refuelling. They will go as soon as they can'); }
    const foe = t && t.n !== g.me ? t : bl && bl.n !== g.me && this.known(bl) ? bl : null;
    const spies = us.filter((u) => u.line === 'spy'); if (spies.length && bl && !t && bl.n !== g.me && this.known(bl)) { const w = whyNotSpy(g, g.me, bl); if (w) return this.warn(w); const u = spies.sort((a, b) => dist(g.w.geo, a.c, bl.c) - dist(g.w.geo, b.c, bl.c))[0], J = { tech: 'Steal a technology', know: 'Steal knowledge', sabotage: 'Sabotage', unrest: 'Stir up trouble' }[jobAt(g, g.me, bl)]; g.order([u.id], 'spy', bl.c, bl.id); this.ov.note(`${J}. ${Math.round(risk(g, u, bl) * 100)}% risk of being caught`); this.v.fx.ping(this.v.cellPos(bl.c), '#ffd36b'); audio.play('order'); return; }
    const sneaks = bl && !t ? us.filter((u) => u.line === 'guer' && !canHide(g, u.n, bl)) : []; if (sneaks.length && bl) { g.order(sneaks.slice(0, ROOM).map((u) => u.id), 'hide', bl.c, bl.id); this.v.fx.ping(this.v.cellPos(bl.c), '#c8ff9a'); audio.play('order'); if (sneaks.length < us.length && bl.n === g.me) g.order(us.filter((u) => !sneaks.includes(u)).map((u) => u.id), 'move', c); return; }
    if (foe) { if (g.hostile(g.me, foe.n)) { const can = us.filter((u) => canHit(u, foe) && !LINES[u.line].civilian), rest = us.filter((u) => !can.includes(u)); if (can.length) { g.order(can.map((u) => u.id), 'attack', foe.c, foe.id); this.v.fx.ping(this.v.posOf(foe.id) ?? this.v.cellPos(c), '#ff6a4a', 1); audio.play('attack'); } if (rest.length) g.order(rest.map((u) => u.id), 'move', c); return; } if (t) { this.focusN.value = foe.n; this.warn(`You are at peace with ${g.civ(foe.n).name.replace(/^The /, 'the ')}`); return; } }
    if (us.length === 1 && us[0].line === 'settler' && !g.whyNotCity(g.me, c) && ctrl) g.order(ids, 'found', c); else g.order(ids, ctrl ? 'amove' : 'move', c); this.v.fx.ping(this.v.cellPos(c), ctrl ? '#ff8a5a' : '#c8ff9a'); audio.play('order');
  }
  sail(u: Unit) { return atSea(this.g, u); }
  static V3 = THREE.Vector3;
}
export type { Line };
