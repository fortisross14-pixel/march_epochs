import { beforeAll, expect, it, vi } from 'vitest';
let P: typeof import('../src/app/progress');
beforeAll(async () => { const m = new Map([['moe2-campaign', JSON.stringify({ done: { 'stone-1': { d: 'medium', t: 900 } }, diff: 'easy' })]]); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }); vi.stubGlobal('location', { search: '' }); P = await import('../src/app/progress'); });
it('gives one, two or three crowns, keeps old wins and never takes one away', () => {
  expect(P.crowns('stone-1')).toBe(2); expect(P.crowns('stone-2')).toBe(0); P.finished('stone-2', 'easy', 800); expect(P.crowns('stone-2')).toBe(1); P.finished('stone-2', 'hard', 1200); expect(P.crowns('stone-2')).toBe(3); P.finished('stone-2', 'easy', 600); expect(P.crowns('stone-2')).toBe(3); expect(['easy', 'medium', 'hard'].map((d) => P.crownsFor(d as 'easy'))).toEqual([1, 2, 3]);
});
