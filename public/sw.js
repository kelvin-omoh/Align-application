const CACHE_NAME = 'align-pwa-v6';
const APP_SHELL = [
  '/',
  '/index.html',
  '/precache-manifest.json',
  '/manifest.webmanifest',
  '/icon-192.svg',
  '/icon-512.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

async function precacheAppShell() {
  const response = await fetch('/precache-manifest.json', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Unable to load the app asset manifest (${response.status}).`);
  }

  const manifest = await response.json();
  const assets = new Set(APP_SHELL);
  for (const entry of Object.values(manifest)) {
    if (typeof entry.file === 'string') assets.add(new URL(entry.file, self.location.origin).href);
    for (const file of [...(entry.css || []), ...(entry.assets || [])]) {
      if (typeof file === 'string') assets.add(new URL(file, self.location.origin).href);
    }
  }

  const cache = await caches.open(CACHE_NAME);
  await cache.addAll([...assets]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const appClient = clients.find((client) => 'focus' in client);
      const requestedUrl = event.notification.data?.url || '/';
      const url = new URL(requestedUrl, self.location.origin);
      const destination = url.origin === self.location.origin ? url.href : self.location.origin;
      return appClient ? appClient.focus() : self.clients.openWindow(destination);
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data?.text() || '' };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'ALIGN Reminder', {
      body: payload.body || 'You have a reminder.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Let Firebase Firestore & Auth handle their own IndexedDB offline persistence
  if (
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('firebaseio.com')
  ) {
    return;
  }

  // Navigation requests: Network-First with instant offline shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!response.ok) return response;
          return caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, response.clone()))
            .then(() => response);
        })
        .catch(async () => {
          const cachedPage = await caches.match(request, { ignoreSearch: true });
          return cachedPage || caches.match('/index.html') || Response.error();
        })
    );
    return;
  }

  // Static assets & fonts: Stale-While-Revalidate for fast loads + full offline support
  if (
    url.origin === self.location.origin ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('fonts.googleapis.com')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached || Response.error());

        return cached || networkFetch;
      })
    );
  }
});
