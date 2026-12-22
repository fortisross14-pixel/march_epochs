import { useEffect, useRef } from 'preact/hooks';
import { ADMIN, AGES, RARES, RES_DEFS, effText } from '../data/base';
import { AIR_ROOM, BLD, BUILDINGS, LEVELS, SPACE_PARTS, type BCat, type BuildingDef } from '../data/buildings';
import { TECHS, TECHS_PER_AGE } from '../data/techs';
import { PROJ, PROJECTS, projectsAt, type ProjectDef } from '../data/policy';
import { AIR_REACH, LINES, UPGRADABLE, matchups, type Line } from '../data/units';
import { YEAR } from '../sim/game';
import { answer, TREATY_NAME } from '../sim/diplomacy';
import type { Building, Unit } from '../sim/types';
import { Session } from '../app/session';
import { Minimap } from '../app/minimap';
import { bldPic, unitPic } from '../app/portrait';
import { audio } from '../audio/audio';
import { Advisor } from './advisor';
import { Leader, POWER, WORLD, Art, Bar, Btn, Cost, Emblem, Icon, Res, Ring, Tip, fmt, mid, withTip } from './bits';
type P = { s: Session };
const SEASON = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const yearOf = (s: Session) => { const a = AGES[s.n.age - 1], k = Math.min(1, s.g.techsInAge(s.g.me) / 8 * 0.8 + Math.max(0, s.n.ageP) * 0.2), y = Math.round((a.year[0] + (a.year[1] - a.year[0]) * k) / 10) * 10; return y < 0 ? `${-y} BC` : `${y} AD`; };

