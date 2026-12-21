self.addEventListener('push', (event) => {
  let payload;
  try { payload = event.data?.json() || {}; } catch { payload = {}; }
  event.waitUntil(self.registration.showNotification(payload.title || 'Ruang Taqwa', {
    body: payload.body || '',
    icon: '/myramadhan-app-logo-192.png',
    badge: '/myramadhan-app-logo-192.png',
    tag: payload.tag,
    data: { url: '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    return existing ? existing.focus() : self.clients.openWindow('/');
  }));
});
