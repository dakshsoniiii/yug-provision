self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Real Web Push handler (iOS 16.4+ Home Screen PWA, Android Chrome, Desktop)
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { title: 'Yug Provision — Jobat', body: event.data ? event.data.text() : 'New update!' };
  }

  const title = payload.title || 'Yug Provision — Jobat';
  const options = {
    body: payload.body || payload.message || 'Tap to view update in Yug Provision.',
    icon: '/favicon.png',
    badge: '/favicon.png',
    image: payload.image || undefined,
    tag: payload.tag || `yug-push-${payload.id || Date.now()}`,
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: payload.url || '/',
      cta_action: payload.cta_action || 'home',
      id: payload.id,
    },
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          try {
            client.postMessage({ type: 'YUG_PUSH_RECEIVED', payload });
          } catch (_) {}
        });
      }),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'YUG_NOTIF_CLICKED',
            cta_action: event.notification.data?.cta_action || 'home',
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
