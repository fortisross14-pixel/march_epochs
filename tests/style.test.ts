import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
it('no two screens share a layout name', () => {
  const seen = new Map<string, number>(), twice: string[] = [];
  readFileSync('src/ui/style.css', 'utf8').split('\n').forEach((l, i) => { if (/^\s*@media/.test(l)) return; for (const m of l.matchAll(/(?<=^|\})\s*(\.[a-z][\w-]*) \{([^}]*)\}/g)) if (/display: (grid|flex)/.test(m[2])) { if (seen.has(m[1])) twice.push(`${m[1]} on lines ${seen.get(m[1])} and ${i + 1}`); seen.set(m[1], i + 1); } });
  expect(seen.size).toBeGreaterThan(60); expect(twice).toEqual([]);
});
