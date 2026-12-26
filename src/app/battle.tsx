// A practice battle for judging look and speed on a real computer: open the game with ?battle at the end of the address.
// It never touches saved games.
import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { View, cellDir } from '../render/view';
import { declareWar } from '../sim/diplomacy';
import { Game } from '../sim/game';
import { F_TREES } from '../sim/world';
import { disc } from '../sim/geo';
import { AGES } from '../data/base';
import type { Line } from '../data/units';
import { Btn } from '../ui/bits';
import { settings } from './store';
const SIZES = [10, 20, 40], stat = signal({ fps: 0, low: 0, men: 0, tris: 0, crowd: false }), size = signal(20), age = signal(3), Q = ['Light', 'Normal', 'High', 'Best'], quality = signal(2);
const MIX: Line[] = ['inf', 'sword', 'ranged', 'inf', 'ranged'];
export function Battle({ quit }: { quit: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), view = useRef<View | null>(null);
  useEffect(() => {
    quality.value = settings.value.quality; const g = new Game({ seed: 11, size: 'small', civ: 4, diff: 'medium' }).begin(); for (const n of g.nations) n.ai = null; for (const u of [...g.units.values()]) g.kill(u); g.drain(); declareWar(g, 0, 1); g.drain();
    // the widest open ground, away from towns
    const open = (c: number) => disc(g.w.geo, c, 7).filter((x) => g.canStand(x) && !g.w.rough[x] && !(g.w.feat[x] === F_TREES)).length; let at = 0, best = -1; for (let c = 0; c < g.w.land.length; c += 7) if (g.canStand(c)) { const s = open(c); if (s > best) { best = s; at = c; } }
    const v = (view.current = new View(g, ref.current!)); v.setQuality(quality.value); v.all = true; v.planet.reveal(); v.planet.snap(); v.rig.jump(cellDir(g, at), 10); const P = g.w.geo.p, field = disc(g.w.geo, at, 7).filter((x) => g.canStand(x)), east = (x: number) => (P[x * 3] - P[at * 3]) * P[at * 3 + 2] - (P[x * 3 + 2] - P[at * 3 + 2]) * P[at * 3]; field.sort((a, b) => east(a) - east(b)); const third = Math.floor(field.length * 0.3), sides = [field.slice(0, third), field.slice(-third)];
    let raf = 0, l = performance.now(), acc = 0, t1 = 0, k = 0, low = 999; const recent: number[] = [];
    const fill = () => { for (const s of [0, 1]) { while (g.byNation[s].length < size.value) { const u = g.spawn(s, MIX[k++ % MIX.length], sides[s][(k * 7) % sides[s].length]); u.tier = age.value; u.uq = g.uniqueFor(s, u.line, u.tier); g.stats(u); u.hp = u.mhp; g.order([u.id], 'amove', field[Math.floor(field.length * (0.42 + ((k * 13) % 17) / 100))]); } for (const u of g.byNation[s]) if (u.o.k === 'idle' && !u.tgt) g.order([u.id], 'amove', at); } }; fill();
    const f = (n: number) => { raf = requestAnimationFrame(f); const ms = n - l; l = n; const dt = Math.min(0.1, ms / 1000); acc += dt; while (acc > 0.1) { acc -= 0.1; g.step(); } v.events(g.drain().filter((e) => e.k !== 'win')); v.render(dt, 1, false); recent.push(ms); if (recent.length > 240) recent.shift(); if (n - t1 > 500) { t1 = n; fill(); const s = [...recent].sort((a, b) => a - b); low = s[Math.floor(s.length * 0.95)]; stat.value = { fps: Math.round(1000 / (recent.reduce((a, b) => a + b, 0) / recent.length)), low: Math.round(1000 / low), men: v.men, tris: v.r.info.render.triangles, crowd: v.crowd }; } }; raf = requestAnimationFrame(f);
    let drag: [number, number] | null = null; const c = ref.current!, re = () => v.resize(), wh = (e: WheelEvent) => { e.preventDefault(); v.rig.want = Math.max(5.5, Math.min(60, v.rig.want * Math.exp(e.deltaY * 0.0012))); }, dn = (e: PointerEvent) => { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }, mv = (e: PointerEvent) => { if (!drag) return; const k2 = v.rig.dist / innerHeight; v.rig.push((drag[0] - e.clientX) * k2, (e.clientY - drag[1]) * k2); drag = [e.clientX, e.clientY]; }, up = () => (drag = null);
    addEventListener('resize', re); c.addEventListener('wheel', wh, { passive: false }); c.addEventListener('pointerdown', dn); c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); (window as never as { B: unknown }).B = { g, v };
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', re); v.dispose(); };
  }, [size.value, age.value]);
  const s = stat.value; return <><canvas key={`${size.value}|${age.value}`} ref={ref} class="world" /><section class="panel btest"><h3>Practice battle</h3>
    <p class="fps"><b>{s.fps}</b> frames a second <small>slowest moments {s.low}</small></p><p>{s.men} soldiers on screen</p>
    <div class="srow"><span>Squads each</span><span class="seg">{SIZES.map((x) => <Btn key={x} on={size.value === x} onClick={() => (size.value = x)}>{x}</Btn>)}</span></div>
    <div class="srow ages"><span>Age: {AGES[age.value - 1].name}</span><span class="seg">{[1, 2, 3, 4, 5, 6, 7, 8].map((a) => <Btn key={a} label={AGES[a - 1].name} on={age.value === a} onClick={() => (age.value = a)}>{a}</Btn>)}</span></div>
    <div class="srow"><span>Graphics</span><span class="seg">{Q.map((t, i) => <Btn key={t} on={quality.value === i} onClick={() => { quality.value = i; view.current?.setQuality(i); }}>{t}</Btn>)}</span></div>
    <p class="dim">Wheel to zoom, drag to move. 30 or more feels smooth.</p><Btn onClick={quit}>Back to the game</Btn></section></>;
}