function Top({ s }: P) { void s.tick.value;
  const { g, n } = s, why = g.whyNotAge(g.me), cost = g.ageCost(g.me), known = g.techsInAge(g.me), under = n.ageP >= 0, last = n.age >= 8, cp = g.capital(g.me), W = cp ? g.winterAt(cp.c) : 0, yq = (g.t / YEAR) % 1, season = yq < 0.25 ? 0 : yq < 0.5 ? 1 : yq < 0.62 ? 2 : yq < 0.95 ? 3 : 0;
  return <header class="top">
    <div class="agebox">
      <Btn class="agebtn" onClick={() => (s.panel.value = 'tech')} tip={() => <Tip t={AGES[n.age - 1].name} line={AGES[n.age - 1].line} />}><Art sheet="ages" i={n.age - 1} s={62} round /><Emblem civ={n.civ} s={25} /></Btn>
      <div class="agetext"><b>{AGES[n.age - 1].name}</b>
        {under ? <><span class="dim">Entering the {AGES[n.age].name}</span><Bar k={n.ageP} c="var(--gold)" /></> : last ? <span class="dim">{known} learned</span> : <><div class="pips">{Array.from({ length: TECHS_PER_AGE }, (_, i) => <i key={i} class={i < known ? 'on' : ''} />)}</div>
          <Btn class={`advance ${why ? '' : 'go'}`} disabled={!!why} onClick={() => { if (g.advance(g.me)) { audio.play('tech'); s.bump(); } }} tip={() => <Tip t={`Advance to the ${AGES[n.age].name}`} line={AGES[n.age].line}>{cost && <Cost c={cost} have={n.res} />}{g.ageDiscount(g.me) > 0.01 && <p class="good">{Math.round(g.ageDiscount(g.me) * 100)}% cheaper: others got there first</p>}{why && <p class="bad">{why}</p>}</Tip>}>Advance</Btn></>}
      </div>
    </div>
    <div class="resbar">
      {RES_DEFS.map((r, i) => r.age <= n.age ? <Btn key={r.id} class="res" onClick={() => (s.panel.value = 'economy')} tip={() => <Tip t={r.name} line={i === 0 ? 'People and soldiers eat. Farms slow down in winter.' : i === ADMIN ? 'Officials gather it. Spend it on towns, upgrades, generals and government.' : `${r.verb} bring this in.`}><p class="kv"><span>Workers</span><b>{n.jobs[i]} / {n.slots[i]}</b></p><p class="kv"><span>Gathered</span><b>+{n.gross[i].toFixed(1)}/s</b></p>{i === 0 && <p class="kv"><span>Eaten</span><b>−{g.eats(n).toFixed(1)}/s</b></p>}</Tip>}><Res r={i} s={30} /><span><b>{fmt(n.res[i])}</b><em class={n.rate[i] < -0.05 ? 'neg' : ''}>{n.rate[i] >= 0 ? '+' : '−'}{Math.abs(n.rate[i]).toFixed(1)}</em></span></Btn> : null)}
      <Btn class={`res pop ${n.pop + n.army >= n.cap ? 'full' : ''}`} onClick={() => (s.panel.value = 'economy')} tip={() => <Tip t="Population" line="Homes, granaries and new cities make room."><p class="kv"><span>Citizens</span><b>{n.pop}</b></p><p class="kv"><span>Army</span><b>{n.army}</b></p><p class="kv"><span>Building</span><b>{n.builders}</b></p><p class="kv"><span>Without work</span><b>{n.idle}</b></p></Tip>}><Art sheet="res" i={6} s={30} round class="rs" /><span><b>{n.pop + n.army}<small>/{n.cap}</small></b><em class={n.idle ? 'warn' : ''}>{n.idle ? `${n.idle} idle` : 'all busy'}</em></span></Btn>
    </div>
    <div class="clock">
      <div class="when" {...withTip(() => <Tip t={SEASON[season]} line={season === 3 && W > 0.02 ? 'Food grows slowly until spring.' : 'Winter slows farms. Keep a stock of food.'} />)}><Icon n={['sprout', 'sun', 'oak-leaf', 'snowflake-2'][season]} s={19} c={['#a5d86a', '#ffd36b', '#f0a05a', '#cfe8ff'][season]} /><b>{yearOf(s)}</b></div>
      <Btn class="sq" on={s.paused} label="Pause" onClick={() => s.togglePause()} tip={() => <Tip t={s.paused ? 'Resume' : 'Pause'} line="You can give orders while paused." k="P" />}><Icon n={s.paused ? 'play-button' : 'pause-button'} s={19} /></Btn>
      <Btn class="sq wide" label="Speed" onClick={() => { const S = Session.SPEEDS; s.speed === 4 ? s.setSpeed(-3) : s.setSpeed(1); void S; }} tip={() => <Tip t="Game speed" k="+ −" />}><b>{s.speed}×</b></Btn>
      <Btn class="sq" label="Menu" onClick={() => (s.panel.value = 'menu')} tip={() => <Tip t="Menu" k="Esc" />}><Icon n="hamburger-menu" s={19} /></Btn>
    </div>
  </header>;
}
function Research({ s }: P) { void s.tick.value;
  const { g, n } = s, t = n.tech >= 0 ? TECHS[n.tech] : null, free = !t && TECHS.some((x, i) => !g.whyNotTech(g.me, i) && g.can(g.me, g.techCost(g.me, i)));
  return <Btn class={`research ${free ? 'free' : ''}`} onClick={() => (s.panel.value = 'tech')} tip={() => <Tip t={t ? t.name : 'Research'} line={t ? t.line : 'Nobody is studying anything. Pick a technology.'} k="T" />}>
    <span class="rwrap"><Ring k={t ? n.techP : 0} s={52} />{t ? <Art sheet="tech" i={n.tech} s={42} round /> : <Icon n="open-book" s={25} />}</span><span class="rt"><b>{t ? t.name : n.techs.every(Boolean) ? 'All is known' : 'Choose research'}</b><em>{t ? `${Math.max(1, Math.ceil((1 - n.techP) * t.time / (1 + g.mod(g.me, 'research_speed'))))} s${n.techQ.length ? ` · ${n.techQ.length} waiting` : ''}` : free ? 'You can afford one now' : n.techs.every(Boolean) ? 'Nothing left to learn' : 'Gather a little more'}</em></span></Btn>;
}
function Offers({ s }: P) { void s.tick.value;
  const g = s.g, list = g.offers.filter((o) => o.to === g.me); if (!list.length) return null;
  const T: Record<string, [string, string]> = { peace: ['Peace offer from', 'The fighting stops for at least four minutes.'], open: ['Open borders with', 'Both armies may pass freely.'], trade: ['Trade proposal from', 'Your markets can send caravans to their cities.'], pact: ['Research pact with', 'Techs they know get cheaper for you.'], ally: ['Alliance offer from', 'You share sight and defend each other.'], demand: ['Tribute demanded by', 'A third of your stock, or their anger.'] };
  return <div class="offers">{list.slice(0, 2).map((o) => <div class="offer" key={o.id}><Leader civ={g.nations[o.from].civ} s={50} /><div><b>{T[o.kind]?.[0]} {mid(g.civ(o.from).name)}</b><p>{T[o.kind]?.[1]}</p><div class="row"><Btn class="small gold" onClick={() => { answer(g, o.id, true); audio.play('click'); s.bump(); }}>{o.kind === 'demand' ? 'Pay' : 'Accept'}</Btn><Btn class="small" onClick={() => { answer(g, o.id, false); audio.play('click'); s.bump(); }}>Refuse</Btn></div></div><Bar k={1 - (g.t - o.t) / 60} h={3} /></div>)}</div>;
}
const Toasts = ({ s }: P) => <div class="toasts" aria-live="polite">{s.toasts.value.map((t) => <button type="button" key={t.id} class={`toast t-${t.tone}`} onClick={() => { if (t.c >= 0) s.go(t.c, 15); else if (t.n !== undefined && t.n !== s.g.me) { s.focusN.value = t.n; s.panel.value = 'nations'; } s.toasts.value = s.toasts.value.filter((x) => x.id !== t.id); }}>{t.n !== undefined && t.icon === s.g.civ(t.n).emblem ? <Emblem civ={s.g.nations[t.n].civ} s={26} /> : <Icon n={t.icon} s={20} />}<span>{t.text}</span></button>)}</div>;
function Mini({ s }: P) { void s.tick.value;
  const ref = useRef<HTMLCanvasElement>(null), m = useRef<Minimap | null>(null);
  useEffect(() => { m.current = new Minimap(s, ref.current!); const t = setInterval(() => m.current?.draw(), 140); m.current.draw(); return () => clearInterval(t); }, [s]);
  const idle = s.idle().length;
  return <div class="mini"><canvas ref={ref} width={300} height={300} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); m.current?.click(((e.clientX - r.left) / r.width) * 150, ((e.clientY - r.top) / r.height) * 150); }} />
    <Btn class="orb o1" label="Home" onClick={() => { const c = s.g.capital(s.g.me); if (c) s.go(c.c, 15); }} tip={() => <Tip t="Go to your capital" k="H" />}><Icon n="castle" s={18} /></Btn>
    <Btn class="orb o2" label="Planet view" onClick={() => { const r = s.v.rig; r.want = r.want > s.g.R ? 16 : s.g.R * 2; }} tip={() => <Tip t="See the whole planet" line="Or just scroll out." />}><Icon n="world" s={18} /></Btn>
    <Btn class="orb o3" label="Idle units" disabled={!idle} onClick={() => s.nextIdle()} tip={() => <Tip t={idle ? `${idle} waiting for orders` : 'No scouts or settlers waiting'} k="Tab" />}><Icon n="sleepy" s={18} />{idle > 0 && <i class="count">{idle}</i>}</Btn>
  </div>;
}
function Nav({ s }: P) { void s.tick.value;
  const g = s.g, met = g.nations.filter((o) => o.id !== g.me && o.id < g.count && g.pair(g.me, o.id).met).length, war = g.nations.some((o) => o.id < g.count && o.id !== g.me && o.alive && g.pair(g.me, o.id).war); const P = s.panel.value;
  const one = (p: 'tech' | 'nations' | 'economy' | 'court' | 'victory', icon: string, name: string, k: string, line: string, badge?: string) => <Btn class={`navb ${badge === '!' ? 'hot' : ''}`} on={P === p} onClick={() => { s.panel.value = P === p ? '' : p; audio.play('page'); }} tip={() => <Tip t={name} line={line} k={k} />}><span class="disc"><Icon n={icon} s={29} />{badge && <i class="count">{badge}</i>}</span><em>{name}</em></Btn>;
  return <nav class="nav">{one('tech', 'open-book', 'Research', 'T', 'The technology tree and the next age.')}{one('nations', 'shaking-hands', 'Nations', 'N', met ? 'Treaties, gifts, war and peace.' : 'You have not met anyone yet.', war ? '!' : met ? String(met) : undefined)}{one('economy', 'trade', 'Economy', 'M', 'Who works where, trade and the market.')}{one('court', 'throne-king', 'Court', 'K', g.has(g.me, 'palace') ? 'Government, decrees and world councils.' : 'Needs a Palace in your capital.')}{one('victory', 'laurel-crown', 'Victory', 'V', 'Four ways to win, and who is closest.')}</nav>;
}

