/* service worker: offline shell + offline files */
const CACHE = 'sp-v4';
const SHELL = ['/', '/index.html', '/manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const c2 = res.clone();
      caches.open(CACHE).then(c => c.put('/index.html', c2)).catch(() => {});
      return res;
    }).catch(() => caches.match('/index.html').then(r => r || caches.match('/'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const c2 = res.clone();
        caches.open(CACHE).then(c => c.put(req, c2)).catch(() => {});
      }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('push', e => {
  let d = { title: 'ملف جديد', body: '', url: '/' };
  try { d = Object.assign(d, e.data ? e.data.json() : {}); } catch (err) { d.body = e.data ? e.data.text() : ''; }
  e.waitUntil(self.registration.showNotification(d.title || 'ملف جديد', {
    body: d.body || '',
    icon: '/manifest.webmanifest',
    badge: '/manifest.webmanifest',
    dir: 'rtl',
    lang: 'ar',
    data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(u); return c.focus(); } }
    return self.clients.openWindow(u);
  }));
});
