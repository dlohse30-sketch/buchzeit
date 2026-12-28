/* BuchZeit – Service Worker: App offline verfügbar, Updates beim nächsten Öffnen */
importScripts('version.js');
const VERSION = 'bz-' + self.BZ_VERSION,
  CORE = self.BZ_FILES;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'bz-erinnern').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  if (e.data === 'ver' && e.ports && e.ports[0]) e.ports[0].postMessage(self.BZ_VERSION);
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.mp4')) return;
  e.respondWith(
    caches.match(e.request, {ignoreSearch: true}).then(
      r =>
        r ||
        fetch(e.request).then(res => {
          if (res.ok) {
            const cp = res.clone();
            caches.open(VERSION).then(c => c.put(e.request, cp));
          }
          return res;
        })
    )
  );
});

/* Etappe 15: Erinnerungen ohne Server – die App legt fällige Erinnerungen in den Cache „bz-erinnern“;
   Android-Chrome weckt den Service Worker etwa einmal am Tag (periodicsync), dann wird hier angezeigt. */
const heuteSW = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
async function erinnernSW() {
  const c = await caches.open('bz-erinnern');
  const r = await c.match('erinnerungen.json');
  if (!r) return;
  const d = await r.json(),
    g = await c.match('gezeigt.json'),
    gez = g ? await g.json() : [],
    h = heuteSW();
  if (!d || !d.an) return;
  const neu = (d.liste || []).filter(e => e.tag <= h && e.bis >= h && !gez.includes(e.key));
  for (const e of neu)
    await self.registration.showNotification(e.titel, {
      body: e.text,
      tag: e.key,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: {url: './?tab=plan'}
    });
  if (neu.length)
    await c.put('gezeigt.json', new Response(JSON.stringify([...gez, ...neu.map(e => e.key)].slice(-200))));
}
self.addEventListener('periodicsync', e => {
  if (e.tag === 'bz-erinnern') e.waitUntil(erinnernSW());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(L => {
      const w = L.find(x => 'focus' in x);
      return w ? w.focus() : self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
    })
  );
});
