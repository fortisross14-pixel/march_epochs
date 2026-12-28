import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// The version goes up by itself: every publish has its own run number on GitHub.
const sh = (c: string) => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const version = { id: `2.${process.env.GITHUB_RUN_NUMBER ?? `dev-${sh('git rev-parse --short HEAD') || 'local'}`}`, date: new Date().toISOString() };

/** Writes sw.js last, once every file of the build is in place. Pictures carry the version, so a new version never shows old ones. */
let out = '';
const offline = { name: 'offline-copy', apply: 'build' as const, configResolved(c: { root: string; build: { outDir: string } }) { out = join(c.build.outDir.startsWith('/') ? '' : c.root, c.build.outDir); }, closeBundle() {
  const all = (readdirSync(out, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.\w+$/.test(f) && !['index.html', 'version.json', 'sw.js'].includes(f)).sort(), main = all.find((f) => /^assets\/index-.*\.js$/.test(f)); if (!main) throw new Error('no main script for the offline copy');
  writeFileSync(join(out, 'sw.js'), readFileSync('scripts/sw.js', 'utf8').replace('__ID__', version.id).replace('__MAIN__', main).replace('__FILES__', JSON.stringify(all.map((f) => (f.startsWith('art/') ? `${f}?v=${version.id}` : f)))));
} };

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [offline, { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) }); }, configureServer(s) { s.middlewares.use('/version.json', (_q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(version)); }); } }],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 200000, cssCodeSplit: false },
});
