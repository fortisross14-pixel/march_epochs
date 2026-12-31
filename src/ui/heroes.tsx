// Commanders on screen: the portraits at the left, the panel with objects and armies, and the choice after taking a city.
import { useSignal } from '@preact/signals';
import { ADMIN, AGES, effText } from '../data/base';
import { BLD } from '../data/buildings';
import { ARMY_MAX, HERO_MAX, HERO_XP, ITEM, CHEST, SHOWCASE, SPEC, SPECS, WALLS, WAR, armyText, isTreasure, itemArt, itemSlots, itemsAt, specK, type ItemDef } from '../data/heroes';
import type { Session } from '../app/session';
import { unitPic } from '../app/portrait';
import { audio } from '../audio/audio';
import { armyOf, craft, give, heroCost, heroOf, heroUnit, hire, itemCost, takeBack, whyNotCraft, whyNotGive, whyNotHire } from '../sim/heroes';
import { decide, freeTo, lootOf, roadCost, roadTo, startRoad, startWall, wallCost, wallNext, whyNotRoad, whyNotWall } from '../sim/works';
import { mastered } from '../sim/mastery';
import type { Fate } from '../sim/works';
import type { Building, City, Hero } from '../sim/types';
import { Art, Bar, Btn, Cost, Face, Icon, Leader, Res, Tip, fmt, mid } from './bits';
type P = { s: Session };
const ItemPic = ({ d, s = 50 }: { d: ItemDef; s?: number | string }) => <Art sheet="objects" i={itemArt(d.id)} s={s} />;
export const itemText = (d: ItemDef) => armyText(d.army);
const Stars = ({ lv }: { lv: number }) => <span class="stars" title={`Level ${lv}`}>{Array.from({ length: HERO_XP.length }, (_, i) => <i key={i} class={i < lv ? 'on' : ''} />)}</span>;
const ItemTip = ({ d, foot }: { d: ItemDef; foot?: string }) => <Tip t={d.name} line={d.line}><ul>{itemText(d).map((x) => <li key={x}>{x}</li>)}</ul>{d.eff && <p class="dim">On show in a city: {effText(d.eff).join(', ')}</p>}{foot && <p class="good">{foot}</p>}</Tip>;
const xpOf = (h: Hero) => (h.lv >= HERO_XP.length ? 1 : (h.xp - HERO_XP[h.lv - 1]) / (HERO_XP[h.lv] - HERO_XP[h.lv - 1]));

