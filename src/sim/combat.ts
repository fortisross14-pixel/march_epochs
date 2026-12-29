// Movement, fighting, morale, supply and captures. Runs ten times a second.
import { fromTurn } from './turning';
import { arrive, inCamp } from './mastery';
import { BLD } from '../data/buildings';
import { AIR_REACH, FOOT, LINES, RIDERS, TIER_POWER, counter, type Line } from '../data/units';
import { RES_DEFS } from '../data/base';
import { credit, lead } from './heroes';
import { canHide, enter, giveAway, leaveB, lurk, lying, NOTICE, suspect } from './hide';
import { SPY_WORK, barren, doJob, sniff, whyNotSpy } from './spies';
import { LOAD, VOLLEY, hackable, jammed, soak, square, volley } from './future';
import { lootable, nextLoot, sack } from './raid';
import { barred, dropField, dugIn, hurtField, steppedOn, survey, tread, vehicle } from './field';
import { cutRoad, isWall, shelter } from './works';
import { DT, type Game } from './game';
import { disc, dist, nearest } from './geo';
import type { Building, Unit } from './types';
import { F_NONE, F_RUIN, F_TREES } from './world';

const angle = (g: Game, u: { x: number; y: number; z: number }, x: number, y: number, z: number) => { const d = u.x * x + u.y * y + u.z * z; return Math.acos(d > 1 ? 1 : d < -1 ? -1 : d) * g.R; };
const P3 = (g: Game, c: number) => { const p = g.w.geo.p; return [p[c * 3], p[c * 3 + 1], p[c * 3 + 2]] as const; };

function face(u: Unit, x: number, y: number, z: number, k = 0.35) {
  const d = u.x * x + u.y * y + u.z * z; let hx = x - u.x * d, hy = y - u.y * d, hz = z - u.z * d; const l = Math.hypot(hx, hy, hz); if (l < 1e-7) return;
  hx /= l; hy /= l; hz /= l;
  u.hx += (hx - u.hx) * k; u.hy += (hy - u.hy) * k; u.hz += (hz - u.hz) * k;
  const e = u.hx * u.x + u.hy * u.y + u.hz * u.z; u.hx -= u.x * e; u.hy -= u.y * e; u.hz -= u.z * e;
  const m = Math.hypot(u.hx, u.hy, u.hz) || 1; u.hx /= m; u.hy /= m; u.hz /= m;
}
function advance(g: Game, u: Unit, x: number, y: number, z: number, step: number): boolean {
  const d = angle(g, u, x, y, z);
  face(u, x, y, z);
  const k = d <= step ? 1 : step / d;
  const ox = u.x, oy = u.y, oz = u.z; u.x += (x - u.x) * k; u.y += (y - u.y) * k; u.z += (z - u.z) * k;
  const l = Math.hypot(u.x, u.y, u.z); u.x /= l; u.y /= l; u.z /= l;
  const c = nearest(g.w.geo, u.x, u.y, u.z, u.c);
  if (c !== u.c && !airborne(u) && !afloat(u) && solid(g, u, c) && !solid(g, u, u.c)) { // a mountain: slide along its foot. Houses are walked around on screen only, so towns can still be stormed
    const p = g.w.geo.p, bx = p[c * 3], by = p[c * 3 + 1], bz = p[c * 3 + 2], d0 = Math.hypot(ox - bx, oy - by, oz - bz), d1 = Math.hypot(u.x - bx, u.y - by, u.z - bz) || 1, f = Math.max(1, d0 / d1);
    u.x = bx + (u.x - bx) * f; u.y = by + (u.y - by) * f; u.z = bz + (u.z - bz) * f; const m = Math.hypot(u.x, u.y, u.z); u.x /= m; u.y /= m; u.z /= m; const e = nearest(g.w.geo, u.x, u.y, u.z, u.c);
    if (e !== u.c && solid(g, u, e)) { const o = u.c * 3, h = Math.min(0.5, (step * 0.7) / (Math.hypot(ox - p[o], oy - p[o + 1], oz - p[o + 2]) * g.R + 1e-6)); u.x = ox + (p[o] - ox) * h; u.y = oy + (p[o + 1] - oy) * h; u.z = oz + (p[o + 2] - oz) * h; } else u.c = e; // wedged in a corner: back to the middle of the cell, and try again
  } else u.c = c;
  u.mv = true; u.still = 0;
  return d <= step + 0.02;
}
/** A mountain, or a wall that is not ours to walk through. */
const solid = (g: Game, u: Unit, c: number) => g.w.land[c] >= 0 && (g.w.rough[c] === 2 || (g.wall[c] > 0 && !g.passes(u.n, c)) || (g.fk[c] === 3 && barred(g, u, c)));
export const atSea = (g: Game, u: Unit) => LINES[u.line].domain === 'land' && !u.sky && g.w.land[u.c] < 0;
const airborne = (u: Unit) => LINES[u.line].domain === 'air' || u.sky > 0;
const afloat = (u: Unit) => LINES[u.line].domain === 'sea';
/** Lines that break walls and hit whole groups. */
const HEAVY: Line[] = ['siege', 'bomber', 'capital'];
/** Submarines are unseen until they shoot, are hit, or a ship comes close. */
export const veiled = (e: Unit) => e.in > 0 || e.hid || e.line === 'sub' || e.line === 'spy';
export function spotted(g: Game, e: Unit, by: number): boolean {
  if (e.line === 'spy') { if (e.n === by || (by < g.count && e.n < g.count && g.pair(by, e.n).ally) ) return true; for (const f of g.byNation[by] ?? []) if (!f.in && !airborne(f) && angle(g, f, e.x, e.y, e.z) < (f.line === 'spy' ? 5 : f.line === 'scout' ? 2.6 : 0.6)) return true; return false; }
  if (e.n !== by && e.in) return false; if (e.line !== 'sub' && !lying(e)) return true;
  if (e.line !== 'sub') { if (e.n === by || (by < g.count && e.n < g.count && g.pair(by, e.n).ally)) return true; for (const f of g.byNation[by] ?? []) if (!f.in && !airborne(f) && angle(g, f, e.x, e.y, e.z) < (f.line === 'scout' ? 4.2 : NOTICE)) return true; return false; }
  if (e.n === by || g.t - e.hit < 5 || e.cd > 0.4 || (by < g.count && e.n < g.count && g.pair(by, e.n).ally)) return true;
  for (const f of g.byNation[by] ?? []) { const lim = f.line === 'ship' ? 5 : afloat(f) ? 3 : airborne(f) && !f.down ? 2.5 : 1.6; if (angle(g, f, e.x, e.y, e.z) < lim) return true; }
  return false;
}
/** Can this attacker reach that defender at all? */
export function canHit(a: Unit, b: Unit | Building): boolean {
  if (LINES[a.line].atk <= 0) return false;
  if ('type' in b) return a.line !== 'sub';
  if (b.down) return false;
  if (airborne(b)) return a.line === 'fighter' || a.line === 'hack' || (a.line === 'drone' && b.line === 'drone') || (a.line === 'ranged' && a.tier >= 6) || ((a.line === 'ship' || a.line === 'carrier') && a.tier >= 7);
  if (a.line === 'sub') return afloat(b);
  if (afloat(a)) return true;
  if (afloat(b)) return a.line === 'ranged' || a.line === 'siege' || airborne(a);
  return true;
}

