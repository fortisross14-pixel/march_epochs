// The offline copy of the game. The build fills in the version and the list of files.
// Pages come from the internet first, so a refresh always gets the newest version; the copy is for when there is none.
const ID = '__ID__', FILES = __FILES__, MAIN = '__MAIN__', PRE = 'march-of-epochs-', NAME = PRE + ID;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const page = await fetch('./', { cache: 'reload' }); if (!page.ok || !(await page.clone().text()).includes(MAIN)) throw new Error('the site is still changing');
  const c = await caches.open(NAME); await c.put('./', page); await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))); await self.skipWaiting();
})()));
// Other games live on the same address: only this game's own old copies are cleared.
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== NAME) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope) || u.pathname.endsWith('/version.json')) return;
  if (r.mode === 'navigate') { e.respondWith((async () => { const copy = () => caches.open(NAME).then((c) => c.match('./')); try { const t = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000)); const x = await Promise.race([fetch(r), t]); return x.ok ? x : (await copy()) ?? x; } catch { return (await copy()) ?? fetch(r); } })()); return; }
  e.respondWith((async () => (await caches.match(r)) ?? fetch(r))());
});
