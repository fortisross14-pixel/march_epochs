// npm run balance -- <size> <difficulty> <matches> <minutes> : simulated matches on all cores.
import { build } from 'esbuild'; import { spawn } from 'node:child_process'; import { tmpdir, cpus } from 'node:os'; import { join } from 'node:path';
const [size = 'small', diff = 'medium', count = '8', mins = '90', mode = 'auto', start = '1'] = process.argv.slice(2), out = join(tmpdir(), `moe-batch-${process.pid}.mjs`);
await build({ entryPoints: ['scripts/batch.ts'], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const n = +count, k = Math.min(cpus().length, n), q = Array.from({ length: n }, (_, i) => +start + i);
await Promise.all(Array.from({ length: k }, async () => { while (q.length) { const s = q.shift(); await new Promise((r) => { const p = spawn(process.execPath, [out, size, diff, s, s + 1, mins, mode]); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', () => { process.stdout.write(o); r(); }); }); } }));
