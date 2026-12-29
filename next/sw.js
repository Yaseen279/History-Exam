/* Offline: the whole app is one page, so it can never load half old and half new.
   The page is fetched fresh when there is internet and falls back to the saved copy after 3 seconds or when offline. */
const V = 'bhe-next-c677bdcde3', CORE = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './legacy.json'];
const scope = new URL(self.registration.scope).pathname;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'}))))); });
/* browsers sometimes lose that first request to take over, so the page repeats it while this version is still waiting */
self.addEventListener('message', e => { if (e.data === 'take over') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  /* only this app's own old caches: the preview (bhe-next-…) and the live app (bhe-…) live side by side */
  const mine = k => k.startsWith('bhe-') && k.startsWith('bhe-next-') === V.startsWith('bhe-next-');
  for (const k of await caches.keys()) if (k !== V && mine(k)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || (u.pathname.includes('/next/') && !scope.endsWith('/next/'))) return;
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(V), saved = c.match('./');
      const net = fetch(r.url.split('#')[0], {cache: 'no-cache'}).then(x => { if (x.ok) c.put('./', x.clone()); return x; });
      net.catch(() => {});
      const late = new Promise(ok => setTimeout(ok, 3000));
      try { const x = await Promise.race([net, late]); if (x) return x; } catch { /* offline */ }
      /* an update may be swapping caches at this very moment: any saved copy beats an error page */
      return (await saved) || (await caches.match(new URL('./', self.registration.scope).href)) || net;
    })());
    return;
  }
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(x => x || fetch(r)));
});