// ───────────── bottom deck
const CATS: [BCat, string, string][] = [['economy', 'Gathering', 'wheat'], ['works', 'Works', 'book-cover'], ['city', 'City', 'village'], ['military', 'Military', 'crossed-swords'], ['wonder', 'Wonders', 'great-pyramid']];
const NEED: Record<string, string> = { forest: 'Place near forest.', rock: 'Place near rocks.', ore: 'Place near ore.', game: 'Place near deer or woods.', oil: 'Place on an oil seep.', coast: 'Place on the shore.', rare: 'Place on a rare resource.', farm: 'Best on green land.' };
function BuildCard({ s, d }: { s: Session; d: BuildingDef }) { void s.tick.value;
  const { g, n } = s, c = g.buildCost(g.me, d.id), taken = d.unique && g.uniq[d.id] !== undefined, full = !!d.perNation && g.bldCount(g.me, d.id) >= d.perNation, lv = d.lvl ?? 1, small = lv > (d.capital ? g.capital(g.me)?.lvl ?? 1 : g.topLevel(g.me)), own = g.civ(g.me).ub, mine = own.base === d.id, nm = g.bName(g.me, d.id), ok = g.can(g.me, c), M = s.mode.value, on = M.k === 'build' && M.type === d.id, pic = bldPic(n.civ, d.id, Math.max(n.age, d.age));
  return <Btn class={`card ${ok && !small ? '' : 'poor'} ${mine ? 'uniq' : ''}`} on={on} disabled={taken || full || small} onClick={() => s.setBuild(d.id)} tip={() => <Tip t={nm} line={mine ? own.line : d.line} k={d.key && `B ${d.key}`}>{mine && <><p class="dim">{d.line}</p><p class="good">Yours alone: {effText(own.eff).join(', ')}</p></>}<Cost c={c} have={n.res} />{d.eff && d.cat === 'wonder' && <ul>{effText(d.eff).map((x) => <li key={x}>{x}</li>)}</ul>}{lv > 1 && <p class={small ? 'bad' : 'dim'}>{d.capital ? 'In your capital, once it is a City.' : lv === 3 ? 'Only in a City.' : 'In a Town or a City.'}</p>}{NEED[d.need] && <p class="dim">{NEED[d.need]}</p>}{taken && <p class="bad">Already built somewhere</p>}{full && <p class="bad">You have enough of these</p>}</Tip>}>
    <span class="pic" style={{ backgroundImage: pic ? `url(${pic})` : '' }}>{!pic && <Icon n={d.icon} s={30} />}</span><b>{nm}</b><Cost c={c} have={n.res} s={14} />{s.armed.value && d.key && <kbd class="key">{d.key}</kbd>}</Btn>;
}
function BuildDeck({ s }: P) { void s.tick.value;
  const { g } = s, tab = s.tab.value, list = BUILDINGS.filter((d) => d.cat === tab && d.id !== 'city' && g.unlocked(g.me, d)), next = BUILDINGS.find((d) => d.cat === tab && d.id !== 'city' && !g.unlocked(g.me, d));
  return <section class={`deck build ${s.armed.value ? 'armed' : ''}`}><div class="tabs">{CATS.map(([k, name, ic]) => <Btn key={k} class={`tab tab-${k}`} on={tab === k} onClick={() => { s.tab.value = k; audio.play('click'); }}><Icon n={ic} s={17} />{name}</Btn>)}<span class="hint">{s.armed.value ? 'Press a letter to choose' : <>Press <kbd>B</kbd> for shortcuts</>}</span></div>
    <div class="cards">{list.map((d) => <BuildCard key={d.id} s={s} d={d} />)}{next && <div class="card ghost" {...withTip(() => <Tip t={next.name} line={next.line}><p class="dim">{next.age > s.n.age ? `From the ${AGES[next.age - 1].name}` : next.proj && !s.n.proj[next.proj] ? `Needs ${PROJ[next.proj].name}, from a Laboratory` : `Needs ${TECHS.find((t) => t.id === next.tech)?.name}`}</p></Tip>)}><span class="pic"><Icon n={next.icon} s={30} /></span><b>{next.name}</b><span class="cost"><Icon n="padlock" s={13} /></span></div>}</div></section>;
}
const STANCE: [string, string, number][] = [['Aggressive', 'Chases anyone in sight.', 3], ['Defensive', 'Fights what comes near, then returns.', 4], ['Hold', 'Never leaves its place.', 2]], FORM: [string, string, number][] = [['Standard order', 'A bit of everything.', 5], ['Loose order', 'Less harm from siege and bombs.', 6], ['Tight order', 'Steadier, better against cavalry.', 5]];
const vs = (l: Line[]) => l.map((x) => LINES[x].name.toLowerCase()).join(', ');
const strong = (l: Line) => { const m = matchups(l); return l === 'siege' ? 'Strong against buildings' : l === 'bomber' ? 'Strong against cities, armies and ships' : m.good.length ? `Beats ${vs(m.good.slice(0, 2))}` : LINES[l].role; };
const Match = ({ l }: { l: Line }) => { const m = matchups(l); return <>{m.good.length > 0 && <p class="kv"><span>Beats</span><b class="good">{vs(m.good.slice(0, 3))}</b></p>}{m.bad.length > 0 && <p class="kv"><span>Fears</span><b class="bad">{vs(m.bad.slice(0, 2))}</b></p>}</>; };
function OrderB({ i, name, line, k, on, off, onClick }: { i: number; name: string; line: string; k?: string; on?: boolean; off?: boolean; onClick: () => void }) { return <Btn class="order" label={name} on={on} disabled={off} onClick={onClick} tip={() => <Tip t={name} line={line} k={k} />}><Art sheet="orders" i={i} s={46} />{k && <kbd class="key">{k}</kbd>}</Btn>; }
function UnitDeck({ s, us }: { s: Session; us: Unit[] }) { void s.tick.value;
  const g = s.g, by = new Map<string, Unit[]>(); for (const u of us) { const k = `${u.line}|${u.tier}|${u.uq}`; by.set(k, [...(by.get(k) ?? []), u]); } const L = [...by.values()].sort((a, b) => b.length - a.length)[0][0], M = s.mode.value, has = (l: Line) => us.some((u) => u.line === l), foot = us.some((u) => !LINES[u.line].civilian), p = g.unitPower(g.me, L.line, L.tier, L.uq), G = us.find((u) => u.line === 'general'), cd = G ? Math.max(0, G.ab - g.t) : 0;
  const hp = us.reduce((a, u) => a + u.hp, 0) / us.reduce((a, u) => a + u.mhp, 0), mor = us.reduce((a, u) => a + u.mor, 0) / us.length;
  return <section class="deck unit"><div class="face"><img src={unitPic(s.n.civ, L.line, L.tier, L.uq)} alt="" /></div>
    <div class="info"><b class="name">{by.size > 1 ? `${us.length} units` : `${us.length > 1 ? `${us.length} × ` : ''}${g.unitName(g.me, L.line, L.tier, L.uq)}`}</b>
      {by.size > 1 ? <div class="kinds">{[...by.values()].map((l) => <Btn key={l[0].id} class="kind" onClick={() => s.select(l.map((u) => u.id))} tip={() => <Tip t={g.unitName(g.me, l[0].line, l[0].tier, l[0].uq)} line="Click to keep only these." />}><img src={unitPic(s.n.civ, l[0].line, l[0].tier, l[0].uq)} alt="" /><i class="count">{l.length}</i></Btn>)}</div> : <p class="dim">{AIR_REACH[L.line] ? (L.down ? `At base${L.fuel < 0.95 ? `, refuelling ${Math.round(L.fuel * 100)}%` : ', ready'}` : `Flying, fuel ${Math.max(0, Math.round(L.fuel * 100))}%`) : strong(L.line)}</p>}
      <div class="stats"><span title="Health"><Icon n="hearts" s={15} c="#ff9a86" />{Math.round(hp * 100)}%</span><span title="Morale"><Icon n="flying-flag" s={15} c="#8fd0ee" />{Math.round(mor)}%</span>{by.size === 1 && p.atk > 0 && <><span title="Attack"><Icon n="crossed-swords" s={15} c="#ffd36b" />{Math.round(p.atk)}</span><span title="Range"><Icon n="archery-target" s={15} c="#ffd36b" />{p.range.toFixed(1)}</span></>}{us.some((u) => s.sail(u)) && <span class="dim">At sea</span>}</div></div>
    <div class="orders">
      {has('settler') && <OrderB i={9} name="Found a city" line={`You have ${s.n.cities} of ${s.n.cityLimit} cities.`} on={M.k === 'found'} onClick={() => s.cmd('found')} />}
      {has('scout') && <OrderB i={12} name="Explore" line="Wanders into the unknown on its own." on={us.some((u) => u.o.k === 'explore')} onClick={() => s.cmd('explore')} />}
      {foot && <OrderB i={0} name="Attack toward" line="March, and fight everything on the way." k="F" on={M.k === 'amove'} onClick={() => s.cmd('amove')} />}<OrderB i={1} name="Stop" line={AIR_REACH[L.line] ? 'Return to base.' : 'Drop all orders.'} k="X" onClick={() => s.cmd('stop')} />
      {foot && !AIR_REACH[L.line] && <OrderB i={STANCE[L.stance][2]} name={STANCE[L.stance][0]} line={STANCE[L.stance][1]} k="C" onClick={() => s.cmd('stance')} />}{foot && us.length > 1 && <OrderB i={L.form === 1 ? 6 : 5} name={FORM[L.form][0]} line={FORM[L.form][1]} k="G" on={L.form !== 0} onClick={() => s.cmd('form')} />}
      {G && <OrderB i={7} name="Rally" line={cd ? `Ready in ${Math.ceil(cd)} s` : 'Nearby troops stand firm and hit harder for 14 s.'} k="R" off={cd > 0} onClick={() => s.cmd('rally')} />}{G && <OrderB i={8} name="Forced march" line={cd ? `Ready in ${Math.ceil(cd)} s` : 'Nearby troops move much faster for 14 s.'} k="Z" off={cd > 0} onClick={() => s.cmd('march')} />}
    </div></section>;
}
function TrainB({ s, b, l }: { s: Session; b: Building; l: Line }) { void s.tick.value;
  const { g, n } = s, tier = g.tierOf(g.me, l), t = Math.max(1, tier), uq = g.uniqueFor(g.me, l, t), why = g.trainable(g.me, l), c = g.unitCost(g.me, l), p = g.unitPower(g.me, l, t, uq), pic = unitPic(n.civ, l, t, uq), nm = g.unitName(g.me, l, t);
  return <Btn class={`card train ${g.can(g.me, c) ? '' : 'poor'} ${uq >= 0 ? 'uniq' : ''}`} disabled={!!why} onClick={() => { const w = g.train(b, l); if (w) s.warn(w); else audio.play('click'); s.bump(); }} tip={() => <Tip t={nm} line={uq >= 0 ? g.civ(g.me).units[uq].line2 : LINES[l].role}><Cost c={c} have={n.res} /><Match l={l} /><p class="kv"><span>Health</span><b>{Math.round(p.hp)}</b></p>{p.atk > 0 && <p class="kv"><span>Attack</span><b>{Math.round(p.atk)}</b></p>}{p.range > 1 && <p class="kv"><span>Range</span><b>{p.range.toFixed(1)}</b></p>}{LINES[l].pop > 0 && <p class="kv"><span>Takes up</span><b>{LINES[l].pop} people</b></p>}{AIR_REACH[l] && <p class="dim">Flies from this airbase and must come back.</p>}{uq >= 0 && <p class="good">Only your people have these</p>}{why && <p class="bad">{why}</p>}{UPGRADABLE.includes(l) && !why && !g.can(g.me, c) && <p class="bad">Not enough resources</p>}</Tip>}><span class="pic" style={{ backgroundImage: pic ? `url(${pic})` : '' }}>{!pic && <Icon n={LINES[l].icon} s={30} />}</span><b>{nm}</b><Cost c={c} have={n.res} s={14} /></Btn>;
}
function StudyB({ s, b, p }: { s: Session; b: Building; p: ProjectDef }) { void s.tick.value;
  const { g, n } = s, c = g.projCost(g.me, p), why = g.whyNotProject(g.me, p), poor = why === 'Not enough resources';
  return <Btn class={`card study ${poor ? 'poor' : ''}`} disabled={!!why || !!b.pj} onClick={() => { if (g.study(b, p.id)) audio.play('order'); s.bump(); }} tip={() => <Tip t={p.name} line={p.line}><ul>{effText(p.eff).map((x) => <li key={x}>{x}</li>)}{p.units?.map((l) => <li key={l}>{LINES[l].name}: {LINES[l].role}</li>)}{p.opens && <li>Opens the {BLD[p.opens].name}</li>}</ul><Cost c={c} have={n.res} />{why && <p class="bad">{why}</p>}{!why && b.pj && <p class="dim">One study at a time here.</p>}</Tip>}><span class="pic"><Art sheet="studies" i={PROJECTS.indexOf(p)} s={68} /></span><b>{p.name}</b><Cost c={c} have={n.res} s={14} /></Btn>;
}
function UpB({ s, b }: { s: Session; b: Building }) { void s.tick.value;
  const { g, n } = s, city = b.type === 'city' ? g.cities.get(b.id) : null;
  if (city) { const L = LEVELS[city.lvl]; if (!L) return null; if (city.up >= 0) return <div class="spacep"><b>Becoming a {L.name}</b><Bar k={city.up} c="var(--gold)" /></div>; const why = g.whyNotLevel(city), c = g.levelCost(g.me, city)!; return <Btn class="small gold big" disabled={!!why} onClick={() => { if (g.levelUp(city)) audio.play('place'); s.bump(); }} tip={() => <Tip t={`Grow into a ${L.name}`} line={L.line}><Art sheet="worlds" i={WORLD.lvl + city.lvl} s={250} class="tipart" /><Cost c={c} have={n.res} /><p class="kv"><span>Citizens</span><b>{city.pop} / {L.pop}</b></p>{why && <p class="bad">{why}</p>}</Tip>}><Art sheet="worlds" i={WORLD.lvl + city.lvl} s={34} round /> Make it a {L.name}</Btn>; }
  if (g.maxLv(b) < 2 || b.lv >= g.maxLv(b) || b.prog < 1) return null; if (b.up >= 0) return <div class="spacep"><b>Level {b.lv + 1}</b><Bar k={b.up} c="var(--gold)" /></div>;
  const why = g.whyNotUp(b), c = g.upCost(b), d = BLD[b.type], what = [d.slots ? 'One more worker, 18% more output' : '', d.trains ? 'Trains 25% faster' : '', projectsAt(b.type).length ? 'Studies 25% faster' : '', b.type === 'airbase' ? 'Two more aircraft' : '', d.popCap ? '40% more room' : ''].filter(Boolean);
  return <Btn class="small gold big" disabled={!!why} onClick={() => { if (g.upgrade(b)) audio.play('place'); s.bump(); }} tip={() => <Tip t={`Improve to level ${b.lv + 1}`} line="Sturdier, and better at its work."><ul>{what.map((x) => <li key={x}>{x}</li>)}</ul><Cost c={c} have={n.res} />{why && <p class="bad">{why}</p>}</Tip>}><Icon n="hammer-nails" s={20} /> Improve</Btn>;
}
function BuildingDeck({ s, b }: { s: Session; b: Building }) { void s.tick.value;
  const { g, n } = s, d = BLD[b.type], city = b.type === 'city' ? g.cities.get(b.id) ?? [...g.cities.values()].find((c) => c.b === b.id) : null, rare = b.type === 'post' ? RARES[g.w.rare[b.c]] : null, rank = (p: ProjectDef) => { const w = g.whyNotProject(g.me, p); return !w ? 0 : w === 'Not enough resources' ? 1 : 2; };
  return <section class="deck unit"><div class="face"><img src={bldPic(n.civ, b.type, Math.max(n.age, d.age))} alt="" /></div>
    <div class="info"><b class="name">{city ? city.name : g.bName(g.me, b.type)}{b.type !== 'city' && b.lv > 1 && <small> level {b.lv}</small>}</b><p class="dim">{b.prog < 1 ? `Building, ${Math.round(b.prog * 100)}%` : city ? (city.unrest > 0 ? `Unrest for ${Math.ceil(city.unrest)} s` : `${LEVELS[city.lvl - 1].name} of ${city.pop}${city.cap ? ' · Capital' : ''}`) : rare ? `${rare.name}: ${effText(rare.eff).join(', ')}` : d.line}</p>
      <div class="stats"><span title="Health"><Icon n="hearts" s={15} c="#ff9a86" />{Math.round((b.hp / b.mhp) * 100)}%</span>{d.res !== undefined && <span><Res r={d.res} s={17} />{b.workers}/{g.slotsOf(b)} workers</span>}{d.res !== undefined && d.need !== 'flat' && <span>Yield {Math.round(b.rich * 100)}%</span>}{b.type === 'silo' && <span>{b.ms} guided, {b.workers} atomic</span>}{b.type === 'airbase' && <span>{g.basedAt(b.id)}/{AIR_ROOM + (b.lv - 1) * 2} aircraft</span>}{d.trains && <span class="dim">Right-click sets where new units go</span>}</div></div>
    <div class="cards tr">{b.prog >= 1 && d.trains?.map((l) => <TrainB key={l} s={s} b={b} l={l} />)}
      {b.prog >= 1 && projectsAt(b.type).filter((p) => !n.proj[p.id] && p.id !== b.pj && p.age <= n.age + 1).sort((p, q) => rank(p) - rank(q)).slice(0, 3).map((p) => <StudyB key={p.id} s={s} b={b} p={p} />)}
      {b.type === 'silo' && b.ms > 0 && <Btn class="order" onClick={() => s.setMode({ k: 'missile', b: b.id })} tip={() => <Tip t="Fire a guided missile" line="Strikes one building or squad. War only." />}><Icon n="missile-launcher" s={34} /></Btn>}
      {b.type === 'silo' && <Btn class="order" disabled={b.workers < 1} onClick={() => s.setMode({ k: 'nuke', b: b.id })} tip={() => <Tip t="Launch the atomic missile" line="Everyone will hate you for it." />}><Icon n="nuclear-bomb" s={34} /></Btn>}
      {b.type === 'palace' && b.prog >= 1 && <Btn class="small gold big" onClick={() => (s.panel.value = 'court')}><Icon n="throne-king" s={20} /> Open the Court</Btn>}{b.type === 'market' && b.prog >= 1 && <Btn class="small gold" onClick={() => (s.panel.value = 'economy')}>Open the exchange</Btn>}{(b.type === 'un' || b.type === 'stock') && b.prog >= 1 && <Btn class="small gold" onClick={() => (s.panel.value = 'victory')}>See progress</Btn>}
      {b.type === 'space' && b.prog >= 1 && <SpaceB s={s} />}</div>
    <div class="ups"><UpB s={s} b={b} />{b.pj && <div class="spacep stu"><Art sheet="studies" i={PROJECTS.indexOf(PROJ[b.pj])} s={40} /><b>{PROJ[b.pj].name}</b><Bar k={b.pp} c="var(--mint)" /></div>}</div>
    {b.q.length > 0 && <div class="queue">{b.q.map((q, i) => { const t = Math.max(1, g.tierOf(g.me, q.line)); return <Btn key={i} class="qi" onClick={() => { g.cancelTrain(b, i); s.bump(); }} tip={() => <Tip t={g.unitName(g.me, q.line, t)} line={q.p >= 1 ? 'Waiting for room. Build homes.' : 'Click to cancel and get the cost back.'} />}><img src={unitPic(n.civ, q.line, t, g.uniqueFor(g.me, q.line, t))} alt="" />{i === 0 && <Bar k={q.p} h={4} c={q.p >= 1 ? '#ff8a6a' : undefined} />}</Btn>; })}</div>}
    {b.type !== 'city' && <OrderB i={14} name="Tear down" line="You get a third of the cost back." k="Del" onClick={() => { g.demolish(b.id); s.selB = 0; s.bump(); }} />}</section>;
}
export function SpaceB({ s }: P) { void s.tick.value;
  const { g, n } = s; if (n.flight >= 0) return <p class="good">On its way to a new world</p>; if (n.space >= 4) return <Btn class="small gold big" onClick={() => { g.launch(g.me); s.bump(); }}><Icon n="rocket" s={20} /> Launch</Btn>;
  const p = SPACE_PARTS[n.space], c = g.spaceCost(g.me); return n.spaceP >= 0 ? <div class="spacep"><b>{p.name}</b><Bar k={n.spaceP} c="var(--gold)" /></div> : <Btn class="small gold big" disabled={!g.can(g.me, c)} onClick={() => { const w = g.spaceStart(g.me); if (w) s.warn(w); else audio.play('place'); s.bump(); }} tip={() => <Tip t={p.name} line={`Part ${n.space + 1} of 4`}><Cost c={c} have={n.res} /></Tip>}><Icon n={p.icon} s={20} /> Build {p.name}</Btn>;
}
function LookDeck({ s }: P) { void s.tick.value;
  const g = s.g, u = g.units.get(s.look), b = g.blds.get(s.look), o = u ?? b; if (!o) return null; const wild = o.n === g.wild, civ = wild ? null : g.civ(o.n), p = wild ? null : g.pair(g.me, o.n), city = b?.type === 'city' ? [...g.cities.values()].find((c) => c.b === b.id) : null;
  return <section class="deck unit look"><div class="face">{!wild && <img src={u ? unitPic(g.nations[u.n].civ, u.line, u.tier, u.uq) : bldPic(g.nations[b!.n].civ, b!.type, Math.max(g.nations[b!.n].age, BLD[b!.type].age))} alt="" />}</div><div class="info"><b class="name">{u ? (wild ? (u.mhp > 260 ? 'Mammoth' : 'Wolves') : g.unitName(u.n, u.line, u.tier, u.uq)) : city ? city.name : g.bName(b!.n, b!.type)}</b><p class="dim">{wild ? 'Wild and hungry' : `${civ!.name}${p!.war ? ' · at war with you' : p!.ally ? ' · your ally' : ''}`}</p><div class="stats"><span><Icon n="hearts" s={15} c="#ff9a86" />{Math.round((o.hp / o.mhp) * 100)}%</span>{city && <span>{LEVELS[city.lvl - 1].name} of {city.pop}</span>}</div></div>{!wild && p!.met && <Btn class="small gold" onClick={() => { s.focusN.value = o.n; s.panel.value = 'nations'; }}>Talk to {mid(civ!.name)}</Btn>}</section>;
}
function Deck({ s }: P) { void s.tick.value; const us = s.units(); if (us.length) return <UnitDeck s={s} us={us} />; const b = s.selB ? s.g.blds.get(s.selB) : null; if (b) return <BuildingDeck s={s} b={b} />; if (s.look) return <LookDeck s={s} />; return <BuildDeck s={s} />; }