function acquire(g: Game, u: Unit, range: number): number {
  const reach = u.in ? range + 0.4 : lying(u) && u.o.k === 'idle' ? Math.max(range, 1.9) + 0.3 : u.stance === 0 ? Math.max(range + 2.2, 5.5) : u.stance === 1 ? range + 1.6 : range + 0.1;
  let best = 0, bv = 1e9;
  const lim = Math.cos(Math.min(3, (reach + 0.5) / g.R));
  for (let n = 0; n < g.byNation.length; n++) {
    if (!g.hostile(u.n, n)) continue;
    for (const e of g.byNation[n]) {
      const d = u.x * e.x + u.y * e.y + u.z * e.z; if (d < lim || !canHit(u, e)) continue;
      const m = Math.acos(d > 1 ? 1 : d) * g.R; if (m > reach || (veiled(e) && !spotted(g, e, u.n))) continue;
      const v = m / Math.max(0.3, counter(u.line, e.line)) + (LINES[e.line].civilian ? 2 : 0) + (e.rout > 0 ? 1.5 : 0) + (m <= range ? -1.5 : 0) + (e.id === u.tgt ? -0.8 : 0);
      if (v < bv) { bv = v; best = e.id; }
    }
  }
  if (best && !HEAVY.includes(u.line)) return best;
  // buildings: when told to push, or for siege and bombers
  if (u.n !== g.wild && (u.o.k === 'amove' || HEAVY.includes(u.line) || u.stance === 0) && u.line !== 'scout' && u.line !== 'sub' && u.line !== 'fighter' && !u.in && u.line !== 'guer' && u.line !== 'drone') {
    for (let n = 0; n < g.count; n++) if (g.hostile(u.n, n)) for (const b of g.bldsOf[n]) {
      const [x, y, z] = P3(g, b.c), d = u.x * x + u.y * y + u.z * z; if (d < lim) continue;
      const m = Math.acos(d > 1 ? 1 : d) * g.R; if (m > reach) continue;
      if (b.type === 'city' && b.hp <= 1) continue; if (u.line === 'hack' && !BLD[b.type].attack && b.type !== 'shield') continue; const wall = g.wall[b.c]; if (wall && (!HEAVY.includes(u.line) || airborne(u) || (g.cities.get(b.city)?.gap ?? 0) >= 3)) continue; // engines open a way in; everyone else has better things to hit
      const v = m + (wall ? (wall === 2 ? 0.4 : 0.9) : b.type === 'city' ? 1.2 : BLD[b.type].attack ? 0.5 : suspect(g, b) ? -5 : 2.5) + (HEAVY.includes(u.line) ? -4 : u.line === 'light' && lootable(g, b) ? -1 : 3);
      if (v < bv) { bv = v; best = b.id; }
    }
  }
  return best;
}