/** Small portraits under the research button. */
export function HeroBar({ s }: P) { void s.tick.value;
  const { g, n } = s, why = whyNotHire(g, g.me), can = !why && n.heroes.length < HERO_MAX; if (!n.heroes.length && !can) return null;
  return <div class="herobar">{n.heroes.map((h) => { const u = heroUnit(g, h), A = armyOf(g, g.me, h.id).length; return <Btn key={h.id} class={`hero ${u ? '' : 'down'}`} label={h.name} on={!!u && s.sel.has(u.id)} onClick={() => (u ? s.pickHero(h) : (s.panel.value = 'heroes'))} tip={() => <Tip t={h.name} line={`${SPEC[h.spec].name}, level ${h.lv}`}>{u ? <p class="kv"><span>Army</span><b>{A} of {ARMY_MAX}</b></p> : <p class="bad">Recovering, {h.back} s</p>}<p class="dim">Click to select the army, again to go there.</p></Tip>}><Face civ={n.civ} name={h.name} s="100%" /><Icon n={SPEC[h.spec].icon} s={17} class="spec" /><i class="lv">{h.lv}</i>{u ? <Bar k={u.hp / u.mhp} h={4} c={u.hp < u.mhp * 0.4 ? '#ff8a6a' : undefined} /> : <b class="wait">{h.back}</b>}</Btn>; })}
    {can && <Btn class="hero add" label="Choose a commander" onClick={() => (s.panel.value = 'heroes')} tip={() => <Tip t="Choose a commander" line="You have enough administration for one." k="J" />}>+</Btn>}</div>;
}
/** The player's numbered groups, above the little globe. */
export function Groups({ s }: P) { void s.tick.value;
  const g = s.g, L = s.groups.map((ids, i) => ({ i, us: ids.map((x) => g.units.get(x)).filter((u) => !!u) })).filter((x) => x.i > 0 && x.us.length); if (!L.length) return null;
  return <div class="groups">{L.map(({ i, us }) => { const by = new Map<string, number>(); us.forEach((u) => by.set(u!.line, (by.get(u!.line) ?? 0) + 1)); const top = us.find((u) => u!.hero) ?? us.find((u) => u!.line === [...by].sort((a, b) => b[1] - a[1])[0][0])!, on = us.length === s.sel.size && us.every((u) => s.sel.has(u!.id)), hp = us.reduce((a, u) => a + u!.hp, 0) / us.reduce((a, u) => a + u!.mhp, 0), hot = us.some((u) => g.t - u!.hit < 4);
    return <Btn key={i} class={`grp ${hot ? 'hot' : ''}`} on={on} label={`Group ${i}`} onClick={() => s.pickGroup(i)} tip={() => <Tip t={`Group ${i}`} line="Press the number to select it, twice to go there." k={String(i)}><p class="dim">Shift + {i} gives the number to whoever is selected.</p></Tip>}><kbd>{i}</kbd>{heroOf(g, g.me, top.hero) ? <Face civ={s.n.civ} name={heroOf(g, g.me, top.hero)!.name} s={33} /> : <img src={unitPic(s.n.civ, top.line, top.tier, top.uq)} alt="" />}<b>{us.length}</b><Bar k={hp} h={4} c={hp < 0.45 ? '#ff8a6a' : undefined} /></Btn>; })}</div>;
}

