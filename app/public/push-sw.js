// Loaded into the app's service worker (vite.config.ts, workbox.importScripts). Shows the morning alerts and opens them.
// Messages are data-only ({ title, body, link }) so this one handler draws them the same way on every platform.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { return; }
  const d = m.data || m;
  if (!d.title) return;
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body || '', icon: '/icons/icon-192.png', data: { link: d.link || '/' } }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.link) || '/', self.location.origin);
  const url = u.origin === self.location.origin ? u.href : self.location.origin + '/'; // only ever opens this app
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(self.location.origin));
    return w ? w.focus().then(c => c.navigate(url)) : self.clients.openWindow(url);
  }));
});
