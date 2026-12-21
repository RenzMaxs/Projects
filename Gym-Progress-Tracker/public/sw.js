const version = 'liftrook-5'
const files = ['/', '/app.js','/model.js','/store.js','/icons.svg','/style.css','/check.css','/figtree.ttf',
  '/gsap.min.js','/manifest.webmanifest','/icon-192.png','/icon-512.png','/barbell.webp','/barbell-phone.webp','/push.webp','/pull.webp','/legs.webp']

// Download the entire interface before taking over.
async function install() {
  const cache = await caches.open(version)
  const requests = []
  for (const path of files) requests.push(new Request(path,{cache:'reload'}))
  await cache.addAll(requests)
}

// Remove obsolete app files while keeping workout data separate.
async function activate() {
  for (const key of await caches.keys()) {
    if (key.startsWith('liftrook-') && key !== version) await caches.delete(key)
  }
  await self.clients.claim()
}

// Serve the cached shell on navigation, including offline reloads.
async function serve(request) {
  const cache = await caches.open(version)
  return await cache.match(request.mode === 'navigate' ? '/' : request) || fetch(request)
}

// Keep this worker alive during setup.
self.oninstall = event => event.waitUntil(install())
// Claim tabs when setup is complete.
self.onactivate = event => event.waitUntil(activate())
// Ignore private network calls and external resources.
self.onfetch = event => {
  const url = new URL(event.request.url)
  if (url.origin === location.origin && event.request.method === 'GET' && !url.pathname.startsWith('/api/')) {
    event.respondWith(serve(event.request))
  }
}
