// Shows a simple page when there is no internet. Nothing else is kept, so nobody
// sees old news or another person's account.
const KEEP = 'bassa-offline-v1'
const PAGE = '/offline.html'
const LOGO = '/images/bassa-logo.webp'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(KEEP)
      .then((cache) => cache.addAll([PAGE, LOGO].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('bassa-offline-') && name !== KEEP).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(PAGE)))
  } else if (request.url === self.location.origin + LOGO) {
    event.respondWith(fetch(request).catch(() => caches.match(LOGO)))
  }
})