/** Catapults told to take a walled city start with the nearest piece of wall. */
function wallFirst(g: Game, u: Unit, t: number): number {
  const b = g.blds.get(t), c = b && g.cities.get(b.city); if (!b || !c || !c.wl || c.gap >= 2 || g.wall[b.c] || dist(g.w.geo, b.c, c.c) > 4 || dist(g.w.geo, u.c, c.c) < 4) return t; const w = u.tgt ? g.blds.get(u.tgt) : null; if (w && g.wall[w.c]) return w.id;
  let o = t, d = 1e9; for (const x of g.bldsOf[b.n]) if (x.city === c.id && g.wall[x.c]) { const e = dist(g.w.geo, u.c, x.c) - (g.wall[x.c] === 2 ? 0.6 : 0); if (e < d) { d = e; o = x.id; } } return o;
}
function strike(g: Game, u: Unit, e: Unit | Building, s: { atk: number; range: number }) {
  const L = LINES[u.line], bld = 'type' in e;
  const [tx, ty, tz] = bld ? P3(g, e.c) : [e.x, e.y, e.z];
  let k = counter(u.line, bld ? 'building' : e.line) * (1 + u.xp * 0.08) * (0.55 + 0.45 * (u.hp / u.mhp)) * (u.mor < 35 ? 0.75 : 1) * (g.t < u.buff ? 1.2 : 1);
  const heavy = HEAVY.includes(u.line), aid = lead(g, u), rider = RIDERS.includes(u.line);
  if (aid) k *= 1 + (aid.atk ?? 0) + (rider ? aid.cav ?? 0 : 0) + (u.line === 'ranged' ? aid.ranged ?? 0 : 0) + (bld ? aid.siege ?? 0 : 0);
  if (bld && isWall(e.type) && !heavy) k *= u.tier >= 7 ? 3 : u.tier === 6 ? 1.6 : rider ? 0.3 : L.range > 2 ? 0.3 : 0.62; // blades and arrows hardly scratch a wall
  if (bld && e.type === 'bunker' && !heavy && u.line !== 'eng') k *= vehicle(u) ? 0.55 : 0.3;
  let flank = 0;
  if (!bld) {
    const w = g.w, dh = w.elev[u.c] - w.elev[e.c];
    if (!airborne(u)) k *= dh > 0.22 ? 1.2 : dh < -0.22 ? 0.88 : 1;
    if (L.range > 2 && w.feat[e.c] === F_TREES && !airborne(e)) k *= 0.72;
    if (atSea(g, e)) k *= 2.2;
    if (e.dug && !airborne(e)) { // in a trench or beside a bunker: shells and bombs work, bullets hardly do
      k *= u.line === 'siege' ? 0.7 : u.line === 'bomber' ? 0.75 : u.line === 'sword' ? 0.85 : s.range > 1.5 ? (vehicle(u) ? 0.55 : 0.4) : 0.8;
      if (e.dug === 1 && heavy) hurtField(g, e.c, s.atk * 1.4);
    }
    if (L.range > 2 && e.form === 1) k *= heavy ? 0.6 : 0.85;
    if (square(e)) k *= rider && u.tier < 7 ? 0.45 : heavy ? 1.4 : 1; if (volley(u)) k *= VOLLEY;
    if (e.fort && L.range > 2 && u.tier < 6 && !u.fort && !airborne(u)) k *= 0.9 - e.fort * 0.08;     // behind the battlements
    if (e.form === 0 && L.range <= 2 && e.line === 'inf') k *= 0.9;                      // a tight line takes a charge better
    if (e.stance === 2 && e.still > 2 && e.line === 'inf') k *= 0.85;                      // braced
    if (RIDERS.includes(u.line) && u.tier < 7 && u.still === 0 && g.t - u.hit > 2 && u.cd < -1.5) k *= 1.6; // the charge
    if (u.in) k *= 1.3; else if (g.t < u.amb) { u.amb = 0; k *= 1.6; e.mor -= 14; g.ev.push({ k: 'ambush', n: u.n, from: e.n, c: e.c }); }
    const d = (e.x - u.x) * e.hx + (e.y - u.y) * e.hy + (e.z - u.z) * e.hz, l = Math.hypot(e.x - u.x, e.y - u.y, e.z - u.z) || 1;
    const f = d / l; flank = square(e) ? 0 : f > 0.45 ? 2 : f > -0.35 ? 1 : 0; // 2: from behind, 1: from the side
    k *= flank === 2 ? 1.45 : flank === 1 ? 1.18 : 1;
  }
  const loot = bld && u.line === 'light' && lootable(g, e); if (loot) { sack(g, u, e); k *= 0.5; }
  let dmg = s.atk * k * (0.88 + g.rng.next() * 0.24); if (s.range > 1.5 && u.line !== 'drone' && u.line !== 'hack' && g.nations[e.n]?.age >= 8) dmg = soak(g, e.n, e.c, u.c, dmg);
  if (!bld && rider && u.tier < 7 && square(e)) { u.mor -= 9; damage(g, u, dmg * 0.55, e.n, e); }
  if (u.line === 'hack' && (bld ? BLD[e.type].attack || e.type === 'shield' : hackable(e))) { if (!jammed(g, e)) g.ev.push({ k: 'jam', id: e.id, n: u.n, c: e.c }); e.jam = g.t + (bld ? 8 : 4.6); if (!bld && e.line === 'drone') dmg = Math.max(dmg, e.mhp * 0.6); }
  g.ev.push({ k: 'shot', from: u.id, to: e.id, line: u.line, tier: u.tier, hit: true, x: u.x, y: u.y, z: u.z, tx, ty, tz });
  u.loud = g.t; u.hid = false; if (u.in) giveAway(g, u);
  damage(g, e, dmg, u.n, u);
  if (!bld) {
    const steady = 1 + g.mod(e.n < g.count ? e.n : 0, 'morale') + (e.buff > g.t ? 1 : 0) + (lead(g, e)?.mor ?? 0);
    e.mor -= ((dmg / e.mhp) * (heavy ? 95 : 52) * (1 + flank * 0.45) * (e.dug && !heavy ? 0.55 : 1) * (volley(u) ? 1.35 : 1)) / Math.max(0.5, steady);
    if (heavy) { // splash
      const rad = u.line === 'bomber' ? 1.7 : 1.3;
      for (const o of g.byNation[e.n]) if (o !== e && !o.in && !airborne(o) && afloat(o) === afloat(e) && angle(g, o, e.x, e.y, e.z) < rad) { damage(g, o, dmg * 0.4 * (o.form === 1 ? 0.6 : 1), u.n, u); o.mor -= 5; }
    }
  }
}
export function damage(g: Game, e: Unit | Building, dmg: number, by: number, src?: Unit) {
  e.hit = g.t;
  if ('type' in e) {
    if (g.t - (alertAt.get(g)?.[e.n] ?? -99) > 25) { const a = alertAt.get(g) ?? {}; a[e.n] = g.t; alertAt.set(g, a); g.ev.push({ k: 'alert', n: e.n, kind: 'attack', c: e.c }); }
    if (g.nations[e.n]?.ai) { const ai = g.nations[e.n].ai!; ai.threat = g.t; }
    e.hp -= dmg;
    if (e.hp <= 0) {
      if (e.type === 'city') { e.hp = 1; return; }
      g.ev.push({ k: 'raze', id: e.id, type: e.type, n: e.n, c: e.c }); g.removeB(e); credit(g, src, isWall(e.type) ? 3 : 9);
      if (by < g.count) { const r = g.nations[by].res; BLD[e.type].cost.forEach((v, i) => (r[i] += v * 0.2)); }
      if (g.nations[e.n].alive) { g.refresh(g.nations[e.n]); g.assign(g.nations[e.n]); }
    }
    return;
  }
  const aid = e.n < g.count ? lead(g, e) : null; if (aid) dmg *= Math.max(0.45, 1 - (aid.def ?? 0) - (FOOT.includes(e.line) ? aid.foot ?? 0 : 0));
  e.hp -= dmg; e.dmgBy = src?.id ?? -1;
  if (e.hp <= 0) {
    g.kill(e, by);
    if (src) { credit(g, src, e.hero ? 40 : e.guard ? 12 : e.n === g.wild ? 4 : 5 + LINES[e.line].pop * 3, e.n < g.count); src.xp = Math.min(3, src.xp + 0.34); if (e.n === g.wild && by < g.count) g.nations[by].res[0] += 30; }
    for (const o of g.byNation[e.n]) if (angle(g, o, e.x, e.y, e.z) < 3) o.mor -= 7;
  }
}
/** A mine goes off. */
function blast(g: Game, c: number, by: number) {
  dropField(g, c, true); const [x, y, z] = P3(g, c), d = 78 * Math.pow(TIER_POWER, g.nations[by].age - 1);
  for (const o of [...g.units.values()]) if (g.hostile(by, o.n) && !o.in && !airborne(o) && !afloat(o)) { const m = angle(g, o, x, y, z); if (m < 1.1) { o.mor -= 16; damage(g, o, d * (vehicle(o) ? 1.7 : 1) * (m < 0.6 ? 1 : 0.45), by); } }
}
const alertAt = new WeakMap<Game, Record<number, number>>();

