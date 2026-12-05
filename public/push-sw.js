/* Web Push: recebe o aviso do servidor e mostra a notificação; tocar abre o app.
   Carregado pelo service worker do Workbox (vite.config.ts → workbox.importScripts). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Making Legends';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'O Sistema tem missões para você hoje.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'making-legends',
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