function Slot({ s, id, onClick, foot }: { s: Session; id?: string; onClick?: () => void; foot?: string }) { void s; const d = id ? ITEM[id] : null; return d ? <Btn class={`slot ${isTreasure(d.id) ? 'rare' : ''}`} label={d.name} onClick={onClick} tip={() => <ItemTip d={d} foot={foot} />}><ItemPic d={d} s="100%" /></Btn> : <span class="slot none" />; }
function HeroCard({ s, h, pick, done }: { s: Session; h: Hero; pick: string; done: () => void }) { void s.tick.value;
  const { g } = s, me = g.me, u = heroUnit(g, h), A = armyOf(g, me, h.id), sp = SPEC[h.spec], n = itemSlots(h.lv), why = pick ? whyNotGive(g, me, pick, { hero: h.id }) : '';
  return <section class={`hcard ${u ? '' : 'down'}`}><div class="htop"><Face civ={s.n.civ} name={h.name} s={112} /><div><h3>{h.name}</h3><p class="spn"><Icon n={sp.icon} s={19} /> {sp.name}</p><Stars lv={h.lv} /></div></div>
    <div class="xp"><Bar k={xpOf(h)} c="var(--gold)" /><span class="dim">{h.lv >= HERO_XP.length ? 'Nothing left to learn' : `${Math.floor(h.xp)} of ${HERO_XP[h.lv]} experience`}</span></div>
    <ul class="hs">{armyText(h.s).slice(0, 6).map((x) => <li key={x}>{x}</li>)}</ul>
    <div class="slots">{Array.from({ length: 3 }, (_, i) => (i < n ? <Slot key={i} s={s} id={h.items[i]} foot="Click to put it back in the treasury" onClick={() => { if (takeBack(g, me, { hero: h.id }, h.items[i])) audio.play('click'); s.bump(); }} /> : <span key={i} class="slot shut" title={`Opens at level ${i === 1 ? 2 : 4}`}><Icon n="padlock" s={16} /></span>))}{pick && <Btn class="small gold" disabled={!!why} onClick={() => { if (give(g, me, pick, { hero: h.id })) { audio.play('built'); done(); } s.bump(); }} tip={why ? () => <Tip t="Cannot carry it" line={why} /> : undefined}>Give</Btn>}</div>
    <div class="row hfoot"><b>{u ? `Army ${A.length} of ${ARMY_MAX}` : `Back in ${h.back} s`}</b>{u && <Btn class="small" onClick={() => { s.panel.value = ''; s.pickHero(h); s.go(u.c, 14); }}>Select</Btn>}</div></section>;
}
function HireCard({ s }: P) { void s.tick.value;
  const { g, n } = s, me = g.me, pick = useSignal(''), c = heroCost(g, me), why = whyNotHire(g, me), nth = ['first', 'second', 'third'][n.heroes.length];
  return <section class="hcard hire"><h3>Your {nth} commander</h3><p class="dim">What should they be good at?</p><div class="specs">{SPECS.map((x) => <Btn key={x.id} class="spec" on={pick.value === x.id} onClick={() => { pick.value = x.id; audio.play('click'); }} tip={() => <Tip t={x.name} line={x.line}><ul>{armyText(x.eff, specK(1)).map((t) => <li key={t}>{t}</li>)}</ul></Tip>}><Art sheet="war" i={SPECS.indexOf(x)} s={46} /><b>{x.name}</b></Btn>)}</div>
    <Btn class="gold small big" disabled={!!why || !pick.value} onClick={() => { const h = hire(g, me, pick.value); if (h) { audio.play('horn'); pick.value = ''; } s.bump(); }} tip={() => <Tip t="Appoint" line="Each new commander costs more administration.">{why ? <p class="bad">{why}</p> : !pick.value && <p class="dim">Pick a speciality first.</p>}</Tip>}>Appoint <Cost c={c} have={n.res} /></Btn></section>;
}
export function HeroesBody({ s }: P) { void s.tick.value;
  const { g, n } = s, me = g.me, pick = useSignal(''), done = () => (pick.value = ''), sel = n.vault.includes(pick.value) ? pick.value : '', shows = g.citiesOf(me).filter((c) => c.show || g.bldsOf[me].some((b) => b.city === c.id && b.prog >= 1 && SHOWCASE.includes(b.type))), left = g.hoards.length, seen = g.hoards.filter((h) => g.explored[me][h.c]);
  return <><div class="hgrid">{n.heroes.map((h) => <HeroCard key={h.id} s={s} h={h} pick={sel} done={done} />)}{n.heroes.length < HERO_MAX && <HireCard s={s} />}{Array.from({ length: Math.max(0, HERO_MAX - 1 - n.heroes.length) }, (_, i) => <section key={i} class="hcard empty"><Icon n="overlord-helm" s={54} /><p>Room for {n.heroes.length + i + 2 === 3 ? 'a third' : 'a second'}</p></section>)}</div>
    <div class="hlow"><div class="half"><h4>Treasury</h4><div class="vault">{n.vault.map((id, i) => <Btn key={i} class={`slot ${isTreasure(id) ? 'rare' : ''}`} label={ITEM[id].name} on={sel === id} onClick={() => { pick.value = sel === id ? '' : id; audio.play('click'); }} tip={() => <ItemTip d={ITEM[id]} foot="Click, then choose who gets it" />}><ItemPic d={ITEM[id]} s="100%" /></Btn>)}{!n.vault.length && <p class="dim">Empty. Make objects in Barracks, Temples, Stables and other buildings, or find treasures.</p>}</div>{sel && <p class="good">{ITEM[sel].name}: {isTreasure(sel) ? 'give it to a commander or show it in a city.' : 'give it to a commander.'}</p>}</div>
      <div class="half"><h4>On show in your cities</h4><div class="showl">{shows.slice(0, 6).map((c) => <div class="showr" key={c.id}><b>{c.name}</b>{c.show ? <><Slot s={s} id={c.show} foot="Click to put it back in the treasury" onClick={() => { if (takeBack(g, me, { city: c.id }, c.show)) audio.play('click'); s.bump(); }} /><span class="dim">{effText(ITEM[c.show].eff!).join(', ')}</span></> : sel && isTreasure(sel) ? <Btn class="small gold" onClick={() => { if (give(g, me, sel, { city: c.id })) { audio.play('built'); done(); } s.bump(); }}>Show it here</Btn> : <span class="dim">Free place</span>}</div>)}{!shows.length && <p class="dim">A Temple or University can show one treasure for the whole nation.</p>}</div></div>
      <div class="half"><h4>Still out there</h4><p>{left ? `${left} of 12 treasures are waiting to be found.` : 'Every treasure has been found. The rest are in other hands.'}</p>{seen.length > 0 && <div class="row">{seen.slice(0, 4).map((h) => <Btn key={h.c} class="small" onClick={() => { s.panel.value = ''; s.go(h.c, 14); }}><Art sheet="objects" i={CHEST} s={26} /> {h.guard ? 'Guarded' : 'Unguarded'}</Btn>)}</div>}</div></div></>;
}
export const HeroesSub = ({ s }: P) => { void s.tick.value; const n = s.n; return <span class="row"><Res r={ADMIN} s={24} /><b>{fmt(n.res[ADMIN])}</b><span class="dim">administration, +{n.rate[ADMIN].toFixed(1)}/s</span></span>; };