export function combatTick(g: Game) {
  const w = g.w;
  // who stands where, for spacing
  const near = new Map<number, Unit[]>();
  for (const u of g.units.values()) { const l = near.get(u.c); l ? l.push(u) : near.set(u.c, [u]); }
  for (const u of [...g.units.values()]) {
    if (!g.units.has(u.id)) continue;
    if (AIR_REACH[u.line]) { fly(g, u); continue; }
    const L = LINES[u.line], s = g.unitPower(u.n, u.line, u.tier, u.uq), air = airborne(u), sea = atSea(g, u);
    if (u.in) { lair(g, u, s); continue; } if (u.sky) { drop(g, u); continue; }
    u.cd -= DT; u.mv = false; u.still += DT; if (jammed(g, u)) continue;
    let sp = (u.base && u.o.k !== 'attack' && u.tgt === 0 ? Math.min(u.base, s.speed) : s.speed) * (g.t < u.march ? 1.45 : 1) * DT;
    if (square(u)) sp *= 0.55;
    const aid = lead(g, u); if (aid?.speed) sp *= 1 + aid.speed;
    if (sea) sp = Math.min(sp, 1.5 * DT) * 1.15; else if (g.road[u.c] === 1) sp *= 1.3;
    else if (!air && !afloat(u)) { if (w.feat[u.c] === F_TREES) sp *= 0.78; if (w.rough[u.c]) sp *= 0.82; if (g.fk[u.c]) sp *= tread(g, u, DT); }
    if (g.fk[u.c] === 4 && !air && !sea) { const F = steppedOn(g, u); if (F) { blast(g, F.c, F.n); if (!g.units.has(u.id)) continue; } }
    // once a second: supply, healing, morale, ruins
    if ((g.tick + u.id) % 10 === 0) {
      const o = g.owner[u.c], foe = o >= 0 && o !== u.n && g.hostile(u.n, o);
      u.fort = !air && u.n < g.count ? shelter(g, u.n, u.c) : 0; u.dug = sea ? 0 : dugIn(g, u); u.hid = !sea && lurk(g, u); if (u.line === 'eng' || u.line === 'scout') survey(g, u); if (u.line === 'spy') sniff(g, u);
      let steady = 0, wagon = false; if (u.led) { const H = g.nations[u.n].heroes.find((h) => h.id === u.led), hu = H?.u ? g.units.get(H.u) : null; if (!H) u.led = 0; u.near = !!hu && angle(g, hu, u.x, u.y, u.z) < 8; if (hu && !u.near && u.o.k === 'idle' && !u.tgt && hu.o.k !== 'idle' && g.w.land[hu.dest] === g.w.land[u.c]) g.go(u, { k: 'move', c: hu.dest, t: 0 }, hu.dest); }
      if (g.road[u.c] === 1 && foe && !LINES[u.line].civilian && u.line !== 'scout') cutRoad(g, u.n, u.c);
      for (const f of g.byNation[u.n]) { if (f.line === 'general' && f !== u && angle(g, f, u.x, u.y, u.z) < 5) steady = 1; if (f.line === 'supply' && angle(g, f, u.x, u.y, u.z) < 5) wagon = true; } if (!wagon && u.n < g.count && inCamp(g, u)) wagon = true;
      const ash = u.n < g.count && !air && u.line !== 'spy' && barren(g, u); if (ash && !foe) u.hp -= u.mhp * 0.006;
      if (foe && !air && (!wagon || ash) && u.n < g.count && u.line !== 'scout' && u.line !== 'spy') u.hp -= u.mhp * 0.0042 * (ash ? (wagon ? 1.2 : 2.8) : 1) * (1 + g.mod(o, 'attrition')) * Math.max(0.2, 1 - g.mod(u.n, 'resist'));
      const calm = g.t - u.hit > 7, home = !ash && (o === u.n || wagon) || (o >= 0 && o < g.count && u.n < g.count && g.pair(o, u.n).ally);
      const aid = lead(g, u); if (calm && (home || aid?.heal) && u.hp < u.mhp) u.hp = Math.min(u.mhp, u.hp + u.mhp * 0.022 * ((home ? 1 + g.mod(u.n, 'heal') : 0) + (aid?.heal ?? 0) * 0.5));
      const hungry = u.n < g.count && g.nations[u.n].starve > 6;
      u.mor = Math.min(hungry ? 55 : 100, u.mor + (g.t - u.hit > 3 ? 7 : 1) + steady * 4 + (home ? 2 : 0) + g.mod(u.n, 'morale') * 6 + (aid?.mor ?? 0) * 8);
      if (u.hp <= 0) { g.kill(u); continue; }
      if (w.feat[u.c] === F_RUIN && u.n < g.count) {
        w.feat[u.c] = F_NONE; const N = g.nations[u.n], open = RES_DEFS.map((r, i) => (r.age <= N.age ? i : -1)).filter((i) => i >= 0), r = g.rng.pick(open), amt = Math.round((60 + g.rng.next() * 50) * (0.6 + N.age * 0.5) / 5) * 5;
        N.res[r] += amt; g.ev.push({ k: 'ruin', n: u.n, c: u.c, res: r, amt });
      }
    }
    // breaking
    if (u.mor <= 0 && u.rout <= 0 && !air && !afloat(u) && u.line !== 'beast' && !sea) {
      u.rout = 7; u.mor = 5; u.tgt = 0; if (u.n < g.count) g.ev.push({ k: 'alert', n: u.n, kind: 'rout', c: u.c });
      const h = g.nearestCity(u.n, u.c, true);
      if (h) { u.o = { k: 'move', c: h.c, t: 0 }; u.path = g.pf.find(g.travel(u), u.c, h.c, 1e9, u.n); u.pi = 0; u.dest = h.c; u.base = 0; }
    }
    if (u.rout > 0) { u.rout -= DT; if (u.rout <= 0) { u.mor = Math.max(u.mor, 45); u.o = { k: 'idle', c: u.c, t: 0 }; u.path = []; u.dest = u.c; } else { follow(g, u, sp * 1.15); continue; } }
    if (u.line === 'light' && u.o.k === 'attack') { const b = g.blds.get(u.o.t); if (b && BLD[b.type].res !== undefined && !lootable(g, b)) { const x = nextLoot(g, u); u.o = x ? { k: 'attack', c: x.c, t: x.id } : { k: 'idle', c: u.c, t: 0 }; u.tgt = 0; u.path = []; u.dest = u.c; } } // on to the next farm
    // choose a target
    if (u.o.k === 'hide') { const b = g.blds.get(u.o.t); if (!b || canHide(g, u.n, b)) { u.o = { k: 'idle', c: u.c, t: 0 }; u.path = []; u.dest = u.c; } else if (dist(w.geo, u.c, b.c) < 1.7) { enter(g, u, b); continue; } }
    if (u.o.k === 'spy') { const b = g.blds.get(u.o.t); if (!b || whyNotSpy(g, u.n, b)) { u.o = { k: 'idle', c: u.c, t: 0 }; u.path = []; u.dest = u.c; } else if (dist(w.geo, u.c, b.c) < (b.type === 'city' ? 2.7 : 1.8)) { u.path = []; if (g.t < u.ab) u.still = 0; else if (u.still >= SPY_WORK) { doJob(g, u, b); } continue; } else if (u.pi >= u.path.length && u.repath <= g.t) { u.path = g.pf.find(g.travel(u), u.c, b.c, 1e9, u.n); u.pi = 0; u.repath = g.t + 2; if (!u.path.length) { u.o = { k: 'idle', c: u.c, t: 0 }; u.dest = u.c; } } }
    const busy = u.o.k === 'spy' || u.o.k === 'hide' || u.o.k === 'move' || u.o.k === 'found' || u.o.k === 'explore';
    if (!busy && L.atk > 0 && !sea) {
      if (u.o.k === 'attack') { if (!g.units.has(u.o.t) && !g.blds.has(u.o.t)) { u.o = { k: 'idle', c: u.c, t: 0 }; u.dest = u.c; u.tgt = 0; } else u.tgt = u.line === 'siege' && u.tier < 6 ? wallFirst(g, u, u.o.t) : u.o.t; }
      else if ((g.tick + u.id) % 4 === 0) {
        const cur = u.tgt ? g.units.get(u.tgt) ?? g.blds.get(u.tgt) : null;
        const far = cur && dist(w.geo, u.c, cur.c) > 7;
        if (!cur || far || (g.tick + u.id) % 12 === 0) u.tgt = acquire(g, u, s.range + (u.fort && L.range > 2 && u.tier < 6 ? 0.7 + u.fort * 0.3 : 0));
      }
    } else if (busy) u.tgt = 0;
    const e0 = u.tgt ? g.units.get(u.tgt) ?? g.blds.get(u.tgt) ?? null : null; if (e0 && u.hid) u.amb = g.t + 4;
    const gone = !!e0 && !('type' in e0) && (e0.in > 0 || lying(e0) || e0.line === 'spy') && !spotted(g, e0, u.n), e = gone ? null : e0; if (gone) { u.tgt = 0; if (u.o.k === 'attack') { u.o = { k: 'idle', c: u.c, t: 0 }; u.dest = u.c; } } // vanished
    if (e && (u.o.k === 'attack' || ('type' in e ? g.hostile(u.n, e.n) : g.hostile(u.n, e.n) && canHit(u, e)))) {
      const bld = 'type' in e, [x, y, z] = bld ? P3(g, e.c) : [e.x, e.y, e.z];
      const d = angle(g, u, x, y, z), reach = s.range + (u.fort && L.range > 2 && u.tier < 6 ? 0.7 + u.fort * 0.3 : 0) + (bld ? (e.type === 'city' ? 1.15 : 0.75) : 0.15) * (L.range < 2 ? 1 : 0.4);
      if (bld && e.type === 'city' && e.hp <= 1) { // walls are down: walk in and take it
        if (u.o.k === 'attack' && !air && !afloat(u)) { u.o = { k: 'amove', c: e.c, t: 0 }; u.dest = u.c; } u.tgt = 0;
      } else if (d <= reach) {
        face(u, x, y, z);
        if (u.cd <= 0) { strike(g, u, e, s); if (volley(u)) { const P = L.period * LOAD; u.cd = P - (g.t % P); if (u.cd < P * 0.6) u.cd += P; } else u.cd = L.period * (0.94 + g.rng.next() * 0.12); if (!g.units.has(u.id)) continue; }
        if (L.range > 2 && !bld && d < 1.4 && u.stance === 1) retreatStep(g, u, x, y, z, sp * 0.6);
        spread(g, u, near, 0.02); continue;
      } else if (u.stance === 2 && u.o.k !== 'attack') u.tgt = 0;
      else if (air) { advance(g, u, x, y, z, sp); continue; }
      else {
        // straight line if clear, otherwise a path
        if (d < 3.2 && clearTo(g, u, e.c, bld)) { advance(g, u, x, y, z, Math.min(sp, Math.max(0.01, d - reach + 0.05))); spread(g, u, near, 0.03); continue; }
        if (u.repath <= g.t || !u.path.length || u.pi >= u.path.length) { u.path = g.pf.find(g.travel(u), u.c, e.c, 5000, u.n); u.pi = 0; u.repath = g.t + 1.2 + (u.id % 7) * 0.1; if (!u.path.length) u.tgt = 0; }
        follow(g, u, sp); spread(g, u, near, 0.02); continue;
      }
    }
    // travel
    if (u.o.k === 'amove' && u.c !== u.dest && (u.pi >= u.path.length || (u.path.length && dist(w.geo, u.c, u.path[Math.min(u.pi, u.path.length - 1)]) > 2.5)) && u.repath <= g.t) { u.path = air ? [u.dest] : g.pf.find(g.travel(u), u.c, u.dest, 1e9, u.n); u.pi = 0; u.repath = g.t + 2; }
    if (u.pi < u.path.length) { follow(g, u, sp); if (!air) spread(g, u, near, 0.015); }
    else {
      if (u.o.k === 'found') { settle(g, u); continue; }
      if (u.o.k === 'explore') { explore(g, u); continue; }
      if (u.o.k !== 'idle') { u.o = { k: 'idle', c: u.c, t: 0 }; u.base = 0; }
      if (!air) spread(g, u, near, 0.03);
      if (u.n < g.count && g.t - u.hit < 1 && u.stance === 0 && !u.tgt && u.dmgBy >= 0) { const f = g.units.get(u.dmgBy); if (f && g.hostile(u.n, f.n) && canHit(u, f)) u.tgt = f.id; }
    }
  }
  // cities, forts and towers shoot
  for (const b of g.blds.values()) {
    const d = BLD[b.type]; if (!d.attack || b.prog < 1 || (b.type === 'city' && b.hp <= 1) || jammed(g, b)) continue;
    b.cd -= DT; if (b.cd > 0) continue;
    const [x, y, z] = P3(g, b.c); let best: Unit | null = null, bv = d.range! + 0.4;
    for (let n = 0; n < g.byNation.length; n++) if (g.hostile(b.n, n)) for (const u of g.byNation[n]) { if (u.down || (airborne(u) && g.nations[b.n].age < 7) || (veiled(u) && !spotted(g, u, b.n))) continue; const m = angle(g, u, x, y, z); if (m < bv) { bv = m; best = u; } }
    if (!best) { b.cd = 0.5; continue; }
    b.cd = 1.5;
    const a = d.attack * Math.pow(TIER_POWER, g.nations[b.n].age - 1) * (1 + g.mod(b.n, 'city_atk')) * (b.type === 'city' && g.nations[b.n].human && g.s.diff === 'easy' ? 1.4 : 1);
    g.ev.push({ k: 'shot', from: b.id, to: best.id, line: 'tower', tier: g.nations[b.n].age, hit: true, x, y, z, tx: best.x, ty: best.y, tz: best.z });
    best.mor -= 3; damage(g, best, soak(g, best.n, best.c, b.c, a * (atSea(g, best) ? 1.6 : 1)), b.n);
  }
  if (g.tick % 10 === 0) captures(g);
}
/** Inside a building: heal, watch the street, strike, and be thrown out when the walls come down. */
function lair(g: Game, u: Unit, s: { atk: number; range: number }) {
  const b = g.blds.get(u.in); u.cd -= DT; u.mv = false; u.still += DT; u.dug = 0; u.hid = false; if (!b || b.prog < 1 || (b.n !== u.n && !g.hostile(u.n, b.n))) { leaveB(g, u, !b); return; }
  u.x = g.w.geo.p[b.c * 3]; u.y = g.w.geo.p[b.c * 3 + 1]; u.z = g.w.geo.p[b.c * 3 + 2]; u.c = b.c;
  if ((g.tick + u.id) % 10 === 0) { u.mor = Math.min(100, u.mor + 5); if (g.t - u.loud > 6) u.hp = Math.min(u.mhp, u.hp + u.mhp * 0.02); }
  if (u.stance === 2 || u.cd > 0 || u.hp < u.mhp * 0.25) return; const t = acquire(g, u, s.range + 0.5), e = t ? g.units.get(t) : null; if (!e || airborne(e)) { u.cd = 0.4; return; }
  face(u, e.x, e.y, e.z); strike(g, u, e, s); u.cd = LINES[u.line].period * 1.7;
}
/** The plane flies straight to the drop, then they float down. Fighters and flak can catch them on the way. */
function drop(g: Game, u: Unit) {
  const [x, y, z] = P3(g, u.dest); u.mv = false; u.still = 0; u.dug = 0; u.hid = false; u.near = false; u.mor = Math.max(u.mor, 70);
  if (u.sky >= 1) { u.c = nearest(g.w.geo, u.x, u.y, u.z, u.c); if (advance(g, u, x, y, z, 4.4 * DT)) u.sky = 0.999; return; }
  u.sky -= DT / 3; if (u.sky > 0) return; u.sky = 0; if (!g.canStand(u.c)) { const c = disc(g.w.geo, u.c, 4).find((q) => g.canStand(q)); if (c === undefined) { g.kill(u); return; } [u.x, u.y, u.z] = P3(g, c); u.c = c; }
  u.o = { k: 'idle', c: u.c, t: 0 }; u.dest = u.c; u.path = []; u.cd = 0.8; u.hit = -99; g.ev.push({ k: 'landed', n: u.n, id: u.id, c: u.c });
}
/** Aircraft take off from an airbase or a carrier, have fuel for one sortie, and go home. Without a home they fall. */
function fly(g: Game, u: Unit) {
  const L = LINES[u.line], s = g.unitPower(u.n, u.line, u.tier, u.uq), sp = s.speed * DT, P = g.w.geo.p; u.cd -= DT; u.mv = false; u.still += DT;
  let h = g.homeCell(u);
  if (h < 0) { u.home = g.newHome(u, g.reach(u) * 1.6); h = g.homeCell(u); if (h < 0) { u.fuel -= DT / 14; u.down = false; if (u.fuel <= 0) { if (u.n < g.count) g.ev.push({ k: 'alert', n: u.n, kind: 'crash', c: u.c }); g.kill(u); } return; } u.o = { k: 'idle', c: u.c, t: 0 }; u.tgt = 0; }
  const reach = g.reach(u), hx = P[h * 3], hy = P[h * 3 + 1], hz = P[h * 3 + 2];
  if (u.down) {
    u.x = hx; u.y = hy; u.z = hz; u.c = h; u.fuel = Math.min(1, u.fuel + DT / 9); u.mor = 100;
    if (u.hp < u.mhp && (g.tick + u.id) % 10 === 0) u.hp = Math.min(u.mhp, u.hp + u.mhp * 0.035 * (1 + g.mod(u.n, 'heal')));
    if (u.o.k === 'idle' && u.line === 'fighter' && (g.tick + u.id) % 10 === 0 && u.hp > u.mhp * 0.5 && u.stance !== 2) { // scramble
      for (let n = 0; n < g.count && u.o.k === 'idle'; n++) if (g.hostile(u.n, n)) for (const e of g.byNation[n]) if (canHit(u, e) && angle(g, e, hx, hy, hz) < (airborne(e) ? 11 : 6) && spotted(g, e, u.n)) { u.o = { k: 'amove', c: e.c, t: 0 }; u.dest = e.c; break; }
    }
    if (u.o.k === 'idle' || u.fuel < 0.95) return;
    u.down = false;
  }
  u.fuel -= DT / ((reach * 2) / s.speed + 14);
  const back = u.fuel <= angle(g, u, hx, hy, hz) / s.speed / ((reach * 2) / s.speed + 14) || u.o.k === 'idle' || u.hp < u.mhp * 0.25 || jammed(g, u);
  if (back) { u.o = { k: 'idle', c: h, t: 0 }; u.tgt = 0; if (advance(g, u, hx, hy, hz, sp)) u.down = true; return; }
  if (u.o.k === 'attack') u.tgt = u.o.t;
  else if ((g.tick + u.id) % 5 === 0) u.tgt = angle(g, u, P[u.dest * 3], P[u.dest * 3 + 1], P[u.dest * 3 + 2]) < 9 ? acquire(g, u, s.range + 2) : 0;
  const e = u.tgt ? g.units.get(u.tgt) ?? g.blds.get(u.tgt) : null;
  if (e && g.hostile(u.n, e.n) && ('type' in e ? !(e.type === 'city' && e.hp <= 1) : canHit(u, e)) && dist(g.w.geo, h, e.c) <= reach + 3) {
    const [x, y, z] = 'type' in e ? P3(g, e.c) : [e.x, e.y, e.z], d = angle(g, u, x, y, z);
    if (d <= s.range + 0.4) { face(u, x, y, z); if (u.cd <= 0) { strike(g, u, e, s); u.cd = L.period; } } else advance(g, u, x, y, z, sp);
    return;
  }
  if (u.o.k === 'attack') { u.o = { k: 'idle', c: h, t: 0 }; u.tgt = 0; return; }
  if (advance(g, u, P[u.dest * 3], P[u.dest * 3 + 1], P[u.dest * 3 + 2], sp) && u.still < 0.01 && u.fuel < 0.45) u.o = { k: 'idle', c: h, t: 0 };
}
function clearTo(g: Game, u: Unit, c: number, bld: boolean): boolean {
  if (afloat(u)) return false;
  const p = g.w.geo.p, mx = u.x + p[c * 3], my = u.y + p[c * 3 + 1], mz = u.z + p[c * 3 + 2], l = Math.hypot(mx, my, mz), m = nearest(g.w.geo, mx / l, my / l, mz / l, u.c);
  if (!(g.canStand(m) || m === u.c) || !(bld || g.canStand(c))) return false;
  for (const t of [0.2, 0.35, 0.65, 0.8]) { const x = u.x + (p[c * 3] - u.x) * t, y = u.y + (p[c * 3 + 1] - u.y) * t, z = u.z + (p[c * 3 + 2] - u.z) * t, q = Math.hypot(x, y, z); const s = nearest(g.w.geo, x / q, y / q, z / q, u.c); if (s !== c && s !== u.c && solid(g, u, s)) return false; } // a mountain between: take the path round it
  return true;
}
function follow(g: Game, u: Unit, step: number) {
  if (u.pi >= u.path.length) return;
  const air = airborne(u), c = u.path[u.pi];
  if (!air && g.wall[c] && g.passes(u.n, c)) { /* our own gate */ }
  else if (!air && g.wall[c] && LINES[u.line].atk > 0 && !afloat(u) && g.hostile(u.n, g.blds.get(g.bAt[c])!.n)) { // break it down, or wait for the engines to do it
    const w = g.blds.get(g.bAt[c])!, [x, y, z] = P3(g, c), s = g.unitPower(u.n, u.line, u.tier, u.uq); if (angle(g, u, x, y, z) > Math.max(1.15, s.range * 0.9)) { advance(g, u, x, y, z, step); return; }
    face(u, x, y, z); if (u.cd <= 0) { strike(g, u, w, s); u.cd = LINES[u.line].period; } return;
  }
  else if (!air && g.fk[c] === 3 && barred(g, u, c)) { // shove the obstacles aside, slowly
    const [x, y, z] = P3(g, c), s = g.unitPower(u.n, u.line, u.tier, u.uq); if (angle(g, u, x, y, z) > 1.15) { advance(g, u, x, y, z, step); return; }
    face(u, x, y, z); if (u.cd <= 0) { g.ev.push({ k: 'shot', from: u.id, to: 0, line: u.line, tier: u.tier, hit: true, x: u.x, y: u.y, z: u.z, tx: x, ty: y, tz: z }); hurtField(g, c, s.atk * (u.line === 'siege' ? 1.5 : 0.35)); u.cd = LINES[u.line].period; } return;
  }
  else if (!air && g.blocked[c] && g.w.land[c] >= 0) { // something was built in the way
    if (u.repath <= g.t) { u.repath = g.t + 1; u.path = g.pf.find(g.travel(u), u.c, u.dest, 1e9, u.n); u.pi = 0; if (!u.path.length || g.blocked[u.path[0]]) { u.path = []; u.o.k === 'amove' || (u.o = { k: 'idle', c: u.c, t: 0 }); u.dest = u.c; } } return;
  }
  const p = g.w.geo.p; let x = p[c * 3], y = p[c * 3 + 1], z = p[c * 3 + 2];
  const last = u.pi === u.path.length - 1;
  if (last) { if (advance(g, u, x, y, z, step)) u.pi++; }
  else {
    // cut corners: aim between this waypoint and the next
    const e = u.path[u.pi + 1], tight = !air && [0, 1, 2, 3, 4, 5].some((k) => { const m = g.w.geo.nb[c * 6 + k]; return m >= 0 && (g.w.rough[m] === 2 || g.wall[m] > 0); }); if (tight) { if (advance(g, u, x, y, z, step) || angle(g, u, x, y, z) < 0.25) u.pi++; return; } x = x * 0.62 + p[e * 3] * 0.38; y = y * 0.62 + p[e * 3 + 1] * 0.38; z = z * 0.62 + p[e * 3 + 2] * 0.38; const l = Math.hypot(x, y, z);
    advance(g, u, x / l, y / l, z / l, step);
    if (u.c === c || angle(g, u, x / l, y / l, z / l) < 0.3) u.pi++;
  }
}
function retreatStep(g: Game, u: Unit, x: number, y: number, z: number, s: number) {
  const hx = u.hx, hy = u.hy, hz = u.hz, nx = u.x * 2 - x, ny = u.y * 2 - y, nz = u.z * 2 - z, l = Math.hypot(nx, ny, nz), c = nearest(g.w.geo, nx / l, ny / l, nz / l, u.c);
  if (!g.canStand(c)) return; advance(g, u, nx / l, ny / l, nz / l, s); u.hx = hx; u.hy = hy; u.hz = hz;
}
/** Squads keep a little space between themselves. */
function spread(g: Game, u: Unit, near: Map<number, Unit[]>, k: number) {
  let px = 0, py = 0, pz = 0, any = false; const nb = g.w.geo.nb, want = u.form === 1 ? 1.15 : 0.72;
  for (let i = -1; i < 6; i++) {
    const c = i < 0 ? u.c : nb[u.c * 6 + i]; if (c < 0) continue; const l = near.get(c); if (!l) continue;
    for (const o of l) { if (o === u || o.in || airborne(o) !== airborne(u)) continue; const dx = (u.x - o.x) * g.R, dy = (u.y - o.y) * g.R, dz = (u.z - o.z) * g.R, d = Math.hypot(dx, dy, dz); if (d < want) { const f = (want - d) / (d + 0.05); px += dx * f + (d < 0.01 ? ((u.id % 5) - 2) * 0.02 : 0); py += dy * f; pz += dz * f + (d < 0.01 ? ((u.id % 7) - 3) * 0.02 : 0); any = true; } }
  }
  if (!any) return;
  const x = u.x + (px * k) / g.R * 4, y = u.y + (py * k) / g.R * 4, z = u.z + (pz * k) / g.R * 4, l = Math.hypot(x, y, z), c = nearest(g.w.geo, x / l, y / l, z / l, u.c);
  if (c !== u.c && !airborne(u) && (afloat(u) ? g.w.land[c] >= 0 : atSea(g, u) ? g.w.land[c] >= 0 : !g.canStand(c))) return;
  u.x = x / l; u.y = y / l; u.z = z / l; u.c = c;
  const e = u.hx * u.x + u.hy * u.y + u.hz * u.z; u.hx -= u.x * e; u.hy -= u.y * e; u.hz -= u.z * e;
}
function settle(g: Game, u: Unit) {
  if (u.load) { arrive(g, u); return; }
  const why = g.whyNotCity(u.n, u.c);
  if (why) { u.o = { k: 'idle', c: u.c, t: 0 }; return; }
  const c = u.c; g.units.delete(u.id); g.byNation[u.n].splice(g.byNation[u.n].indexOf(u), 1);
  g.foundCity(u.n, c, false);
}
/** Automatic scouting: head for nearby unknown ground. */
export function explore(g: Game, u: Unit) {
  const ex = g.explored[u.n], { nb, p } = g.w.geo, sail = g.travel(u); let best = -1, bv = 1e9;
  for (let t = 0; t < 70; t++) {
    const r = 6 + g.rng.next() * (12 + t * 0.7), a = g.rng.next() * 6.283;
    // a random point at distance r
    const ax = Math.abs(u.y) > 0.9 ? 1 : 0, ay = ax ? 0 : 1; let ex1 = ay * u.z, ey1 = -ax * u.z, ez1 = ax * u.y - ay * u.x; const l = Math.hypot(ex1, ey1, ez1); ex1 /= l; ey1 /= l; ez1 /= l;
    const nx = u.y * ez1 - u.z * ey1, ny = u.z * ex1 - u.x * ez1, nz = u.x * ey1 - u.y * ex1, q = r / g.R, cs = Math.cos(q), sn = Math.sin(q);
    const c = nearest(g.w.geo, u.x * cs + (ex1 * Math.cos(a) + nx * Math.sin(a)) * sn, u.y * cs + (ey1 * Math.cos(a) + ny * Math.sin(a)) * sn, u.z * cs + (ez1 * Math.cos(a) + nz * Math.sin(a)) * sn, u.c);
    if (g.w.land[c] >= 0 ? !g.canStand(c) || (g.w.land[c] !== g.w.land[u.c] && sail === 'land0') : sail === 'land0' || (sail === 'land1' && g.w.biome[c] === 0)) continue;
    let unk = ex[c] ? 0 : 2; for (let k = 0; k < 6; k++) { const m = nb[c * 6 + k]; if (m >= 0 && !ex[m]) unk++; }
    const ruin = (g.w.feat[c] === F_RUIN || (g.hoards.length > 0 && g.hoards.some((h) => h.c === c && !h.guard))) && ex[c];
    if (!unk && !ruin) continue;
    const back = (p[c * 3] - u.x) * u.hx + (p[c * 3 + 1] - u.y) * u.hy + (p[c * 3 + 2] - u.z) * u.hz;
    const v = r - unk * 0.8 - (ruin ? 12 : 0) - Math.sign(back) * 2.5; if (v < bv) { bv = v; best = c; }
  }
  if (best < 0) { u.o = { k: 'idle', c: u.c, t: 0 }; if (u.n === g.me) g.ev.push({ k: 'alert', n: u.n, kind: 'idle', c: u.c }); return; }
  u.path = g.pf.find(sail, u.c, best, 6000, u.n); u.pi = 0; u.dest = best;
  if (!u.path.length) u.o = { k: 'idle', c: u.c, t: 0 };
}
function captures(g: Game) {
  for (const c of [...g.cities.values()]) {
    const b = g.blds.get(c.b)!; if (b.hp > 1.01 && g.t - b.hit < 12) { if (c.capT > 0) { c.capT = 0; c.capBy = -1; } }
    if (b.hp > b.mhp * 0.06) { c.capT = 0; c.capBy = -1; continue; }
    const [x, y, z] = P3(g, c.c); let by = -1, foe = 0, own = 0; const cnt: Record<number, number> = {};
    for (let n = 0; n < g.count; n++) for (const u of g.byNation[n]) { if (LINES[u.line].domain !== 'land' || LINES[u.line].civilian || u.line === 'siege' || u.line === 'scout' || u.rout > 0 || u.in || u.sky) continue; if (angle(g, u, x, y, z) < 2.6) { if (g.hostile(n, c.n)) { cnt[n] = (cnt[n] ?? 0) + 1; foe++; if (by < 0 || cnt[n] > cnt[by]) by = n; } else if (n === c.n) own++; } }
    if (by < 0 || own > foe) { c.capT = Math.max(0, c.capT - 1); continue; }
    if (c.capBy !== by) { c.capBy = by; c.capT = 0; }
    b.hit = g.t; c.capT++;
    if (c.capT >= 6 && by !== g.me && g.mission?.needs(c.n) && g.citiesOf(c.n).length < 2) { c.capT = 0; b.hp = b.mhp * 0.4; continue; } // a story still needs these people: they hold on
    if (c.capT >= 6) { const w = g.byNation[by].find((u) => (u.hero || u.near) && angle(g, u, x, y, z) < 4); g.capture(c, by); credit(g, w, 40); }
  }
}

