// Offline shell for Christmas week. Caches only this site's own page and
// built assets (which are public anyway); never Firebase or Google traffic.
const CACHE = 'xmas-shell-v1'
const SCOPE = new URL(self.registration.scope)

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(SCOPE.pathname)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return

  // The page: network first so a new deploy shows up, cache when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          if (res.ok) caches.open(CACHE).then((c) => c.put(SCOPE.pathname, copy))
          return res
        })
        .catch(() => caches.match(SCOPE.pathname)),
    )
    return
  }

  // Hashed build files never change: cache first.
  if (url.pathname.startsWith(SCOPE.pathname + 'assets/') || url.pathname.endsWith('favicon.svg')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            if (res.ok) caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          }),
      ),
    )
  }
})
