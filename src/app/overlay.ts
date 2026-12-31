// The thin 2D layer over the planet: city names, health bars, unit badges, floating words, the selection box.
import { VERSION } from './version';
import { AGES, RARES } from '../data/base';
import { BLD } from '../data/buildings';
import { LINES } from '../data/units';
import { FIELD } from '../data/field';
import { isWallKind } from '../data/walls';
import { isWall } from '../sim/works';
import { lying, suspect } from '../sim/hide';
import { SPY_WORK } from '../sim/spies';
import { charge, jammed } from '../sim/future';
import { sacked } from '../sim/raid';
import { SPEC } from '../data/heroes';
import { cellDir } from '../render/view';
import type { Session } from './session';
import { beds, lodging } from '../sim/homes';
import { ICONS } from '../ui/icons.gen';
const P2 = new Map<string, Path2D>();
export function iconPath(n: string): Path2D { let p = P2.get(n); if (!p) { p = new Path2D(); const s = ICONS[n] ?? ICONS['person'] ?? ''; for (const m of s.matchAll(/ d="([^"]+)"/g)) p.addPath(new Path2D(m[1])); P2.set(n, p); } return p; }
interface Float { c: number; text: string; col: string; t: number; }
const F = '"Alegreya Sans", sans-serif';
const SHEET = new Image(); SHEET.src = `./art/emblems.webp?v=${VERSION.id}`;
const OBJ = new Image(); OBJ.src = `./art/objects.webp?v=${VERSION.id}`;
export class Overlay {
  x: CanvasRenderingContext2D; floats: Float[] = []; pulses: { c: number; t: number }[] = []; private msg = ''; private msgT = 0; private rects: { id: number; x: number; y: number; w: number; h: number }[] = []; private t = 0;
  constructor(private s: Session, private cv: HTMLCanvasElement) { this.x = cv.getContext('2d')!; }
  /** Places the open goals point at, main ones first. */
  marks(): [number, boolean][] { const m = this.s.g.mission; if (!m || this.s.g.win) return []; const out: [number, boolean][] = []; for (const G of m.goals) { if (m.is(G.id) || m.s.missed.includes(G.id) || !G.mark) continue; for (const k of Array.isArray(G.mark) ? G.mark : [G.mark]) { if (G.k === 'see' && m.seen(k)) continue; const c = m.at(k); if (!out.some((x) => x[0] === c)) out.push([c, !G.bonus]); } } return out; }
  private rares: { w: unknown; at: number[] } = { w: null, at: [] };
  /** Rare goods nobody has claimed yet: a badge above the trees, with the name when you are close. Grey until your age can use them. */
  private goods(far: boolean) {
    const s = this.s, g = s.g, v = s.v, c = this.x, W = innerWidth, H = innerHeight; if (this.rares.w !== g.w) this.rares = { w: g.w, at: [...g.w.rare.keys()].filter((i) => g.w.rare[i] >= 0) };
    for (const at of this.rares.at) {
      if ((!g.explored[g.me][at] && !v.all) || (g.bAt[at] && !g.wall[at])) continue; const p = v.project(v.cellPos(at, far ? 0.5 : 1.55)); if (!p || p.x < -60 || p.x > W + 60 || p.y < -20 || p.y > H + 20) continue;
      const R = RARES[g.w.rare[at]], can = R.age <= g.nations[g.me].age, col = can ? '#ffd36b' : '#a9aeb0', r = far ? 9 : 12, name = v.rig.dist < 24 ? R.name : ''; c.font = `700 14px ${F}`; const w = name ? c.measureText(name).width + 11 : 0, x = p.x - w / 2;
      c.globalAlpha = can ? 1 : 0.8; c.fillStyle = 'rgba(28,30,32,.9)'; c.beginPath(); c.roundRect(x - r, p.y - r, r * 2 + w, r * 2, r); c.fill(); if (!far) { c.beginPath(); c.moveTo(p.x - 5, p.y + r - 0.5); c.lineTo(p.x + 5, p.y + r - 0.5); c.lineTo(p.x, p.y + r + 6); c.fill(); } c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x - r, p.y - r, r * 2 + w, r * 2, r); c.stroke();
      this.icon(R.icon, x + (name ? 2 : 0), p.y, r * 1.35, col); if (name) { c.textAlign = 'left'; c.fillStyle = '#fbf0d8'; c.fillText(name, x + r + 2, p.y + 0.5); } c.globalAlpha = 1;
    }
  }
  float(c: number, text: string, col: string) { this.floats.push({ c, text, col, t: 0 }); }
  pulse(c: number) { this.pulses.push({ c, t: 0 }); }
  note(text: string) { this.msg = text; this.msgT = 1.9; }
  hit(x: number, y: number) { for (let i = this.rects.length - 1; i >= 0; i--) { const r = this.rects[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id; } return 0; }
  /** The painted emblem once its sheet has loaded, the plain symbol before that. */
  private emblem(civ: number, n: string, x: number, y: number, s: number) {
    const im = SHEET; if (!im.complete || !im.naturalWidth) return this.icon(n, x, y, s * 0.74, '#fff8e6'); const c = this.x, w = im.naturalWidth / 5;
    c.save(); c.beginPath(); c.arc(x, y, s / 2, 0, 7); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(im, (civ % 5) * w + w * 0.06, Math.floor(civ / 5) * w + w * 0.06, w * 0.88, w * 0.88, x - s / 2, y - s / 2, s, s); c.restore();
  }
  private icon(n: string, x: number, y: number, s: number, col: string) { const c = this.x; c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 512, s / 512); c.fillStyle = col; c.fill(iconPath(n)); c.restore(); }
  private bar(x: number, y: number, w: number, k: number, col: string, h = 4) { const c = this.x; c.fillStyle = 'rgba(20,18,20,.78)'; c.beginPath(); c.roundRect(x - 1, y - 1, w + 2, h + 2, 3); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(x, y, Math.max(2, w * Math.min(1, Math.max(0, k))), h, 2); c.fill(); }
  draw(dt: number) {
    const s = this.s, g = s.g, v = s.v, c = this.x, W = innerWidth, H = innerHeight, D = Math.min(2, devicePixelRatio || 1), R = g.R; dt = Math.max(dt, 0.016); this.t += dt;
    if (this.cv.width !== Math.round(W * D) || this.cv.height !== Math.round(H * D)) { this.cv.width = Math.round(W * D); this.cv.height = Math.round(H * D); } c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); this.rects = []; const dist = v.rig.dist, far = dist > 31, me = g.me; c.textBaseline = 'middle';
    // buildings: work under way
    for (const b of g.blds.values()) {
      const vis = v.all || g.seen[b.c] || b.n === me; if (!vis || far) continue; const q = b.q[0], wall = isWall(b.type), show = (b.prog < 1 && !wall) || (b.n === me && (q || b.pj)) || (wall ? b.prog >= 1 && b.hp < b.mhp * 0.9 : b.hp < b.mhp * 0.98); if (!show || b.type === 'city') continue;
      const p = v.project(v.cellPos(b.c, b.prog < 1 ? 0.7 : 1.05)); if (!p || p.x < -50 || p.y < -50 || p.x > W + 50 || p.y > H + 50) continue;
      if (b.prog < 1 && !wall) { const none = b.n === me && !b.crew; this.ring(p.x, p.y, 11, b.prog, none ? '#ff8a6a' : '#ffd36b', b.n === me ? (none ? 'sleepy' : 'hammer-nails') : ''); } else if (b.hp < b.mhp * 0.98) this.bar(p.x - 21, p.y, 42, b.hp / b.mhp, b.n === me ? '#9fe07a' : '#ff8a6a');
      if (b.n === me && b.prog >= 1) { if (q) this.making(p.x, p.y - 12, q.p, LINES[q.line].icon, b.q.length); else if (b.pj) this.making(p.x, p.y - 12, b.pp, 'book-cover', 1, '#ffd36b'); }
    }
    // homes: how full the one that is filling is, and the one you picked
    if (!far) { const m = lodging(g, me), low = new Map<number, [number, number]>(); for (const b of g.bldsOf[me]) { const all = beds(g, b), f = (m.get(b.id) ?? 0) / all, x = low.get(b.city); if (b.type !== 'city' && all && f < (x?.[1] ?? 1)) low.set(b.city, [b.id, f]); }
      for (const b of g.bldsOf[me]) { const n = BLD[b.type].popCap; if (!n || b.type === 'city' || b.prog < 1 || b.up >= 0) continue; const k = m.get(b.id) ?? 0, all = beds(g, b), town = g.cities.get(b.city); if (s.selB !== b.id && !(low.get(b.city)?.[0] === b.id && town && typeof g.nextCitizen(town) === 'number')) continue; const p = v.project(v.cellPos(b.c, 1.05)); if (p && p.x > -50 && p.x < W + 50 && p.y > -50 && p.y < H + 50) this.beds(p.x, p.y - (b.hp < b.mhp * 0.98 ? 16 : 0), k, all); } }
    // who hides where
    const holes = new Map<number, number>(); for (const u of g.byNation[me]) if (u.in) holes.set(u.in, (holes.get(u.in) ?? 0) + 1);
    if (!far) for (const b of g.blds.values()) { const own = holes.get(b.id) ?? 0, sus = !own && suspect(g, b) && (b.n === me || g.seen[b.c]); if (!own && !sus) continue; const p = v.project(v.cellPos(b.c, 1.35)); if (!p || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) continue; const on = own && g.byNation[me].some((u) => u.in === b.id && s.sel.has(u.id)); c.fillStyle = on ? '#fff3cf' : 'rgba(24,22,24,.9)'; c.beginPath(); c.arc(p.x, p.y, 14, 0, 7); c.fill(); c.strokeStyle = own ? '#9fe07a' : `rgba(255,122,92,${0.6 + 0.4 * Math.sin(this.t * 6)})`; c.lineWidth = 2.5; c.stroke(); this.icon('hooded-figure', p.x, p.y, 18, on ? '#37302a' : own ? '#fff8e6' : '#ff9a7c'); if (own > 1) { c.fillStyle = '#fbf0d8'; c.font = `800 12px ${F}`; c.textAlign = 'center'; c.fillText(String(own), p.x + 13, p.y - 11); } }
    // closed harbours and plundered places
    const sign = (at: number, up: number, icon: string, col: string) => { const p = v.project(v.cellPos(at, up)); if (!p || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) return; c.fillStyle = 'rgba(24,22,24,.9)'; c.beginPath(); c.arc(p.x, p.y, 14, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke(); this.icon(icon, p.x, p.y, 18, col); };
    if (!far) for (const x of g.cities.values()) if (x.blk && (x.n === me || x.blk - 1 === me)) for (const b of g.bldsOf[x.n]) if (b.type === 'dock' && b.city === x.id) sign(b.c, 1.3, 'anchor', x.n === me ? '#ff8a6a' : '#9fe07a');
    if (!far) for (const l of g.bldsOf) for (const b of l) if (b.type === 'shield' && b.prog >= 1 && (b.n === me || g.seen[b.c])) { const p = v.project(v.cellPos(b.c, 1.35)); if (p && p.x > -30 && p.x < W + 30 && p.y > -30 && p.y < H + 30) this.bar(p.x - 17, p.y, 34, charge(b), jammed(g, b) ? '#ff8a6a' : '#7ff3ff', 5); }
    if (!far) for (const b of g.bldsOf[me]) if (sacked(g, b)) sign(b.c, 1.2, 'torch', '#ff9a4a');
    // lines being dug
    if (!far) for (const d of g.digs) if (d.n === me) { const p = v.project(v.cellPos(d.cells[Math.min(d.at, d.cells.length - 1)], 0.7)), none = !d.crew && !d.eng; if (p && p.x > -30 && p.x < W + 30 && p.y > -30 && p.y < H + 30) this.ring(p.x, p.y, 11, (d.at + d.p) / d.cells.length, none ? '#ff8a6a' : '#ffd36b', none ? 'sleepy' : isWallKind(d.k) ? 'hammer-nails' : FIELD[d.k].icon); }
    // where the open goals are
    if (g.mission && !g.win) for (const [at, main] of this.marks()) { const p = v.project(v.cellPos(at, 1.5 + Math.sin(this.t * 3) * 0.12)); if (!p) continue; const m = 60, ox = p.x < m || p.x > W - m || p.y < 110 || p.y > H - 200, x = Math.max(m, Math.min(W - m, p.x)), y = Math.max(110, Math.min(H - 200, p.y)), col = main ? '#ffcf5c' : '#8fe3c4'; if (ox && !main) continue; c.save(); c.translate(x, y); c.fillStyle = 'rgba(32,24,20,.92)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); if (!ox) { c.fillStyle = col; c.beginPath(); c.moveTo(-6, 19); c.lineTo(6, 19); c.lineTo(0, 28); c.fill(); } c.restore(); this.icon('flying-flag', x, y, 20, col); }
    this.goods(far);
    // treasures still out there
    for (const h of g.hoards) { if (!g.explored[me][h.c] && !v.all) continue; const p = v.project(v.cellPos(h.c, far ? 0.4 : 0.95)); if (!p || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) continue; c.fillStyle = 'rgba(40,28,12,.9)'; c.beginPath(); c.arc(p.x, p.y, 16, 0, 7); c.fill(); c.strokeStyle = '#ffd36b'; c.lineWidth = 2.5; c.stroke(); if (OBJ.complete && OBJ.naturalWidth) { const w = OBJ.naturalWidth / 5; c.save(); c.beginPath(); c.arc(p.x, p.y, 15, 0, 7); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(OBJ, 4.04 * w, 3.04 * w, w * 0.92, w * 0.92, p.x - 15, p.y - 15, 30, 30); c.restore(); } else this.icon('open-treasure-chest', p.x, p.y, 17, '#ffd36b'); }
    // units
    const grp = new Map<number, number>(); s.groups.forEach((l, i) => l.forEach((x) => grp.set(x, i)));
    for (const u of g.units.values()) {
      const uv = v.units.get(u.id); if (!uv?.vis) continue; const p = v.project(uv.p.clone().multiplyScalar(R + uv.alt + (far ? 0.3 : 0.62))); if (!p || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) continue;
      const mine = u.n === me, wild = u.n === g.wild, col = wild ? '#8d8378' : g.civ(u.n).color, sel = s.sel.has(u.id);
      if (far && !wild) { const r = sel ? 11 : 9; c.fillStyle = sel ? '#fff3cf' : 'rgba(24,22,24,.85)'; c.beginPath(); c.arc(p.x, p.y, r + 1.6, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); this.icon(LINES[u.line].icon, p.x, p.y, r * 1.45, '#fff8e6'); if (u.hero) { c.strokeStyle = '#ffd36b'; c.lineWidth = 2.5; c.beginPath(); c.arc(p.x, p.y, r + 2.6, 0, 7); c.stroke(); } if (mine && grp.has(u.id)) { c.fillStyle = '#fbf0d8'; c.beginPath(); c.arc(p.x + r, p.y - r, 6.5, 0, 7); c.fill(); c.fillStyle = '#37302a'; c.font = `800 11px ${F}`; c.textAlign = 'center'; c.fillText(String(grp.get(u.id)), p.x + r, p.y - r + 0.5); } continue; }
      const hurt = u.hp < u.mhp * 0.985; if (sel || hurt || s.hoverId === u.id || g.t - u.hit < 5) { const w = 30; this.bar(p.x - w / 2, p.y, w, u.hp / u.mhp, mine ? '#9fe07a' : wild || g.hostile(me, u.n) ? '#ff7a5c' : '#ffe08a'); if (mine && u.mor < 60) this.bar(p.x - w / 2, p.y + 6, w, u.mor / 100, u.rout > 0 ? '#ff5b4a' : '#7cc7e8', 2.5); }
      if (mine && grp.has(u.id)) { const k = grp.get(u.id)!, X = p.x - 23, Y = p.y + 2; c.fillStyle = sel ? '#ffd36b' : 'rgba(24,22,24,.85)'; c.beginPath(); c.roundRect(X - 7, Y - 8, 14, 15, 4); c.fill(); c.fillStyle = sel ? '#37302a' : '#fbf0d8'; c.font = `800 12px ${F}`; c.textAlign = 'center'; c.fillText(String(k), X, Y + 0.5); }
      if (u.hero && u.n < g.count) { const h = g.nations[u.n].heroes.find((x) => x.id === u.hero), Y = p.y - 15; if (h) { c.fillStyle = 'rgba(24,22,24,.9)'; c.beginPath(); c.arc(p.x, Y, 11.5, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(p.x, Y, 10, 0, 7); c.fill(); this.icon(SPEC[h.spec].icon, p.x, Y, 14, '#fff8e6'); for (let i = 0; i < h.lv; i++) { c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(p.x + (i - (h.lv - 1) / 2) * 5.5, Y - 14.5, 2, 0, 7); c.fill(); } } continue; }
      if (u.n === me && u.line === 'spy' && u.o.k === 'spy' && u.still > 0.4) this.ring(p.x, p.y - 14, 11, Math.min(1, u.still / SPY_WORK), '#ffd36b', 'spy');
      if (mine && lying(u)) this.icon('hidden', p.x, p.y - 11, 16, '#c8ff9a');
      if (u.rout > 0) this.icon('run', p.x, p.y - 11, 15, '#fff0d8'); else if (mine && u.xp > 60 && sel) this.icon('rank-3', p.x + 21, p.y + 1, 10, '#ffd36b');
    }
    // cities
    for (const x of g.cities.values()) {
      if (!v.all && !g.explored[me][x.c]) continue; const p = v.project(v.cellPos(x.c, far ? 0.9 : g.nations[x.n].age >= 7 ? 2.1 : 1.75)); if (!p || p.x < -90 || p.x > W + 90 || p.y < -30 || p.y > H + 30) continue; const civ = g.civ(x.n), b = g.blds.get(x.b), k = far ? 0.88 : 1;
      c.font = `700 ${Math.round(15 * k)}px ${F}`; const tw = c.measureText(x.name).width, w = tw + 62 * k, h = 24 * k, X = p.x - w / 2, Y = p.y - h / 2; const on = s.selB === x.b || s.look === x.b; this.rects.push({ id: x.id, x: X, y: Y, w, h });
      c.globalAlpha = v.all || g.seen[x.c] || x.n === me ? 1 : 0.72; c.fillStyle = 'rgba(16,14,16,.4)'; c.beginPath(); c.roundRect(X, Y + 3, w, h, h / 2); c.fill(); c.fillStyle = on ? '#4a3d2c' : 'rgba(35,38,40,.94)'; c.beginPath(); c.roundRect(X, Y, w, h, h / 2); c.fill(); c.strokeStyle = on ? '#ffdf94' : civ.color; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = civ.color; c.beginPath(); c.arc(X + h / 2, p.y, h / 2 - 1, 0, 7); c.fill(); this.emblem(g.nations[x.n].civ, civ.emblem, X + h / 2, p.y, h - 3); c.fillStyle = '#fbf0d8'; c.textAlign = 'left'; c.fillText(x.name, X + h + 5, p.y + 0.5); if (x.cap) this.icon('crown', X + h / 2, Y - 5, 12, '#ffd36b');
      c.fillStyle = '#ffd36b'; c.textAlign = 'right'; c.fillText(String(x.pop), X + w - 10 * k, p.y + 0.5); if (b && b.hp < b.mhp * 0.99) this.bar(p.x - 34, Y + h + 4, 68, b.hp / b.mhp, x.n === me ? '#9fe07a' : '#ff7a5c', 5);
      if (x.n === me && b && !far) { let y = Y + h + (b.hp < b.mhp * 0.99 ? 22 : 13); if (b.q[0]) { this.making(p.x, y, b.q[0].p, LINES[b.q[0].line].icon, b.q.length); y += 19; } if (x.call) this.making(p.x, y, x.grow, 'person', x.call, '#ffd36b'); } if (x.n === me && !far && (x.up >= 0 || x.job)) { const none = b && !b.crew; this.ring(X - 15, p.y, 10, x.job ? x.jp : x.up, none ? '#ff8a6a' : '#ffd36b', none ? 'sleepy' : x.job === 'wall' ? 'stone-wall' : x.job === 'road' ? 'stone-path' : 'hammer-nails'); } if (x.free) this.icon(x.free === 'vassal' ? 'kneeling' : 'flag-objective', X + w + 14, p.y, 15, '#ffe9b0'); if (x.unrest > 0 && x.n === me) this.icon('uprising', X + w + 14, p.y, 16, '#ffb08a'); c.globalAlpha = 1;
    }
    // rally line
    if (s.selB) { const b = g.blds.get(s.selB); if (b && b.rally >= 0) { const a = v.project(v.cellPos(b.c, 0.3)), z = v.project(v.cellPos(b.rally, 0.1)); if (a && z) { c.strokeStyle = 'rgba(255,233,176,.8)'; c.setLineDash([7, 6]); c.lineDashOffset = -this.t * 22; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke(); c.setLineDash([]); this.icon('rally-the-troops', z.x, z.y - 9, 20, '#ffe9b0'); } } }
    for (let i = this.pulses.length - 1; i >= 0; i--) { const q = this.pulses[i]; q.t += dt; if (q.t > 4) { this.pulses.splice(i, 1); continue; } const p = v.project(v.cellPos(q.c)), k = (q.t % 1); if (p) { c.strokeStyle = `rgba(255,96,70,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 12 + k * 42, 0, 7); c.stroke(); } }
    for (let i = this.floats.length - 1; i >= 0; i--) { const q = this.floats[i]; q.t += dt; if (q.t > 2.2) { this.floats.splice(i, 1); continue; } const p = v.project(v.cellPos(q.c, 0.9 + q.t * 0.5)); if (!p) continue; c.globalAlpha = Math.min(1, (2.2 - q.t) * 2); c.font = `800 19px ${F}`; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(30,22,18,.85)'; c.strokeText(q.text, p.x, p.y); c.fillStyle = q.col; c.fillText(q.text, p.x, p.y); c.globalAlpha = 1; }
    if (s.box) { const b = s.box; c.fillStyle = 'rgba(255,233,176,.13)'; c.strokeStyle = '#ffe9b0'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0), 4); c.fill(); c.stroke(); }
    // word by the pointer
    const m = s.mouse; this.msgT -= dt; const say = this.msgT > 0 ? this.msg : m.in ? s.why() : ''; if (say && m.x >= 0) { const bad = this.msgT > 0 || (v.ghost && !v.ghost.ok); c.font = `700 15px ${F}`; const w = c.measureText(say).width + 22, X = Math.max(4, Math.min(W - w - 4, m.x + 18)), Y = Math.max(4, m.y - 34); c.globalAlpha = this.msgT > 0 ? Math.min(1, this.msgT * 2.5) : 1; c.fillStyle = bad ? 'rgba(92,30,24,.95)' : 'rgba(35,38,40,.95)'; c.beginPath(); c.roundRect(X, Y, w, 26, 13); c.fill(); c.fillStyle = '#fbf0d8'; c.textAlign = 'left'; c.fillText(say, X + 11, Y + 13.5); c.globalAlpha = 1; }
    void AGES; void BLD; void cellDir;
  }
  /** Something is being made here: what, how far along, and how many are waiting. Red when it is ready but has no room. */
  private making(x: number, y: number, k: number, icon: string, n: number, col = '#8fe3c4') {
    const c = this.x, w = 62, X = x - w / 2 + 6; c.fillStyle = 'rgba(24,26,28,.92)'; c.beginPath(); c.roundRect(X - 6, y - 6.5, w + 10, 13, 6.5); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.roundRect(X + 4, y - 3.5, w - 4, 7, 3.5); c.fill();
    c.fillStyle = k >= 1 ? '#ff8a6a' : col; c.beginPath(); c.roundRect(X + 4, y - 3.5, Math.max(7, (w - 4) * Math.min(1, k)), 7, 3.5); c.fill(); c.fillStyle = 'rgba(24,26,28,.96)'; c.beginPath(); c.arc(X - 4, y, 11, 0, 7); c.fill(); c.strokeStyle = k >= 1 ? '#ff8a6a' : col; c.lineWidth = 1.5; c.stroke(); this.icon(icon, X - 4, y, 15, '#fbf0d8');
    if (n > 1) { c.font = `800 13px ${F}`; c.textAlign = 'left'; const t = `×${n}`; c.lineWidth = 3.5; c.strokeStyle = 'rgba(24,26,28,.9)'; c.strokeText(t, X + w + 7, y + 0.5); c.fillStyle = '#fbf0d8'; c.fillText(t, X + w + 7, y + 0.5); }
  }
  /** A little sign over a home: people in it, of the room there is. */
  private beds(x: number, y: number, k: number, all: number) { const c = this.x, t = `${k}/${all}`; c.font = `800 13px ${F}`; const w = c.measureText(t).width + 30; c.fillStyle = 'rgba(24,26,28,.92)'; c.beginPath(); c.roundRect(x - w / 2, y - 10, w, 20, 10); c.fill(); this.icon('person', x - w / 2 + 12, y, 13, '#ffd36b'); c.textAlign = 'left'; c.fillStyle = '#fbf0d8'; c.fillText(t, x - w / 2 + 21, y + 0.5); }
  private ring(x: number, y: number, r: number, k: number, col: string, icon: string) { const c = this.x; c.fillStyle = 'rgba(30,32,34,.92)'; c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.min(1, k) * Math.PI * 2); c.stroke(); if (icon) this.icon(icon, x, y, r * 1.2, '#fbf0d8'); }
}
