import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// The version goes up by itself: every publish has its own run number on GitHub.
const sh = (c: string) => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const version = { id: `2.${process.env.GITHUB_RUN_NUMBER ?? `dev-${sh('git rev-parse --short HEAD') || 'local'}`}`, date: new Date().toISOString() };

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [{ name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) }); }, configureServer(s) { s.middlewares.use('/version.json', (_q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(version)); }); } }],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 200000, cssCodeSplit: false },
});