// ───────────── in the bottom deck
export function CraftB({ s, b, d }: { s: Session; b: Building; d: ItemDef }) { void s.tick.value;
  const { g, n } = s, c = itemCost(g, g.me, d.id), why = whyNotCraft(g, b, d.id), have = n.vault.filter((x) => x === d.id).length + n.heroes.filter((h) => h.items.includes(d.id)).length;
  return <Btn class={`card study craft ${why === 'Not enough resources' ? 'poor' : ''}`} disabled={!!why} onClick={() => { if (craft(g, b, d.id)) audio.play('order'); s.bump(); }} tip={() => <Tip t={d.name} line="An object for a commander."><ul>{itemText(d).map((x) => <li key={x}>{x}</li>)}</ul><Cost c={c} have={n.res} />{have > 0 && <p class="dim">You have {have}.</p>}{!n.heroes.length && <p class="dim">You need a commander to carry it.</p>}{why && <p class="bad">{why.startsWith('Needs age') ? `Needs the ${AGES[d.age! - 1].name}` : why}</p>}</Tip>}><span class="pic"><ItemPic d={d} s={68} /></span><b>{d.name}</b><Cost c={c} have={n.res} s={14} /></Btn>;
}
export const crafts = (b: Building, age: number) => itemsAt(b.type).filter((d) => d.age! <= age + 1);
/** Walls and roads, ordered from the town. */
export function CityWorks({ s, city }: { s: Session; city: City }) { void s.tick.value;
  const { g, n } = s, w = wallNext(g, city), ww = whyNotWall(g, city), wd = w ? WALLS[w.lvl - 1] : null, to = roadTo(g, city), rw = whyNotRoad(g, city), rc = to ? roadCost(g, city, to) : null;
  if (city.job) return <div class="spacep"><b>{city.job === 'wall' ? WALLS[city.jl - 1].name : 'Road'}</b><Bar k={city.jp} c="var(--gold)" /></div>;
  const go = (f: boolean, no: string) => { if (f) audio.play('place'); else s.warn(no || 'No way through'); s.bump(); };
  return <div class="works">{wd && city.lvl > 1 && <Btn class="small c-wall" disabled={!!ww} onClick={() => go(startWall(g, city), ww)} tip={() => <Tip t={w!.repair ? `Repair the ${wd.name}` : `${wd.name} around the whole town`} line={wd.line}><p class="dim">Your builders put up the full ring, gates included. Archers inside shoot further.</p><p class="dim">To choose the line yourself, open the Walls tab.</p><Cost c={wallCost(g, city)} have={n.res} />{ww && <p class="bad">{ww}</p>}</Tip>}><Art sheet="war" i={WAR.wall + w!.lvl - 1} s={34} /> {w!.repair ? 'Repair walls' : `Wall the town: ${wd.name}`}</Btn>}
    {city.lvl > 0 && n.age < 7 && <Btn class="small c-draw" onClick={() => { s.tab.value = 'walls'; s.selB = 0; audio.play('click'); s.bump(); }} tip={() => <Tip t="Draw walls yourself" line="Place walls, gates and towers exactly where you want them." />}><Icon n="stone-wall" s={22} /> Draw walls</Btn>}
    {!wd && <span class="done"><Art sheet="war" i={WAR.wall + city.wl - 1} s={34} /> {WALLS[city.wl - 1].name}</span>}
    {to && <Btn class="small c-road" disabled={!!rw} onClick={() => go(startRoad(g, city), rw)} tip={() => <Tip t={`Road to ${to.name}`} line="Troops march 30% faster on it, and trade between your cities nearly doubles. Enemies can cut it."><Cost c={rc!} have={n.res} />{rw && <p class="bad">{rw}</p>}</Tip>}><Art sheet="war" i={WAR.road} s={34} /> Road to {to.name}</Btn>}</div>;
}