function Banner({ s }: P) { void s.tick.value;
  const b = s.banner.value; if (!b) return null; const g = s.g;
  if (b.kind === 'age') { const a = AGES[b.a - 1], nw = BUILDINGS.filter((d) => d.age === b.a && !d.tech && d.id !== 'city'), rs = RES_DEFS.filter((r) => r.age === b.a); return <div class="banner agebanner" key={b.t} onClick={() => (s.banner.value = null)}><Art sheet="ages" i={b.a - 1} s={210} /><div><em>{a.title}</em><h2>{a.name}</h2><p>{a.line}</p><div class="news">{rs.map((r) => <span key={r.id}><Res r={RES_DEFS.indexOf(r)} s={24} />{r.name}</span>)}{nw.slice(0, 4).map((d) => <span key={d.id}><Icon n={d.icon} s={20} />{d.name}</span>)}</div></div></div>; }
  if (b.kind === 'war') { const o = b.a === g.me ? b.b! : b.a; return <div class="banner war" key={b.t} onClick={() => (s.banner.value = null)}><Leader civ={g.nations[b.a].civ} s={104} /><div><h2>War</h2><p>{b.a === g.me ? `You declared war on ${mid(g.civ(o).name)}` : `${g.civ(o).leader} of ${mid(g.civ(o).name)} declared war on you`}</p></div><Leader civ={g.nations[b.b!].civ} s={104} /></div>; }
  const u = g.un?.last; if (!u) return null; return <div class="banner vote" key={b.t} onClick={() => (s.panel.value = 'victory')}><Art sheet="power" i={POWER.council} s={84} /><div><h2>The planet voted</h2><p>{u.cand.map((c, i) => `${s.name(c)} ${u.votes[i]}`).join(' · ')}</p></div></div>;
}
export function Hud({ s }: P) { void s.tick.value;
  void s.tick.value; const n = s.n; if (s.over.value) return null;
  return <div class={`hud age${n.age}`}><Top s={s} /><div class="leftcol"><Research s={s} /><Advisor s={s} /></div><div class="rightcol"><Offers s={s} /><Toasts s={s} /></div><Mini s={s} /><Deck s={s} /><Nav s={s} /><Banner s={s} />{s.paused && <div class="paused">Paused</div>}</div>;
}
void TREATY_NAME;
