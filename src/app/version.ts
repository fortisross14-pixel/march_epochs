// Which version this is, and whether the site has a newer one. The number is written in by the build.
import { signal } from '@preact/signals';
declare const __VERSION__: { id: string; date: string };
export const VERSION = __VERSION__;
export const versionDate = (d = VERSION.date) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const update = signal<{ k: 'idle' | 'busy' | 'newest' | 'offline' | 'nosave' } | { k: 'found'; id: string }>({ k: 'idle' });
/** Set while a game is being played: saves it, and says whether that worked. */
export const beforeRefresh: { save: (() => Promise<boolean>) | null } = { save: null };
export async function check() {
  update.value = { k: 'busy' };
  try { const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error(String(r.status)); const v = (await r.json()) as { id: string }; if (typeof v.id !== 'string') throw new Error('bad file'); update.value = v.id === VERSION.id ? { k: 'newest' } : { k: 'found', id: v.id }; } catch { update.value = { k: 'offline' }; }
}
export async function refresh() { const u = update.value; if (u.k !== 'found') return; update.value = { k: 'busy' }; let ok = true; try { ok = beforeRefresh.save ? await beforeRefresh.save() : true; } catch { ok = false; } if (!ok) { update.value = { k: 'nosave' }; return; } location.replace(`${location.pathname}?v=${encodeURIComponent(u.id)}`); }