// ───────────── after taking a city
export function FateBox({ s }: P) { void s.tick.value;
  const g = s.g, ch = g.choices[0], c = ch && g.cities.get(ch.city); if (!ch || !c) return null; const to = freeTo(g, ch), nm = to >= 0 ? mid(g.civ(to).name) : '', back = to === ch.from, go = (f: Fate) => () => { decide(g, ch, f); audio.play(f === 'loot' ? 'coin' : f === 'free' ? 'meet' : 'click'); s.bump(); };
  return <section class="fate"><Leader civ={g.nations[ch.from].civ} s={74} /><div><h3>{c.name} is yours</h3><p class="dim">What happens to its {c.pop} people?</p><div class="row">
    <Btn class="small gold" onClick={go('keep')} tip={() => <Tip t="Keep it" line="The city joins your nation. Expect unrest for a while." />}><Art sheet="war" i={WAR.keep} s={64} />Keep it</Btn>
    <Btn class="small red" onClick={go('loot')} tip={() => <Tip t="Loot it" line="Take everything of value. Half the people leave, and the world remembers."><Cost c={lootOf(g, ch)} /></Tip>}><Art sheet="war" i={WAR.loot} s={64} />Loot it</Btn>
    {mastered(g, g.me, 'vassal') && <Btn class="small" onClick={go('vassal')} tip={() => <Tip t="Make it a vassal" line="Its ruler stays, nobody revolts, and it sends you squads. You cannot build there." />}><span class="fic"><Icon n="kneeling" s={44} /></span>Vassal</Btn>}{mastered(g, g.me, 'tribute') && g.nations[ch.from].alive && <Btn class="small" onClick={go('tribute')} tip={() => <Tip t="Return it for tribute" line="Peace, and a fifth of their income for six minutes." />}><span class="fic"><Icon n="coins-pile" s={44} /></span>For tribute</Btn>}
    {to >= 0 && <Btn class="small" onClick={go('free')} tip={() => <Tip t={back ? 'Hand it back' : `Free it for ${nm}`} line={back ? 'The war ends and they pay you a third of their stock.' : 'Its founders get it back and will not forget it.'}><p class="good">Everyone thinks better of you</p></Tip>}><Art sheet="war" i={WAR.free} s={64} />{back ? 'Return it for peace' : `Free it for ${nm}`}</Btn>}</div></div><Bar k={1 - (g.t - ch.t) / 90} h={3} /></section>;
}
void BLD;
