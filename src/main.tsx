import '@fontsource/alegreya/700.css'; import '@fontsource/alegreya/800.css'; import '@fontsource/alegreya-sans/500.css'; import '@fontsource/alegreya-sans/700.css'; import '@fontsource/alegreya-sans/800.css';
import './ui/style.css';
import { signal } from '@preact/signals';
import { render } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { autopilot } from './sim/autoplay';
import { Game } from './sim/game';
import { fromSave } from './sim/save';
import type { Settings as GS } from './sim/types';
import { View, cellDir } from './render/view';
import { Session } from './app/session';
import { readSlot, settings } from './app/store';
import { Battle } from './app/battle';
import './app/install';
import { beforeRefresh } from './app/version';
import { audio } from './audio/audio';
import { Hud } from './ui/hud';
import { AgePage } from './ui/agepage';
import { EndScreen, Panels } from './ui/panels';
import { ChapterEnd } from './ui/campaign';
import { missionSettings } from './sim/mission';
import { CIV_IX } from './data/civs';
import { progress } from './app/progress';
import { Loading, Title } from './ui/title';
import { castOf } from './data/campaign/art';
import { TipLayer, closeTip, setLooks } from './ui/bits';
type Screen = { k: 'title'; at?: 'camp' | 'world' } | { k: 'loading'; i: number; make: () => Promise<Game> } | { k: 'play'; g: Game } | { k: 'battle' };
const scr = signal<Screen>({ k: 'title' }), failed = signal('');
const paint = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok, 30)));
const Q = new URLSearchParams(location.search);
async function open(make: () => Promise<Game>) { closeTip(); scr.value = { k: 'loading', i: Math.floor(Math.random() * 8), make }; await paint(); await paint(); try { scr.value = { k: 'play', g: await make() }; } catch (e) { console.error(e); failed.value = 'That game could not be opened.'; scr.value = { k: 'title' }; } }
const start = (s: GS) => open(async () => new Game(s).begin()); const chapter = (id: string) => start(missionSettings(id, progress.value.diff)); const load = (id: string) => open(async () => { const d = await readSlot(id); if (!d) throw new Error('missing save'); return fromSave(d); });
/** A living planet behind the title: rivals play a match against each other while you read the menu. */
function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let raf = 0, dead = false, v: View | null = null; const t = setTimeout(() => { if (dead) return; const g = new Game({ seed: 11, size: 'small', civ: 4, diff: 'medium' }).begin(); autopilot(g); for (let i = 0; i < 900; i++) { g.step(); g.drain(); } v = new View(g, ref.current!); v.setQuality(Math.min(1, settings.value.quality)); v.all = true; v.planet.reveal(); v.planet.snap(); v.rig.jump(cellDir(g, g.capital(0)!.c), g.R * 1.95); let l = performance.now(), a = 0;
      const re = () => v?.resize(); addEventListener('resize', re); const f = (n: number) => { if (dead) { removeEventListener('resize', re); return; } raf = requestAnimationFrame(f); const dt = Math.min(0.1, (n - l) / 1000); l = n; a += dt; if (a > 0.1) { a = 0; g.step(); v!.events(g.drain().filter((e) => e.k !== 'win')); } v!.rig.push(0.05, 0); v!.rig.cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); v!.render(dt, 1, false); ref.current?.classList.add('in'); }; raf = requestAnimationFrame(f); }, 60); return () => { dead = true; clearTimeout(t); cancelAnimationFrame(raf); v?.dispose(); }; }, []);
  return <canvas ref={ref} class="world backdrop" />;
}
function Play({ g }: { g: Game }) {
  setLooks(Object.fromEntries((g.mission?.def.sides ?? []).map((x) => [CIV_IX[x.civ], { color: x.color, face: x.face && [CIV_IX[x.face[0]], x.face[1]] as [number, string], cast: castOf(x.leader) }])));
  const c = useRef<HTMLCanvasElement>(null), o = useRef<HTMLCanvasElement>(null), s = useRef<Session | null>(null), on = useRef(signal(false)).current;
  useEffect(() => { const x = (s.current = new Session(g, c.current!, o.current!)); (window as never as { S: Session }).S = x; x.start(); on.value = true; beforeRefresh.save = () => x.save('auto'); if (g.t < 1 && !g.mission && !g.s.field) x.banner.value = { kind: 'age', a: 1, t: performance.now() }; const hide = () => { if (document.hidden && !x.over.value && g.t > 5) { void x.save('auto'); x.paused = true; x.bump(); } }; document.addEventListener('visibilitychange', hide); return () => { document.removeEventListener('visibilitychange', hide); x.destroy(); beforeRefresh.save = null; }; }, [g]);
  const quit = () => { closeTip(); setLooks({}); scr.value = { k: 'title', at: g.mission ? 'camp' : undefined }; }, land = () => { closeTip(); setLooks({}); scr.value = { k: 'title', at: 'world' }; }; return <><canvas ref={c} class="world" /><canvas ref={o} class="over" />{on.value && s.current && <><Hud s={s.current} quit={quit} /><Panels s={s.current} quit={quit} replay={(id) => void start({ ...missionSettings(id, g.s.diff) })} /><AgePage s={s.current} quit={quit} /><EndScreen s={s.current} quit={quit} land={land} again={() => void start({ ...g.s, seed: Math.floor(Math.random() * 1e6), carry: undefined })} />{g.mission && <ChapterEnd s={s.current} quit={quit} play={(id) => void start(missionSettings(id, id === g.mission!.s.id ? g.s.diff : progress.value.diff))} />}<TipLayer tick={s.current.tick} /></>}</>;
}
function App() { const x = scr.value; useEffect(() => { document.documentElement.style.setProperty('--z', String(settings.value.text)); }, [settings.value.text]); return <>{x.k === 'title' && <><Backdrop /><Title at={x.at} chapter={(i) => void chapter(i)} start={(s) => void start(s)} load={(i) => void load(i)} />{failed.value && <p class="fail" onClick={() => (failed.value = '')}>{failed.value}</p>}<TipLayer /></>}{x.k === 'loading' && <Loading i={x.i} />}{x.k === 'battle' && <Battle quit={() => { history.replaceState(null, '', location.pathname); scr.value = { k: 'title' }; }} />}{x.k === 'play' && <Play key={x.g.s.seed} g={x.g} />}</>; }
addEventListener('pointerdown', () => audio.unlock()); addEventListener('contextmenu', (e) => e.preventDefault());
if (Q.has('v')) history.replaceState(null, '', location.pathname); if (Q.has('battle')) scr.value = { k: 'battle' };
if (Q.has('field')) void start({ seed: 21, size: 'small', civ: +(Q.get('civ') ?? 0), diff: 'easy', map: 'continents', field: true });
if (Q.has('chapter')) void chapter(Q.get('chapter')!);
if (Q.has('min')) void open(async () => { const g = new Game({ seed: +(Q.get('seed') ?? 3), size: (Q.get('size') ?? 'small') as 'small', civ: +(Q.get('civ') ?? 0), diff: (Q.get('diff') ?? 'medium') as 'medium', map: (Q.get('map') ?? 'continents') as 'continents', ...(Q.has('span') ? { span: Q.get('span')!.split('-').map(Number) as [number, number] } : {}) }).begin(); autopilot(g); for (let i = 0; i < +Q.get('min')! * 600; i++) { g.step(); g.drain(); } g.nations[g.me].ai = null; return g; });
render(<App />, document.getElementById('app')!);