/** Wolves and worse, in the early ages. */
export function beastsTick(g: Game) {
  const lead = Math.max(...g.nations.slice(0, g.count).map((n) => (n.alive ? n.age : 0)));
  for (const l of g.lairs) {
    const own = g.owner[l.c]; if (lead >= 4 || own >= 0) { l.next = 1e9; continue; }
    const alive = g.byNation[g.wild].filter((u) => !u.guard && (u.dest === l.c || dist(g.w.geo, u.c, l.c) < 9)).length;
    if (g.t >= l.next) { l.next = g.t + 75 + g.rng.next() * 60; if (alive < 2) { const c = disc(g.w.geo, l.c, 2).filter((x) => g.canStand(x)); if (c.length) { const u = g.spawn(g.wild, 'beast', g.rng.pick(c)); const k = 1 + g.t / 1500; u.mhp *= k; u.hp = u.mhp; } } }
  }
  const D = g.s.diff;
  for (const u of [...g.byNation[g.wild]]) {
    if (u.guard) { if (u.o.k === 'idle' && !u.tgt && dist(g.w.geo, u.c, u.guard - 1) > 1.8) g.go(u, { k: 'move', c: u.guard - 1, t: 0 }, u.guard - 1); else if (u.hp < u.mhp && g.t - u.hit > 15) u.hp = Math.min(u.mhp, u.hp + u.mhp * 0.03); continue; } // stays with the treasure
    if (fromTurn(u)) continue;
    if (lead >= 5) { g.kill(u); continue; }
    if (u.o.k !== 'idle' || u.tgt) continue;
    if (g.rng.next() < 0.03) {
      const city = [...g.cities.values()].filter((c) => g.w.land[c.c] === g.w.land[u.c] && dist(g.w.geo, c.c, u.c) < 15 && !(D === 'easy' && c.n === g.me)).sort((a, b) => dist(g.w.geo, a.c, u.c) - dist(g.w.geo, b.c, u.c))[0];
      const raid = city && g.t > 100 && g.rng.next() < 0.3;
      const to = raid ? g.rng.pick(disc(g.w.geo, city.c, 4).filter((c) => g.canStand(c))) : g.rng.pick(disc(g.w.geo, u.c, 4).filter((c) => g.canStand(c)));
      if (to !== undefined) g.go(u, { k: 'amove', c: to, t: 0 }, to);
    }
  }
}
