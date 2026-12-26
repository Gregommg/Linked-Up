const CACHE_NAME = 'linked-up-shell-v9';
const APP_SHELL = [
  '/',
  '/index.html',
  '/app.js',
  '/native-push.js',
  '/config.js',
  '/install.js',
  '/favicon.ico?v=7',
  '/favicon.png?v=7',
  '/manifest.webmanifest',
  '/icons/apple-touch-icon.png?v=7',
  '/icons/icon-192.png?v=7',
  '/icons/icon-512.png?v=7',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('linked-up-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin
    || url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put('/index.html', response.clone()));
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
        return response;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'Linked Up', body: 'You have a new notification.' };
  }

  event.waitUntil((async () => {
    await self.registration.showNotification(payload.title || 'Linked Up', {
      body: payload.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.data && payload.data.type,
      data: payload.data || { url: '/' }
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const data = event.notification.data || {};
    let target = new URL(data.url || '/', self.location.origin);
    if (data.type === 'game_invite' && data.code) {
      target.searchParams.set('invite', data.code);
      if (data.teamId) target.searchParams.set('teamId', data.teamId);
    }
    if (target.origin !== self.location.origin) target = new URL('/', self.location.origin);

    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin)) {
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
