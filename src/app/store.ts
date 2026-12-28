import { signal } from '@preact/signals';
export interface Settings { music: number; sfx: number; quality: number; edge: boolean; hints: boolean; autoQ: boolean; text: number; }
const KEY = 'moe2-settings', DEF: Settings = { music: 0.55, sfx: 0.8, quality: 2, edge: false, hints: true, autoQ: true, text: 1 };
const read = (): Settings => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEF }; } };
export const settings = signal<Settings>(read());
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) { settings.value = { ...settings.value, [k]: v }; try { localStorage.setItem(KEY, JSON.stringify(settings.value)); } catch { /* private window */ } }
// saves: IndexedDB, falling back to memory when the browser forbids it
export interface Slot { mission?: string; id: string; name: string; civ: string; age: number; t: number; at: number; diff: string; size: string; }
const mem = new Map<string, unknown>();
let dbp: Promise<IDBDatabase | null> | null = null;
const db = () => (dbp ??= new Promise((ok) => { try { const r = indexedDB.open('march-of-epochs-2', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch { ok(null); } }));
export const kvPut = (k: string, v: unknown) => put(k, v), kvGet = <T,>(k: string) => get<T>(k);
async function put(k: string, v: unknown): Promise<boolean> { mem.set(k, v); const d = await db(); if (!d) return false; return new Promise<boolean>((ok) => { try { const t = d.transaction('kv', 'readwrite'); v === undefined ? t.objectStore('kv').delete(k) : t.objectStore('kv').put(v, k); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } }); }
async function get<T>(k: string): Promise<T | undefined> { const d = await db(); if (!d) return mem.get(k) as T; return new Promise((ok) => { try { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result as T); r.onerror = () => ok(undefined); } catch { ok(undefined); } }); }
export const slots = signal<Slot[]>([]);
export async function loadSlots() { slots.value = ((await get<Slot[]>('slots')) ?? []).sort((a, b) => b.at - a.at); }
/** True only when the save really reached the browser's storage. */
export async function saveSlot(s: Slot, data: string) { const a = await put('save-' + s.id, data); slots.value = [s, ...slots.value.filter((x) => x.id !== s.id)].slice(0, 9); return (await put('slots', slots.value)) && a; }
export const readSlot = (id: string) => get<string>('save-' + id);
export async function dropSlot(id: string) { await put('save-' + id, undefined); slots.value = slots.value.filter((x) => x.id !== id); await put('slots', slots.value); }
