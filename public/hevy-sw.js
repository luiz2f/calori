// Abre o /hevy sem sinal: rede primeiro, cópia guardada se falhar.
// Dados dos treinos não passam por aqui (ficam no localStorage do app).
const CACHE = 'treino-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(k => k.startsWith('treino-') && k !== CACHE)
            .map(k => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', e => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const page = request.mode === 'navigate' && url.pathname === '/hevy'
  const asset = url.pathname.startsWith('/_next/static/')
  if (!page && !asset) return

  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      if (asset) {
        // arquivos com hash no nome nunca mudam
        const hit = await cache.match(request)
        if (hit) return hit
      }
      try {
        const res = await fetch(request)
        if (res.ok && !res.redirected) cache.put(request, res.clone())
        return res
      } catch (err) {
        const hit = await cache.match(request)
        if (hit) return hit
        throw err
      }
    })()
  )
})

// na primeira visita a página carrega antes do worker: guarda o que ela usou
self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => Promise.allSettled(e.data.map(u => c.add(u))))
  )
})
